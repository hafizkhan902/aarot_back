import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  applyAdminMargin,
  applyMarginToPricingTiers,
  calculateTieredPrice,
  roundMoney,
  validateOrderQuantity,
} from '../products/helpers/pricing.helper';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { Cart, CartDocument } from './schemas/cart.schema';

@Injectable()
export class CartService {
  constructor(
    @InjectModel(Cart.name) private readonly cartModel: Model<CartDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
  ) {}

  async getCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    return this.formatCartResponse(cart);
  }

  async addItem(userId: string, dto: AddCartItemDto) {
    const product = await this.findActiveProduct(dto.productId);
    const cart = await this.getOrCreateCart(userId);

    const existingItem = cart.items.find(
      (item) => item.product.toString() === dto.productId,
    );
    const nextQuantity = (existingItem?.quantity ?? 0) + dto.quantity;

    this.ensureQuantityAndStock(product, nextQuantity);

    if (existingItem) {
      existingItem.quantity = nextQuantity;
      if (dto.isExpress) {
        existingItem.isExpress = true;
      }
    } else {
      cart.items.push({
        product: new Types.ObjectId(dto.productId),
        quantity: nextQuantity,
        isExpress: Boolean(dto.isExpress),
      });
    }

    await cart.save();
    return this.formatCartResponse(cart);
  }

  async updateItemQuantity(
    userId: string,
    productId: string,
    dto: UpdateCartItemDto,
  ) {
    const product = await this.findActiveProduct(productId);
    const cart = await this.getOrCreateCart(userId);

    const existingItem = cart.items.find(
      (item) => item.product.toString() === productId,
    );
    if (!existingItem) {
      throw new NotFoundException('Item not found in cart');
    }

    this.ensureQuantityAndStock(product, dto.quantity);
    existingItem.quantity = dto.quantity;

    await cart.save();
    return this.formatCartResponse(cart);
  }

  async removeItem(userId: string, productId: string) {
    const cart = await this.getOrCreateCart(userId);
    const beforeCount = cart.items.length;
    cart.items = cart.items.filter(
      (item) => item.product.toString() !== productId,
    );

    if (cart.items.length === beforeCount) {
      throw new NotFoundException('Item not found in cart');
    }

    await cart.save();
    return this.formatCartResponse(cart);
  }

  async clearCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    cart.items = [];
    await cart.save();
    return this.formatCartResponse(cart);
  }

  private async getOrCreateCart(userId: string): Promise<CartDocument> {
    const userObjectId = new Types.ObjectId(userId);
    try {
      return await this.cartModel
        .findOneAndUpdate(
          { user: userObjectId },
          { $setOnInsert: { user: userObjectId, items: [] } },
          { new: true, upsert: true },
        )
        .exec();
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: number }).code === 11000
      ) {
        const existing = await this.cartModel
          .findOne({ user: userObjectId })
          .exec();
        if (existing) {
          return existing;
        }
      }
      throw err;
    }
  }

  private async findActiveProduct(productId: string): Promise<ProductDocument> {
    const product = await this.productModel
      .findOne({ _id: productId, isActive: true })
      .select('-seller -sellerSku -costPrice -internalNotes')
      .exec();
    if (!product) {
      throw new NotFoundException('Product not found or inactive');
    }
    return product;
  }

  private ensureQuantityAndStock(product: ProductDocument, quantity: number) {
    validateOrderQuantity(
      quantity,
      product.moq,
      product.orderIncrement,
      product.name,
    );
    if (product.stockQuantity < quantity) {
      throw new BadRequestException(
        `${product.name}: requested ${quantity} exceeds available stock (${product.stockQuantity})`,
      );
    }
  }

  private async formatCartResponse(cart: CartDocument) {
    const productIds = cart.items.map((item) => item.product);
    const products = await this.productModel
      .find({ _id: { $in: productIds } })
      .select('-seller -sellerSku -costPrice -internalNotes +marginType +marginValue')
      .exec();

    const productMap = new Map(
      products.map((product) => [product._id.toString(), product]),
    );

    let subtotal = 0;
    let totalSavings = 0;
    let totalQuantity = 0;
    let codAdvanceTotal = 0;
    let hasValidationIssues = false;

    const formattedItems = cart.items
      .map((item) => {
        const product = productMap.get(item.product.toString());
        if (!product) {
          return null;
        }

        const sellingBasePrice = applyAdminMargin(
          product.basePrice,
          product.marginType,
          product.marginValue,
        );
        const sellingTiers = applyMarginToPricingTiers(
          product.pricingTiers,
          product.marginType,
          product.marginValue,
        );

        const pricing = calculateTieredPrice(
          item.quantity,
          sellingBasePrice,
          sellingTiers,
        );

        const moqValid =
          item.quantity >= product.moq &&
          (product.orderIncrement <= 1 ||
            (item.quantity - product.moq) % product.orderIncrement === 0);
        const stockSufficient =
          product.isActive && product.stockQuantity >= item.quantity;

        if (!moqValid || !stockSufficient) {
          hasValidationIssues = true;
        }

        const codAdvancePercent = product.codAdvancePercent ?? 0;
        const codAdvanceAmount =
          codAdvancePercent > 0
            ? roundMoney(pricing.lineTotal * (codAdvancePercent / 100))
            : 0;

        subtotal = roundMoney(subtotal + pricing.lineTotal);
        totalSavings = roundMoney(totalSavings + pricing.totalSavings);
        totalQuantity += item.quantity;
        codAdvanceTotal = roundMoney(codAdvanceTotal + codAdvanceAmount);

        return {
          product: {
            _id: product._id,
            sku: product.sku,
            name: product.name,
            slug: product.slug,
            unit: product.unit,
            packSize: product.packSize,
            moq: product.moq,
            orderIncrement: product.orderIncrement,
            basePrice: sellingBasePrice,
            codAdvancePercent,
            pricingTiers: sellingTiers,
            stockQuantity: product.stockQuantity,
            images: product.images,
            isActive: product.isActive,
          },
          quantity: item.quantity,
          isExpress: Boolean(item.isExpress),
          unitPrice: pricing.unitPrice,
          baseUnitPrice: pricing.baseUnitPrice,
          lineTotal: pricing.lineTotal,
          savingsPerUnit: pricing.savingsPerUnit,
          totalSavings: pricing.totalSavings,
          codAdvancePercent,
          codAdvanceAmount,
          appliedTier: pricing.appliedTier,
          moqValid,
          stockSufficient,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    return {
      _id: cart._id,
      user: cart.user,
      items: formattedItems,
      summary: {
        itemCount: formattedItems.length,
        totalQuantity,
        subtotal,
        totalSavings,
        codAdvanceTotal,
        hasExpressItems: formattedItems.some((entry) => entry.isExpress),
        canCheckout: formattedItems.length > 0 && !hasValidationIssues,
      },
    };
  }
}
