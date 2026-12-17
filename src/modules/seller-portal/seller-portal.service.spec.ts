import { ConflictException, ForbiddenException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { Role } from '../../common/enums/role.enum';
import { Order } from '../orders/schemas/order.schema';
import { ProductsService } from '../products/products.service';
import { Product } from '../products/schemas/product.schema';
import { Seller } from '../sellers/schemas/seller.schema';
import { SellersService } from '../sellers/sellers.service';
import { User } from '../users/schemas/user.schema';
import { SellerPortalService } from './seller-portal.service';

describe('SellerPortalService', () => {
  let service: SellerPortalService;
  let mockSellerModel: any;
  let mockUserModel: any;
  let mockProductModel: any;
  let mockOrderModel: any;
  let mockSellersService: any;
  let mockProductsService: any;

  const sellerId = new Types.ObjectId().toString();
  const sellerObjectId = new Types.ObjectId(sellerId);
  const sellerUserId = new Types.ObjectId().toString();

  beforeEach(async () => {
    mockSellerModel = {
      findById: jest.fn(),
      findOne: jest.fn(),
      findByIdAndUpdate: jest.fn(),
    };
    mockUserModel = {
      findById: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn().mockReturnValue({ exec: jest.fn() }),
    };
    mockProductModel = {
      find: jest.fn(),
      findOne: jest.fn(),
      findById: jest.fn(),
      findOneAndUpdate: jest.fn(),
      updateMany: jest.fn(),
      countDocuments: jest.fn(),
    };
    mockOrderModel = {
      find: jest.fn(),
      aggregate: jest.fn(),
    };
    mockSellersService = {
      findById: jest.fn(),
    };
    mockProductsService = {
      update: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SellerPortalService,
        { provide: getModelToken(Seller.name), useValue: mockSellerModel },
        { provide: getModelToken(User.name), useValue: mockUserModel },
        { provide: getModelToken(Product.name), useValue: mockProductModel },
        { provide: getModelToken(Order.name), useValue: mockOrderModel },
        { provide: SellersService, useValue: mockSellersService },
        { provide: ProductsService, useValue: mockProductsService },
      ],
    }).compile();

    service = module.get<SellerPortalService>(SellerPortalService);
  });

  it('computes seller insights with product counts, units sold, revenue, and filtered orders', async () => {
    const sellerDoc = {
      _id: sellerObjectId,
      companyName: 'Sylhet Roasters',
      canEditProducts: true,
      account: { _id: sellerUserId, email: 'seller@sylhet.local', role: Role.SELLER },
      toObject() {
        return { ...this };
      },
    };
    mockSellersService.findById.mockResolvedValue(sellerDoc);

    const sellerProducts = [
      { _id: new Types.ObjectId(), name: 'Coffee 1kg', isActive: true },
      { _id: new Types.ObjectId(), name: 'Tea 1kg', isActive: false },
    ];
    mockProductModel.find.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(sellerProducts),
    });

    mockOrderModel.aggregate.mockReturnValue({
      exec: jest.fn().mockResolvedValue([
        {
          orderIds: [new Types.ObjectId(), new Types.ObjectId()],
          totalUnitsSold: 75,
          totalRevenue: 1450.5,
        },
      ]),
    });

    const otherSellerId = new Types.ObjectId();
    mockOrderModel.find.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([
        {
          toObject: () => ({
            _id: new Types.ObjectId(),
            orderNumber: 'WH-20261217-111',
            status: 'confirmed',
            items: [
              { seller: sellerObjectId, quantity: 25, lineTotal: 500 },
              { seller: otherSellerId, quantity: 10, lineTotal: 999 },
            ],
          }),
        },
      ]),
    });

    const insights = await service.getSellerInsights(sellerId);

    expect(insights.productCount).toBe(2);
    expect(insights.activeProductCount).toBe(1);
    expect(insights.totalOrders).toBe(2);
    expect(insights.totalUnitsSold).toBe(75);
    expect(insights.totalRevenue).toBe(1450.5);
    expect(insights.canEditProducts).toBe(true);
    expect(insights.recentOrders[0].items).toHaveLength(1);
    expect(insights.recentOrders[0].sellerSubtotal).toBe(500);
  });

  it('creates a linked seller account and saves account + permission on Seller', async () => {
    const sellerSave = jest.fn().mockResolvedValue(true);
    const sellerDoc = {
      _id: sellerObjectId,
      companyName: 'Sylhet Roasters',
      contactName: 'Karim',
      phone: '+8801800',
      canEditProducts: false,
      account: null,
      save: sellerSave,
    };
    mockSellerModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue(sellerDoc),
    });
    mockUserModel.findOne.mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    });
    const newUserId = new Types.ObjectId();
    mockUserModel.create.mockResolvedValue({
      _id: newUserId,
      role: Role.SELLER,
      canEditProducts: true,
    });
    mockSellersService.findById.mockResolvedValue({
      _id: sellerObjectId,
      account: { _id: newUserId, email: 'karim@sylhet.local' },
      canEditProducts: true,
    });

    const updated = await service.createSellerAccount(sellerId, {
      email: 'Karim@Sylhet.local',
      password: 'Password123!',
      canEditProducts: true,
    });

    expect(mockUserModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'karim@sylhet.local',
        role: Role.SELLER,
        sellerId: sellerObjectId,
        canEditProducts: true,
        mustChangePassword: true,
      }),
    );
    expect(sellerSave).toHaveBeenCalled();
    expect(updated.canEditProducts).toBe(true);
  });

  it('rejects creating duplicate account for a seller who already has one', async () => {
    mockSellerModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: sellerObjectId,
        account: new Types.ObjectId(),
      }),
    });
    mockUserModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ _id: sellerUserId }),
    });

    await expect(
      service.createSellerAccount(sellerId, {
        email: 'dup@sylhet.local',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('syncs canEditProducts on both Seller and linked User account', async () => {
    mockSellerModel.findByIdAndUpdate.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ _id: sellerObjectId, canEditProducts: true }),
    });
    mockSellersService.findById.mockResolvedValue({
      _id: sellerObjectId,
      canEditProducts: true,
    });

    await service.updateSellerPermissions(sellerId, { canEditProducts: true });

    expect(mockUserModel.updateMany).toHaveBeenCalledWith(
      { sellerId: sellerObjectId, role: Role.SELLER },
      { $set: { canEditProducts: true } },
    );
  });

  it('forbids seller product edit when canEditProducts is false', async () => {
    mockUserModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: sellerUserId,
        role: Role.SELLER,
        sellerId: sellerObjectId,
      }),
    });
    mockSellersService.findById.mockResolvedValue({
      _id: sellerObjectId,
      canEditProducts: false,
    });

    await expect(
      service.updateMyProduct(
        { userId: sellerUserId, email: 's@test.local', role: Role.SELLER },
        new Types.ObjectId().toString(),
        { basePrice: 20 },
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(mockProductsService.update).not.toHaveBeenCalled();
  });

  it('allows seller product edit when canEditProducts is true and product belongs to seller', async () => {
    const productId = new Types.ObjectId().toString();
    mockUserModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: sellerUserId,
        role: Role.SELLER,
        sellerId: sellerObjectId,
      }),
    });
    mockSellersService.findById.mockResolvedValue({
      _id: sellerObjectId,
      canEditProducts: true,
    });
    mockProductModel.findById.mockReturnValue({
      select: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: productId,
          seller: sellerObjectId,
        }),
      }),
    });
    mockProductModel.findOne.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue({ _id: productId, basePrice: 21 }),
    });

    const updated = await service.updateMyProduct(
      { userId: sellerUserId, email: 's@test.local', role: Role.SELLER },
      productId,
      { basePrice: 21 },
    );

    expect(mockProductsService.update).toHaveBeenCalledWith(productId, {
      basePrice: 21,
    });
    expect(updated.basePrice).toBe(21);
  });

  it('falls back to Seller.account lookup when user.sellerId is missing and returns assigned products', async () => {
    const saveUser = jest.fn().mockResolvedValue(true);
    mockUserModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: sellerUserId,
        role: Role.SELLER,
        sellerId: null,
        save: saveUser,
      }),
    });
    mockSellerModel.findOne.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: sellerObjectId,
      }),
    });
    mockProductModel.find.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([{ _id: 'p1', name: 'Assigned Tea' }]),
    });
    mockProductModel.countDocuments.mockReturnValue({
      exec: jest.fn().mockResolvedValue(1),
    });

    const res = await service.findMyProducts(
      { userId: sellerUserId, email: 's@test.local', role: Role.SELLER },
      { isActive: true, search: 'tea' },
    );

    expect(saveUser).toHaveBeenCalled();
    expect(res.items).toHaveLength(1);
    const filterArg = mockProductModel.find.mock.calls[0][0];
    expect(filterArg.$and).toBeDefined();
  });

  it('bulk-assigns products to a seller profile', async () => {
    const productId = new Types.ObjectId().toString();
    mockSellersService.findById.mockResolvedValue({ _id: sellerObjectId });
    mockProductModel.updateMany.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ matchedCount: 1, modifiedCount: 1 }),
    });
    mockProductModel.find.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([{ _id: productId, seller: sellerObjectId }]),
    });

    const result = await service.assignProductsToSeller(sellerId, [productId]);

    expect(mockProductModel.updateMany).toHaveBeenCalledWith(
      { _id: { $in: [new Types.ObjectId(productId)] } },
      { $set: { seller: sellerObjectId } },
    );
    expect(result.productCount).toBe(1);
  });

  it('blocks seller operations when mustChangePassword is true', async () => {
    mockUserModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: sellerUserId,
        role: Role.SELLER,
        sellerId: sellerObjectId,
        mustChangePassword: true,
      }),
    });

    await expect(
      service.findMyProducts(
        { userId: sellerUserId, email: 's@test.local', role: Role.SELLER },
        {},
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
