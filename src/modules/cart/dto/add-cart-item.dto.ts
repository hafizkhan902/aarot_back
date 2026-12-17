import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsMongoId, IsOptional, Min } from 'class-validator';

export class AddCartItemDto {
  @ApiProperty({ example: '65f1a2b3c4d5e6f7a8b9c0d1' })
  @IsMongoId()
  productId: string;

  @ApiProperty({ example: 25, minimum: 1 })
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional({
    default: false,
    description: 'Whether this item was added while Express mode was toggled on',
  })
  @IsOptional()
  @IsBoolean()
  isExpress?: boolean;
}
