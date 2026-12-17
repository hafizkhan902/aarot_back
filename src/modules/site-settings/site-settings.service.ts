import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { UpdateSiteSettingsDto } from './dto/update-site-settings.dto';
import {
  SiteSettings,
  SiteSettingsDocument,
} from './schemas/site-settings.schema';

const DEFAULT_KEY = 'default';

@Injectable()
export class SiteSettingsService {
  constructor(
    @InjectModel(SiteSettings.name)
    private readonly siteSettingsModel: Model<SiteSettingsDocument>,
  ) {}

  async getSettings(): Promise<SiteSettingsDocument> {
    let settings = await this.siteSettingsModel
      .findOne({ key: DEFAULT_KEY })
      .exec();
    if (!settings) {
      settings = await this.siteSettingsModel.create({ key: DEFAULT_KEY });
    }
    return settings;
  }

  async updateSettings(
    dto: UpdateSiteSettingsDto,
  ): Promise<SiteSettingsDocument> {
    const { seo, ...rest } = dto;
    const setPayload: Record<string, unknown> = { ...rest };

    if (seo) {
      for (const [key, value] of Object.entries(seo)) {
        if (value !== undefined) {
          setPayload[`seo.${key}`] =
            typeof value === 'string' && key === 'canonicalBaseUrl'
              ? value.trim().replace(/\/+$/, '')
              : value;
        }
      }
    }

    const updated = await this.siteSettingsModel
      .findOneAndUpdate(
        { key: DEFAULT_KEY },
        { $set: setPayload, $setOnInsert: { key: DEFAULT_KEY } },
        { new: true, upsert: true, runValidators: true },
      )
      .exec();
    return updated;
  }
}
