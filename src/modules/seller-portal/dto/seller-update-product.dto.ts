import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateProductDto } from '../../products/dto/create-product.dto';

export class SellerUpdateProductDto extends PartialType(
  OmitType(CreateProductDto, ['seller', 'internalNotes'] as const),
) {}
