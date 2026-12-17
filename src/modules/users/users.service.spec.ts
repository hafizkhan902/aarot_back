import { BadRequestException, ConflictException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { BuyerStatus } from '../../common/enums/buyer-status.enum';
import { Role } from '../../common/enums/role.enum';
import { User } from './schemas/user.schema';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let mockUserModel: any;

  beforeEach(async () => {
    const chain = {
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
    };

    mockUserModel = {
      find: jest.fn().mockReturnValue(chain),
      findOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      }),
      findByIdAndUpdate: jest.fn(),
      findByIdAndDelete: jest.fn(),
      countDocuments: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getModelToken(User.name), useValue: mockUserModel },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('filters user list by role, buyerStatus, and search term', async () => {
    await service.findAll({
      page: 1,
      limit: 10,
      role: Role.BUYER,
      buyerStatus: BuyerStatus.APPROVED,
      search: 'acme',
    });

    const filterArg = mockUserModel.find.mock.calls[0][0];
    expect(filterArg.role).toBe(Role.BUYER);
    expect(filterArg.buyerStatus).toBe(BuyerStatus.APPROVED);
    expect(filterArg.$or).toBeDefined();
  });

  it('prevents admin from deleting their own account', async () => {
    await expect(service.remove('admin-1', 'admin-1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects admin email update if email belongs to another user', async () => {
    mockUserModel.findOne.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ _id: 'other-user' }),
    });

    await expect(
      service.updateByAdmin('user-1', { email: 'taken@example.com' }),
    ).rejects.toThrow(ConflictException);
  });
});
