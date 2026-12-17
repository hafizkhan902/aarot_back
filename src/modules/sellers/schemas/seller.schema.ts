import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { Address, AddressSchema } from '../../../common/schemas/address.schema';

export type SellerDocument = HydratedDocument<Seller>;

@Schema({ _id: false })
export class SellerLocation {
  @Prop({ required: true, min: -90, max: 90 })
  latitude: number;

  @Prop({ required: true, min: -180, max: 180 })
  longitude: number;

  @Prop({ trim: true })
  formattedAddress?: string;

  @Prop({ trim: true })
  area?: string;

  @Prop({ trim: true })
  city?: string;

  @Prop({ trim: true })
  state?: string;

  @Prop({ trim: true })
  country?: string;

  @Prop({ trim: true })
  placeId?: string;
}

export const SellerLocationSchema = SchemaFactory.createForClass(SellerLocation);

@Schema({ timestamps: true })
export class Seller {
  @Prop({ required: true, trim: true })
  companyName: string;

  @Prop({ required: true, trim: true })
  contactName: string;

  @Prop({ lowercase: true, trim: true })
  email?: string;

  @Prop({ required: true, trim: true })
  phone: string;

  @Prop({ trim: true })
  taxId?: string;

  @Prop({ type: AddressSchema })
  address?: Address;

  @Prop({ type: SellerLocationSchema })
  location?: SellerLocation;

  @Prop({ trim: true })
  notes?: string;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  account?: Types.ObjectId | null;

  @Prop({ default: false })
  canEditProducts: boolean;
}

export const SellerSchema = SchemaFactory.createForClass(Seller);
SellerSchema.index({ companyName: 1, isActive: 1 });
SellerSchema.index({ account: 1 });
SellerSchema.index({ 'location.latitude': 1, 'location.longitude': 1 });
