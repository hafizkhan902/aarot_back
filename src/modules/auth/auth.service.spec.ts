import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { BuyerStatus } from '../../common/enums/buyer-status.enum';
import { Role } from '../../common/enums/role.enum';
import { SellersService } from '../sellers/sellers.service';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let mockUsersService: any;
  let mockSellersService: any;
  let mockJwtService: any;

  beforeEach(async () => {
    mockUsersService = {
      create: jest.fn(),
      findByEmailWithPassword: jest.fn(),
      updatePassword: jest.fn(),
    };
    mockSellersService = {
      findById: jest.fn(),
    };
    mockJwtService = {
      sign: jest.fn().mockReturnValue('signed-jwt-token'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: SellersService, useValue: mockSellersService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('registers users strictly as BUYER (no wholesaler registration) and strips password', async () => {
    mockUsersService.create.mockImplementation(async (data) => ({
      _id: 'user-id-1',
      ...data,
      toObject() {
        return { _id: 'user-id-1', ...data };
      },
    }));

    const result = await service.register({
      email: 'buyer@example.com',
      password: 'Password123!',
      fullName: 'Sara Rahman',
      companyName: 'Acme Retail',
    });

    expect(mockUsersService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        role: Role.BUYER,
        buyerStatus: BuyerStatus.APPROVED,
      }),
    );
    expect(result.accessToken).toBe('signed-jwt-token');
    expect((result.user as any).password).toBeUndefined();
  });

  it('logs in a seller user with sellerId and live canEditProducts permission', async () => {
    const hash = await bcrypt.hash('SellerPass123!', 10);
    mockUsersService.findByEmailWithPassword.mockResolvedValue({
      _id: 'seller-user-1',
      email: 'seller@example.com',
      password: hash,
      role: Role.SELLER,
      buyerStatus: BuyerStatus.APPROVED,
      sellerId: 'seller-profile-1',
      canEditProducts: false,
      toObject() {
        return {
          _id: 'seller-user-1',
          email: 'seller@example.com',
          password: hash,
          role: Role.SELLER,
          buyerStatus: BuyerStatus.APPROVED,
          sellerId: 'seller-profile-1',
          canEditProducts: this.canEditProducts,
        };
      },
    });
    mockSellersService.findById.mockResolvedValue({
      _id: 'seller-profile-1',
      isActive: true,
      canEditProducts: true,
    });

    const result = await service.login({
      email: 'seller@example.com',
      password: 'SellerPass123!',
    });

    expect(mockJwtService.sign).toHaveBeenCalledWith({
      sub: 'seller-user-1',
      email: 'seller@example.com',
      role: Role.SELLER,
      sellerId: 'seller-profile-1',
      canEditProducts: true,
    });
    expect(result.user.sellerId).toBe('seller-profile-1');
    expect(result.user.canEditProducts).toBe(true);
  });

  it('rejects inactive seller profile login', async () => {
    const hash = await bcrypt.hash('SellerPass123!', 10);
    mockUsersService.findByEmailWithPassword.mockResolvedValue({
      _id: 'seller-user-2',
      email: 'inactive@example.com',
      password: hash,
      role: Role.SELLER,
      buyerStatus: BuyerStatus.APPROVED,
      sellerId: 'seller-profile-2',
    });
    mockSellersService.findById.mockResolvedValue({
      _id: 'seller-profile-2',
      isActive: false,
      canEditProducts: false,
    });

    await expect(
      service.login({
        email: 'inactive@example.com',
        password: 'SellerPass123!',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects suspended buyer login', async () => {
    const hash = await bcrypt.hash('Password123!', 10);
    mockUsersService.findByEmailWithPassword.mockResolvedValue({
      _id: 'user-id-2',
      email: 'suspended@example.com',
      password: hash,
      role: Role.BUYER,
      buyerStatus: BuyerStatus.SUSPENDED,
    });

    await expect(
      service.login({
        email: 'suspended@example.com',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects invalid password', async () => {
    const hash = await bcrypt.hash('CorrectPass123!', 10);
    mockUsersService.findByEmailWithPassword.mockResolvedValue({
      _id: 'user-id-3',
      email: 'buyer@example.com',
      password: hash,
      role: Role.BUYER,
      buyerStatus: BuyerStatus.APPROVED,
    });

    await expect(
      service.login({
        email: 'buyer@example.com',
        password: 'WrongPassword!',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects changePassword when newPassword and confirmPassword differ', async () => {
    await expect(
      service.changePassword('seller-user-1', {
        newPassword: 'NewPassword123!',
        confirmPassword: 'DifferentPassword123!',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mockUsersService.updatePassword).not.toHaveBeenCalled();
  });

  it('changes password and clears mustChangePassword flag', async () => {
    mockUsersService.updatePassword.mockResolvedValue({
      _id: 'seller-user-1',
      email: 'seller@example.com',
      role: Role.SELLER,
      sellerId: 'seller-profile-1',
      canEditProducts: false,
      mustChangePassword: false,
      toObject() {
        return {
          _id: 'seller-user-1',
          email: 'seller@example.com',
          role: Role.SELLER,
          sellerId: 'seller-profile-1',
          canEditProducts: false,
          mustChangePassword: false,
        };
      },
    });

    const result = await service.changePassword('seller-user-1', {
      newPassword: 'NewPassword123!',
      confirmPassword: 'NewPassword123!',
    });

    expect(mockUsersService.updatePassword).toHaveBeenCalledWith(
      'seller-user-1',
      expect.any(String),
    );
    expect(result.accessToken).toBe('signed-jwt-token');
    expect((result.user as any).mustChangePassword).toBe(false);
  });
});
