import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { SeoMetadataDto } from '../../common/dto/seo-metadata.dto';
import {
  Category,
  CategoryDocument,
} from '../categories/schemas/category.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { SiteSettingsService } from '../site-settings/site-settings.service';
import { CreateSeoRedirectDto } from './dto/create-seo-redirect.dto';
import { UpdateSeoRedirectDto } from './dto/update-seo-redirect.dto';
import {
  SeoRedirect,
  SeoRedirectDocument,
} from './schemas/seo-redirect.schema';

export type SeoIssueSeverity = 'error' | 'warning' | 'info';

export interface SeoAuditIssue {
  code: string;
  severity: SeoIssueSeverity;
  message: string;
}

export interface SeoGlobalCheck {
  key: string;
  label: string;
  passed: boolean;
  severity: SeoIssueSeverity;
  detail: string;
}

export interface SeoEntityAuditItem {
  _id: string;
  kind: 'product' | 'category';
  name: string;
  slug: string;
  sku?: string;
  sector?: string;
  isActive: boolean;
  score: number;
  seo: Record<string, unknown>;
  fallbackTitle: string;
  fallbackDescription: string;
  hasImage: boolean;
  issues: SeoAuditIssue[];
}

export interface SeoDuplicateGroup {
  field: 'metaTitle' | 'metaDescription';
  value: string;
  targets: { kind: 'product' | 'category'; _id: string; name: string; slug: string }[];
}

export function normalizeRedirectPath(rawPath: string): string {
  const trimmed = rawPath.trim().split('?')[0]?.split('#')[0] ?? '';
  if (!trimmed) return '/';
  const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const lower = withLeadingSlash.toLowerCase();
  if (lower.length > 1) {
    return lower.replace(/\/+$/, '') || '/';
  }
  return lower;
}

@Injectable()
export class SeoService {
  constructor(
    @InjectModel(SeoRedirect.name)
    private readonly redirectModel: Model<SeoRedirectDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(Category.name)
    private readonly categoryModel: Model<CategoryDocument>,
    private readonly siteSettingsService: SiteSettingsService,
  ) {}

  async listPublicRedirects(): Promise<SeoRedirectDocument[]> {
    return this.redirectModel
      .find({ isActive: true })
      .sort({ fromPath: 1 })
      .exec();
  }

  async resolveRedirect(rawPath: string): Promise<{
    matched: boolean;
    redirect?: {
      fromPath: string;
      toUrl: string;
      statusCode: 301 | 302 | 307 | 308;
    };
  }> {
    const normalized = normalizeRedirectPath(rawPath);
    const redirect = await this.redirectModel
      .findOneAndUpdate(
        { fromPath: normalized, isActive: true },
        { $inc: { hits: 1 } },
        { new: true },
      )
      .exec();

    if (!redirect) {
      return { matched: false };
    }

    return {
      matched: true,
      redirect: {
        fromPath: redirect.fromPath,
        toUrl: redirect.toUrl,
        statusCode: redirect.statusCode,
      },
    };
  }

  async listRedirectsAdmin(): Promise<SeoRedirectDocument[]> {
    return this.redirectModel.find().sort({ createdAt: -1 }).exec();
  }

  async createRedirect(
    dto: CreateSeoRedirectDto,
  ): Promise<SeoRedirectDocument> {
    const fromPath = normalizeRedirectPath(dto.fromPath);
    const toUrl = dto.toUrl.trim();
    if (!toUrl) {
      throw new BadRequestException('Destination URL/path is required');
    }
    if (normalizeRedirectPath(toUrl) === fromPath && toUrl.startsWith('/')) {
      throw new BadRequestException(
        'Redirect source and destination path cannot be identical',
      );
    }

    const existing = await this.redirectModel.findOne({ fromPath }).exec();
    if (existing) {
      throw new ConflictException(
        `A redirect for path "${fromPath}" already exists`,
      );
    }

    const created = new this.redirectModel({
      fromPath,
      toUrl,
      statusCode: dto.statusCode ?? 301,
      isActive: dto.isActive ?? true,
      note: dto.note?.trim(),
    });
    return created.save();
  }

