import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { SeoMetadataDto } from '../../common/dto/seo-metadata.dto';
import { Role } from '../../common/enums/role.enum';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateSeoRedirectDto } from './dto/create-seo-redirect.dto';
import { UpdateSeoRedirectDto } from './dto/update-seo-redirect.dto';
import { SeoService } from './seo.service';

@ApiTags('Admin - SEO Tools')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/seo')
export class AdminSeoController {
  constructor(private readonly seoService: SeoService) {}

  @Get('overview')
  @ApiOperation({
    summary: 'Get live SEO health score, audit issues, duplicates, and stats',
  })
  getOverview() {
    return this.seoService.getSeoOverviewAdmin();
  }

  @Get('redirects')
  @ApiOperation({ summary: 'List all SEO URL redirects (Admin)' })
  listRedirects() {
    return this.seoService.listRedirectsAdmin();
  }

  @Post('redirects')
  @ApiOperation({ summary: 'Create a 301/302/307/308 URL redirect (Admin)' })
  createRedirect(@Body() dto: CreateSeoRedirectDto) {
    return this.seoService.createRedirect(dto);
  }

  @Patch('redirects/:id')
  @ApiOperation({ summary: 'Update an SEO redirect rule (Admin)' })
  updateRedirect(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateSeoRedirectDto,
  ) {
    return this.seoService.updateRedirect(id, dto);
  }

  @Delete('redirects/:id')
  @ApiOperation({ summary: 'Delete an SEO redirect rule (Admin)' })
  deleteRedirect(@Param('id', ParseObjectIdPipe) id: string) {
    return this.seoService.deleteRedirect(id);
  }

  @Patch('products/:id')
  @ApiOperation({ summary: 'Update SEO metadata for a product (Admin)' })
  updateProductSeo(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: SeoMetadataDto,
  ) {
    return this.seoService.updateProductSeo(id, dto);
  }

  @Patch('categories/:id')
  @ApiOperation({ summary: 'Update SEO metadata for a category (Admin)' })
  updateCategorySeo(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: SeoMetadataDto,
  ) {
    return this.seoService.updateCategorySeo(id, dto);
  }
}
