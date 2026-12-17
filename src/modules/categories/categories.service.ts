import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Sector } from '../../common/enums/sector.enum';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { Category, CategoryDocument } from './schemas/category.schema';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

@Injectable()
export class CategoriesService {
  constructor(
    @InjectModel(Category.name)
    private readonly categoryModel: Model<CategoryDocument>,
  ) {}

  async create(dto: CreateCategoryDto): Promise<CategoryDocument> {
    const slug = slugify(dto.slug ?? dto.name);
    const existing = await this.categoryModel.findOne({ slug }).exec();
    if (existing) {
      throw new ConflictException(`Category slug "${slug}" already exists`);
    }

    if (dto.parentCategory) {
      const parent = await this.categoryModel
        .findById(dto.parentCategory)
        .exec();
      if (!parent) {
        throw new NotFoundException('Parent category not found');
      }
      if (parent.sector && parent.sector !== dto.sector) {
        throw new BadRequestException(
          `Parent category belongs to sector "${parent.sector}", not "${dto.sector}"`,
        );
      }
    }

    const created = new this.categoryModel({
      ...dto,
      slug,
    });
    return created.save();
  }

  async findAll(
    options: { includeInactive?: boolean; sector?: Sector } = {},
  ): Promise<CategoryDocument[]> {
    const filter: Record<string, unknown> = {};
    if (!options.includeInactive) {
      filter.isActive = true;
    }
    if (options.sector) {
      filter.sector = options.sector;
    }

    return this.categoryModel
      .find(filter)
      .populate('parentCategory', 'name slug sector')
      .sort({ name: 1 })
      .exec();
  }

  async findById(id: string): Promise<CategoryDocument> {
    const category = await this.categoryModel
      .findById(id)
      .populate('parentCategory', 'name slug sector')
      .exec();
    if (!category) {
      throw new NotFoundException('Category not found');
    }
    return category;
  }

  async update(id: string, dto: UpdateCategoryDto): Promise<CategoryDocument> {
    const current = await this.categoryModel.findById(id).exec();
    if (!current) {
      throw new NotFoundException('Category not found');
    }

    const updateData: Record<string, unknown> = { ...dto };
    const effectiveSector = dto.sector ?? current.sector;

    if (dto.parentCategory) {
      if (dto.parentCategory === id) {
        throw new BadRequestException('Category cannot be its own parent');
      }
      const parent = await this.categoryModel
        .findById(dto.parentCategory)
        .exec();
      if (!parent) {
        throw new NotFoundException('Parent category not found');
      }
      if (parent.sector && effectiveSector && parent.sector !== effectiveSector) {
        throw new BadRequestException(
          `Parent category belongs to sector "${parent.sector}", not "${effectiveSector}"`,
        );
      }
    }

    if (dto.slug || dto.name) {
      const nextSlug = slugify(dto.slug ?? dto.name!);
      const conflict = await this.categoryModel
        .findOne({ slug: nextSlug, _id: { $ne: id } })
        .exec();
      if (conflict) {
        throw new ConflictException(
          `Category slug "${nextSlug}" already exists`,
        );
      }
      if (dto.slug) {
        updateData.slug = nextSlug;
      }
    }

    const updated = await this.categoryModel
      .findByIdAndUpdate(
        id,
        { $set: updateData },
        { new: true, runValidators: true },
      )
      .populate('parentCategory', 'name slug sector')
      .exec();
    if (!updated) {
      throw new NotFoundException('Category not found');
    }
    return updated;
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const deleted = await this.categoryModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new NotFoundException('Category not found');
    }
    return { deleted: true, id };
  }
}
