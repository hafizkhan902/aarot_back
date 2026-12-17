import { NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Sector } from '../../common/enums/sector.enum';
import { CategoriesService } from '../categories/categories.service';
import { Category } from '../categories/schemas/category.schema';
import { ProductsService } from '../products/products.service';
import { Product } from '../products/schemas/product.schema';
import { SectorsService } from './sectors.service';

describe('SectorsService', () => {
  let service: SectorsService;
  let mockCategoryModel: any;
  let mockProductModel: any;
  let mockCategoriesService: any;
  let mockProductsService: any;

  beforeEach(async () => {
    mockCategoryModel = {
      aggregate: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([
          { _id: Sector.KHADDO, count: 3 },
          { _id: Sector.BOSTRO, count: 2 },
        ]),
      }),
    };
    mockProductModel = {
      aggregate: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([
          { _id: Sector.KHADDO, count: 12 },
          { _id: Sector.BASOSTHAN, count: 4 },
        ]),
      }),
    };
    mockCategoriesService = {
      findAll: jest.fn().mockResolvedValue([{ _id: 'cat-1', name: 'Rice' }]),
    };
    mockProductsService = {
      findAllPublic: jest.fn().mockResolvedValue({
        items: [{ _id: 'prod-1', name: 'Miniket Rice' }],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SectorsService,
        { provide: getModelToken(Category.name), useValue: mockCategoryModel },
        { provide: getModelToken(Product.name), useValue: mockProductModel },
        { provide: CategoriesService, useValue: mockCategoriesService },
        { provide: ProductsService, useValue: mockProductsService },
      ],
    }).compile();

    service = module.get<SectorsService>(SectorsService);
  });

  it('returns summary counts for all three sectors', async () => {
    const summary = await service.findAllSummary();
    expect(summary).toHaveLength(3);
    expect(summary[0]).toMatchObject({
      slug: Sector.KHADDO,
      categoryCount: 3,
      productCount: 12,
    });
    expect(summary[1]).toMatchObject({
      slug: Sector.BOSTRO,
      categoryCount: 2,
      productCount: 0,
    });
    expect(summary[2]).toMatchObject({
      slug: Sector.BASOSTHAN,
      categoryCount: 0,
      productCount: 4,
    });
  });

  it('returns sector categories and filtered products for valid slug', async () => {
    const result = await service.findBySlug('khaddo', {
      category: 'cat-1',
      page: 1,
    });

    expect(result.sector.slug).toBe(Sector.KHADDO);
    expect(mockCategoriesService.findAll).toHaveBeenCalledWith({
      includeInactive: false,
      sector: Sector.KHADDO,
    });
    expect(mockProductsService.findAllPublic).toHaveBeenCalledWith({
      category: 'cat-1',
      page: 1,
      sector: Sector.KHADDO,
    });
  });

  it('throws NotFoundException for unknown sector slug', async () => {
    await expect(service.findBySlug('unknown', {})).rejects.toThrow(
      NotFoundException,
    );
  });
});
