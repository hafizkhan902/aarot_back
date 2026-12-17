import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Sector } from '../../common/enums/sector.enum';
import { CategoriesService } from '../categories/categories.service';
import { Category, CategoryDocument } from '../categories/schemas/category.schema';
import { ProductQueryDto } from '../products/dto/product-query.dto';
import { ProductsService } from '../products/products.service';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { SECTOR_DEFINITIONS } from './sectors.constants';

@Injectable()
export class SectorsService {
  constructor(
    @InjectModel(Category.name)
    private readonly categoryModel: Model<CategoryDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    private readonly categoriesService: CategoriesService,
    private readonly productsService: ProductsService,
  ) {}

  async findAllSummary() {
    const [categoryCounts, productCounts] = await Promise.all([
      this.categoryModel
        .aggregate<{ _id: Sector; count: number }>([
          { $match: { isActive: true } },
          { $group: { _id: '$sector', count: { $sum: 1 } } },
        ])
        .exec(),
      this.productModel
        .aggregate<{ _id: Sector; count: number }>([
          { $match: { isActive: true } },
          { $group: { _id: '$sector', count: { $sum: 1 } } },
        ])
        .exec(),
    ]);

    const categoryMap = new Map(
      categoryCounts.map((item) => [item._id, item.count]),
    );
    const productMap = new Map(
      productCounts.map((item) => [item._id, item.count]),
    );

    return SECTOR_DEFINITIONS.map((sector) => ({
      ...sector,
      categoryCount: categoryMap.get(sector.slug) ?? 0,
      productCount: productMap.get(sector.slug) ?? 0,
    }));
  }

  async findBySlug(slug: string, query: ProductQueryDto) {
    const normalized = slug.toLowerCase() as Sector;
    const definition = SECTOR_DEFINITIONS.find((s) => s.slug === normalized);
    if (!definition) {
      throw new NotFoundException(
        `Sector "${slug}" not found. Valid sectors: ${Object.values(Sector).join(', ')}`,
      );
    }

    const [categories, products] = await Promise.all([
      this.categoriesService.findAll({
        includeInactive: false,
        sector: normalized,
      }),
      this.productsService.findAllPublic({
        ...query,
        sector: normalized,
      }),
    ]);

    return {
      sector: definition,
      categories,
      products,
    };
  }
}
