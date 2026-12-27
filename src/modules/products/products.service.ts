import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Sector } from '../../common/enums/sector.enum';
import { CategoriesService } from '../categories/categories.service';
import { SellersService } from '../sellers/sellers.service';
import { AdminProductQueryDto } from './dto/admin-product-query.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductQueryDto } from './dto/product-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import {
  applyAdminMargin,
  applyMarginToPricingTiers,
  calculateTieredPrice,
  roundMoney,
  validateAndSortPricingTiers,
  validateOrderQuantity,
} from './helpers/pricing.helper';
import { Product, ProductDocument } from './schemas/product.schema';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

const PUBLIC_PRODUCT_PROJECTION =
  '-seller -sellerSku -costPrice -internalNotes +marginType +marginValue';
const ADMIN_PRODUCT_SELECT =
  '+seller +sellerSku +costPrice +internalNotes +marginType +marginValue';

function toPublicPricedProduct(doc: ProductDocument | Record<string, unknown>) {
  const raw = (
    typeof (doc as ProductDocument).toObject === 'function'
      ? (doc as ProductDocument).toObject()
      : doc
  ) as unknown as Record<string, unknown> & {
    basePrice: number;
    pricingTiers?: { minQuantity: number; maxQuantity?: number; unitPrice: number }[];
    marginType?: 'percent' | 'flat';
    marginValue?: number;
  };
  const marginType = raw.marginType;
  const marginValue = raw.marginValue;
  const rest = { ...raw };
  delete rest.marginType;
  delete rest.marginValue;
  delete rest.seller;
  delete rest.sellerSku;
  delete rest.costPrice;
  delete rest.internalNotes;
  return {
    ...rest,
    basePrice: applyAdminMargin(raw.basePrice, marginType, marginValue),
    pricingTiers: applyMarginToPricingTiers(
      raw.pricingTiers ?? [],
      marginType,
      marginValue,
    ),
  };
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    private readonly categoriesService: CategoriesService,
    private readonly sellersService: SellersService,
  ) {}

  async create(dto: CreateProductDto): Promise<ProductDocument> {
    const category = await this.categoriesService.findById(dto.category);
    const sector = this.resolveProductSector(dto.sector, category.sector);

    if (dto.seller) {
      await this.sellersService.findById(dto.seller);
    }

    const sku = dto.sku.trim().toUpperCase();
    const slug = slugify(dto.slug ?? `${dto.name}-${sku}`);
    const existing = await this.productModel
      .findOne({ $or: [{ sku }, { slug }] })
      .exec();
    if (existing) {
      throw new ConflictException(
        existing.sku === sku
          ? `Product SKU "${sku}" already exists`
          : `Product slug "${slug}" already exists`,
      );
    }

    const pricingTiers = validateAndSortPricingTiers(
      dto.moq,
      dto.pricingTiers ?? [],
    );

    const created = new this.productModel({
      ...dto,
      ...(dto.seller ? { seller: new Types.ObjectId(dto.seller) } : {}),
      sector,
      sku,
      slug,
      basePrice: roundMoney(dto.basePrice),
      ...(dto.codAdvancePercent !== undefined
        ? { codAdvancePercent: roundMoney(dto.codAdvancePercent) }
        : {}),
      ...(dto.costPrice !== undefined
        ? { costPrice: roundMoney(dto.costPrice) }
        : {}),
      pricingTiers,
    });

    const saved = await created.save();
    return this.findByIdAdmin(saved._id.toString());
  }

  async findAllPublic(query: ProductQueryDto) {
    return this.findAllInternal(query, false);
  }

  async findAllAdmin(query: AdminProductQueryDto) {
    return this.findAllInternal(query, true);
  }

  private async findAllInternal(
    query: ProductQueryDto & { seller?: string; isActive?: boolean },
    includeInternalSellerFields: boolean,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filter: Record<string, unknown> = {};

    if (!includeInternalSellerFields) {
      filter.isActive = true;
    } else {
      if (query.isActive !== undefined) {
        filter.isActive = query.isActive;
      }
      if (query.seller) {
        filter.seller = query.seller;
      }
    }

    if (query.sector) {
      filter.sector = query.sector;
    }
    if (query.category) {
      filter.category = query.category;
    }
    if (query.maxMoq !== undefined) {
      filter.moq = { $lte: query.maxMoq };
    }
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      const priceFilter: Record<string, number> = {};
      if (query.minPrice !== undefined) priceFilter.$gte = query.minPrice;
      if (query.maxPrice !== undefined) priceFilter.$lte = query.maxPrice;
      filter.basePrice = priceFilter;
    }
    if (query.inStockOnly) {
      filter.stockQuantity = { $gt: 0 };
    }
    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter.$or = [{ name: regex }, { sku: regex }, { tags: regex }];
    }

    let nearbySellerMap: Map<
      string,
      {
        companyName: string;
        area?: string;
        city?: string;
        country?: string;
        distanceKm: number;
      }
    > | null = null;

    if (query.lat !== undefined && query.lng !== undefined) {
      const nearby = await this.sellersService.findNearbySellers(
        query.lat,
        query.lng,
        query.radiusKm ?? 40,
      );
      if (nearby.length === 0) {
        return {
          items: [],
          meta: {
            page,
            limit,
            total: 0,
            totalPages: 1,
          },
        };
      }
      nearbySellerMap = new Map(nearby.map((n) => [n.sellerId, n]));
      const nearbyVariants = nearby.flatMap((n) =>
        Types.ObjectId.isValid(n.sellerId)
          ? [new Types.ObjectId(n.sellerId), n.sellerId]
          : [n.sellerId],
      );
      if (filter.seller) {
        const requestedSeller = String(filter.seller);
        if (!nearbySellerMap.has(requestedSeller)) {
          return {
            items: [],
            meta: { page, limit, total: 0, totalPages: 1 },
          };
        }
      } else {
        filter.seller = { $in: nearbyVariants };
      }
    }

    const dbQuery = includeInternalSellerFields
      ? this.productModel
          .find(filter)
          .select(ADMIN_PRODUCT_SELECT)
          .populate('seller', 'companyName contactName phone email location')
      : nearbySellerMap
        ? this.productModel
            .find(filter)
            .select('-sellerSku -costPrice -internalNotes +seller +marginType +marginValue')
        : this.productModel.find(filter).select(PUBLIC_PRODUCT_PROJECTION);

    const [rawItems, total] = await Promise.all([
      dbQuery
        .populate('category', 'name slug sector')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.productModel.countDocuments(filter).exec(),
    ]);

    const items = !includeInternalSellerFields
      ? rawItems.map((doc) => {
          const raw = (
            typeof doc.toObject === 'function' ? doc.toObject() : doc
          ) as unknown as Record<string, unknown> & {
            seller?: Types.ObjectId | string | null;
          };
          const sellerIdStr = raw.seller ? raw.seller.toString() : '';
          const sellerInfo = nearbySellerMap?.get(sellerIdStr);
          const publicItem = toPublicPricedProduct(raw);
          return {
            ...publicItem,
            ...(sellerInfo
              ? {
                  sellerLocation: {
                    companyName: sellerInfo.companyName,
                    area: sellerInfo.area,
                    city: sellerInfo.city,
                    country: sellerInfo.country,
                    distanceKm: sellerInfo.distanceKm,
                  },
                }
              : {}),
          };
        })
      : rawItems;

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async findByIdPublic(id: string): Promise<ProductDocument> {
    const product = await this.productModel
      .findOne({ _id: id, isActive: true })
      .select(PUBLIC_PRODUCT_PROJECTION)
      .populate('category', 'name slug sector')
      .exec();
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return toPublicPricedProduct(product) as unknown as ProductDocument;
  }

  async findByIdAdmin(id: string): Promise<ProductDocument> {
    const product = await this.productModel
      .findById(id)
      .select(ADMIN_PRODUCT_SELECT)
      .populate('category', 'name slug sector')
      .populate('seller')
      .exec();
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return product;
  }

  async getPriceQuote(id: string, quantity: number) {
    const product = await this.findByIdPublic(id);
    validateOrderQuantity(
      quantity,
      product.moq,
      product.orderIncrement,
      product.name,
    );

    const pricing = calculateTieredPrice(
      quantity,
      product.basePrice,
      product.pricingTiers,
    );

    return {
      productId: product._id.toString(),
      sku: product.sku,
      name: product.name,
      unit: product.unit,
      moq: product.moq,
      orderIncrement: product.orderIncrement,
      stockAvailable: product.stockQuantity,
      inStock: product.stockQuantity >= quantity,
      ...pricing,
    };
  }

  async update(id: string, dto: UpdateProductDto): Promise<ProductDocument> {
    const existing = await this.productModel
      .findById(id)
      .select(ADMIN_PRODUCT_SELECT)
      .exec();
    if (!existing) {
      throw new NotFoundException('Product not found');
    }

    if (dto.seller) {
      await this.sellersService.findById(dto.seller);
    }

    const updatePayload: Record<string, unknown> = { ...dto };
    if (dto.seller) {
      updatePayload.seller = new Types.ObjectId(dto.seller);
    }
    if (dto.codAdvancePercent !== undefined) {
      updatePayload.codAdvancePercent = roundMoney(dto.codAdvancePercent);
    }

    if (dto.sector !== undefined || dto.category !== undefined) {
      const effectiveCategory = dto.category
        ? await this.categoriesService.findById(dto.category)
        : await this.categoriesService.findById(existing.category.toString());
      const requestedSector =
        dto.sector !== undefined
          ? dto.sector
          : dto.category !== undefined
            ? effectiveCategory.sector
            : existing.sector;
      updatePayload.sector = this.resolveProductSector(
        requestedSector,
        effectiveCategory.sector,
      );
    }

    if (dto.sku) {
      const normalizedSku = dto.sku.trim().toUpperCase();
      const conflict = await this.productModel
        .findOne({ sku: normalizedSku, _id: { $ne: id } })
        .exec();
      if (conflict) {
        throw new ConflictException(
          `Product SKU "${normalizedSku}" already exists`,
        );
      }
      updatePayload.sku = normalizedSku;
    }

    if (dto.slug) {
      const normalizedSlug = slugify(dto.slug);
      const conflict = await this.productModel
        .findOne({ slug: normalizedSlug, _id: { $ne: id } })
        .exec();
      if (conflict) {
        throw new ConflictException(
          `Product slug "${normalizedSlug}" already exists`,
        );
      }
      updatePayload.slug = normalizedSlug;
    }

    const effectiveMoq = dto.moq ?? existing.moq;
    const effectiveTiers = dto.pricingTiers ?? existing.pricingTiers;
    if (dto.moq !== undefined || dto.pricingTiers !== undefined) {
      updatePayload.pricingTiers = validateAndSortPricingTiers(
        effectiveMoq,
        effectiveTiers,
      );
    }

    if (dto.basePrice !== undefined) {
      updatePayload.basePrice = roundMoney(dto.basePrice);
    }
    if (dto.costPrice !== undefined) {
      updatePayload.costPrice = roundMoney(dto.costPrice);
    }

    await this.productModel
      .findByIdAndUpdate(
        id,
        { $set: updatePayload },
        { new: true, runValidators: true },
      )
      .exec();

    return this.findByIdAdmin(id);
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const deleted = await this.productModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new NotFoundException('Product not found');
    }
    const cartModel = this.productModel.db?.models?.Cart;
    if (cartModel) {
      await cartModel
        .updateMany({}, { $pull: { items: { product: deleted._id } } })
        .exec();
    }
    return { deleted: true, id };
  }

  private resolveProductSector(
    requestedSector?: Sector,
    categorySector?: Sector,
  ): Sector {
    if (requestedSector && categorySector && requestedSector !== categorySector) {
      throw new BadRequestException(
        `Product sector "${requestedSector}" does not match selected category sector "${categorySector}"`,
      );
    }
    const resolved = requestedSector ?? categorySector;
    if (!resolved) {
      throw new BadRequestException(
        'Product sector is required (provide sector or select a category with a sector)',
      );
    }
    return resolved;
  }
}
