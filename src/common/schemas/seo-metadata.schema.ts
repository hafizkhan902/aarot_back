import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ _id: false })
export class SeoMetadata {
  @Prop({ trim: true })
  metaTitle?: string;

  @Prop({ trim: true })
  metaDescription?: string;

  @Prop({ trim: true })
  focusKeyword?: string;

  @Prop({ type: [String], default: [] })
  keywords?: string[];

  @Prop({ trim: true })
  canonicalUrl?: string;

  @Prop({ trim: true })
  ogTitle?: string;

  @Prop({ trim: true })
  ogDescription?: string;

  @Prop({ trim: true })
  ogImage?: string;

  @Prop({ default: false })
  noIndex?: boolean;

  @Prop({ default: false })
  noFollow?: boolean;
}

export const SeoMetadataSchema = SchemaFactory.createForClass(SeoMetadata);
