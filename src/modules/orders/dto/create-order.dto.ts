import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { AddressDto } from '../../../common/dto/address.dto';
import { PaymentMethod } from '../../../common/enums/payment-method.enum';

export class DirectOrderItemDto {
  @ApiProperty({ example: '65f1a2b3c4d5e6f7a8b9c0d1' })
  @IsMongoId()
  productId: string;

  @ApiProperty({ example: 50, minimum: 1 })
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isExpress?: boolean;
}

export class CreateOrderDto {
  @ApiPropertyOptional({
    type: [DirectOrderItemDto],
    description:
      'Optional direct order items. If omitted, checkout uses the authenticated user’s current wholesale cart.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => DirectOrderItemDto)
  items?: DirectOrderItemDto[];

  @ApiPropertyOptional({
    type: AddressDto,
    description: 'Defaults to the buyer’s saved shippingAddress if omitted',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  shippingAddress?: AddressDto;

  @ApiPropertyOptional({
    enum: PaymentMethod,
    default: PaymentMethod.CASH_ON_DELIVERY,
    description: 'Payment method: bkash, nagad, or cash_on_delivery',
  })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({
    example: '01712345678',
    description:
      'Sender MFS mobile number (required for bKash/Nagad and for COD orders requiring an advance)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  paymentSenderNumber?: string;

  @ApiPropertyOptional({
    example: 'BM89X2K1LP',
    description:
      'MFS Transaction ID / TrxID (required for bKash/Nagad and for COD orders requiring an advance)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  paymentTransactionId?: string;

  @ApiPropertyOptional({
    default: false,
    description: 'Set to true when the order is placed with Express mode toggled on',
  })
  @IsOptional()
  @IsBoolean()
  isExpress?: boolean;

  @ApiPropertyOptional({ example: 'PO-2026-8841' })
  @IsOptional()
  @IsString()
  poNumber?: string;

  @ApiPropertyOptional({ example: 'Deliver to loading dock B between 9am-3pm' })
  @IsOptional()
  @IsString()
  notes?: string;
}
