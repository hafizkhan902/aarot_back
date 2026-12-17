import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Address, AddressSchema } from '../../../common/schemas/address.schema';

export type SiteSettingsDocument = HydratedDocument<SiteSettings>;

@Schema({ _id: false })
export class HeroBanner {
  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ trim: true })
  subtitle?: string;

  @Prop({ required: true, trim: true })
  imageUrl: string;

  @Prop({ trim: true })
  linkUrl?: string;

  @Prop({ default: true })
  isActive: boolean;
}

export const HeroBannerSchema = SchemaFactory.createForClass(HeroBanner);

@Schema({ _id: false })
export class SocialLinks {
  @Prop({ trim: true })
  facebook?: string;

  @Prop({ trim: true })
  instagram?: string;

  @Prop({ trim: true })
  linkedin?: string;

  @Prop({ trim: true })
  whatsapp?: string;
}

export const SocialLinksSchema = SchemaFactory.createForClass(SocialLinks);

export const DEFAULT_ROBOTS_DISALLOW = [
  '/account',
  '/admin',
  '/seller',
  '/cart',
  '/checkout',
  '/order-confirmation',
  '/order-lookup',
];

@Schema({ _id: false })
export class GlobalSeoSettings {
  @Prop({ trim: true, default: 'https://aarots.com' })
  canonicalBaseUrl?: string;

  @Prop({ trim: true })
  defaultMetaTitle?: string;

  @Prop({ trim: true, default: '%s | Aarot' })
  titleTemplate?: string;

  @Prop({ trim: true })
  defaultMetaDescription?: string;

  @Prop({ type: [String], default: [] })
  defaultKeywords?: string[];

  @Prop({ trim: true })
  defaultOgImage?: string;

  @Prop({ trim: true, default: 'summary_large_image' })
  twitterCard?: 'summary' | 'summary_large_image';

  @Prop({ trim: true })
  twitterHandle?: string;

  @Prop({ trim: true })
  googleSiteVerification?: string;

  @Prop({ trim: true })
  bingSiteVerification?: string;

  @Prop({ trim: true })
  yandexSiteVerification?: string;

  @Prop({ trim: true })
  pinterestVerification?: string;

  @Prop({ trim: true })
  googleAnalyticsId?: string;

  @Prop({ trim: true })
  googleTagManagerId?: string;

  @Prop({ trim: true })
  facebookPixelId?: string;

  @Prop({ type: [String], default: DEFAULT_ROBOTS_DISALLOW })
  robotsDisallowPaths?: string[];

  @Prop({ trim: true })
  robotsCustomRules?: string;

  @Prop({ default: true })
  sitemapEnabled?: boolean;

  @Prop({ default: true })
  sitemapIncludeCategories?: boolean;

  @Prop({ default: true })
  sitemapIncludeProducts?: boolean;

  @Prop({ trim: true })
  organizationName?: string;

  @Prop({ trim: true, default: 'WholesaleStore' })
  organizationType?: string;

  @Prop({ trim: true })
  organizationLogo?: string;

  @Prop({ type: [String], default: [] })
  organizationSameAs?: string[];

  @Prop({ trim: true })
  headCustomJsonLd?: string;
}

export const GlobalSeoSettingsSchema =
  SchemaFactory.createForClass(GlobalSeoSettings);

@Schema({ timestamps: true })
export class SiteSettings {
  @Prop({ required: true, unique: true, default: 'default' })
  key: string;

  @Prop({ required: true, trim: true, default: 'Aarot Wholesale' })
  siteName: string;

  @Prop({ trim: true, default: 'B2B Wholesale Supply & Bulk Marketplace' })
  tagline: string;

  @Prop({ trim: true })
  logoUrl?: string;

  @Prop({ trim: true })
  faviconUrl?: string;

  @Prop({ trim: true })
  announcementBar?: string;

  @Prop({ trim: true, default: 'Bulk Wholesale Pricing Direct to Your Business' })
  heroTitle?: string;

  @Prop({ trim: true })
  heroSubtitle?: string;

  @Prop({ trim: true })
  heroImageUrl?: string;

  @Prop({ trim: true })
  heroCtaText?: string;

  @Prop({ trim: true })
  heroCtaLink?: string;

  @Prop({ type: [HeroBannerSchema], default: [] })
  banners: HeroBanner[];

  @Prop({ trim: true })
  contactEmail?: string;

  @Prop({ trim: true })
  contactPhone?: string;

  @Prop({ trim: true })
  supportHours?: string;

  @Prop({ type: AddressSchema })
  businessAddress?: Address;

  @Prop({ type: SocialLinksSchema, default: {} })
  socialLinks?: SocialLinks;

  @Prop({ required: true, trim: true, default: 'USD' })
  currencyCode: string;

  @Prop({ required: true, trim: true, default: '$' })
  currencySymbol: string;

  @Prop({ required: true, min: 0, default: 0 })
  defaultShippingFee: number;

  @Prop({ required: true, min: 0, default: 0 })
  expressDeliveryFee: number;

  @Prop({ min: 0 })
  freeShippingThreshold?: number;

  @Prop({ trim: true })
  codAdvanceBkashNumber?: string;

  @Prop({ trim: true })
  aboutUs?: string;

  @Prop({ trim: true })
  termsAndConditions?: string;

  @Prop({ trim: true })
  privacyPolicy?: string;

  @Prop({ trim: true })
  footerText?: string;

  @Prop({ default: false })
  maintenanceMode: boolean;

  @Prop({ type: GlobalSeoSettingsSchema, default: () => ({}) })
  seo?: GlobalSeoSettings;
}

export const SiteSettingsSchema = SchemaFactory.createForClass(SiteSettings);
