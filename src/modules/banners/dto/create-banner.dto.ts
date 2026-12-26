import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator';
import { BANNER_PLACEMENTS, type BannerPlacement } from '../schemas/banner.schema';

export class CreateBannerDto {
  @ApiProperty({ example: 'Ramadan Bulk Rice & Oil Offer' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title: string;

  @ApiPropertyOptional({ example: 'Up to 15% volume tier discount on 50kg sacks' })
  @IsOptional()
  @IsString()
  @MaxLength(280)
  subtitle?: string;

  @ApiPropertyOptional({
    example: 'https://res.cloudinary.com/demo/image/upload/v1/aarot/banners/promo.jpg',
    description: 'Primary banner image URL (auto-populated from images[0] when images is provided)',
  })
  @IsOptional()
  @IsString()
  @IsUrl(
    { require_tld: false, protocols: ['http', 'https'], require_protocol: true },
    { message: 'Banner imageUrl must be a valid http(s) URL' },
  )
  imageUrl?: string;

  @ApiPropertyOptional({
    type: [String],
    example: [
      'https://res.cloudinary.com/demo/image/upload/v1/aarot/banners/slide1.jpg',
      'https://res.cloudinary.com/demo/image/upload/v1/aarot/banners/slide2.jpg',
    ],
    description: 'Multiple promotional banner slide URLs for one campaign',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsUrl(
    { require_tld: false, protocols: ['http', 'https'], require_protocol: true },
    { each: true, message: 'Each banner image must be a valid http(s) URL' },
  )
  images?: string[];

  @ApiPropertyOptional({ example: 'aarot/banners/promo' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  imagePublicId?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  imagePublicIds?: string[];

  @ApiPropertyOptional({ example: '/sector/khaddo' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  linkUrl?: string;

  @ApiPropertyOptional({ example: 'Shop Bulk Deals' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  ctaText?: string;

  @ApiPropertyOptional({ enum: BANNER_PLACEMENTS, default: 'home_hero' })
  @IsOptional()
  @IsIn(BANNER_PLACEMENTS)
  placement?: BannerPlacement;

  @ApiPropertyOptional({ example: 0, minimum: 0, default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: '2026-12-26T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @ApiPropertyOptional({ example: '2027-01-31T23:59:59.000Z' })
  @IsOptional()
  @IsDateString()
  endsAt?: string;
}
