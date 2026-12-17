import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { BuyerStatus } from '../../../common/enums/buyer-status.enum';
import { Role } from '../../../common/enums/role.enum';
import { Address, AddressSchema } from '../../../common/schemas/address.schema';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true, select: false })
  password: string;

  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ type: String, enum: Role, default: Role.BUYER })
  role: Role;

  @Prop({ required: true, trim: true })
  companyName: string;

  @Prop({ trim: true })
  taxId?: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ type: AddressSchema })
  shippingAddress?: Address;

  @Prop({ type: String, enum: BuyerStatus, default: BuyerStatus.APPROVED })
  buyerStatus: BuyerStatus;

  // --- Dedicated Seller Account fields (when role === 'seller') ---
  @Prop({ type: Types.ObjectId, ref: 'Seller', default: null })
  sellerId?: Types.ObjectId | null;

  @Prop({ default: false })
  canEditProducts: boolean;

  @Prop({ default: false })
  mustChangePassword: boolean;
}

export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index({ role: 1, buyerStatus: 1 });
UserSchema.index({ sellerId: 1 });
