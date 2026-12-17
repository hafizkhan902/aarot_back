import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { BuyerStatus } from '../../common/enums/buyer-status.enum';
import { Role } from '../../common/enums/role.enum';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { User, UserDocument } from './schemas/user.schema';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async create(data: Partial<User>): Promise<UserDocument> {
    const existing = await this.userModel.findOne({
      email: data.email?.toLowerCase(),
    });
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }
    const created = new this.userModel(data);
    return created.save();
  }

  async findByEmailWithPassword(email: string): Promise<UserDocument | null> {
    return this.userModel
      .findOne({ email: email.toLowerCase() })
      .select('+password')
      .exec();
  }

  async findById(id: string): Promise<UserDocument> {
    const user = await this.userModel.findById(id).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.role === Role.SELLER && user.sellerId) {
      const sellerModel = this.userModel.db?.models?.Seller;
      if (sellerModel) {
        const seller = await sellerModel
          .findById(user.sellerId)
          .select('canEditProducts')
          .exec();
        if (seller) {
          user.canEditProducts = Boolean(seller.canEditProducts);
        }
      }
    }
    return user;
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<UserDocument> {
    const updated = await this.userModel
      .findByIdAndUpdate(userId, { $set: dto }, { new: true, runValidators: true })
      .exec();
    if (!updated) {
      throw new NotFoundException('User not found');
    }
    return updated;
  }

  async updateBuyerStatus(
    userId: string,
    buyerStatus: BuyerStatus,
  ): Promise<UserDocument> {
    const updated = await this.userModel
      .findByIdAndUpdate(
        userId,
        { $set: { buyerStatus } },
        { new: true, runValidators: true },
      )
      .exec();
    if (!updated) {
      throw new NotFoundException('User not found');
    }
    return updated;
  }

  async updatePassword(
    userId: string,
    hashedPassword: string,
  ): Promise<UserDocument> {
    const updated = await this.userModel
      .findByIdAndUpdate(
        userId,
        { $set: { password: hashedPassword, mustChangePassword: false } },
        { new: true, runValidators: true },
      )
      .exec();
    if (!updated) {
      throw new NotFoundException('User not found');
    }
    return this.findById(userId);
  }

  async updateByAdmin(
    userId: string,
    dto: AdminUpdateUserDto,
  ): Promise<UserDocument> {
    const updateData: Record<string, unknown> = { ...dto };
    if (dto.email) {
      const normalizedEmail = dto.email.toLowerCase().trim();
      const conflict = await this.userModel
        .findOne({ email: normalizedEmail, _id: { $ne: userId } })
        .exec();
      if (conflict) {
        throw new ConflictException('A user with this email already exists');
      }
      updateData.email = normalizedEmail;
    }

    const updated = await this.userModel
      .findByIdAndUpdate(
        userId,
        { $set: updateData },
        { new: true, runValidators: true },
      )
      .exec();
    if (!updated) {
      throw new NotFoundException('User not found');
    }
    return updated;
  }

  async remove(
    userId: string,
    actingAdminId?: string,
  ): Promise<{ deleted: true; id: string }> {
    if (actingAdminId && actingAdminId === userId) {
      throw new BadRequestException('Admin cannot delete their own active account');
    }
    const deleted = await this.userModel.findByIdAndDelete(userId).exec();
    if (!deleted) {
      throw new NotFoundException('User not found');
    }
    return { deleted: true, id: userId };
  }

  async findAll(query: UserQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filter: Record<string, unknown> = {};

    if (query.role) {
      filter.role = query.role;
    }
    if (query.buyerStatus) {
      filter.buyerStatus = query.buyerStatus;
    }
    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter.$or = [{ email: regex }, { fullName: regex }, { companyName: regex }];
    }

    const [items, total] = await Promise.all([
      this.userModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.userModel.countDocuments(filter).exec(),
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
}
