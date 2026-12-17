import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { BuyerStatus } from '../../../common/enums/buyer-status.enum';
import { Role } from '../../../common/enums/role.enum';

export class UserQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: Role, description: 'Filter by user role' })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({
    enum: BuyerStatus,
    description: 'Filter by buyer account status',
  })
  @IsOptional()
  @IsEnum(BuyerStatus)
  buyerStatus?: BuyerStatus;
}
