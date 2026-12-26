import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type BannerDocument = HydratedDocument<Banner>;

export const BANNER_PLACEMENTS = ['home_hero'] as const;
export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];

@Schema({ timestamps: true })
export class Banner {
  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ trim: true })
  subtitle?: string;

  @Prop({ required: true, trim: true })
  imageUrl: string;

  @Prop({ type: [String], default: [] })
  images: string[];

  @Prop({ trim: true })
  imagePublicId?: string;

  @Prop({ type: [String], default: [] })
  imagePublicIds?: string[];

  @Prop({ trim: true })
  linkUrl?: string;

  @Prop({ trim: true })
  ctaText?: string;

  @Prop({
    type: String,
    enum: BANNER_PLACEMENTS,
    default: 'home_hero',
  })
  placement: BannerPlacement;

  @Prop({ default: 0, min: 0 })
  sortOrder: number;

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  startsAt?: Date;

  @Prop()
  endsAt?: Date;
}

export const BannerSchema = SchemaFactory.createForClass(Banner);
BannerSchema.index({ placement: 1, isActive: 1, sortOrder: 1, createdAt: -1 });
