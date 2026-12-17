import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateSellerPermissionsDto {
  @ApiProperty({
    example: true,
    description: 'Allow or revoke product editing permission for this seller',
  })
  @IsBoolean()
  canEditProducts: boolean;
}
