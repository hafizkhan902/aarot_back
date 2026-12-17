import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsMongoId,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { AddressDto } from '../../../common/dto/address.dto';
import { BuyerStatus } from '../../../common/enums/buyer-status.enum';
import { Role } from '../../../common/enums/role.enum';

export class AdminUpdateUserDto {
  @ApiPropertyOptional({ example: 'buyer@acmeretail.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: 'Jane Doe' })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional({ example: 'Acme Wholesale Supply Co.' })
  @IsOptional()
  @IsString()
  companyName?: string;

  @ApiPropertyOptional({ example: 'US-987654321' })
  @IsOptional()
  @IsString()
  taxId?: string;

  @ApiPropertyOptional({ example: '+1-555-0199' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ type: AddressDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  shippingAddress?: AddressDto;

  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ enum: BuyerStatus })
  @IsOptional()
  @IsEnum(BuyerStatus)
  buyerStatus?: BuyerStatus;

  @ApiPropertyOptional({
    example: '65f1a2b3c4d5e6f7a8b9c0d9',
    description: 'Linked seller profile ID when role is seller',
  })
  @IsOptional()
  @IsMongoId()
  sellerId?: string;

  @ApiPropertyOptional({
    description: 'Whether a seller user can edit their assigned products',
  })
  @IsOptional()
  @IsBoolean()
  canEditProducts?: boolean;
}
