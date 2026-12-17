import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsMongoId, IsOptional } from 'class-validator';
import { ProductQueryDto } from './product-query.dto';

export class AdminProductQueryDto extends ProductQueryDto {
  @ApiPropertyOptional({ description: 'Filter by internal seller ID' })
  @IsOptional()
  @IsMongoId()
  seller?: string;

  @ApiPropertyOptional({ description: 'Filter by active/available status' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean()
  isActive?: boolean;
}
