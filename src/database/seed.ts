import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { AppModule } from '../app.module';
import { BuyerStatus } from '../common/enums/buyer-status.enum';
import { Role } from '../common/enums/role.enum';
import { Sector } from '../common/enums/sector.enum';
import {
  Category,
  CategoryDocument,
} from '../modules/categories/schemas/category.schema';
import {
  Product,
  ProductDocument,
} from '../modules/products/schemas/product.schema';
import { Seller, SellerDocument } from '../modules/sellers/schemas/seller.schema';
import { User, UserDocument } from '../modules/users/schemas/user.schema';

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const logger = new Logger('DatabaseSeed');

  const userModel = app.get<Model<UserDocument>>(getModelToken(User.name));
  const sellerModel = app.get<Model<SellerDocument>>(getModelToken(Seller.name));
  const categoryModel = app.get<Model<CategoryDocument>>(
    getModelToken(Category.name),
  );
  const productModel = app.get<Model<ProductDocument>>(
    getModelToken(Product.name),
  );

  // 1. Seed Admin Account
  const adminEmail = 'admin@aarot.local';
  let admin = await userModel.findOne({ email: adminEmail }).exec();
  if (!admin) {
    admin = await userModel.create({
      email: adminEmail,
      password: await bcrypt.hash('AdminPass123!', 10),
      fullName: 'Store Administrator',
      companyName: 'Aarot Wholesale Operations',
      role: Role.ADMIN,
      buyerStatus: BuyerStatus.APPROVED,
    });
    logger.log(`Created admin account: ${adminEmail}`);
  }

  // 2. Seed Sample Buyer Account
  const buyerEmail = 'buyer@acmeretail.local';
  let buyer = await userModel.findOne({ email: buyerEmail }).exec();
  if (!buyer) {
    buyer = await userModel.create({
      email: buyerEmail,
      password: await bcrypt.hash('BuyerPass123!', 10),
      fullName: 'Sara Rahman',
      companyName: 'Acme Retail & Grocers',
      taxId: 'TAX-991122',
      phone: '+880-1711-000111',
      role: Role.BUYER,
      buyerStatus: BuyerStatus.APPROVED,
      shippingAddress: {
        street: '45 Gulshan Avenue',
        city: 'Dhaka',
        state: 'Dhaka',
        postalCode: '1212',
        country: 'BD',
      },
    });
    logger.log(`Created buyer account: ${buyerEmail}`);
  }

  // 3. Seed Internal Sellers (Admin-only, hidden from users)
  let coffeeSeller = await sellerModel
    .findOne({ companyName: 'Sylhet Estate Roasters Ltd.' })
    .exec();
  if (!coffeeSeller) {
    coffeeSeller = await sellerModel.create({
      companyName: 'Sylhet Estate Roasters Ltd.',
      contactName: 'Karim Ahmed',
      email: 'karim@sylhetroasters.internal',
      phone: '+880-1800-112233',
      taxId: 'TIN-774411',
      notes: 'Primary supplier for roasted beans; 48h dispatch',
      isActive: true,
    });
    logger.log(`Created internal seller: ${coffeeSeller.companyName}`);
  }

  let textileSeller = await sellerModel
    .findOne({ companyName: 'Narayanganj Knitwear Mills Ltd.' })
    .exec();
  if (!textileSeller) {
    textileSeller = await sellerModel.create({
      companyName: 'Narayanganj Knitwear Mills Ltd.',
      contactName: 'Tariqul Hasan',
      email: 'tariq@nknitwear.internal',
      phone: '+880-1600-334455',
      taxId: 'TIN-663300',
      notes: 'Bulk cotton t-shirts and woven garment supplier',
      isActive: true,
    });
    logger.log(`Created internal seller: ${textileSeller.companyName}`);
  }

  let packagingSeller = await sellerModel
    .findOne({ companyName: 'Bengal Eco Packaging Co.' })
    .exec();
  if (!packagingSeller) {
    packagingSeller = await sellerModel.create({
      companyName: 'Bengal Eco Packaging Co.',
      contactName: 'Nadia Islam',
      email: 'nadia@bengaleco.internal',
      phone: '+880-1900-445566',
      taxId: 'TIN-885522',
      notes: 'Master carton supplier; net settlement on pickup',
      isActive: true,
    });
    logger.log(`Created internal seller: ${packagingSeller.companyName}`);
  }

  // 4. Seed Categories across Khaddo, Bostro, and Basosthan
  const beverageCategory = await categoryModel
    .findOneAndUpdate(
      { slug: 'beverages-coffee' },
      {
        $set: { sector: Sector.KHADDO },
        $setOnInsert: {
          name: 'Beverages & Coffee',
          slug: 'beverages-coffee',
          description: 'Wholesale coffee, tea, and bulk beverages',
          isActive: true,
        },
      },
      { upsert: true, new: true },
    )
    .exec();

  const apparelCategory = await categoryModel
    .findOneAndUpdate(
      { slug: 'cotton-apparel-lots' },
      {
        $set: { sector: Sector.BOSTRO },
        $setOnInsert: {
          name: 'Cotton Apparel Lots',
          slug: 'cotton-apparel-lots',
          description: 'Bulk t-shirts, knitwear, and everyday garments',
          isActive: true,
        },
      },
      { upsert: true, new: true },
    )
    .exec();

  const packagingCategory = await categoryModel
    .findOneAndUpdate(
      { slug: 'packaging-supplies' },
      {
        $set: { sector: Sector.BASOSTHAN },
        $setOnInsert: {
          name: 'Packaging & Supplies',
          slug: 'packaging-supplies',
          description: 'Bulk cartons, cups, and living/commercial utility supplies',
          isActive: true,
        },
      },
      { upsert: true, new: true },
    )
    .exec();

  // 5. Seed Wholesale Products with Sector, MOQ, Tiered Pricing, and Hidden Seller Info
  const sampleProducts = [
    {
      sku: 'WH-COF-1001',
      name: 'Single-Origin Roasted Coffee Beans (1kg Bag)',
      slug: 'single-origin-roasted-coffee-beans-1kg',
      description: 'Medium roast Arabica beans sealed in 1kg valve bags.',
      category: beverageCategory._id,
      sector: Sector.KHADDO,
      unit: 'bag',
      packSize: 1,
      moq: 10,
      orderIncrement: 5,
      basePrice: 24.0,
      pricingTiers: [
        { minQuantity: 10, maxQuantity: 49, unitPrice: 22.0 },
        { minQuantity: 50, maxQuantity: 199, unitPrice: 19.5 },
        { minQuantity: 200, unitPrice: 17.0 },
      ],
      stockQuantity: 1200,
      tags: ['coffee', 'arabica', 'khaddo'],
      isActive: true,
      seller: coffeeSeller._id,
      sellerSku: 'SYL-ARAB-1K',
      costPrice: 13.5,
      internalNotes: 'Stored in Warehouse Bay 2',
    },
    {
      sku: 'WH-BST-3001',
      name: 'Combed Cotton Crewneck T-Shirts (Pack of 12)',
      slug: 'combed-cotton-crewneck-t-shirts-pack-12',
      description: '180 GSM 100% combed cotton wholesale packs in assorted sizes.',
      category: apparelCategory._id,
      sector: Sector.BOSTRO,
      unit: 'pack',
      packSize: 12,
      moq: 10,
      orderIncrement: 5,
      basePrice: 38.0,
      pricingTiers: [
        { minQuantity: 10, maxQuantity: 49, unitPrice: 35.0 },
        { minQuantity: 50, maxQuantity: 149, unitPrice: 31.5 },
        { minQuantity: 150, unitPrice: 28.0 },
      ],
      stockQuantity: 800,
      tags: ['apparel', 'cotton', 'bostro'],
      isActive: true,
      seller: textileSeller._id,
      sellerSku: 'NKM-TEE-180G',
      costPrice: 21.0,
      internalNotes: 'Packed 12 pcs per polybag, 60 packs per master carton',
    },
    {
      sku: 'WH-PKG-2001',
      name: 'Kraft Double-Wall Hot Cups 12oz (Carton of 500)',
      slug: 'kraft-double-wall-hot-cups-12oz-carton',
      description: 'Food-grade insulated kraft paper cups, 500 pcs per carton.',
      category: packagingCategory._id,
      sector: Sector.BASOSTHAN,
      unit: 'carton',
      packSize: 500,
      moq: 5,
      orderIncrement: 1,
      basePrice: 42.0,
      pricingTiers: [
        { minQuantity: 5, maxQuantity: 19, unitPrice: 40.0 },
        { minQuantity: 20, maxQuantity: 99, unitPrice: 36.5 },
        { minQuantity: 100, unitPrice: 33.0 },
      ],
      stockQuantity: 450,
      tags: ['cups', 'kraft', 'basosthan'],
      isActive: true,
      seller: packagingSeller._id,
      sellerSku: 'BEP-CUP-12DW',
      costPrice: 27.0,
      internalNotes: 'Minimum pallet quantity from supplier is 20 cartons',
    },
  ];

  for (const item of sampleProducts) {
    await productModel
      .findOneAndUpdate(
        { sku: item.sku },
        {
          $set: { sector: item.sector },
          $setOnInsert: item,
        },
        { upsert: true, new: true },
      )
      .exec();
  }

  logger.log('Database seeding completed.');
  await app.close();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
