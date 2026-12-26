import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateBannerDto } from './dto/create-banner.dto';
import { UpdateBannerDto } from './dto/update-banner.dto';
import {
  Banner,
  BannerDocument,
  type BannerPlacement,
} from './schemas/banner.schema';

function normalizeBannerImages(
  images?: string[],
  imageUrl?: string,
): string[] {
  const merged = [
    ...(Array.isArray(images) ? images : []),
    ...(imageUrl ? [imageUrl] : []),
  ]
    .map((u) => u.trim())
    .filter(Boolean);
  return Array.from(new Set(merged));
}

@Injectable()
export class BannersService {
  constructor(
    @InjectModel(Banner.name)
    private readonly bannerModel: Model<BannerDocument>,
  ) {}

  async create(dto: CreateBannerDto): Promise<BannerDocument> {
    const startsAt = dto.startsAt ? new Date(dto.startsAt) : undefined;
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : undefined;
    if (startsAt && endsAt && endsAt < startsAt) {
      throw new BadRequestException('Banner end date must be after start date');
    }

    const images = normalizeBannerImages(dto.images, dto.imageUrl);
    if (images.length === 0) {
      throw new BadRequestException(
        'Please attach at least one promotional banner image',
      );
    }

    const created = new this.bannerModel({
      ...dto,
      title: dto.title.trim(),
      ...(dto.subtitle !== undefined ? { subtitle: dto.subtitle.trim() } : {}),
      imageUrl: images[0],
      images,
      ...(dto.imagePublicId !== undefined
        ? { imagePublicId: dto.imagePublicId.trim() }
        : dto.imagePublicIds?.[0]
          ? { imagePublicId: dto.imagePublicIds[0] }
          : {}),
      ...(dto.imagePublicIds ? { imagePublicIds: dto.imagePublicIds } : {}),
      ...(dto.linkUrl !== undefined ? { linkUrl: dto.linkUrl.trim() } : {}),
      ...(dto.ctaText !== undefined ? { ctaText: dto.ctaText.trim() } : {}),
      placement: dto.placement ?? 'home_hero',
      sortOrder: dto.sortOrder ?? 0,
      isActive: dto.isActive ?? true,
      ...(startsAt ? { startsAt } : {}),
      ...(endsAt ? { endsAt } : {}),
    });

    return created.save();
  }

  async findAllPublic(
    placement: BannerPlacement = 'home_hero',
  ): Promise<BannerDocument[]> {
    const now = new Date();
    return this.bannerModel
      .find({
        placement,
        isActive: true,
        $and: [
          { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
          { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
        ],
      })
      .sort({ sortOrder: 1, createdAt: -1 })
      .exec();
  }

  async findAllAdmin(): Promise<BannerDocument[]> {
    return this.bannerModel
      .find()
      .sort({ sortOrder: 1, createdAt: -1 })
      .exec();
  }

  async findById(id: string): Promise<BannerDocument> {
    const banner = await this.bannerModel.findById(id).exec();
    if (!banner) {
      throw new NotFoundException('Banner not found');
    }
    return banner;
  }

  async update(id: string, dto: UpdateBannerDto): Promise<BannerDocument> {
    const current = await this.bannerModel.findById(id).exec();
    if (!current) {
      throw new NotFoundException('Banner not found');
    }

    const nextStartsAt =
      dto.startsAt !== undefined
        ? dto.startsAt
          ? new Date(dto.startsAt)
          : null
        : current.startsAt ?? null;
    const nextEndsAt =
      dto.endsAt !== undefined
        ? dto.endsAt
          ? new Date(dto.endsAt)
          : null
        : current.endsAt ?? null;

    if (nextStartsAt && nextEndsAt && nextEndsAt < nextStartsAt) {
      throw new BadRequestException('Banner end date must be after start date');
    }

    const setPayload: Record<string, unknown> = { ...dto };
    if (dto.title !== undefined) setPayload.title = dto.title.trim();
    if (dto.subtitle !== undefined) setPayload.subtitle = dto.subtitle.trim();
    if (dto.linkUrl !== undefined) setPayload.linkUrl = dto.linkUrl.trim();
    if (dto.ctaText !== undefined) setPayload.ctaText = dto.ctaText.trim();
    if (dto.startsAt !== undefined) setPayload.startsAt = nextStartsAt;
    if (dto.endsAt !== undefined) setPayload.endsAt = nextEndsAt;

    if (dto.images !== undefined || dto.imageUrl !== undefined) {
      const nextImages = normalizeBannerImages(
        dto.images !== undefined
          ? dto.images
          : current.images?.length
            ? current.images
            : [current.imageUrl],
        dto.imageUrl,
      );
      if (nextImages.length === 0) {
        throw new BadRequestException(
          'At least one promotional banner image is required',
        );
      }
      setPayload.images = nextImages;
      setPayload.imageUrl = nextImages[0];
    }

    const updated = await this.bannerModel
      .findByIdAndUpdate(
        id,
        { $set: setPayload },
        { new: true, runValidators: true },
      )
      .exec();

    if (!updated) {
      throw new NotFoundException('Banner not found');
    }
    return updated;
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const deleted = await this.bannerModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new NotFoundException('Banner not found');
    }
    return { deleted: true, id };
  }
}
