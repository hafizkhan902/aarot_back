import { BadRequestException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Sector } from '../../common/enums/sector.enum';
import { CategoriesService } from '../categories/categories.service';
import { SellersService } from '../sellers/sellers.service';
import { ProductsService } from './products.service';
import { Product } from './schemas/product.schema';

describe('ProductsService', () => {
  let service: ProductsService;
  let mockProductModel: any;
  let mockCategoriesService: any;

  const samplePublicProduct = {
    _id: '65f1a2b3c4d5e6f7a8b9c0d1',
    sku: 'WH-COF-1001',
    name: 'Roasted Coffee Beans',
    sector: Sector.KHADDO,
    unit: 'bag',
    moq: 10,
    orderIncrement: 5,
    basePrice: 24,
    pricingTiers: [
      { minQuantity: 10, maxQuantity: 49, unitPrice: 22 },
      { minQuantity: 50, unitPrice: 19.5 },
    ],
    stockQuantity: 100,
    isActive: true,
  };

  beforeEach(async () => {
    const chain = {
      select: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(samplePublicProduct),
    };

    mockProductModel = jest.fn().mockImplementation((data) => ({
      ...data,
      save: jest.fn().mockResolvedValue({
        _id: '65f1a2b3c4d5e6f7a8b9c0d9',
        ...data,
      }),
    }));
    mockProductModel.findOne = jest.fn().mockReturnValue(chain);
    mockProductModel.findById = jest.fn().mockReturnValue(chain);
    mockProductModel.findByIdAndDelete = jest.fn();
    mockProductModel.db = {
      models: {
        Cart: {
          updateMany: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
          }),
        },
      },
    };
    mockProductModel.find = jest.fn().mockReturnValue({
      ...chain,
      exec: jest.fn().mockResolvedValue([samplePublicProduct]),
    });
    mockProductModel.countDocuments = jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue(1),
    });

    mockCategoriesService = {
      findById: jest.fn().mockResolvedValue({
        _id: '65f1a2b3c4d5e6f7a8b9c0a1',
        name: 'Beverages & Coffee',
        sector: Sector.KHADDO,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: getModelToken(Product.name), useValue: mockProductModel },
        { provide: CategoriesService, useValue: mockCategoriesService },
        { provide: SellersService, useValue: { findById: jest.fn() } },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  it('excludes internal seller fields in public product queries', async () => {
    await service.findByIdPublic('65f1a2b3c4d5e6f7a8b9c0d1');
    const queryChain = mockProductModel.findOne.mock.results[0].value;
    expect(queryChain.select).toHaveBeenCalledWith(
      '-seller -sellerSku -costPrice -internalNotes +marginType +marginValue',
    );
  });

  it('includes and populates seller details in admin product queries', async () => {
    await service.findByIdAdmin('65f1a2b3c4d5e6f7a8b9c0d1');
    const queryChain = mockProductModel.findById.mock.results[0].value;
    expect(queryChain.select).toHaveBeenCalledWith(
      '+seller +sellerSku +costPrice +internalNotes +marginType +marginValue',
    );
    expect(queryChain.populate).toHaveBeenCalledWith('seller');
  });

  it('computes tiered wholesale quote and validates MOQ', async () => {
    const quote = await service.getPriceQuote('65f1a2b3c4d5e6f7a8b9c0d1', 50);
    expect(quote.unitPrice).toBe(19.5);
    expect(quote.lineTotal).toBe(975);
    expect(quote.totalSavings).toBe(225);
    expect(quote.inStock).toBe(true);
  });

  it('filters available products for admin when sector, category, isActive, and inStockOnly are set', async () => {
    await service.findAllAdmin({
      sector: Sector.KHADDO,
      category: '65f1a2b3c4d5e6f7a8b9c0a1',
      isActive: true,
      inStockOnly: true,
    });
    expect(mockProductModel.find).toHaveBeenCalledWith({
      sector: Sector.KHADDO,
      category: '65f1a2b3c4d5e6f7a8b9c0a1',
      isActive: true,
      stockQuantity: { $gt: 0 },
    });
  });

  it('auto-derives product sector from selected category when omitted in create', async () => {
    mockProductModel.findOne.mockReturnValueOnce({
      exec: jest.fn().mockResolvedValue(null),
    });

    await service.create({
      sku: 'WH-KH-1',
      name: 'Basmati Rice 25kg',
      category: '65f1a2b3c4d5e6f7a8b9c0a1',
      moq: 10,
      basePrice: 30,
      stockQuantity: 100,
    });

    expect(mockProductModel).toHaveBeenCalledWith(
      expect.objectContaining({
        sector: Sector.KHADDO,
      }),
    );
  });

  it('rejects product creation when explicit sector conflicts with category sector', async () => {
    await expect(
      service.create({
        sku: 'WH-KH-2',
        name: 'Cotton Shirt',
        category: '65f1a2b3c4d5e6f7a8b9c0a1',
        sector: Sector.BOSTRO,
        moq: 10,
        basePrice: 20,
        stockQuantity: 50,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('deletes a product and removes stale references from carts', async () => {
    mockProductModel.findByIdAndDelete.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ _id: '65f1a2b3c4d5e6f7a8b9c0d1' }),
    });

    const result = await service.remove('65f1a2b3c4d5e6f7a8b9c0d1');
    expect(result).toEqual({ deleted: true, id: '65f1a2b3c4d5e6f7a8b9c0d1' });
    expect(mockProductModel.db.models.Cart.updateMany).toHaveBeenCalledWith(
      {},
      { $pull: { items: { product: '65f1a2b3c4d5e6f7a8b9c0d1' } } },
    );
  });
});
