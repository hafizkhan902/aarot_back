import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { BuyerStatus } from '../../common/enums/buyer-status.enum';
import { Role } from '../../common/enums/role.enum';
import { SellersService } from '../sellers/sellers.service';
import { UserDocument } from '../users/schemas/user.schema';
import { UsersService } from '../users/users.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly sellersService: SellersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const user = await this.usersService.create({
      email: dto.email,
      password: hashedPassword,
      fullName: dto.fullName,
      companyName: dto.companyName,
      taxId: dto.taxId,
      phone: dto.phone,
      shippingAddress: dto.shippingAddress,
      role: Role.BUYER,
      buyerStatus: BuyerStatus.APPROVED,
    });

    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmailWithPassword(dto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.password);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (
      (user.role === Role.BUYER || user.role === Role.SELLER) &&
      (user.buyerStatus === BuyerStatus.SUSPENDED ||
        user.buyerStatus === BuyerStatus.REJECTED)
    ) {
      throw new ForbiddenException(
        `Account is ${user.buyerStatus}. Contact support.`,
      );
    }

    if (user.role === Role.SELLER) {
      let seller = user.sellerId
        ? await this.sellersService.findById(user.sellerId.toString())
        : await this.sellersService.findByAccountUserId(user._id.toString());

      if (!seller) {
        throw new ForbiddenException(
          'Seller account is not linked to a seller profile.',
        );
      }
      if (!user.sellerId) {
        user.sellerId = seller._id;
      }
      if (!seller.isActive) {
        throw new ForbiddenException(
          'Seller profile is inactive. Contact admin.',
        );
      }
      user.canEditProducts = Boolean(seller.canEditProducts);
    }

    return this.buildAuthResponse(user);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException(
        'New password and confirm password do not match',
      );
    }

    const hashedPassword = await bcrypt.hash(dto.newPassword, 10);
    const updatedUser = await this.usersService.updatePassword(
      userId,
      hashedPassword,
    );

    return this.buildAuthResponse(updatedUser);
  }

  private buildAuthResponse(user: UserDocument) {
    const sellerId = user.sellerId ? user.sellerId.toString() : undefined;
    const isSeller = user.role === Role.SELLER;
    const mustChangePassword = Boolean(user.mustChangePassword);

    const payload = {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      ...(sellerId ? { sellerId } : {}),
      ...(isSeller ? { canEditProducts: Boolean(user.canEditProducts) } : {}),
    };

    const userObject = user.toObject() as unknown as Record<string, unknown>;
    delete userObject.password;
    userObject.mustChangePassword = mustChangePassword;
    if (sellerId) {
      userObject.sellerId = sellerId;
    }
    if (isSeller) {
      userObject.canEditProducts = Boolean(user.canEditProducts);
    }

    return {
      accessToken: this.jwtService.sign(payload),
      user: userObject,
    };
  }
}
