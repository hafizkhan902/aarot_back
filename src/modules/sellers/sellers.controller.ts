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
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { Role } from '../../common/enums/role.enum';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateSellerDto } from './dto/create-seller.dto';
import { UpdateSellerDto } from './dto/update-seller.dto';
import { SellersService } from './sellers.service';

@ApiTags('Admin - Sellers (Internal Only)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/sellers')
export class SellersController {
  constructor(private readonly sellersService: SellersService) {}

  @Post()
  @ApiOperation({
    summary: 'Add internal seller/wholesaler record (Admin only; never visible to users)',
  })
  create(@Body() dto: CreateSellerDto) {
    return this.sellersService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List internal sellers (Admin only)' })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  findAll(
    @Query() query: PaginationQueryDto,
    @Query('isActive') isActive?: string,
  ) {
    return this.sellersService.findAll({
      ...query,
      isActive:
        isActive === 'true' ? true : isActive === 'false' ? false : undefined,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get internal seller details (Admin only)' })
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.sellersService.findById(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update internal seller details (Admin only)' })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateSellerDto,
  ) {
    return this.sellersService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete internal seller record (Admin only)' })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.sellersService.remove(id);
  }
}
