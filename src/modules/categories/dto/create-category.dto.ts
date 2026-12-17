import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { SeoMetadataDto } from '../../../common/dto/seo-metadata.dto';
import { Sector } from '../../../common/enums/sector.enum';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Rice & Grains' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({
    example: 'rice-grains',
    description: 'Auto-generated from name if omitted',
  })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiProperty({
    enum: Sector,
    example: Sector.KHADDO,
    description: 'Top-level website pillar: khaddo, bostro, or basosthan',
  })
  @IsEnum(Sector)
  sector: Sector;

  @ApiPropertyOptional({ example: 'Bulk rice, lentils, and staple grains' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: '65f1a2b3c4d5e6f7a8b9c0d1' })
  @IsOptional()
  @IsMongoId()
  parentCategory?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ type: SeoMetadataDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SeoMetadataDto)
  seo?: SeoMetadataDto;
}
