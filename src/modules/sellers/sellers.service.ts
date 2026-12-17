import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { Role } from '../../common/enums/role.enum';
import { CreateSellerDto } from './dto/create-seller.dto';
import { UpdateSellerDto } from './dto/update-seller.dto';
import { Seller, SellerDocument } from './schemas/seller.schema';

const ACCOUNT_SELECT =
  'email fullName role buyerStatus sellerId canEditProducts mustChangePassword';

export interface NearbySellerMatch {
  sellerId: string;
  companyName: string;
  area?: string;
  city?: string;
  country?: string;
  distanceKm: number;
}

function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

@Injectable()
export class SellersService {
  constructor(
    @InjectModel(Seller.name)
    private readonly sellerModel: Model<SellerDocument>,
  ) {}

  async findNearbySellers(
    latitude: number,
    longitude: number,
    radiusKm = 40,
  ): Promise<NearbySellerMatch[]> {
    const sellers = await this.sellerModel
      .find({
        isActive: true,
        'location.latitude': { $exists: true, $ne: null },
        'location.longitude': { $exists: true, $ne: null },
      })
      .select('companyName location address')
      .exec();

    const matches: NearbySellerMatch[] = [];
    for (const s of sellers) {
      const loc = s.location;
      if (
        !loc ||
        typeof loc.latitude !== 'number' ||
        typeof loc.longitude !== 'number'
      ) {
        continue;
      }
      const distanceKm = haversineDistanceKm(
        latitude,
        longitude,
        loc.latitude,
        loc.longitude,
      );
      if (distanceKm <= radiusKm) {
        matches.push({
          sellerId: s._id.toString(),
          companyName: s.companyName,
          area: loc.area,
          city: loc.city ?? s.address?.city,
          country: loc.country ?? s.address?.country,
          distanceKm,
        });
      }
    }

    matches.sort((a, b) => a.distanceKm - b.distanceKm);
    return matches;
  }

  async create(dto: CreateSellerDto): Promise<SellerDocument> {
    const created = new this.sellerModel(dto);
    return created.save();
  }

  async findAll(query: PaginationQueryDto & { isActive?: boolean }) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filter: Record<string, unknown> = {};

    if (typeof query.isActive === 'boolean') {
      filter.isActive = query.isActive;
    }

    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter.$or = [
        { companyName: regex },
        { contactName: regex },
        { phone: regex },
        { email: regex },
      ];
    }

    const [items, total] = await Promise.all([
      this.sellerModel
        .find(filter)
        .populate('account', ACCOUNT_SELECT)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.sellerModel.countDocuments(filter).exec(),
    ]);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async findById(id: string): Promise<SellerDocument> {
    const seller = await this.sellerModel
      .findById(id)
      .populate('account', ACCOUNT_SELECT)
      .exec();
    if (!seller) {
      throw new NotFoundException('Seller not found');
    }
    return seller;
  }

  async findByAccountUserId(userId: string): Promise<SellerDocument | null> {
    return this.sellerModel
      .findOne({ account: userId })
      .populate('account', ACCOUNT_SELECT)
      .exec();
  }

  async update(id: string, dto: UpdateSellerDto): Promise<SellerDocument> {
    const updated = await this.sellerModel
      .findByIdAndUpdate(id, { $set: dto }, { new: true, runValidators: true })
      .populate('account', ACCOUNT_SELECT)
      .exec();
    if (!updated) {
      throw new NotFoundException('Seller not found');
    }

    if (dto.canEditProducts !== undefined && updated.account) {
      const userModel = this.sellerModel.db?.models?.User;
      if (userModel) {
        await userModel
          .updateMany(
            { sellerId: updated._id, role: Role.SELLER },
            { $set: { canEditProducts: dto.canEditProducts } },
          )
          .exec();
      }
    }

    return updated;
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const deleted = await this.sellerModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new NotFoundException('Seller not found');
    }

    if (deleted.account) {
      const userModel = this.sellerModel.db?.models?.User;
      if (userModel) {
        await userModel
          .deleteMany({ sellerId: deleted._id, role: Role.SELLER })
          .exec();
      }
    }

    return { deleted: true, id };
  }
}
