import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { Role } from '../../common/enums/role.enum';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SellerOrderQueryDto } from './dto/seller-order-query.dto';
import { SellerProductQueryDto } from './dto/seller-product-query.dto';
import { SellerUpdateProductDto } from './dto/seller-update-product.dto';
import { SellerPortalService } from './seller-portal.service';

@ApiTags('Seller Portal (Authenticated Seller)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SELLER)
@Controller('seller')
export class SellerPortalController {
  constructor(private readonly sellerPortalService: SellerPortalService) {}

  @Get('me')
  @ApiOperation({
    summary: 'Get authenticated seller profile, assigned products, insights, and permissions',
  })
  getMyProfileAndInsights(@CurrentUser() user: AuthenticatedUser) {
    return this.sellerPortalService.getMyInsights(user);
  }

  @Get('profile')
  @ApiOperation({
    summary: 'Alias for GET /seller/me — seller profile, assigned products, and insights',
  })
  getMyProfileAlias(@CurrentUser() user: AuthenticatedUser) {
    return this.sellerPortalService.getMyInsights(user);
  }

  @Get('products')
  @ApiOperation({
    summary: 'List products assigned to the authenticated seller',
  })
  findMyProducts(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: SellerProductQueryDto,
  ) {
    return this.sellerPortalService.findMyProducts(user, query);
  }

  @Get('products/:id')
  @ApiOperation({
    summary: 'Get a single product assigned to the authenticated seller',
  })
  findMyProductById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseObjectIdPipe) id: string,
  ) {
    return this.sellerPortalService.findMyProductById(user, id);
  }

  @Patch('products/:id')
  @ApiOperation({
    summary:
      'Edit product belonging to the authenticated seller (requires canEditProducts === true)',
  })
  updateMyProduct(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: SellerUpdateProductDto,
  ) {
    return this.sellerPortalService.updateMyProduct(user, id, dto);
  }

  @Get('orders')
  @ApiOperation({
    summary: 'List orders containing items supplied by the authenticated seller',
  })
  @ApiQuery({ name: 'status', required: false, enum: OrderStatus })
  findMyOrders(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: SellerOrderQueryDto,
  ) {
    return this.sellerPortalService.findMyOrders(user, query);
  }
}
