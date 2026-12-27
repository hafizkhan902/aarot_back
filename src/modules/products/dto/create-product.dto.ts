import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { SeoMetadataDto } from '../../../common/dto/seo-metadata.dto';
import { Sector } from '../../../common/enums/sector.enum';

export class PricingTierDto {
  @ApiProperty({ example: 50, minimum: 1 })
  @IsInt()
  @Min(1)
  minQuantity: number;

  @ApiPropertyOptional({
    example: 199,
    description: 'Inclusive upper bound; omit for open-ended highest tier',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxQuantity?: number;

  @ApiProperty({ example: 18.5, minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  unitPrice: number;
}

export class CreateProductDto {
  @ApiProperty({ example: 'WH-COF-1001' })
  @IsString()
  @IsNotEmpty()
  sku: string;

  @ApiProperty({ example: 'Single-Origin Roasted Coffee Beans (1kg Bag)' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: 'single-origin-roasted-coffee-beans-1kg' })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiPropertyOptional({
    example: 'Wholesale 1kg foil-sealed bags for cafes and hospitality buyers.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: '65f1a2b3c4d5e6f7a8b9c0d1' })
  @IsMongoId()
  category: string;

  @ApiPropertyOptional({
    enum: Sector,
    example: Sector.KHADDO,
    description:
      'Optional sector (khaddo | bostro | basosthan); auto-derived from the selected category if omitted',
  })
  @IsOptional()
  @IsEnum(Sector)
  sector?: Sector;

  @ApiPropertyOptional({ example: 'bag', default: 'piece' })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  packSize?: number;

  @ApiProperty({ example: 10, minimum: 1, description: 'Minimum Order Quantity' })
  @IsInt()
  @Min(1)
  moq: number;

  @ApiPropertyOptional({
    example: 5,
    default: 1,
    description: 'Order quantity step increment above MOQ',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  orderIncrement?: number;

  @ApiProperty({ example: 24.0, minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  basePrice: number;

  @ApiPropertyOptional({
    example: 10,
    minimum: 0,
    maximum: 100,
    default: 0,
    description:
      'Optional percentage of item price required as bKash advance on Cash on Delivery orders',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  codAdvancePercent?: number;

  @ApiPropertyOptional({
    type: [PricingTierDto],
    example: [
      { minQuantity: 10, maxQuantity: 49, unitPrice: 22.0 },
      { minQuantity: 50, maxQuantity: 199, unitPrice: 19.5 },
      { minQuantity: 200, unitPrice: 17.0 },
    ],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PricingTierDto)
  pricingTiers?: PricingTierDto[];

  @ApiProperty({ example: 500, minimum: 0 })
  @IsInt()
  @Min(0)
  stockQuantity: number;

  @ApiPropertyOptional({ type: [String], example: ['https://res.cloudinary.com/demo/image/upload/sample.jpg'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @IsUrl(
    { require_tld: false, protocols: ['http', 'https'], require_protocol: true },
    { each: true, message: 'Each product image must be a valid http(s) URL' },
  )
  images?: string[];

  @ApiPropertyOptional({ type: [String], example: ['coffee', 'bulk', 'arabica'] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ type: SeoMetadataDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SeoMetadataDto)
  seo?: SeoMetadataDto;

  // --- Admin-only internal seller fields (never returned to buyers/public) ---
  @ApiPropertyOptional({
    example: '65f1a2b3c4d5e6f7a8b9c0d9',
    description: 'Internal seller ID (Admin only, hidden from users)',
  })
  @IsOptional()
  @IsMongoId()
  seller?: string;

  @ApiPropertyOptional({
    example: 'SUP-9901',
    description: 'Internal seller SKU (Admin only, hidden from users)',
  })
  @IsOptional()
  @IsString()
  sellerSku?: string;

  @ApiPropertyOptional({
    example: 13.5,
    description: 'Internal purchase cost from seller (Admin only, hidden from users)',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  costPrice?: number;

  @ApiPropertyOptional({
    enum: ['percent', 'flat'],
    example: 'percent',
    description: 'Admin-only margin method: percent (%) or flat (Tk)',
  })
  @IsOptional()
  @IsIn(['percent', 'flat'])
  marginType?: 'percent' | 'flat';

  @ApiPropertyOptional({
    example: 10,
    minimum: 0,
    description: 'Admin-only margin value (percentage or flat Taka added on top of basePrice and tiers)',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  marginValue?: number;

  @ApiPropertyOptional({
    example: 'Supplied in 10kg master cartons from Gazipur warehouse',
    description: 'Internal admin notes (Admin only, hidden from users)',
  })
  @IsOptional()
  @IsString()
  internalNotes?: string;
}
