import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'crypto';
import { Model, Types } from 'mongoose';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { BuyerStatus } from '../../common/enums/buyer-status.enum';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';
import { Cart, CartDocument } from '../cart/schemas/cart.schema';
import {
  applyAdminMargin,
  applyMarginToPricingTiers,
  calculateTieredPrice,
  roundMoney,
  validateOrderQuantity,
} from '../products/helpers/pricing.helper';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { SiteSettingsService } from '../site-settings/site-settings.service';
import { User, UserDocument } from '../users/schemas/user.schema';
import { AdminUpdateOrderDto } from './dto/admin-update-order.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import { Order, OrderDocument, OrderItem } from './schemas/order.schema';

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(Cart.name) private readonly cartModel: Model<CartDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @Optional() private readonly siteSettingsService?: SiteSettingsService,
  ) {}

  async createOrder(userId: string, dto: CreateOrderDto) {
    const buyer = await this.userModel.findById(userId).exec();
    if (!buyer) {
      throw new NotFoundException('Buyer account not found');
    }
    if (buyer.buyerStatus !== BuyerStatus.APPROVED) {
      throw new ForbiddenException(
        `Buyer account status (${buyer.buyerStatus}) is not permitted to place orders`,
      );
    }

    const shippingAddress = dto.shippingAddress ?? buyer.shippingAddress;
    if (!shippingAddress) {
      throw new BadRequestException(
        'A shippingAddress is required (either in checkout payload or on your user profile)',
      );
    }

    const paymentMethod = dto.paymentMethod ?? PaymentMethod.CASH_ON_DELIVERY;
    const isMfsPayment =
      paymentMethod === PaymentMethod.BKASH ||
      paymentMethod === PaymentMethod.NAGAD;
    const rawSenderNumber = dto.paymentSenderNumber?.trim() || undefined;
    const rawTransactionId = dto.paymentTransactionId?.trim() || undefined;

    if (isMfsPayment) {
      if (!rawSenderNumber) {
        throw new BadRequestException(
          `Sender number is required when paying via ${paymentMethod}`,
        );
      }
      if (!rawTransactionId) {
        throw new BadRequestException(
          `Transaction ID (TrxID) is required when paying via ${paymentMethod}`,
        );
      }
    }

    const userObjectId = new Types.ObjectId(userId);
    const userMatch = { $in: [userObjectId, userId] };

    let useCartCheckout = false;
    let rawItems: { productId: string; quantity: number; isExpress: boolean }[] =
      [];

    if (dto.items && dto.items.length > 0) {
      rawItems = this.mergeDuplicateItems(dto.items);
    } else {
      useCartCheckout = true;
      const cart = await this.cartModel.findOne({ user: userMatch }).exec();
      if (!cart || cart.items.length === 0) {
        throw new BadRequestException('Your wholesale cart is empty');
      }
      rawItems = this.mergeDuplicateItems(
        cart.items.map((item) => ({
          productId: item.product.toString(),
          quantity: item.quantity,
          isExpress: Boolean(item.isExpress),
        })),
      );
    }

    const productIds = rawItems.map((i) => i.productId);
    const products = await this.productModel
      .find({ _id: { $in: productIds } })
      .select('+seller +costPrice +marginType +marginValue')
      .exec();
    const productMap = new Map(products.map((p) => [p._id.toString(), p]));

    const orderItems: OrderItem[] = [];
    let subtotal = 0;
    let totalSavings = 0;
    let totalCodAdvance = 0;

    for (const item of rawItems) {
      const product = productMap.get(item.productId);
      if (!product || !product.isActive) {
        throw new BadRequestException(
          `Product ${item.productId} is unavailable or inactive`,
        );
      }

      validateOrderQuantity(
        item.quantity,
        product.moq,
        product.orderIncrement,
        product.name,
      );

      if (product.stockQuantity < item.quantity) {
        throw new BadRequestException(
          `${product.name}: requested ${item.quantity}, but only ${product.stockQuantity} in stock`,
        );
      }

      const sellerPricing = calculateTieredPrice(
        item.quantity,
        product.basePrice,
        product.pricingTiers,
      );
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

      const codAdvancePercent = product.codAdvancePercent ?? 0;
      const codAdvanceAmount =
        codAdvancePercent > 0
          ? roundMoney(pricing.lineTotal * (codAdvancePercent / 100))
          : 0;

      subtotal = roundMoney(subtotal + pricing.lineTotal);
      totalSavings = roundMoney(totalSavings + pricing.totalSavings);
      totalCodAdvance = roundMoney(totalCodAdvance + codAdvanceAmount);

      orderItems.push({
        product: product._id,
        sku: product.sku,
        name: product.name,
        unit: product.unit,
        packSize: product.packSize,
        moq: product.moq,
        quantity: item.quantity,
        isExpress: Boolean(dto.isExpress || item.isExpress),
        baseUnitPrice: pricing.baseUnitPrice,
        appliedUnitPrice: pricing.unitPrice,
        lineTotal: pricing.lineTotal,
        savings: pricing.totalSavings,
        codAdvancePercent,
        codAdvanceAmount,
        appliedTier: pricing.appliedTier,
        seller: product.seller,
        costPrice: product.costPrice,
        sellerBaseUnitPrice: sellerPricing.baseUnitPrice,
        sellerAppliedUnitPrice: sellerPricing.unitPrice,
        sellerLineTotal: sellerPricing.lineTotal,
      });
    }

    const requiresCodAdvance =
      paymentMethod === PaymentMethod.CASH_ON_DELIVERY && totalCodAdvance > 0;

    if (requiresCodAdvance) {
      if (!rawSenderNumber) {
        throw new BadRequestException(
          'bKash sender number is required for COD advance payment',
        );
      }
      if (!rawTransactionId) {
        throw new BadRequestException(
          'bKash Transaction ID (TrxID) is required for COD advance payment',
        );
      }
    }

    const paymentSenderNumber =
      isMfsPayment || requiresCodAdvance ? rawSenderNumber : undefined;
    const paymentTransactionId =
      isMfsPayment || requiresCodAdvance ? rawTransactionId : undefined;

    // Atomically reserve stock with rollback compensation on partial failure
    const reserved: { productId: string; quantity: number }[] = [];
    let created: OrderDocument;
    try {
      for (const item of orderItems) {
        const updated = await this.productModel
          .findOneAndUpdate(
            {
              _id: item.product,
              isActive: true,
              stockQuantity: { $gte: item.quantity },
            },
            { $inc: { stockQuantity: -item.quantity } },
            { new: true },
          )
          .exec();

        if (!updated) {
          throw new BadRequestException(
            `Insufficient stock for "${item.name}" during checkout`,
          );
        }
        reserved.push({
          productId: item.product.toString(),
          quantity: item.quantity,
        });
      }

      const orderIsExpress = Boolean(
        dto.isExpress || orderItems.some((item) => item.isExpress),
      );

      let expressFee = 0;
      if (orderIsExpress && this.siteSettingsService) {
        const settings = await this.siteSettingsService.getSettings();
        expressFee = roundMoney(settings?.expressDeliveryFee ?? 0);
      }

      const shippingFee = 0;
      const totalAmount = roundMoney(subtotal + shippingFee + expressFee);
      const advanceAmount =
        paymentMethod === PaymentMethod.CASH_ON_DELIVERY
          ? totalCodAdvance
          : 0;
      const codDueAmount =
        paymentMethod === PaymentMethod.CASH_ON_DELIVERY
          ? roundMoney(Math.max(0, totalAmount - advanceAmount))
          : 0;

      created = await this.orderModel.create({
        orderNumber: this.generateOrderNumber(),
        buyer: userObjectId,
        items: orderItems,
        subtotal,
        totalSavings,
        shippingFee,
        expressFee,
        totalAmount,
        advanceAmount,
        codDueAmount,
        isExpress: orderIsExpress,
        status: OrderStatus.PENDING,
        shippingAddress,
        paymentMethod,
        ...(paymentSenderNumber ? { paymentSenderNumber } : {}),
        ...(paymentTransactionId ? { paymentTransactionId } : {}),
        poNumber: dto.poNumber,
        notes: dto.notes,
      });
    } catch (err) {
      await Promise.all(
        reserved.map((r) =>
          this.productModel
            .updateOne(
              { _id: r.productId },
              { $inc: { stockQuantity: r.quantity } },
            )
            .exec(),
        ),
      );
      throw err;
    }

    if (useCartCheckout) {
      await this.cartModel
        .updateOne({ user: userMatch }, { $set: { items: [] } })
        .exec();
    }

    return this.findOneForBuyer(created._id.toString(), userId);
  }

  async findMyOrders(userId: string, query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const userObjectId = new Types.ObjectId(userId);
    const filter: Record<string, unknown> = {
      buyer: { $in: [userObjectId, userId] },
    };

    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter.$or = [
        { orderNumber: regex },
        { poNumber: regex },
        { paymentTransactionId: regex },
        { paymentSenderNumber: regex },
      ];
    }

    const [items, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .select('-items.seller -items.costPrice')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.orderModel.countDocuments(filter).exec(),
    ]);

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

  async findOneForBuyer(orderId: string, userId: string): Promise<OrderDocument> {
    if (!Types.ObjectId.isValid(orderId)) {
      throw new NotFoundException('Order not found');
    }
    const orderObjectId = new Types.ObjectId(orderId);
    const userObjectId = new Types.ObjectId(userId);
    const order = await this.orderModel
      .findOne({
        _id: { $in: [orderObjectId, orderId] },
        buyer: { $in: [userObjectId, userId] },
      })
      .select('-items.seller -items.costPrice')
      .exec();
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    return order;
  }

  async cancelMyOrder(orderId: string, userId: string): Promise<OrderDocument> {
    if (!Types.ObjectId.isValid(orderId)) {
      throw new NotFoundException('Order not found');
    }
    const orderObjectId = new Types.ObjectId(orderId);
    const userObjectId = new Types.ObjectId(userId);
    const order = await this.orderModel
      .findOne({
        _id: { $in: [orderObjectId, orderId] },
        buyer: { $in: [userObjectId, userId] },
      })
      .exec();
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    if (order.status !== OrderStatus.PENDING) {
      throw new BadRequestException(
        `Only PENDING orders can be cancelled by the buyer (current status: ${order.status})`,
      );
    }

    await this.restoreOrderStock(order);
    order.status = OrderStatus.CANCELLED;
    await order.save();

    return this.findOneForBuyer(orderId, userId);
  }

  async findAllAdmin(
    query: PaginationQueryDto & { status?: OrderStatus },
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filter: Record<string, unknown> = {};

    if (query.status) {
      filter.status = query.status;
    }
    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter.$or = [
        { orderNumber: regex },
        { poNumber: regex },
        { paymentTransactionId: regex },
        { paymentSenderNumber: regex },
      ];
    }

    const [items, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .select('+items.seller +items.costPrice')
        .populate('buyer', 'fullName email companyName phone')
        .populate('items.seller', 'companyName contactName phone email')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.orderModel.countDocuments(filter).exec(),
    ]);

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

  async findOneAdmin(orderId: string): Promise<OrderDocument> {
    const order = await this.orderModel
      .findById(orderId)
      .select('+items.seller +items.costPrice')
      .populate('buyer', 'fullName email companyName phone taxId')
      .populate('items.seller')
      .exec();
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    return order;
  }

  async updateStatus(
    orderId: string,
    nextStatus: OrderStatus,
  ): Promise<OrderDocument> {
    const order = await this.orderModel.findById(orderId).exec();
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (order.status === OrderStatus.CANCELLED) {
      throw new BadRequestException('Cannot change status of a cancelled order');
    }

    if (order.status === OrderStatus.DELIVERED && nextStatus === OrderStatus.CANCELLED) {
      throw new BadRequestException('Cannot cancel an order that is already delivered');
    }

    if (nextStatus === OrderStatus.CANCELLED) {
      await this.restoreOrderStock(order);
    }

    order.status = nextStatus;
    await order.save();
    return this.findOneAdmin(orderId);
  }

  async updateByAdmin(
    orderId: string,
    dto: AdminUpdateOrderDto,
  ): Promise<OrderDocument> {
    const order = await this.orderModel.findById(orderId).exec();
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (dto.status && dto.status !== order.status) {
      if (order.status === OrderStatus.CANCELLED) {
        throw new BadRequestException(
          'Cannot change status of a cancelled order',
        );
      }
      if (
        order.status === OrderStatus.DELIVERED &&
        dto.status === OrderStatus.CANCELLED
      ) {
        throw new BadRequestException(
          'Cannot cancel an order that is already delivered',
        );
      }
      if (dto.status === OrderStatus.CANCELLED) {
        await this.restoreOrderStock(order);
      }
      order.status = dto.status;
    }

    if (dto.shippingFee !== undefined) {
      order.shippingFee = roundMoney(dto.shippingFee);
      order.totalAmount = roundMoney(
        order.subtotal + order.shippingFee + (order.expressFee ?? 0),
      );
    }
    if (dto.shippingAddress !== undefined) {
      order.shippingAddress = dto.shippingAddress;
    }
    if (dto.poNumber !== undefined) {
      order.poNumber = dto.poNumber;
    }
    if (dto.notes !== undefined) {
      order.notes = dto.notes;
    }

    await order.save();
    return this.findOneAdmin(orderId);
  }

  async removeByAdmin(
    orderId: string,
  ): Promise<{ deleted: true; id: string }> {
    const order = await this.orderModel.findById(orderId).exec();
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (
      order.status !== OrderStatus.CANCELLED &&
      order.status !== OrderStatus.DELIVERED
    ) {
      await this.restoreOrderStock(order);
    }

    await this.orderModel.findByIdAndDelete(orderId).exec();
    return { deleted: true, id: orderId };
  }

  private async restoreOrderStock(order: OrderDocument): Promise<void> {
    await Promise.all(
      order.items.map((item) =>
        this.productModel
          .updateOne(
            { _id: item.product },
            { $inc: { stockQuantity: item.quantity } },
          )
          .exec(),
      ),
    );
  }

  private mergeDuplicateItems(
    items: { productId: string; quantity: number; isExpress?: boolean }[],
  ): { productId: string; quantity: number; isExpress: boolean }[] {
    const merged = new Map<
      string,
      { quantity: number; isExpress: boolean }
    >();
    for (const item of items) {
      const existing = merged.get(item.productId);
      merged.set(item.productId, {
        quantity: (existing?.quantity ?? 0) + item.quantity,
        isExpress: Boolean(existing?.isExpress || item.isExpress),
      });
    }
    return Array.from(merged.entries()).map(([productId, data]) => ({
      productId,
      quantity: data.quantity,
      isExpress: data.isExpress,
    }));
  }

  private generateOrderNumber(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    return `WH-${datePart}-${suffix}`;
  }
}
