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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto';
import { UpdateBuyerStatusDto } from './dto/update-buyer-status.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { UsersService } from './users.service';

@ApiTags('Admin - Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'List all users with optional role/status filters (Admin)' })
  findAll(@Query() query: UserQueryDto) {
    return this.usersService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single user details by ID (Admin)' })
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.usersService.findById(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit any user profile, role, or buyer status (Admin)' })
  patchUser(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: AdminUpdateUserDto,
  ) {
    return this.usersService.updateByAdmin(id, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update user details (Admin)' })
  putUser(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: AdminUpdateUserDto,
  ) {
    return this.usersService.updateByAdmin(id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update buyer account status (Admin)' })
  updateBuyerStatus(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateBuyerStatusDto,
  ) {
    return this.usersService.updateBuyerStatus(id, dto.buyerStatus);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a user account (Admin)' })
  remove(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.usersService.remove(id, admin.userId);
  }
}
