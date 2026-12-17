import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { Role } from '../../common/enums/role.enum';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminUpdateOrderDto } from './dto/admin-update-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { OrdersService } from './orders.service';

@ApiTags('Admin - Orders & Fulfillment')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @ApiOperation({
    summary: 'List all wholesale orders with buyer and internal seller info (Admin)',
  })
  @ApiQuery({ name: 'status', required: false, enum: OrderStatus })
  findAll(
    @Query() query: PaginationQueryDto,
    @Query('status') status?: OrderStatus,
  ) {
    return this.ordersService.findAllAdmin({ ...query, status });
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get order details with internal seller fulfillment info (Admin)',
  })
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.ordersService.findOneAdmin(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Edit order status, shipping fee, shipping address, PO number, or notes (Admin)',
  })
  patchOrder(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: AdminUpdateOrderDto,
  ) {
    return this.ordersService.updateByAdmin(id, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update wholesale order details (Admin)' })
  putOrder(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: AdminUpdateOrderDto,
  ) {
    return this.ordersService.updateByAdmin(id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update order status (Admin)' })
  updateStatus(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatus(id, dto.status);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete an order and restore stock if not yet delivered/cancelled (Admin)',
  })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.ordersService.removeByAdmin(id);
  }
}
