import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SeoService } from './seo.service';

@ApiTags('SEO (Public)')
@Controller('seo')
export class SeoController {
  constructor(private readonly seoService: SeoService) {}

  @Get('redirects')
  @ApiOperation({ summary: 'List active URL redirects' })
  listRedirects() {
    return this.seoService.listPublicRedirects();
  }

  @Get('resolve-redirect')
  @ApiOperation({ summary: 'Resolve an active redirect rule for a path' })
  @ApiQuery({ name: 'path', required: true, example: '/old-category' })
  resolveRedirect(@Query('path') path = '/') {
    return this.seoService.resolveRedirect(path);
  }
}
