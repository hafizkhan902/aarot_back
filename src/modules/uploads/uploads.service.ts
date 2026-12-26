import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { SellersService } from '../sellers/sellers.service';
import { UsersService } from '../users/users.service';

export interface UploadedImageFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface UploadedImageResult {
  url: string;
  publicId: string;
  width?: number;
  height?: number;
  format?: string;
  bytes?: number;
}

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

function hasValidImageMagicBytes(buffer: Buffer, mimetype: string): boolean {
  if (!buffer || buffer.length < 12) return false;
  switch (mimetype) {
    case 'image/jpeg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/png':
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case 'image/webp':
      return (
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'image/avif':
      return (
        buffer.subarray(4, 8).toString('ascii') === 'ftyp' &&
        ['avif', 'avis', 'mif1'].includes(
          buffer.subarray(8, 12).toString('ascii'),
        )
      );
    default:
      return false;
  }
}

@Injectable()
export class UploadsService {
  constructor(
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
    private readonly sellersService: SellersService,
  ) {}

  async assertUploaderAuthorized(user: AuthenticatedUser): Promise<void> {
    if (user.role === Role.ADMIN) {
      return;
    }
    if (user.role !== Role.SELLER) {
      throw new ForbiddenException('Only admins and permitted sellers can upload product images');
    }

    const userDoc = await this.usersService.findById(user.userId);
    if (userDoc.mustChangePassword) {
      throw new ForbiddenException(
        'Password change required before uploading product images',
      );
    }

    const seller = userDoc.sellerId
      ? await this.sellersService.findById(userDoc.sellerId.toString())
      : await this.sellersService.findByAccountUserId(userDoc._id.toString());

    if (!seller || !seller.isActive) {
      throw new ForbiddenException('Active seller profile is required');
    }
    if (!seller.canEditProducts) {
      throw new ForbiddenException(
        'You do not have permission to upload or edit product images. Contact admin.',
      );
    }
  }

  validateImageFile(file: UploadedImageFile | undefined): asserts file is UploadedImageFile {
    if (!file || !file.buffer || file.size === 0) {
      throw new BadRequestException('Please attach an image file');
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new BadRequestException('Image file exceeds maximum allowed size of 5 MB');
    }
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        'Unsupported image format. Allowed formats: JPEG, PNG, WebP, AVIF',
      );
    }
    if (!hasValidImageMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestException(
        'Uploaded file content does not match a valid JPEG, PNG, WebP, or AVIF image',
      );
    }
  }

  signCloudinaryParams(
    params: Record<string, string | number>,
    apiSecret: string,
  ): string {
    const serialized = Object.keys(params)
      .sort()
      .filter((key) => params[key] !== undefined && params[key] !== '')
      .map((key) => `${key}=${params[key]}`)
      .join('&');
    return createHash('sha1')
      .update(`${serialized}${apiSecret}`)
      .digest('hex');
  }

  async uploadProductImage(
    user: AuthenticatedUser,
    file: UploadedImageFile | undefined,
  ): Promise<UploadedImageResult> {
    await this.assertUploaderAuthorized(user);
    this.validateImageFile(file);
    return this.uploadToCloudinary(file);
  }

  async uploadBannerImage(
    user: AuthenticatedUser,
    file: UploadedImageFile | undefined,
  ): Promise<UploadedImageResult> {
    if (user.role !== Role.ADMIN) {
      throw new ForbiddenException('Only admins can upload promotional banners');
    }
    this.validateImageFile(file);
    return this.uploadToCloudinary(file, 'aarot/banners');
  }

  async uploadBannerImages(
    user: AuthenticatedUser,
    files: UploadedImageFile[] | undefined,
  ): Promise<{ items: UploadedImageResult[] }> {
    if (user.role !== Role.ADMIN) {
      throw new ForbiddenException('Only admins can upload promotional banners');
    }
    if (!files || files.length === 0) {
      throw new BadRequestException('Please attach at least one banner image file');
    }
    for (const file of files) {
      this.validateImageFile(file);
    }
    const items = await Promise.all(
      files.map((file) => this.uploadToCloudinary(file, 'aarot/banners')),
    );
    return { items };
  }

  async uploadProductImages(
    user: AuthenticatedUser,
    files: UploadedImageFile[] | undefined,
  ): Promise<{ items: UploadedImageResult[] }> {
    await this.assertUploaderAuthorized(user);
    if (!files || files.length === 0) {
      throw new BadRequestException('Please attach at least one image file');
    }
    for (const file of files) {
      this.validateImageFile(file);
    }
    const items = await Promise.all(
      files.map((file) => this.uploadToCloudinary(file)),
    );
    return { items };
  }

  private async uploadToCloudinary(
    file: UploadedImageFile,
    folderOverride?: string,
  ): Promise<UploadedImageResult> {
    const cloudName = this.configService.get<string>('cloudinary.cloudName')?.trim();
    const apiKey = this.configService.get<string>('cloudinary.apiKey')?.trim();
    const apiSecret = this.configService.get<string>('cloudinary.apiSecret')?.trim();
    const folder =
      folderOverride ||
      this.configService.get<string>('cloudinary.folder')?.trim() ||
      'aarot/products';

    if (!cloudName || !apiKey || !apiSecret) {
      throw new ServiceUnavailableException(
        'Cloudinary credentials are not configured in backend .env (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET)',
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const signature = this.signCloudinaryParams({ folder, timestamp }, apiSecret);

    const formData = new FormData();
    const blob = new Blob([new Uint8Array(file.buffer)], {
      type: file.mimetype,
    });
    formData.append('file', blob, file.originalname || 'product-image');
    formData.append('api_key', apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('folder', folder);
    formData.append('signature', signature);

    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
      });
    } catch {
      throw new BadGatewayException('Could not reach Cloudinary upload API');
    }

    const payload = (await response.json().catch(() => null)) as {
      secure_url?: string;
      public_id?: string;
      width?: number;
      height?: number;
      format?: string;
      bytes?: number;
      error?: { message?: string };
    } | null;

    if (!response.ok || !payload?.secure_url || !payload?.public_id) {
      throw new BadGatewayException(
        payload?.error?.message || 'Cloudinary rejected the uploaded image',
      );
    }

    return {
      url: payload.secure_url,
      publicId: payload.public_id,
      width: payload.width,
      height: payload.height,
      format: payload.format,
      bytes: payload.bytes,
    };
  }
}
