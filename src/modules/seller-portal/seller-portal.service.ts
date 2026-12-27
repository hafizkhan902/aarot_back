import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { BuyerStatus } from '../../common/enums/buyer-status.enum';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { Role } from '../../common/enums/role.enum';
import { Order, OrderDocument } from '../orders/schemas/order.schema';
import { roundMoney } from '../products/helpers/pricing.helper';
import { ProductsService } from '../products/products.service';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { Seller, SellerDocument } from '../sellers/schemas/seller.schema';
import { SellersService } from '../sellers/sellers.service';
import { User, UserDocument } from '../users/schemas/user.schema';
import { CreateSellerAccountDto } from './dto/create-seller-account.dto';
import { SellerProductQueryDto } from './dto/seller-product-query.dto';
import { SellerUpdateProductDto } from './dto/seller-update-product.dto';
import { UpdateSellerPermissionsDto } from './dto/update-seller-permissions.dto';

const SELLER_PRODUCT_SELECT = '+seller +sellerSku +costPrice';

@Injectable()
export class SellerPortalService {
  constructor(
    @InjectModel(Seller.name)
    private readonly sellerModel: Model<SellerDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(Order.name)
    private readonly orderModel: Model<OrderDocument>,
    private readonly sellersService: SellersService,
    private readonly productsService: ProductsService,
  ) {}

  async getSellerInsights(sellerId: string, includeInternalNotes = true) {
    const seller = await this.sellersService.findById(sellerId);
    const sellerObjectId = new Types.ObjectId(sellerId);

    const productSelect = includeInternalNotes
      ? '+seller +sellerSku +costPrice +internalNotes'
      : SELLER_PRODUCT_SELECT;

    const products = await this.productModel
      .find(this.buildSellerProductMatch(sellerId))
      .select(productSelect)
      .populate('category', 'name slug sector')
      .sort({ createdAt: -1 })
      .exec();

    const sellerProductIds = products.map((p) => p._id);
    const sellerProductIdSet = new Set(
      sellerProductIds.map((id) => id.toString()),
    );
    const orderMatch = this.buildSellerOrderMatch(sellerId, sellerProductIds);
    const itemMatch = this.buildSellerUnwoundItemMatch(
      sellerId,
      sellerProductIds,
    );

    const [orderAgg, recentOrdersRaw] = await Promise.all([
      this.orderModel
        .aggregate<{
          _id?: string | null;
          orderIds?: Types.ObjectId[];
          totalUnitsSold?: number;
          totalRevenue?: number;
          unitsOrdered?: number;
          orderRevenue?: number;
        }>([
          {
            $match: {
              ...orderMatch,
              status: { $ne: OrderStatus.CANCELLED },
            },
          },
          { $unwind: '$items' },
          { $match: itemMatch },
          {
            $group: {
              _id: { $toString: '$items.product' },
              orderIds: { $addToSet: '$_id' },
              unitsOrdered: { $sum: '$items.quantity' },
              orderRevenue: {
                $sum: { $ifNull: ['$items.sellerLineTotal', '$items.lineTotal'] },
              },
            },
          },
        ])
        ?.exec() ?? Promise.resolve([]),
      this.orderModel
        .find(orderMatch)
        .select(
          '+items.seller +items.costPrice +items.sellerBaseUnitPrice +items.sellerAppliedUnitPrice +items.sellerLineTotal',
        )
        .populate('buyer', 'fullName email companyName phone')
        .sort({ createdAt: -1 })
        .limit(50)
        .exec(),
    ]);

    const productOrderStats = new Map<
      string,
      { orderCount: number; unitsOrdered: number; orderRevenue: number }
    >();
    const allOrderIdSet = new Set<string>();
    let totalUnitsSold = 0;
    let totalRevenue = 0;

    for (const row of orderAgg ?? []) {
      const rowOrderIds = row.orderIds ?? [];
      for (const oid of rowOrderIds) {
        allOrderIdSet.add(oid.toString());
      }
      const rowUnits = row.unitsOrdered ?? row.totalUnitsSold ?? 0;
      const rowRev = row.orderRevenue ?? row.totalRevenue ?? 0;
      totalUnitsSold += rowUnits;
      totalRevenue += rowRev;

      if (row._id) {
        productOrderStats.set(row._id.toString(), {
          orderCount: rowOrderIds.length,
          unitsOrdered: rowUnits,
          orderRevenue: roundMoney(rowRev),
        });
      }
    }

    const recentOrders = recentOrdersRaw.map((order) =>
      this.formatOrderForSeller(order, sellerId, sellerProductIdSet),
    );
    const enrichedProducts = products.map((product) =>
      this.attachProductOrderStats(product, productOrderStats),
    );

    const sellerObj = seller.toObject() as unknown as Record<string, unknown>;
    const account = sellerObj.account ?? null;

    return {
      seller,
      account,
      user: account,
      canEditProducts: Boolean(seller.canEditProducts),
      productCount: enrichedProducts.length,
      activeProductCount: enrichedProducts.filter((p) => p.isActive).length,
      totalOrders: allOrderIdSet.size,
      totalUnitsSold,
      totalRevenue: roundMoney(totalRevenue),
      products: enrichedProducts,
      recentOrders,
    };
  }

