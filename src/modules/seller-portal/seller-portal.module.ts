import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module';
import { ProductsModule } from '../products/products.module';
import { SellersModule } from '../sellers/sellers.module';
import { UsersModule } from '../users/users.module';
import { AdminSellersInsightsController } from './admin-sellers-insights.controller';
import { SellerPortalController } from './seller-portal.controller';
import { SellerPortalService } from './seller-portal.service';

@Module({
  imports: [SellersModule, UsersModule, ProductsModule, OrdersModule],
  controllers: [AdminSellersInsightsController, SellerPortalController],
  providers: [SellerPortalService],
  exports: [SellerPortalService],
})
export class SellerPortalModule {}
