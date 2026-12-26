import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { BannersService } from './banners.service';
import { BANNER_PLACEMENTS, type BannerPlacement } from './schemas/banner.schema';

@ApiTags('Banners (Public Storefront)')
@Controller('banners')
export class BannersController {
  constructor(private readonly bannersService: BannersService) {}

  @Get()
  @ApiOperation({
    summary: 'List active promotional banners for storefront display',
  })
  @ApiQuery({ name: 'placement', required: false, enum: BANNER_PLACEMENTS })
  findAll(@Query('placement') placement?: BannerPlacement) {
    return this.bannersService.findAllPublic(placement ?? 'home_hero');
  }
}