  async updateRedirect(
    id: string,
    dto: UpdateSeoRedirectDto,
  ): Promise<SeoRedirectDocument> {
    const current = await this.redirectModel.findById(id).exec();
    if (!current) {
      throw new NotFoundException('Redirect rule not found');
    }

    const nextFrom =
      dto.fromPath !== undefined
        ? normalizeRedirectPath(dto.fromPath)
        : current.fromPath;
    const nextTo = dto.toUrl !== undefined ? dto.toUrl.trim() : current.toUrl;

    if (!nextTo) {
      throw new BadRequestException('Destination URL/path cannot be empty');
    }
    if (nextTo.startsWith('/') && normalizeRedirectPath(nextTo) === nextFrom) {
      throw new BadRequestException(
        'Redirect source and destination path cannot be identical',
      );
    }

    if (dto.fromPath !== undefined && nextFrom !== current.fromPath) {
      const conflict = await this.redirectModel
        .findOne({ fromPath: nextFrom, _id: { $ne: id } })
        .exec();
      if (conflict) {
        throw new ConflictException(
          `A redirect for path "${nextFrom}" already exists`,
        );
      }
    }

    const updated = await this.redirectModel
      .findByIdAndUpdate(
        id,
        {
          $set: {
            ...(dto.fromPath !== undefined ? { fromPath: nextFrom } : {}),
            ...(dto.toUrl !== undefined ? { toUrl: nextTo } : {}),
            ...(dto.statusCode !== undefined
              ? { statusCode: dto.statusCode }
              : {}),
            ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
            ...(dto.note !== undefined ? { note: dto.note.trim() } : {}),
          },
        },
        { new: true, runValidators: true },
      )
      .exec();

    if (!updated) {
      throw new NotFoundException('Redirect rule not found');
    }
    return updated;
  }

