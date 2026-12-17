import { Sector } from '../../common/enums/sector.enum';

export interface SectorDefinition {
  slug: Sector;
  name: string;
  label: string;
  description: string;
}

export const SECTOR_DEFINITIONS: SectorDefinition[] = [
  {
    slug: Sector.KHADDO,
    name: 'Khaddo',
    label: 'Food & Groceries',
    description:
      'Wholesale rice, grains, spices, cooking oils, coffee, tea, and bulk food staples.',
  },
  {
    slug: Sector.BOSTRO,
    name: 'Bostro',
    label: 'Clothing & Textiles',
    description:
      'Wholesale garments, fabrics, apparel lots, and textile supplies.',
  },
  {
    slug: Sector.BASOSTHAN,
    name: 'Basosthan',
    label: 'Housing & Living',
    description:
      'Wholesale housing materials, packaging, home essentials, and living goods.',
  },
];
