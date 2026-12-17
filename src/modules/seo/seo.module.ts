import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Category, CategorySchema } from '../categories/schemas/category.schema';
import { Product, ProductSchema } from '../products/schemas/product.schema';
import { SiteSettingsModule } from '../site-settings/site-settings.module';
import { AdminSeoController } from './admin-seo.controller';
import { SeoRedirect, SeoRedirectSchema } from './schemas/seo-redirect.schema';
import { SeoController } from './seo.controller';
import { SeoService } from './seo.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SeoRedirect.name, schema: SeoRedirectSchema },
      { name: Product.name, schema: ProductSchema },
      { name: Category.name, schema: CategorySchema },
    ]),
    SiteSettingsModule,
  ],
  controllers: [SeoController, AdminSeoController],
  providers: [SeoService],
  exports: [SeoService],
})
export class SeoModule {}
