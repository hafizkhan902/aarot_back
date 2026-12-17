import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { AddressDto } from '../../../common/dto/address.dto';

export class HeroBannerDto {
  @ApiProperty({ example: 'Spring Bulk Coffee Sale' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({ example: 'Save up to 25% on pallet orders' })
  @IsOptional()
  @IsString()
  subtitle?: string;

  @ApiProperty({ example: 'https://cdn.example.com/banners/spring.jpg' })
  @IsString()
  @IsNotEmpty()
  imageUrl: string;

  @ApiPropertyOptional({ example: '/products?category=beverages' })
  @IsOptional()
  @IsString()
  linkUrl?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class SocialLinksDto {
  @ApiPropertyOptional({ example: 'https://facebook.com/aarotwholesale' })
  @IsOptional()
  @IsString()
  facebook?: string;

  @ApiPropertyOptional({ example: 'https://instagram.com/aarotwholesale' })
  @IsOptional()
  @IsString()
  instagram?: string;

  @ApiPropertyOptional({ example: 'https://linkedin.com/company/aarotwholesale' })
  @IsOptional()
  @IsString()
  linkedin?: string;

  @ApiPropertyOptional({ example: '+8801700000000' })
  @IsOptional()
  @IsString()
  whatsapp?: string;
}

export class GlobalSeoSettingsDto {
  @ApiPropertyOptional({ example: 'https://aarots.com' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  canonicalBaseUrl?: string;

  @ApiPropertyOptional({ example: 'Aarot — Bangladesh B2B Wholesale Marketplace' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  defaultMetaTitle?: string;

  @ApiPropertyOptional({ example: '%s | Aarot' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  titleTemplate?: string;

  @ApiPropertyOptional({ maxLength: 320 })
  @IsOptional()
  @IsString()
  @MaxLength(320)
  defaultMetaDescription?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  defaultKeywords?: string[];

  @ApiPropertyOptional({ example: 'https://res.cloudinary.com/demo/image/upload/og-cover.jpg' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  defaultOgImage?: string;

  @ApiPropertyOptional({ enum: ['summary', 'summary_large_image'] })
  @IsOptional()
  @IsIn(['summary', 'summary_large_image'])
  twitterCard?: 'summary' | 'summary_large_image';

  @ApiPropertyOptional({ example: '@aarotbd' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  twitterHandle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  googleSiteVerification?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  bingSiteVerification?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  yandexSiteVerification?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  pinterestVerification?: string;

  @ApiPropertyOptional({ example: 'G-XXXXXXXXXX' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  googleAnalyticsId?: string;

  @ApiPropertyOptional({ example: 'GTM-XXXXXXX' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  googleTagManagerId?: string;

  @ApiPropertyOptional({ example: '123456789012345' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  facebookPixelId?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  robotsDisallowPaths?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  robotsCustomRules?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  sitemapEnabled?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  sitemapIncludeCategories?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  sitemapIncludeProducts?: boolean;

  @ApiPropertyOptional({ example: 'Aarot Wholesale' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  organizationName?: string;

  @ApiPropertyOptional({ example: 'WholesaleStore' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  organizationType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  organizationLogo?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  organizationSameAs?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  headCustomJsonLd?: string;
}

export class UpdateSiteSettingsDto {
  @ApiPropertyOptional({ example: 'Aarot Wholesale' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  siteName?: string;

  @ApiPropertyOptional({ example: 'B2B Wholesale Supply & Bulk Marketplace' })
  @IsOptional()
  @IsString()
  tagline?: string;

  @ApiPropertyOptional({ example: 'https://cdn.example.com/logo.png' })
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @ApiPropertyOptional({ example: 'https://cdn.example.com/favicon.ico' })
  @IsOptional()
  @IsString()
  faviconUrl?: string;

  @ApiPropertyOptional({ example: 'Free freight delivery on orders over $1,500' })
  @IsOptional()
  @IsString()
  announcementBar?: string;

  @ApiPropertyOptional({ example: 'Bulk Wholesale Pricing Direct to Your Business' })
  @IsOptional()
  @IsString()
  heroTitle?: string;

  @ApiPropertyOptional({ example: 'Volume discounts and low MOQ across every category.' })
  @IsOptional()
  @IsString()
  heroSubtitle?: string;

  @ApiPropertyOptional({ example: 'https://cdn.example.com/hero.jpg' })
  @IsOptional()
  @IsString()
  heroImageUrl?: string;

  @ApiPropertyOptional({ example: 'Browse Wholesale Catalog' })
  @IsOptional()
  @IsString()
  heroCtaText?: string;

  @ApiPropertyOptional({ example: '/products' })
  @IsOptional()
  @IsString()
  heroCtaLink?: string;

  @ApiPropertyOptional({ type: [HeroBannerDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HeroBannerDto)
  banners?: HeroBannerDto[];

  @ApiPropertyOptional({ example: 'support@aarot.local' })
  @IsOptional()
  @IsEmail()
  contactEmail?: string;

  @ApiPropertyOptional({ example: '+880-1700-000000' })
  @IsOptional()
  @IsString()
  contactPhone?: string;

  @ApiPropertyOptional({ example: 'Sat - Thu, 9:00 AM - 6:00 PM' })
  @IsOptional()
  @IsString()
  supportHours?: string;

  @ApiPropertyOptional({ type: AddressDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  businessAddress?: AddressDto;

  @ApiPropertyOptional({ type: SocialLinksDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SocialLinksDto)
  socialLinks?: SocialLinksDto;

  @ApiPropertyOptional({ example: 'USD' })
  @IsOptional()
  @IsString()
  currencyCode?: string;

  @ApiPropertyOptional({ example: '$' })
  @IsOptional()
  @IsString()
  currencySymbol?: string;

  @ApiPropertyOptional({ example: 25, minimum: 0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  defaultShippingFee?: number;

  @ApiPropertyOptional({
    example: 120,
    minimum: 0,
    description: 'Additional fee applied when Express delivery is enabled',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  expressDeliveryFee?: number;

  @ApiPropertyOptional({ example: 1500, minimum: 0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  freeShippingThreshold?: number;

  @ApiPropertyOptional({
    example: '01712345678',
    description: 'bKash number shown at checkout for COD advance payments',
  })
  @IsOptional()
  @IsString()
  codAdvanceBkashNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  aboutUs?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  termsAndConditions?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  privacyPolicy?: string;

  @ApiPropertyOptional({ example: '© 2026 Aarot Wholesale. All rights reserved.' })
  @IsOptional()
  @IsString()
  footerText?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  maintenanceMode?: boolean;

  @ApiPropertyOptional({ description: 'Global SEO, Search Verification, Analytics, Sitemap & Schema settings' })
  @IsOptional()
  @ValidateNested()
  @Type(() => GlobalSeoSettingsDto)
  seo?: GlobalSeoSettingsDto;
}
