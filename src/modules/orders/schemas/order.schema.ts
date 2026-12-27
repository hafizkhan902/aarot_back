import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { OrderStatus } from '../../../common/enums/order-status.enum';
import { PaymentMethod } from '../../../common/enums/payment-method.enum';
import { Address, AddressSchema } from '../../../common/schemas/address.schema';
import {
  PricingTier,
  PricingTierSchema,
  Product,
} from '../../products/schemas/product.schema';
import { Seller } from '../../sellers/schemas/seller.schema';
import { User } from '../../users/schemas/user.schema';

export type OrderDocument = HydratedDocument<Order>;

@Schema({ _id: false })
export class OrderItem {
  @Prop({ type: SchemaTypes.ObjectId, ref: Product.name, required: true })
  product: Types.ObjectId;

  @Prop({ required: true })
  sku: string;

  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  unit: string;

  @Prop({ required: true, min: 1 })
  packSize: number;

  @Prop({ required: true, min: 1 })
  moq: number;

  @Prop({ required: true, min: 1 })
  quantity: number;

  @Prop({ default: false })
  isExpress?: boolean;

  @Prop({ required: true, min: 0 })
  baseUnitPrice: number;

  @Prop({ required: true, min: 0 })
  appliedUnitPrice: number;

  @Prop({ required: true, min: 0 })
  lineTotal: number;

  @Prop({ required: true, min: 0 })
  savings: number;

  @Prop({ min: 0, max: 100, default: 0 })
  codAdvancePercent?: number;

  @Prop({ min: 0, default: 0 })
  codAdvanceAmount?: number;

  @Prop({ type: PricingTierSchema, default: null })
  appliedTier?: PricingTier | null;

  // --- Internal Admin-only fulfillment fields (never exposed to users) ---
  @Prop({ type: SchemaTypes.ObjectId, ref: Seller.name, select: false })
  seller?: Types.ObjectId;

  @Prop({ min: 0, select: false })
  costPrice?: number;

  @Prop({ min: 0, select: false })
  sellerBaseUnitPrice?: number;

  @Prop({ min: 0, select: false })
  sellerAppliedUnitPrice?: number;

  @Prop({ min: 0, select: false })
  sellerLineTotal?: number;
}

export const OrderItemSchema = SchemaFactory.createForClass(OrderItem);

@Schema({ timestamps: true })
export class Order {
  @Prop({ required: true, unique: true })
  orderNumber: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: User.name, required: true })
  buyer: Types.ObjectId;

  @Prop({ type: [OrderItemSchema], required: true })
  items: OrderItem[];

  @Prop({ required: true, min: 0 })
  subtotal: number;

  @Prop({ required: true, min: 0, default: 0 })
  totalSavings: number;

  @Prop({ required: true, min: 0, default: 0 })
  shippingFee: number;

  @Prop({ min: 0, default: 0 })
  expressFee?: number;

  @Prop({ required: true, min: 0 })
  totalAmount: number;

  @Prop({ type: String, enum: OrderStatus, default: OrderStatus.PENDING })
  status: OrderStatus;

  @Prop({ default: false })
  isExpress: boolean;

  @Prop({ type: AddressSchema, required: true })
  shippingAddress: Address;

  @Prop({
    type: String,
    enum: PaymentMethod,
    default: PaymentMethod.CASH_ON_DELIVERY,
  })
  paymentMethod: PaymentMethod;

  @Prop({ trim: true })
  paymentSenderNumber?: string;

  @Prop({ trim: true })
  paymentTransactionId?: string;

  @Prop({ min: 0, default: 0 })
  advanceAmount?: number;

  @Prop({ min: 0, default: 0 })
  codDueAmount?: number;

  @Prop({ trim: true })
  poNumber?: string;

  @Prop({ trim: true })
  notes?: string;
}

export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ buyer: 1, createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
