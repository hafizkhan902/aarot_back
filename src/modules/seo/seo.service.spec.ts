import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Category } from '../categories/schemas/category.schema';
import { Product } from '../products/schemas/product.schema';
import { SiteSettingsService } from '../site-settings/site-settings.service';
import { SeoRedirect } from './schemas/seo-redirect.schema';
import { normalizeRedirectPath, SeoService } from './seo.service';

function makeExec<T>(val: T) {
  return {
    exec: jest.fn().mockResolvedValue(val),
    sort: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    lean: jest.fn().mockReturnThis(),
    populate: jest.fn().mockReturnThis(),
  };
}

describe('SeoService', () => {
  let service: SeoService;
  let mockRedirectModel: any;
  let mockProductModel: any;
  let mockCategoryModel: any;
  let mockSiteSettingsService: any;

  beforeEach(async () => {
    mockRedirectModel = Object.assign(
      jest.fn((dto) => ({
        ...dto,
        save: jest.fn().mockResolvedValue({ _id: 'redir-1', ...dto }),
      })),
      {
        find: jest.fn(),
        findOne: jest.fn(),
        findOneAndUpdate: jest.fn(),
        findById: jest.fn(),
        findByIdAndUpdate: jest.fn(),
        findByIdAndDelete: jest.fn(),
      },
    );
    mockProductModel = { find: jest.fn(), findByIdAndUpdate: jest.fn() };
    mockCategoryModel = { find: jest.fn(), findByIdAndUpdate: jest.fn() };
    mockSiteSettingsService = { getSettings: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SeoService,
        { provide: getModelToken(SeoRedirect.name), useValue: mockRedirectModel },
        { provide: getModelToken(Product.name), useValue: mockProductModel },
        { provide: getModelToken(Category.name), useValue: mockCategoryModel },
        { provide: SiteSettingsService, useValue: mockSiteSettingsService },
      ],
    }).compile();

    service = module.get<SeoService>(SeoService);
  });

  it('normalizes redirect source paths cleanly', () => {
    expect(normalizeRedirectPath('Old-Rice/?ref=1#top')).toBe('/old-rice');
    expect(normalizeRedirectPath('///')).toBe('/');
  });

  it('rejects self-referencing redirect rules', async () => {
    await expect(
      service.createRedirect({
        fromPath: 'khaddo-old',
        toUrl: '/khaddo-old/',
        statusCode: 301,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects duplicate redirect source paths', async () => {
    mockRedirectModel.findOne.mockReturnValue(makeExec({ _id: 'existing' }));
    await expect(
      service.createRedirect({
        fromPath: '/old-slug',
        toUrl: '/sector/khaddo',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('computes live SEO audit score, issue breakdown, and duplicates', async () => {
    mockSiteSettingsService.getSettings.mockResolvedValue({
      siteName: 'Aarot',
      faviconUrl: 'https://aarots.com/favicon.ico',
      seo: {
        canonicalBaseUrl: 'https://aarots.com',
        defaultMetaTitle: 'Aarot Wholesale',
        defaultMetaDescription:
          'Wholesale B2B marketplace across Bangladesh with fast bulk ordering.',
        defaultOgImage: 'https://aarots.com/og.png',
        googleSiteVerification: 'abc-token',
        googleAnalyticsId: 'G-123456',
        sitemapEnabled: true,
      },
    });

    mockProductModel.find.mockReturnValue(
      makeExec([
        {
          _id: 'p1',
          name: 'Miniket Rice 50kg',
          slug: 'miniket-rice-50kg',
          sku: 'RICE-01',
          sector: 'khaddo',
          images: ['https://res.cloudinary.com/demo/image/upload/rice.jpg'],
          description: 'Premium wholesale 50kg sack of Miniket rice from Dinajpur.',
          isActive: true,
          seo: {
            metaTitle: 'Shared Title',
            metaDescription: 'Short',
            focusKeyword: 'miniket rice',
          },
        },
      ]),
    );

    mockCategoryModel.find.mockReturnValue(
      makeExec([
        {
          _id: 'c1',
          name: 'Rice & Grains',
          slug: 'rice-grains',
          sector: 'khaddo',
          description: 'Bulk grains and rice supplies for wholesale buyers.',
          isActive: true,
          seo: {
            metaTitle: 'Shared Title',
            metaDescription:
              'Explore wholesale rice and grains categories across Bangladesh with bulk pricing.',
            focusKeyword: 'wholesale rice',
          },
        },
      ]),
    );

    mockRedirectModel.find.mockReturnValue(
      makeExec([{ _id: 'r1', fromPath: '/old', toUrl: '/sector/khaddo', isActive: true }]),
    );

    const overview = await service.getSeoOverviewAdmin();
    expect(overview.globalScore).toBe(100);
    expect(overview.summary.productsCount).toBe(1);
    expect(overview.summary.categoriesCount).toBe(1);
    expect(overview.summary.activeRedirectsCount).toBe(1);
    expect(overview.duplicates).toHaveLength(1);
    expect(overview.duplicates[0]?.field).toBe('metaTitle');
    expect(overview.products[0]?.issues.some((i) => i.code === 'short_meta_description')).toBe(
      true,
    );
  });
});
