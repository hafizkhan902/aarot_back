import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Sector } from '../../common/enums/sector.enum';
import { ProductQueryDto } from '../products/dto/product-query.dto';
import { SectorsService } from './sectors.service';

@ApiTags('Sectors (Khaddo, Bostro, Basosthan)')
@Controller('sectors')
export class SectorsController {
  constructor(private readonly sectorsService: SectorsService) {}

  @Get()
  @ApiOperation({
    summary:
      'List all 3 wholesale sectors (khaddo, bostro, basosthan) with active category & product counts',
  })
  findAll() {
    return this.sectorsService.findAllSummary();
  }

  @Get(':slug')
  @ApiOperation({
    summary:
      'Get sector details, its sub-categories, and filtered products (supports ?category=<ObjectId>)',
  })
  @ApiParam({ name: 'slug', enum: Sector })
  findOne(@Param('slug') slug: string, @Query() query: ProductQueryDto) {
    return this.sectorsService.findBySlug(slug, query);
  }
}