  async deleteRedirect(id: string): Promise<{ deleted: true; id: string }> {
    const deleted = await this.redirectModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new NotFoundException('Redirect rule not found');
    }
    return { deleted: true, id };
  }

  async updateProductSeo(
    id: string,
    dto: SeoMetadataDto,
  ): Promise<ProductDocument> {
    const updated = await this.productModel
      .findByIdAndUpdate(
        id,
        { $set: { seo: dto } },
        { new: true, runValidators: true },
      )
      .populate('category', 'name slug sector')
      .exec();
    if (!updated) {
      throw new NotFoundException('Product not found');
    }
    return updated;
  }

  async updateCategorySeo(
    id: string,
    dto: SeoMetadataDto,
  ): Promise<CategoryDocument> {
    const updated = await this.categoryModel
      .findByIdAndUpdate(
        id,
        { $set: { seo: dto } },
        { new: true, runValidators: true },
      )
      .populate('parentCategory', 'name slug sector')
      .exec();
    if (!updated) {
      throw new NotFoundException('Category not found');
    }
    return updated;
  }

  async getSeoOverviewAdmin() {
    const [settings, products, categories, redirects] = await Promise.all([
      this.siteSettingsService.getSettings(),
      this.productModel
        .find()
        .select('name slug sku sector images description isActive seo')
        .sort({ updatedAt: -1 })
        .lean()
        .exec(),
      this.categoryModel
        .find()
        .select('name slug sector description isActive seo')
        .sort({ name: 1 })
        .lean()
        .exec(),
      this.redirectModel.find().sort({ createdAt: -1 }).lean().exec(),
    ]);

    const seoCfg = settings.seo ?? {};
    const globalChecks: SeoGlobalCheck[] = [
      {
        key: 'canonicalBaseUrl',
        label: 'Canonical Base Domain',
        passed: Boolean(seoCfg.canonicalBaseUrl?.trim()),
        severity: 'error',
        detail: seoCfg.canonicalBaseUrl?.trim()
          ? `Configured as ${seoCfg.canonicalBaseUrl.trim()}`
          : 'Set primary production URL (e.g. https://aarots.com)',
      },
      {
        key: 'defaultMetaTitle',
        label: 'Homepage Meta Title',
        passed: Boolean(seoCfg.defaultMetaTitle?.trim()),
        severity: 'warning',
        detail: seoCfg.defaultMetaTitle?.trim()
          ? `${seoCfg.defaultMetaTitle.trim().length} characters`
          : 'Missing custom homepage meta title (falling back to siteName)',
      },
      {
        key: 'defaultMetaDescription',
        label: 'Default Meta Description',
        passed:
          Boolean(seoCfg.defaultMetaDescription?.trim()) &&
          (seoCfg.defaultMetaDescription?.trim().length ?? 0) >= 50,
        severity: 'warning',
        detail: seoCfg.defaultMetaDescription?.trim()
          ? `${seoCfg.defaultMetaDescription.trim().length} characters`
          : 'Add a 120–160 character default meta description',
      },
      {
        key: 'defaultOgImage',
        label: 'Default Social Share (OG) Image',
        passed: Boolean(seoCfg.defaultOgImage?.trim()),
        severity: 'warning',
        detail: seoCfg.defaultOgImage?.trim()
          ? 'Configured'
          : 'Upload or set a 1200×630 Open Graph fallback image',
      },
      {
        key: 'googleSiteVerification',
        label: 'Google Search Console Verification',
        passed: Boolean(seoCfg.googleSiteVerification?.trim()),
        severity: 'info',
        detail: seoCfg.googleSiteVerification?.trim()
          ? 'Verification meta tag active'
          : 'Optional: add Google Search Console verification token',
      },
      {
        key: 'analyticsTracking',
        label: 'Analytics / Tag Manager / Pixel',
        passed: Boolean(
          seoCfg.googleAnalyticsId?.trim() ||
            seoCfg.googleTagManagerId?.trim() ||
            seoCfg.facebookPixelId?.trim(),
        ),
        severity: 'info',
        detail:
          [
            seoCfg.googleAnalyticsId ? 'GA4' : null,
            seoCfg.googleTagManagerId ? 'GTM' : null,
            seoCfg.facebookPixelId ? 'Meta Pixel' : null,
          ]
            .filter(Boolean)
            .join(', ') || 'No tracking IDs connected yet',
      },
      {
        key: 'sitemapEnabled',
        label: 'XML Sitemap Generation',
        passed: seoCfg.sitemapEnabled !== false,
        severity: 'error',
        detail:
          seoCfg.sitemapEnabled === false
            ? 'XML sitemap is currently disabled'
            : 'Enabled at /sitemap.xml',
      },
      {
        key: 'faviconUrl',
        label: 'Site Favicon',
        passed: Boolean(settings.faviconUrl?.trim()),
        severity: 'info',
        detail: settings.faviconUrl?.trim()
          ? 'Configured'
          : 'Set favicon URL in Site Settings for browser & SERP icons',
      },
    ];

    const titleMap = new Map<
      string,
      { kind: 'product' | 'category'; _id: string; name: string; slug: string }[]
    >();
    const descMap = new Map<
      string,
      { kind: 'product' | 'category'; _id: string; name: string; slug: string }[]
    >();

    const auditedProducts: SeoEntityAuditItem[] = products.map((p) => {
      const seo = (p.seo ?? {}) as Record<string, unknown>;
      const issues: SeoAuditIssue[] = [];
      let score = 100;

      const metaTitle = typeof seo.metaTitle === 'string' ? seo.metaTitle.trim() : '';
      const metaDesc =
        typeof seo.metaDescription === 'string' ? seo.metaDescription.trim() : '';
      const focusKeyword =
        typeof seo.focusKeyword === 'string' ? seo.focusKeyword.trim() : '';
      const noIndex = seo.noIndex === true;
      const hasImage = Array.isArray(p.images) && p.images.length > 0;

      if (!metaTitle) {
        score -= 20;
        issues.push({
          code: 'missing_meta_title',
          severity: 'warning',
          message: 'Custom SEO meta title is empty (using product name fallback)',
        });
      } else if (metaTitle.length > 65) {
        score -= 10;
        issues.push({
          code: 'long_meta_title',
          severity: 'info',
          message: `Meta title is ${metaTitle.length} chars (recommended <= 60)`,
        });
      }

      if (!metaDesc) {
        score -= 20;
        issues.push({
          code: 'missing_meta_description',
          severity: 'warning',
          message: 'Custom meta description is empty',
        });
      } else if (metaDesc.length < 50) {
        score -= 10;
        issues.push({
          code: 'short_meta_description',
          severity: 'info',
          message: `Meta description is short (${metaDesc.length} chars; target 120-160)`,
        });
      } else if (metaDesc.length > 165) {
        score -= 8;
        issues.push({
          code: 'long_meta_description',
          severity: 'info',
          message: `Meta description is ${metaDesc.length} chars (may truncate over 160)`,
        });
      }

      if (!hasImage) {
        score -= 20;
        issues.push({
          code: 'missing_image',
          severity: 'error',
          message: 'Product has no image for Open Graph / Product schema',
        });
      }

      if (!p.description || p.description.trim().length < 25) {
        score -= 15;
        issues.push({
          code: 'thin_description',
          severity: 'warning',
          message: 'Product description is missing or under 25 characters',
        });
      }

      if (!focusKeyword) {
        score -= 5;
        issues.push({
          code: 'missing_focus_keyword',
          severity: 'info',
          message: 'No target focus keyword assigned',
        });
      }

      if (noIndex && p.isActive) {
        issues.push({
          code: 'noindex_active',
          severity: 'warning',
          message: 'Active product is marked noindex (excluded from sitemap & search)',
        });
      }

      if (metaTitle) {
        const key = metaTitle.toLowerCase();
        const arr = titleMap.get(key) ?? [];
        arr.push({
          kind: 'product',
          _id: String(p._id),
          name: p.name,
          slug: p.slug,
        });
        titleMap.set(key, arr);
      }

      if (metaDesc) {
        const key = metaDesc.toLowerCase();
        const arr = descMap.get(key) ?? [];
        arr.push({
          kind: 'product',
          _id: String(p._id),
          name: p.name,
          slug: p.slug,
        });
        descMap.set(key, arr);
      }

      return {
        _id: String(p._id),
        kind: 'product',
        name: p.name,
        slug: p.slug,
        sku: p.sku,
        sector: p.sector,
        isActive: p.isActive !== false,
        score: Math.max(0, score),
        seo,
        fallbackTitle: p.name,
        fallbackDescription: p.description || '',
        hasImage,
        issues,
      };
    });

    const auditedCategories: SeoEntityAuditItem[] = categories.map((c) => {
      const seo = (c.seo ?? {}) as Record<string, unknown>;
      const issues: SeoAuditIssue[] = [];
      let score = 100;

      const metaTitle = typeof seo.metaTitle === 'string' ? seo.metaTitle.trim() : '';
      const metaDesc =
        typeof seo.metaDescription === 'string' ? seo.metaDescription.trim() : '';
      const focusKeyword =
        typeof seo.focusKeyword === 'string' ? seo.focusKeyword.trim() : '';
      const noIndex = seo.noIndex === true;
      const hasImage =
        typeof seo.ogImage === 'string' && seo.ogImage.trim().length > 0;

      if (!metaTitle) {
        score -= 25;
        issues.push({
          code: 'missing_meta_title',
          severity: 'warning',
          message: 'Custom SEO meta title is empty (using category name fallback)',
        });
      }
      if (!metaDesc) {
        score -= 25;
        issues.push({
          code: 'missing_meta_description',
          severity: 'warning',
          message: 'Custom meta description is empty',
        });
      }
      if (!c.description || c.description.trim().length < 20) {
        score -= 15;
        issues.push({
          code: 'thin_description',
          severity: 'info',
          message: 'Category description is short or empty',
        });
      }
      if (!focusKeyword) {
        score -= 5;
        issues.push({
          code: 'missing_focus_keyword',
          severity: 'info',
          message: 'No target focus keyword assigned',
        });
      }
      if (noIndex && c.isActive) {
        issues.push({
          code: 'noindex_active',
          severity: 'warning',
          message: 'Active category is marked noindex',
        });
      }

      if (metaTitle) {
        const key = metaTitle.toLowerCase();
        const arr = titleMap.get(key) ?? [];
        arr.push({
          kind: 'category',
          _id: String(c._id),
          name: c.name,
          slug: c.slug,
        });
        titleMap.set(key, arr);
      }

      if (metaDesc) {
        const key = metaDesc.toLowerCase();
        const arr = descMap.get(key) ?? [];
        arr.push({
          kind: 'category',
          _id: String(c._id),
          name: c.name,
          slug: c.slug,
        });
        descMap.set(key, arr);
      }

      return {
        _id: String(c._id),
        kind: 'category',
        name: c.name,
        slug: c.slug,
        sector: c.sector,
        isActive: c.isActive !== false,
        score: Math.max(0, score),
        seo,
        fallbackTitle: `${c.name} — Wholesale Catalog`,
        fallbackDescription: c.description || '',
        hasImage,
        issues,
      };
    });

    const duplicates: SeoDuplicateGroup[] = [];
    for (const [value, targets] of titleMap.entries()) {
      if (targets.length > 1) {
        duplicates.push({ field: 'metaTitle', value, targets });
      }
    }
    for (const [value, targets] of descMap.entries()) {
      if (targets.length > 1) {
        duplicates.push({ field: 'metaDescription', value, targets });
      }
    }

    const globalPassedCount = globalChecks.filter((c) => c.passed).length;
    const globalScore = Math.round(
      (globalPassedCount / Math.max(1, globalChecks.length)) * 100,
    );
    const allItems = [...auditedProducts, ...auditedCategories];
    const entityAvgScore =
      allItems.length > 0
        ? Math.round(
            allItems.reduce((sum, item) => sum + item.score, 0) / allItems.length,
          )
        : 100;

    const overallScore = Math.round(globalScore * 0.4 + entityAvgScore * 0.6);

    const errorCount =
      globalChecks.filter((c) => !c.passed && c.severity === 'error').length +
      allItems.reduce(
        (sum, item) =>
          sum + item.issues.filter((i) => i.severity === 'error').length,
        0,
      );
    const warningCount =
      globalChecks.filter((c) => !c.passed && c.severity === 'warning').length +
      allItems.reduce(
        (sum, item) =>
          sum + item.issues.filter((i) => i.severity === 'warning').length,
        0,
      );

    return {
      overallScore,
      globalScore,
      entityAvgScore,
      summary: {
        productsCount: auditedProducts.length,
        categoriesCount: auditedCategories.length,
        redirectsCount: redirects.length,
        activeRedirectsCount: redirects.filter((r) => r.isActive).length,
        errorCount,
        warningCount,
        duplicateGroupsCount: duplicates.length,
      },
      globalChecks,
      duplicates,
      products: auditedProducts,
      categories: auditedCategories,
    };
  }
}