  async getSellerProductsAdmin(
    sellerId: string,
    query: SellerProductQueryDto,
  ) {
    await this.sellersService.findById(sellerId);
    return this.queryProductsBySellerId(sellerId, query, true);
  }

  async assignProductsToSeller(sellerId: string, productIds: string[]) {
    await this.sellersService.findById(sellerId);
    const sellerObjectId = new Types.ObjectId(sellerId);
    const objectIds = productIds.map((id) => new Types.ObjectId(id));

    const result = await this.productModel
      .updateMany(
        { _id: { $in: objectIds } },
        { $set: { seller: sellerObjectId } },
      )
      .exec();

    const products = await this.productModel
      .find(this.buildSellerProductMatch(sellerId))
      .select('+seller +sellerSku +costPrice +internalNotes')
      .populate('category', 'name slug sector')
      .sort({ createdAt: -1 })
      .exec();

    return {
      sellerId,
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
      productCount: products.length,
      products,
    };
  }

  async unassignProductFromSeller(sellerId: string, productId: string) {
    await this.sellersService.findById(sellerId);
    const updated = await this.productModel
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(productId),
          ...this.buildSellerProductMatch(sellerId),
        },
        { $unset: { seller: '' } },
        { new: true },
      )
      .exec();

    if (!updated) {
      throw new NotFoundException('Assigned product not found for this seller');
    }
    return { unassigned: true, sellerId, productId };
  }

  async createSellerAccount(sellerId: string, dto: CreateSellerAccountDto) {
    const seller = await this.sellerModel.findById(sellerId).exec();
    if (!seller) {
      throw new NotFoundException('Seller not found');
    }

    if (seller.account) {
      const existingAccount = await this.userModel
        .findById(seller.account)
        .exec();
      if (existingAccount) {
        throw new ConflictException(
          'This seller already has a dedicated user account',
        );
      }
    }

    const normalizedEmail = dto.email.toLowerCase().trim();
    const emailConflict = await this.userModel
      .findOne({ email: normalizedEmail })
      .exec();
    if (emailConflict) {
      throw new ConflictException('A user with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const canEditProducts =
      dto.canEditProducts ?? Boolean(seller.canEditProducts);

    const createdUser = await this.userModel.create({
      email: normalizedEmail,
      password: hashedPassword,
      fullName: dto.fullName ?? seller.contactName,
      companyName: seller.companyName,
      taxId: seller.taxId,
      phone: seller.phone,
      shippingAddress: seller.address,
      role: Role.SELLER,
      buyerStatus: BuyerStatus.APPROVED,
      sellerId: seller._id,
      canEditProducts,
      mustChangePassword: true,
    });

    seller.account = createdUser._id;
    seller.canEditProducts = canEditProducts;
    await seller.save();

    return this.sellersService.findById(sellerId);
  }

  async updateSellerPermissions(
    sellerId: string,
    dto: UpdateSellerPermissionsDto,
  ) {
    const updatedSeller = await this.sellerModel
      .findByIdAndUpdate(
        sellerId,
        { $set: { canEditProducts: dto.canEditProducts } },
        { new: true, runValidators: true },
      )
      .exec();

    if (!updatedSeller) {
      throw new NotFoundException('Seller not found');
    }

    await this.userModel
      .updateMany(
        { sellerId: updatedSeller._id, role: Role.SELLER },
        { $set: { canEditProducts: dto.canEditProducts } },
      )
      .exec();

    return this.sellersService.findById(sellerId);
  }

  // --- Seller Portal Endpoints (role === 'seller') ---

  async getMyInsights(user: AuthenticatedUser) {
    const sellerId = await this.resolveSellerIdForUser(user);
    return this.getSellerInsights(sellerId, false);
  }

  async findMyProducts(user: AuthenticatedUser, query: SellerProductQueryDto) {
    const sellerId = await this.resolveSellerIdForUser(user);
    return this.queryProductsBySellerId(sellerId, query, false);
  }

  async findMyProductById(user: AuthenticatedUser, productId: string) {
    const sellerId = await this.resolveSellerIdForUser(user);
    const [product, statsMap] = await Promise.all([
      this.productModel
        .findOne({
          $and: [
            { _id: new Types.ObjectId(productId) },
            this.buildSellerProductMatch(sellerId),
          ],
        })
        .select(SELLER_PRODUCT_SELECT)
        .populate('category', 'name slug sector')
        .exec(),
      this.getSellerProductStatsMap(sellerId),
    ]);

    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return this.attachProductOrderStats(product, statsMap);
  }

  async updateMyProduct(
    user: AuthenticatedUser,
    productId: string,
    dto: SellerUpdateProductDto,
  ) {
    const sellerId = await this.resolveSellerIdForUser(user);
    const seller = await this.sellersService.findById(sellerId);

    if (!seller.canEditProducts) {
      throw new ForbiddenException(
        'You do not have permission to edit products. Contact admin.',
      );
    }

    const existing = await this.productModel
      .findById(productId)
      .select('+seller')
      .exec();

    if (!existing) {
      throw new NotFoundException('Product not found');
    }

    if (existing.seller?.toString() !== sellerId) {
      throw new ForbiddenException(
        'You can only edit products assigned to your seller profile',
      );
    }

    await this.productsService.update(productId, dto);
    return this.findMyProductById(user, productId);
  }

  async findMyOrders(
    user: AuthenticatedUser,
    query: PaginationQueryDto & { status?: OrderStatus },
  ) {
    const sellerId = await this.resolveSellerIdForUser(user);
    const sellerProductIds = await this.getSellerProductIdList(sellerId);
    const sellerProductIdSet = new Set(
      sellerProductIds.map((id) => id.toString()),
    );
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const conditions: Record<string, unknown>[] = [
      this.buildSellerOrderMatch(sellerId, sellerProductIds),
    ];

    if (query.status) {
      conditions.push({ status: query.status });
    }
    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      conditions.push({ $or: [{ orderNumber: regex }, { poNumber: regex }] });
    }

    const filter =
      conditions.length === 1 ? conditions[0] : { $and: conditions };

    const [orders, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .select('+items.seller +items.costPrice')
        .populate('buyer', 'fullName email companyName phone')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.orderModel.countDocuments(filter).exec(),
    ]);

    return {
      items: orders.map((order) =>
        this.formatOrderForSeller(order, sellerId, sellerProductIdSet),
      ),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  private async queryProductsBySellerId(
    sellerId: string,
    query: SellerProductQueryDto,
    includeInternalNotes: boolean,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const conditions: Record<string, unknown>[] = [
      this.buildSellerProductMatch(sellerId),
    ];

    if (query.isActive !== undefined) {
      conditions.push({ isActive: query.isActive });
    }
    if (query.sector) {
      conditions.push({ sector: query.sector });
    }
    if (query.category) {
      conditions.push({ category: query.category });
    }
    if (query.maxMoq !== undefined) {
      conditions.push({ moq: { $lte: query.maxMoq } });
    }
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      const priceFilter: Record<string, number> = {};
      if (query.minPrice !== undefined) priceFilter.$gte = query.minPrice;
      if (query.maxPrice !== undefined) priceFilter.$lte = query.maxPrice;
      conditions.push({ basePrice: priceFilter });
    }
    if (query.inStockOnly) {
      conditions.push({ stockQuantity: { $gt: 0 } });
    }
    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      conditions.push({ $or: [{ name: regex }, { sku: regex }, { tags: regex }] });
    }

    const filter = conditions.length === 1 ? conditions[0] : { $and: conditions };
    const productSelect = includeInternalNotes
      ? '+seller +sellerSku +costPrice +internalNotes'
      : SELLER_PRODUCT_SELECT;

    const [items, total, statsMap] = await Promise.all([
      this.productModel
        .find(filter)
        .select(productSelect)
        .populate('category', 'name slug sector')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.productModel.countDocuments(filter).exec(),
      this.getSellerProductStatsMap(sellerId),
    ]);

    return {
      items: items.map((item) => this.attachProductOrderStats(item, statsMap)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  private buildSellerProductMatch(sellerId: string): Record<string, unknown> {
    const sellerObjectId = new Types.ObjectId(sellerId);
    return {
      $or: [
        { seller: sellerObjectId },
        { $expr: { $eq: [{ $toString: '$seller' }, sellerId] } },
      ],
    };
  }

  private async resolveSellerIdForUser(
    user: AuthenticatedUser,
  ): Promise<string> {
    const userDoc = await this.userModel.findById(user.userId).exec();
    if (!userDoc || userDoc.role !== Role.SELLER) {
      throw new ForbiddenException(
        'No active seller profile linked to this account',
      );
    }

    if (userDoc.mustChangePassword) {
      throw new ForbiddenException(
        'Password change required before operating your seller account',
      );
    }

    if (userDoc.sellerId) {
      return userDoc.sellerId.toString();
    }

    const sellerByAccount = await this.sellerModel
      .findOne({ account: userDoc._id })
      .exec();
    if (!sellerByAccount) {
      throw new ForbiddenException(
        'No active seller profile linked to this account',
      );
    }

    userDoc.sellerId = sellerByAccount._id;
    await userDoc.save();
    return sellerByAccount._id.toString();
  }

  private async getSellerProductIdList(
    sellerId: string,
  ): Promise<Array<Types.ObjectId | string>> {
    const docs =
      (await this.productModel
        .find(this.buildSellerProductMatch(sellerId))
        ?.select?.('_id')
        ?.exec?.()) ?? [];
    return docs.map((d) => d._id);
  }

  private buildSellerOrderMatch(
    sellerId: string,
    sellerProductIds: Array<Types.ObjectId | string>,
  ): Record<string, unknown> {
    const sellerObjectId = new Types.ObjectId(sellerId);
    const productVariants = sellerProductIds.flatMap((id) =>
      typeof id === 'string' && Types.ObjectId.isValid(id)
        ? [new Types.ObjectId(id), id]
        : [id, id.toString()],
    );

    if (productVariants.length === 0) {
      return { 'items.seller': { $in: [sellerObjectId, sellerId] } };
    }

    return {
      $or: [
        { 'items.seller': { $in: [sellerObjectId, sellerId] } },
        {
          items: {
            $elemMatch: {
              $and: [
                { $or: [{ seller: { $exists: false } }, { seller: null }] },
                { product: { $in: productVariants } },
              ],
            },
          },
        },
      ],
    };
  }

  private buildSellerUnwoundItemMatch(
    sellerId: string,
    sellerProductIds: Array<Types.ObjectId | string>,
  ): Record<string, unknown> {
    const sellerObjectId = new Types.ObjectId(sellerId);
    const productVariants = sellerProductIds.flatMap((id) =>
      typeof id === 'string' && Types.ObjectId.isValid(id)
        ? [new Types.ObjectId(id), id]
        : [id, id.toString()],
    );

    if (productVariants.length === 0) {
      return { 'items.seller': { $in: [sellerObjectId, sellerId] } };
    }

    return {
      $or: [
        { 'items.seller': { $in: [sellerObjectId, sellerId] } },
        {
          $and: [
            {
              $or: [
                { 'items.seller': { $exists: false } },
                { 'items.seller': null },
              ],
            },
            { 'items.product': { $in: productVariants } },
          ],
        },
      ],
    };
  }

  private async getSellerProductStatsMap(sellerId: string): Promise<
    Map<
      string,
      { orderCount: number; unitsOrdered: number; orderRevenue: number }
    >
  > {
    const sellerProductIds = await this.getSellerProductIdList(sellerId);
    const orderMatch = this.buildSellerOrderMatch(sellerId, sellerProductIds);
    const itemMatch = this.buildSellerUnwoundItemMatch(
      sellerId,
      sellerProductIds,
    );

    const rows =
      (await this.orderModel
        .aggregate<{
          _id: string;
          orderIds: Types.ObjectId[];
          unitsOrdered: number;
          orderRevenue: number;
        }>([
          {
            $match: {
              ...orderMatch,
              status: { $ne: OrderStatus.CANCELLED },
            },
          },
          { $unwind: '$items' },
          { $match: itemMatch },
          {
            $group: {
              _id: { $toString: '$items.product' },
              orderIds: { $addToSet: '$_id' },
              unitsOrdered: { $sum: '$items.quantity' },
              orderRevenue: {
                $sum: { $ifNull: ['$items.sellerLineTotal', '$items.lineTotal'] },
              },
            },
          },
        ])
        ?.exec()) ?? [];

    const statsMap = new Map<
      string,
      { orderCount: number; unitsOrdered: number; orderRevenue: number }
    >();
    for (const row of rows) {
      if (!row._id) continue;
      statsMap.set(row._id, {
        orderCount: row.orderIds?.length ?? 0,
        unitsOrdered: row.unitsOrdered ?? 0,
        orderRevenue: roundMoney(row.orderRevenue ?? 0),
      });
    }
    return statsMap;
  }

  private attachProductOrderStats(
    product: ProductDocument,
    statsMap: Map<
      string,
      { orderCount: number; unitsOrdered: number; orderRevenue: number }
    >,
  ): Product & {
    _id: Types.ObjectId | string;
    orderCount: number;
    unitsOrdered: number;
    orderRevenue: number;
  } {
    const raw = (
      typeof product.toObject === 'function' ? product.toObject() : product
    ) as Product & { _id: Types.ObjectId | string };
    const stats = statsMap.get(raw._id.toString()) ?? {
      orderCount: 0,
      unitsOrdered: 0,
      orderRevenue: 0,
    };
    return {
      ...raw,
      orderCount: stats.orderCount,
      unitsOrdered: stats.unitsOrdered,
      orderRevenue: stats.orderRevenue,
    };
  }

  private formatOrderForSeller(
    order: OrderDocument,
    sellerId: string,
    sellerProductIdSet: Set<string> = new Set(),
  ) {
    const raw = order.toObject() as unknown as Record<string, unknown> & {
      items: Array<{
        product?: Types.ObjectId | string;
        seller?: Types.ObjectId | string | null;
        quantity: number;
        lineTotal: number;
      }>;
    };

    const sellerItems = (raw.items ?? [])
      .filter((item) => {
        if (item.seller) {
          return item.seller.toString() === sellerId;
        }
        return sellerProductIdSet.has(item.product?.toString() ?? '');
      })
      .map((item) => {
        const itemRecord = item as unknown as Record<string, unknown>;
        const sellerBase =
          typeof itemRecord.sellerBaseUnitPrice === 'number'
            ? itemRecord.sellerBaseUnitPrice
            : itemRecord.baseUnitPrice;
        const sellerApplied =
          typeof itemRecord.sellerAppliedUnitPrice === 'number'
            ? itemRecord.sellerAppliedUnitPrice
            : itemRecord.appliedUnitPrice;
        const sellerLine =
          typeof itemRecord.sellerLineTotal === 'number'
            ? itemRecord.sellerLineTotal
            : item.lineTotal;
        const cleanItem = { ...itemRecord };
        delete cleanItem.sellerBaseUnitPrice;
        delete cleanItem.sellerAppliedUnitPrice;
        delete cleanItem.sellerLineTotal;
        return {
          ...cleanItem,
          quantity: item.quantity,
          baseUnitPrice: sellerBase,
          appliedUnitPrice: sellerApplied,
          lineTotal: sellerLine,
        };
      });

    const sellerUnits = sellerItems.reduce(
      (sum, item) => sum + Number(item.quantity ?? 0),
      0,
    );
    const sellerSubtotal = roundMoney(
      sellerItems.reduce((sum, item) => sum + Number(item.lineTotal ?? 0), 0),
    );

    return {
      _id: raw._id,
      orderNumber: raw.orderNumber,
      buyer: raw.buyer,
      status: raw.status,
      isExpress: Boolean(raw.isExpress),
      shippingAddress: raw.shippingAddress,
      paymentMethod: raw.paymentMethod,
      paymentSenderNumber: raw.paymentSenderNumber,
      paymentTransactionId: raw.paymentTransactionId,
      advanceAmount: raw.advanceAmount,
      codDueAmount: raw.codDueAmount,
      poNumber: raw.poNumber,
      notes: raw.notes,
      items: sellerItems,
      sellerUnits,
      sellerSubtotal,
      expressFee: raw.expressFee ?? 0,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    };
  }
}
