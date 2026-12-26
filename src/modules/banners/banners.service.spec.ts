import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { BannersService } from './banners.service';
import { Banner } from './schemas/banner.schema';

function makeExec<T>(val: T) {
  return {
    sort: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue(val),
  };
}

describe('BannersService', () => {
  let service: BannersService;
  let mockBannerModel: any;

  beforeEach(async () => {
    mockBannerModel = Object.assign(
      jest.fn((dto) => ({
        ...dto,
        save: jest.fn().mockResolvedValue({ _id: 'banner-1', ...dto }),
      })),
      {
        find: jest.fn(),
        findById: jest.fn(),
        findByIdAndUpdate: jest.fn(),
        findByIdAndDelete: jest.fn(),
      },
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BannersService,
        { provide: getModelToken(Banner.name), useValue: mockBannerModel },
      ],
    }).compile();

    service = module.get<BannersService>(BannersService);
  });

  it('creates an active campaign banner with multiple slide images', async () => {
    const created = await service.create({
      title: '  Eid Wholesale Sale  ',
      images: [
        'https://res.cloudinary.com/demo/image/upload/banner-1.jpg',
        'https://res.cloudinary.com/demo/image/upload/banner-2.jpg',
      ],
      linkUrl: '/sector/khaddo',
    });

    expect(created.title).toBe('Eid Wholesale Sale');
    expect(created.imageUrl).toBe(
      'https://res.cloudinary.com/demo/image/upload/banner-1.jpg',
    );
    expect(created.images).toHaveLength(2);
    expect(created.placement).toBe('home_hero');
    expect(created.isActive).toBe(true);
    expect(created.sortOrder).toBe(0);
  });

  it('rejects campaign creation when no images are attached', async () => {
    await expect(
      service.create({
        title: 'No image banner',
        images: [],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects banners where end date precedes start date', async () => {
    await expect(
      service.create({
        title: 'Invalid schedule',
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/b.jpg',
        startsAt: '2026-12-30T00:00:00.000Z',
        endsAt: '2026-12-20T00:00:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('lists active public banners ordered by sortOrder and recency', async () => {
    const items = [
      {
        _id: 'b1',
        title: 'Top Promo',
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/b.jpg',
        images: ['https://res.cloudinary.com/demo/image/upload/b.jpg'],
        sortOrder: 0,
        isActive: true,
      },
    ];
    mockBannerModel.find.mockReturnValue(makeExec(items));

    const result = await service.findAllPublic('home_hero');
    expect(result).toEqual(items);
    expect(mockBannerModel.find).toHaveBeenCalledTimes(1);
  });

  it('throws NotFoundException when updating a missing banner', async () => {
    mockBannerModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    });
    await expect(
      service.update('missing-id', { title: 'Updated' }),
    ).rejects.toThrow(NotFoundException);
  });
});
