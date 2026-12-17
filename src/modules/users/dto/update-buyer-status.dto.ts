import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { BuyerStatus } from '../../../common/enums/buyer-status.enum';

export class UpdateBuyerStatusDto {
  @ApiProperty({ enum: BuyerStatus, example: BuyerStatus.APPROVED })
  @IsEnum(BuyerStatus)
  buyerStatus: BuyerStatus;
}
