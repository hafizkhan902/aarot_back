import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type SeoRedirectDocument = HydratedDocument<SeoRedirect>;

@Schema({ timestamps: true })
export class SeoRedirect {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  fromPath: string;

  @Prop({ required: true, trim: true })
  toUrl: string;

  @Prop({ required: true, enum: [301, 302, 307, 308], default: 301 })
  statusCode: 301 | 302 | 307 | 308;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ default: 0, min: 0 })
  hits: number;

  @Prop({ trim: true })
  note?: string;
}

export const SeoRedirectSchema = SchemaFactory.createForClass(SeoRedirect);
SeoRedirectSchema.index({ fromPath: 1, isActive: 1 });
