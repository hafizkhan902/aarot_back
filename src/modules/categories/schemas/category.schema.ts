import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { Sector } from '../../../common/enums/sector.enum';
import {
  SeoMetadata,
  SeoMetadataSchema,
} from '../../../common/schemas/seo-metadata.schema';

export type CategoryDocument = HydratedDocument<Category>;

@Schema({ timestamps: true })
export class Category {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ type: String, enum: Sector, required: true })
  sector: Sector;

  @Prop({ trim: true })
  description?: string;

  @Prop({ type: Types.ObjectId, ref: Category.name, default: null })
  parentCategory?: Types.ObjectId | null;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ type: SeoMetadataSchema, default: () => ({}) })
  seo?: SeoMetadata;
}

export const CategorySchema = SchemaFactory.createForClass(Category);
CategorySchema.index({ sector: 1, isActive: 1, parentCategory: 1 });
