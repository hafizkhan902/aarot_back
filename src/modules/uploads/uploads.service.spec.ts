import {
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '../../common/enums/role.enum';
import { SellersService } from '../sellers/sellers.service';
import { UsersService } from '../users/users.service';
import { UploadsService } from './uploads.service';

describe('UploadsService', () => {
  let service: UploadsService;
  let mockConfigService: { get: jest.Mock };
  let mockUsersService: { findById: jest.Mock };
  let mockSellersService: { findById: jest.Mock; findByAccountUserId: jest.Mock };

  const validPngBuffer = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);

  beforeEach(async () => {
    mockConfigService = {
      get: jest.fn((key: string) => {
        const map: Record<string, string> = {
          'cloudinary.cloudName': 'demo-cloud',
          'cloudinary.apiKey': '123456',
          'cloudinary.apiSecret': 'super-secret',
          'cloudinary.folder': 'aarot/products',
        };
        return map[key] ?? '';
      }),
    };
    mockUsersService = {
      findById: jest.fn(),
    };
    mockSellersService = {
      findById: jest.fn(),
      findByAccountUserId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadsService,
        { provide: ConfigService, useValue: mockConfigService },
        { provide: UsersService, useValue: mockUsersService },
        { provide: SellersService, useValue: mockSellersService },
      ],
    }).compile();

    service = module.get<UploadsService>(UploadsService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rejects buyers from uploading product images', async () => {
    await expect(
      service.uploadProductImage(
        { userId: 'u1', email: 'b@test.local', role: Role.BUYER },
        {
          originalname: 'test.png',
          mimetype: 'image/png',
          size: validPngBuffer.length,
          buffer: validPngBuffer,
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects sellers without canEditProducts permission', async () => {
    mockUsersService.findById.mockResolvedValue({
      _id: 'u2',
      role: Role.SELLER,
      sellerId: 's1',
      mustChangePassword: false,
    });
    mockSellersService.findById.mockResolvedValue({
      _id: 's1',
      isActive: true,
      canEditProducts: false,
    });

    await expect(
      service.uploadProductImage(
        { userId: 'u2', email: 's@test.local', role: Role.SELLER },
        {
          originalname: 'test.png',
          mimetype: 'image/png',
          size: validPngBuffer.length,
          buffer: validPngBuffer,
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects spoofed files whose magic bytes do not match image MIME type', async () => {
    await expect(
      service.uploadProductImage(
        { userId: 'admin1', email: 'a@test.local', role: Role.ADMIN },
        {
          originalname: 'evil.png',
          mimetype: 'image/png',
          size: 20,
          buffer: Buffer.from('<script>alert(1)</script>'),
        },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws ServiceUnavailableException when Cloudinary credentials are missing', async () => {
    mockConfigService.get.mockReturnValue('');

    await expect(
      service.uploadProductImage(
        { userId: 'admin1', email: 'a@test.local', role: Role.ADMIN },
        {
          originalname: 'valid.png',
          mimetype: 'image/png',
          size: validPngBuffer.length,
          buffer: validPngBuffer,
        },
      ),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('signs parameters and uploads valid images to Cloudinary', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        secure_url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/aarot/products/item.png',
        public_id: 'aarot/products/item',
        width: 800,
        height: 800,
        format: 'png',
        bytes: 1234,
      }),
    } as Response);

    const res = await service.uploadProductImage(
      { userId: 'admin1', email: 'a@test.local', role: Role.ADMIN },
      {
        originalname: 'item.png',
        mimetype: 'image/png',
        size: validPngBuffer.length,
        buffer: validPngBuffer,
      },
    );

    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.cloudinary.com/v1_1/demo-cloud/image/upload',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(res.url).toBe(
      'https://res.cloudinary.com/demo-cloud/image/upload/v1/aarot/products/item.png',
    );
    expect(res.publicId).toBe('aarot/products/item');
  });
});
