import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { Sector } from '../../../common/enums/sector.enum';
import {
  SeoMetadata,
  SeoMetadataSchema,
} from '../../../common/schemas/seo-metadata.schema';
import { Category } from '../../categories/schemas/category.schema';
import { Seller } from '../../sellers/schemas/seller.schema';

export type ProductDocument = HydratedDocument<Product>;

@Schema({ _id: false })
export class PricingTier {
  @Prop({ required: true, min: 1 })
  minQuantity: number;

  @Prop({ min: 1 })
  maxQuantity?: number;

  @Prop({ required: true, min: 0 })
  unitPrice: number;
}

export const PricingTierSchema = SchemaFactory.createForClass(PricingTier);

@Schema({ timestamps: true })
export class Product {
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  sku: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ trim: true })
  description?: string;

  @Prop({ type: Types.ObjectId, ref: Category.name, required: true })
  category: Types.ObjectId;

  @Prop({ type: String, enum: Sector, required: true })
  sector: Sector;

  @Prop({ required: true, default: 'piece', trim: true })
  unit: string;

  @Prop({ required: true, min: 1, default: 1 })
  packSize: number;

  @Prop({ required: true, min: 1, default: 1 })
  moq: number;

  @Prop({ required: true, min: 1, default: 1 })
  orderIncrement: number;

  @Prop({ required: true, min: 0 })
  basePrice: number;

  @Prop({ min: 0, max: 100, default: 0 })
  codAdvancePercent: number;

  @Prop({ type: [PricingTierSchema], default: [] })
  pricingTiers: PricingTier[];

  @Prop({ required: true, min: 0, default: 0 })
  stockQuantity: number;

  @Prop({ type: [String], default: [] })
  images: string[];

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ type: SeoMetadataSchema, default: () => ({}) })
  seo?: SeoMetadata;

  // --- Internal Admin-only seller/supplier fields (never exposed to users) ---
  @Prop({ type: Types.ObjectId, ref: Seller.name, select: false })
  seller?: Types.ObjectId;

  @Prop({ trim: true, select: false })
  sellerSku?: string;

  @Prop({ min: 0, select: false })
  costPrice?: number;

  @Prop({ type: String, enum: ['percent', 'flat'], select: false })
  marginType?: 'percent' | 'flat';

  @Prop({ min: 0, default: 0, select: false })
  marginValue?: number;

  @Prop({ trim: true, select: false })
  internalNotes?: string;
}

export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ sector: 1, category: 1, isActive: 1 });
ProductSchema.index({ category: 1, isActive: 1 });
ProductSchema.index({ name: 'text', description: 'text', tags: 'text' });
ProductSchema.index({ seller: 1 });
