import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { Product } from '../products/schemas/product.schema';
import { CartService } from './cart.service';
import { Cart } from './schemas/cart.schema';

describe('CartService', () => {
  let service: CartService;
  let mockCartModel: any;
  let mockProductModel: any;

  const userId = new Types.ObjectId().toString();
  const userObjectId = new Types.ObjectId(userId);
  const productId = new Types.ObjectId();

  beforeEach(async () => {
    mockCartModel = {
      findOneAndUpdate: jest.fn(),
      findOne: jest.fn(),
    };

    mockProductModel = {
      find: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]),
        }),
      }),
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartService,
        { provide: getModelToken(Cart.name), useValue: mockCartModel },
        { provide: getModelToken(Product.name), useValue: mockProductModel },
      ],
    }).compile();

    service = module.get<CartService>(CartService);
  });

  it('uses atomic upsert in getCart', async () => {
    const cartDoc = {
      _id: new Types.ObjectId(),
      user: userObjectId,
      items: [],
    };
    mockCartModel.findOneAndUpdate.mockReturnValue({
      exec: jest.fn().mockResolvedValue(cartDoc),
    });

    const res = await service.getCart(userId);

    expect(mockCartModel.findOneAndUpdate).toHaveBeenCalledWith(
      { user: userObjectId },
      { $setOnInsert: { user: userObjectId, items: [] } },
      { new: true, upsert: true },
    );
    expect(res.items).toEqual([]);
  });

  it('recovers gracefully from E11000 duplicate key race during concurrent cart creation', async () => {
    const existingCart = {
      _id: new Types.ObjectId(),
      user: userObjectId,
      items: [{ product: productId, quantity: 10 }],
      save: jest.fn().mockResolvedValue(true),
    };

    mockCartModel.findOneAndUpdate.mockReturnValue({
      exec: jest.fn().mockRejectedValue({ code: 11000 }),
    });
    mockCartModel.findOne.mockReturnValue({
      exec: jest.fn().mockResolvedValue(existingCart),
    });

    const productDoc = {
      _id: productId,
      sku: 'WH-1',
      name: 'Coffee Beans',
      slug: 'coffee-beans',
      unit: 'bag',
      packSize: 1,
      moq: 10,
      orderIncrement: 5,
      basePrice: 24,
      pricingTiers: [{ minQuantity: 10, unitPrice: 20 }],
      stockQuantity: 100,
      images: [],
      isActive: true,
    };

    mockProductModel.findOne.mockReturnValue({
      select: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(productDoc),
      }),
    });
    mockProductModel.find.mockReturnValue({
      select: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([productDoc]),
      }),
    });

    const res = await service.addItem(userId, {
      productId: productId.toString(),
      quantity: 5,
    });

    expect(mockCartModel.findOne).toHaveBeenCalledWith({ user: userObjectId });
    expect(existingCart.save).toHaveBeenCalled();
    expect(res.items[0].quantity).toBe(15);
    expect(res.summary.subtotal).toBe(300);
  });
});
