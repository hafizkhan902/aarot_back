import { BadRequestException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Sector } from '../../common/enums/sector.enum';
import { CategoriesService } from './categories.service';
import { Category } from './schemas/category.schema';

describe('CategoriesService', () => {
  let service: CategoriesService;
  let mockCategoryModel: any;

  beforeEach(async () => {
    const chain = {
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
    };

    mockCategoryModel = jest.fn().mockImplementation((data) => ({
      ...data,
      save: jest.fn().mockResolvedValue({ _id: 'cat-new', ...data }),
    }));
    mockCategoryModel.find = jest.fn().mockReturnValue(chain);
    mockCategoryModel.findOne = jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    });
    mockCategoryModel.findById = jest.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriesService,
        { provide: getModelToken(Category.name), useValue: mockCategoryModel },
      ],
    }).compile();

    service = module.get<CategoriesService>(CategoriesService);
  });

  it('filters active categories by sector', async () => {
    await service.findAll({ includeInactive: false, sector: Sector.KHADDO });
    expect(mockCategoryModel.find).toHaveBeenCalledWith({
      isActive: true,
      sector: Sector.KHADDO,
    });
  });

  it('rejects creating a subcategory whose parent belongs to a different sector', async () => {
    mockCategoryModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: 'parent-1',
        sector: Sector.BOSTRO,
      }),
    });

    await expect(
      service.create({
        name: 'Spices',
        sector: Sector.KHADDO,
        parentCategory: 'parent-1',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
