import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AssignSellerProductsDto } from './dto/assign-seller-products.dto';
import { CreateSellerAccountDto } from './dto/create-seller-account.dto';
import { SellerProductQueryDto } from './dto/seller-product-query.dto';
import { UpdateSellerPermissionsDto } from './dto/update-seller-permissions.dto';
import { SellerPortalService } from './seller-portal.service';

@ApiTags('Admin - Sellers (Internal Only)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/sellers')
export class AdminSellersInsightsController {
  constructor(private readonly sellerPortalService: SellerPortalService) {}

  @Get(':id/insights')
  @ApiOperation({
    summary:
      'Get seller insights: linked account, permissions, products, order counts, units sold, and revenue (Admin)',
  })
  getInsights(@Param('id', ParseObjectIdPipe) id: string) {
    return this.sellerPortalService.getSellerInsights(id, true);
  }

  @Get(':id/products')
  @ApiOperation({
    summary: 'List products assigned to this seller (Admin)',
  })
  getSellerProducts(
    @Param('id', ParseObjectIdPipe) id: string,
    @Query() query: SellerProductQueryDto,
  ) {
    return this.sellerPortalService.getSellerProductsAdmin(id, query);
  }

  @Post(':id/products')
  @ApiOperation({
    summary: 'Assign existing products to this seller profile (Admin)',
  })
  assignProducts(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: AssignSellerProductsDto,
  ) {
    return this.sellerPortalService.assignProductsToSeller(id, dto.productIds);
  }

  @Delete(':id/products/:productId')
  @ApiOperation({
    summary: 'Unassign a product from this seller profile (Admin)',
  })
  unassignProduct(
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('productId', ParseObjectIdPipe) productId: string,
  ) {
    return this.sellerPortalService.unassignProductFromSeller(id, productId);
  }

  @Post(':id/account')
  @ApiOperation({
    summary:
      'Create a dedicated login account (role: seller) linked to this seller profile (Admin)',
  })
  createAccount(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: CreateSellerAccountDto,
  ) {
    return this.sellerPortalService.createSellerAccount(id, dto);
  }

  @Patch(':id/permissions')
  @ApiOperation({
    summary:
      'Grant or revoke product editing permission for this seller (Admin)',
  })
  updatePermissions(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateSellerPermissionsDto,
  ) {
    return this.sellerPortalService.updateSellerPermissions(id, dto);
  }
}
