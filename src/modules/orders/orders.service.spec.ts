import { BadRequestException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { BuyerStatus } from '../../common/enums/buyer-status.enum';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { Cart } from '../cart/schemas/cart.schema';
import { Product } from '../products/schemas/product.schema';
import { User } from '../users/schemas/user.schema';
import { OrdersService } from './orders.service';
import { Order } from './schemas/order.schema';

describe('OrdersService', () => {
  let service: OrdersService;
  let mockOrderModel: any;
  let mockProductModel: any;
  let mockCartModel: any;
  let mockUserModel: any;

  const buyerId = new Types.ObjectId().toString();
  const productId = new Types.ObjectId();
  const sellerId = new Types.ObjectId();

  const approvedBuyer = {
    _id: buyerId,
    buyerStatus: BuyerStatus.APPROVED,
    shippingAddress: {
      street: '100 Market St',
      city: 'Dhaka',
      postalCode: '1000',
      country: 'BD',
    },
  };

  const sampleProduct = {
    _id: productId,
    sku: 'WH-COF-1001',
    name: 'Roasted Coffee Beans',
    unit: 'bag',
    packSize: 1,
    moq: 10,
    orderIncrement: 5,
    basePrice: 24,
    pricingTiers: [
      { minQuantity: 10, maxQuantity: 49, unitPrice: 22 },
      { minQuantity: 50, unitPrice: 19.5 },
    ],
    stockQuantity: 200,
    isActive: true,
    seller: sellerId,
    costPrice: 13.5,
  };

  beforeEach(async () => {
    mockUserModel = {
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(approvedBuyer),
      }),
    };

    mockProductModel = {
      find: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([sampleProduct]),
        }),
      }),
      findOneAndUpdate: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(sampleProduct),
      }),
      updateOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
      }),
    };

    mockCartModel = {
      findOne: jest.fn(),
      updateOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
      }),
    };

    const createdOrderId = new Types.ObjectId();
    const buyerSafeOrder = {
      _id: createdOrderId,
      orderNumber: 'WH-20261209-ABC123',
      status: OrderStatus.PENDING,
      subtotal: 975,
      totalSavings: 225,
      totalAmount: 975,
    };

    mockOrderModel = {
      create: jest.fn().mockResolvedValue({ _id: createdOrderId }),
      findOne: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(buyerSafeOrder),
        }),
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: getModelToken(Order.name), useValue: mockOrderModel },
        { provide: getModelToken(Product.name), useValue: mockProductModel },
        { provide: getModelToken(Cart.name), useValue: mockCartModel },
        { provide: getModelToken(User.name), useValue: mockUserModel },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
  });

  it('creates an order with tiered pricing and strips seller fields in buyer response', async () => {
    const result = await service.createOrder(buyerId, {
      items: [{ productId: productId.toString(), quantity: 50 }],
      poNumber: 'PO-1001',
    });

    expect(mockOrderModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        subtotal: 975,
        totalSavings: 225,
        totalAmount: 975,
        poNumber: 'PO-1001',
      }),
    );
    expect(mockOrderModel.findOne().select).toHaveBeenCalledWith(
      '-items.seller -items.costPrice',
    );
    expect(result.subtotal).toBe(975);
  });

  it('rejects checkout if quantity violates MOQ', async () => {
    await expect(
      service.createOrder(buyerId, {
        items: [{ productId: productId.toString(), quantity: 5 }],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mockOrderModel.create).not.toHaveBeenCalled();
  });
});
