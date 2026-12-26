import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { RolesGuard } from '../../common/guards/roles.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  MAX_IMAGE_BYTES,
  UploadedImageFile,
  UploadsService,
} from './uploads.service';

const IMAGE_UPLOAD_MULTER_OPTIONS = {
  storage: memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 10 },
  fileFilter: (
    _req: unknown,
    file: { mimetype?: string },
    cb: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    const allowed = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/avif',
    ];
    if (file.mimetype && allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new BadRequestException(
          'Unsupported image format. Allowed: JPEG, PNG, WebP, AVIF',
        ),
        false,
      );
    }
  },
};

@ApiTags('Uploads')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.SELLER)
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('product-image')
  @ApiOperation({
    summary:
      'Upload a single product photo securely to Cloudinary (Admin or permitted Seller)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @UseInterceptors(FileInterceptor('file', IMAGE_UPLOAD_MULTER_OPTIONS))
  uploadProductImage(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedImageFile,
  ) {
    return this.uploadsService.uploadProductImage(user, file);
  }

  @Post('banner-image')
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Upload a promotional banner image securely to Cloudinary (Admin only)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @UseInterceptors(FileInterceptor('file', IMAGE_UPLOAD_MULTER_OPTIONS))
  uploadBannerImage(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedImageFile,
  ) {
    return this.uploadsService.uploadBannerImage(user, file);
  }

  @Post('banner-images')
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary:
      'Upload up to 10 promotional banner images for a campaign to Cloudinary (Admin only)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
      required: ['files'],
    },
  })
  @UseInterceptors(FilesInterceptor('files', 10, IMAGE_UPLOAD_MULTER_OPTIONS))
  uploadBannerImages(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFiles() files: UploadedImageFile[],
  ) {
    return this.uploadsService.uploadBannerImages(user, files);
  }

  @Post('product-images')
  @ApiOperation({
    summary:
      'Upload up to 10 product photos securely to Cloudinary (Admin or permitted Seller)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
      required: ['files'],
    },
  })
  @UseInterceptors(FilesInterceptor('files', 10, IMAGE_UPLOAD_MULTER_OPTIONS))
  uploadProductImages(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFiles() files: UploadedImageFile[],
  ) {
    return this.uploadsService.uploadProductImages(user, files);
  }
}
