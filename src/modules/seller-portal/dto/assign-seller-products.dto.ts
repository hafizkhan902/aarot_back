import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsMongoId } from 'class-validator';

export class AssignSellerProductsDto {
  @ApiProperty({
    type: [String],
    example: ['65f1a2b3c4d5e6f7a8b9c0d1'],
    description: 'List of product IDs to assign to this seller',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsMongoId({ each: true })
  productIds: string[];
}
