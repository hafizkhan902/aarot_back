import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { AddressDto } from '../../../common/dto/address.dto';

export class SellerLocationDto {
  @ApiProperty({ example: 23.8103, minimum: -90, maximum: 90 })
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude: number;

  @ApiProperty({ example: 90.4125, minimum: -180, maximum: 180 })
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude: number;

  @ApiPropertyOptional({ example: 'Banani, Dhaka 1213, Bangladesh' })
  @IsOptional()
  @IsString()
  formattedAddress?: string;

  @ApiPropertyOptional({ example: 'Banani' })
  @IsOptional()
  @IsString()
  area?: string;

  @ApiPropertyOptional({ example: 'Dhaka' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: 'Dhaka Division' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional({ example: 'Bangladesh' })
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional({ example: 'osm:node:123456' })
  @IsOptional()
  @IsString()
  placeId?: string;
}

export class CreateSellerDto {
  @ApiProperty({ example: 'Global Harvest Suppliers Ltd.' })
  @IsString()
  @IsNotEmpty()
  companyName: string;

  @ApiProperty({ example: 'Rahim Uddin' })
  @IsString()
  @IsNotEmpty()
  contactName: string;

  @ApiPropertyOptional({ example: 'rahim@globalharvest.example' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({ example: '+880-1700-000000' })
  @IsString()
  @IsNotEmpty()
  phone: string;

  @ApiPropertyOptional({ example: 'TIN-44556677' })
  @IsOptional()
  @IsString()
  taxId?: string;

  @ApiPropertyOptional({ type: AddressDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  address?: AddressDto;

  @ApiPropertyOptional({ type: SellerLocationDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SellerLocationDto)
  location?: SellerLocationDto;

  @ApiPropertyOptional({
    example: 'Internal supplier note: Lead time 3 business days, cash/bank settlement',
  })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    default: false,
    description: 'Whether this seller is permitted to edit their products via the seller portal',
  })
  @IsOptional()
  @IsBoolean()
  canEditProducts?: boolean;
}
