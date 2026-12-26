import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller';
import configuration from './config/configuration';
import { AuthModule } from './modules/auth/auth.module';
import { BannersModule } from './modules/banners/banners.module';
import { CartModule } from './modules/cart/cart.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { OrdersModule } from './modules/orders/orders.module';
import { ProductsModule } from './modules/products/products.module';
import { SectorsModule } from './modules/sectors/sectors.module';
import { SeoModule } from './modules/seo/seo.module';
import { SellerPortalModule } from './modules/seller-portal/seller-portal.module';
import { SellersModule } from './modules/sellers/sellers.module';
import { SiteSettingsModule } from './modules/site-settings/site-settings.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.get<string>('mongodbUri'),
      }),
    }),
    AuthModule,
    UsersModule,
    SellersModule,
    SellerPortalModule,
    SectorsModule,
    CategoriesModule,
    ProductsModule,
    CartModule,
    OrdersModule,
    SiteSettingsModule,
    BannersModule,
    SeoModule,
    UploadsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
