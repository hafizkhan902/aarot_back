import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { Sector } from '../../../common/enums/sector.enum';

export class CategoryQueryDto {
  @ApiPropertyOptional({
    enum: Sector,
    description: 'Filter categories by sector (khaddo, bostro, basosthan)',
  })
  @IsOptional()
  @IsEnum(Sector)
  sector?: Sector;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Include inactive categories',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean()
  includeInactive?: boolean;
}
