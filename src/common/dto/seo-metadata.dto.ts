import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class SeoMetadataDto {
  @ApiPropertyOptional({
    example: 'Miniket Rice 50kg Wholesale | Aarot',
    maxLength: 160,
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  metaTitle?: string;

  @ApiPropertyOptional({
    example:
      'Buy bulk Miniket rice at tiered wholesale prices with fast dispatch across Bangladesh.',
    maxLength: 320,
  })
  @IsOptional()
  @IsString()
  @MaxLength(320)
  metaDescription?: string;

  @ApiPropertyOptional({ example: 'miniket rice wholesale' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  focusKeyword?: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['miniket rice', 'bulk grain', 'dhaka wholesale'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keywords?: string[];

  @ApiPropertyOptional({ example: 'https://aarots.com/product/miniket-rice-50kg' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  canonicalUrl?: string;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  ogTitle?: string;

  @ApiPropertyOptional({ maxLength: 320 })
  @IsOptional()
  @IsString()
  @MaxLength(320)
  ogDescription?: string;

  @ApiPropertyOptional({ example: 'https://res.cloudinary.com/demo/image/upload/og.jpg' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  ogImage?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  noIndex?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  noFollow?: boolean;
}
