import { BadRequestException } from '@nestjs/common';

export interface PricingTierInput {
  minQuantity: number;
  maxQuantity?: number;
  unitPrice: number;
}

export interface TieredPriceCalculation {
  quantity: number;
  baseUnitPrice: number;
  unitPrice: number;
  lineTotal: number;
  savingsPerUnit: number;
  totalSavings: number;
  appliedTier: PricingTierInput | null;
}

export type MarginType = 'percent' | 'flat';

export function applyAdminMargin(
  price: number,
  marginType?: MarginType | null,
  marginValue?: number | null,
): number {
  const safePrice = Number.isFinite(price) ? price : 0;
  const safeMargin =
    typeof marginValue === 'number' && Number.isFinite(marginValue)
      ? marginValue
      : 0;
  if (!marginType || safeMargin <= 0) {
    return roundMoney(safePrice);
  }
  if (marginType === 'percent') {
    return Math.round(safePrice * (1 + safeMargin / 100));
  }
  if (marginType === 'flat') {
    return Math.round(safePrice + safeMargin);
  }
  return roundMoney(safePrice);
}

export function applyMarginToPricingTiers(
  tiers: PricingTierInput[] = [],
  marginType?: MarginType | null,
  marginValue?: number | null,
): PricingTierInput[] {
  if (!tiers || tiers.length === 0) return [];
  return tiers.map((tier) => ({
    minQuantity: tier.minQuantity,
    ...(tier.maxQuantity !== undefined && tier.maxQuantity !== null
      ? { maxQuantity: tier.maxQuantity }
      : {}),
    unitPrice: applyAdminMargin(tier.unitPrice, marginType, marginValue),
  }));
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function validateAndSortPricingTiers(
  moq: number,
  tiers: PricingTierInput[] = [],
): PricingTierInput[] {
  if (!tiers || tiers.length === 0) {
    return [];
  }

  const sorted = [...tiers]
    .map((tier) => ({
      minQuantity: tier.minQuantity,
      ...(tier.maxQuantity !== undefined ? { maxQuantity: tier.maxQuantity } : {}),
      unitPrice: roundMoney(tier.unitPrice),
    }))
    .sort((a, b) => a.minQuantity - b.minQuantity);

  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i];
    if (current.minQuantity < moq) {
      throw new BadRequestException(
        `Pricing tier minQuantity (${current.minQuantity}) cannot be less than product MOQ (${moq})`,
      );
    }
    if (
      current.maxQuantity !== undefined &&
      current.maxQuantity < current.minQuantity
    ) {
      throw new BadRequestException(
        `Pricing tier maxQuantity (${current.maxQuantity}) cannot be less than minQuantity (${current.minQuantity})`,
      );
    }
    if (i > 0) {
      const prev = sorted[i - 1];
      if (current.minQuantity === prev.minQuantity) {
        throw new BadRequestException(
          `Duplicate pricing tier minQuantity (${current.minQuantity})`,
        );
      }
      if (prev.maxQuantity === undefined) {
        throw new BadRequestException(
          `Open-ended pricing tier starting at ${prev.minQuantity} must be the final tier`,
        );
      }
      if (current.minQuantity <= prev.maxQuantity) {
        throw new BadRequestException(
          `Overlapping pricing tiers: [${prev.minQuantity}..${prev.maxQuantity}] and [${current.minQuantity}..]`,
        );
      }
    }
  }

  return sorted;
}

export function validateOrderQuantity(
  quantity: number,
  moq: number,
  orderIncrement = 1,
  productLabel = 'Product',
): void {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new BadRequestException(`${productLabel}: quantity must be a positive integer`);
  }
  if (quantity < moq) {
    throw new BadRequestException(
      `${productLabel}: minimum order quantity (MOQ) is ${moq}, got ${quantity}`,
    );
  }
  if (orderIncrement > 1 && (quantity - moq) % orderIncrement !== 0) {
    throw new BadRequestException(
      `${productLabel}: quantity must start at MOQ (${moq}) and increase in increments of ${orderIncrement}`,
    );
  }
}

export function calculateTieredPrice(
  quantity: number,
  basePrice: number,
  pricingTiers: PricingTierInput[] = [],
): TieredPriceCalculation {
  const sorted = [...pricingTiers].sort(
    (a, b) => a.minQuantity - b.minQuantity,
  );

  let appliedTier: PricingTierInput | null = null;
  for (const tier of sorted) {
    const withinMin = quantity >= tier.minQuantity;
    const withinMax =
      tier.maxQuantity === undefined ||
      tier.maxQuantity === null ||
      quantity <= tier.maxQuantity;

    if (withinMin && withinMax) {
      appliedTier = {
        minQuantity: tier.minQuantity,
        ...(tier.maxQuantity !== undefined && tier.maxQuantity !== null
          ? { maxQuantity: tier.maxQuantity }
          : {}),
        unitPrice: roundMoney(tier.unitPrice),
      };
    }
  }

  const baseUnitPrice = roundMoney(basePrice);
  const unitPrice = appliedTier ? appliedTier.unitPrice : baseUnitPrice;
  const lineTotal = roundMoney(unitPrice * quantity);
  const savingsPerUnit = roundMoney(Math.max(0, baseUnitPrice - unitPrice));
  const totalSavings = roundMoney(savingsPerUnit * quantity);

  return {
    quantity,
    baseUnitPrice,
    unitPrice,
    lineTotal,
    savingsPerUnit,
    totalSavings,
    appliedTier,
  };
}
