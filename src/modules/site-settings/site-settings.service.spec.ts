import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { SiteSettings } from './schemas/site-settings.schema';
import { SiteSettingsService } from './site-settings.service';

describe('SiteSettingsService', () => {
  let service: SiteSettingsService;
  let mockModel: any;

  beforeEach(async () => {
    mockModel = {
      findOne: jest.fn(),
      create: jest.fn(),
      findOneAndUpdate: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SiteSettingsService,
        { provide: getModelToken(SiteSettings.name), useValue: mockModel },
      ],
    }).compile();

    service = module.get<SiteSettingsService>(SiteSettingsService);
  });

  it('auto-creates default website settings when missing', async () => {
    const defaultSettings = { key: 'default', siteName: 'Aarot Wholesale' };
    mockModel.findOne.mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    });
    mockModel.create.mockResolvedValue(defaultSettings);

    const result = await service.getSettings();
    expect(mockModel.create).toHaveBeenCalledWith({ key: 'default' });
    expect(result.siteName).toBe('Aarot Wholesale');
  });

  it('updates website settings singleton via upsert', async () => {
    const updated = {
      key: 'default',
      siteName: 'Aarot B2B',
      maintenanceMode: true,
    };
    mockModel.findOneAndUpdate.mockReturnValue({
      exec: jest.fn().mockResolvedValue(updated),
    });

    const result = await service.updateSettings({
      siteName: 'Aarot B2B',
      maintenanceMode: true,
    });
    expect(mockModel.findOneAndUpdate).toHaveBeenCalledWith(
      { key: 'default' },
      {
        $set: { siteName: 'Aarot B2B', maintenanceMode: true },
        $setOnInsert: { key: 'default' },
      },
      { new: true, upsert: true, runValidators: true },
    );
    expect(result.maintenanceMode).toBe(true);
  });
});
