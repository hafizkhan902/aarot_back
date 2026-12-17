import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { PriceQuoteQueryDto } from './dto/price-quote-query.dto';
import { ProductQueryDto } from './dto/product-query.dto';
import { ProductsService } from './products.service';

@ApiTags('Products (Public Wholesale Catalog)')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Browse active wholesale products with MOQ and tiered pricing (seller info hidden)',
  })
  findAll(@Query() query: ProductQueryDto) {
    return this.productsService.findAllPublic(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get public wholesale product details (seller info hidden)',
  })
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.productsService.findByIdPublic(id);
  }

  @Get(':id/quote')
  @ApiOperation({
    summary: 'Calculate tiered wholesale unit price and validate MOQ for a quantity',
  })
  getQuote(
    @Param('id', ParseObjectIdPipe) id: string,
    @Query() query: PriceQuoteQueryDto,
  ) {
    return this.productsService.getPriceQuote(id, query.quantity);
  }
}
