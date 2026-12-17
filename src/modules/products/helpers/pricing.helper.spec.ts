import { BadRequestException } from '@nestjs/common';
import {
  calculateTieredPrice,
  validateAndSortPricingTiers,
  validateOrderQuantity,
} from './pricing.helper';

describe('PricingHelper', () => {
  describe('validateAndSortPricingTiers', () => {
    it('sorts valid tiers ascending by minQuantity', () => {
      const tiers = validateAndSortPricingTiers(10, [
        { minQuantity: 200, unitPrice: 17.0 },
        { minQuantity: 10, maxQuantity: 49, unitPrice: 22.0 },
        { minQuantity: 50, maxQuantity: 199, unitPrice: 19.5 },
      ]);

      expect(tiers).toEqual([
        { minQuantity: 10, maxQuantity: 49, unitPrice: 22 },
        { minQuantity: 50, maxQuantity: 199, unitPrice: 19.5 },
        { minQuantity: 200, unitPrice: 17 },
      ]);
    });

    it('rejects a tier whose minQuantity is below product MOQ', () => {
      expect(() =>
        validateAndSortPricingTiers(10, [
          { minQuantity: 5, maxQuantity: 20, unitPrice: 22 },
        ]),
      ).toThrow(BadRequestException);
    });

    it('rejects overlapping tier ranges', () => {
      expect(() =>
        validateAndSortPricingTiers(10, [
          { minQuantity: 10, maxQuantity: 50, unitPrice: 22 },
          { minQuantity: 50, maxQuantity: 100, unitPrice: 19 },
        ]),
      ).toThrow(BadRequestException);
    });

    it('rejects an open-ended tier followed by another tier', () => {
      expect(() =>
        validateAndSortPricingTiers(10, [
          { minQuantity: 10, unitPrice: 22 },
          { minQuantity: 50, unitPrice: 19 },
        ]),
      ).toThrow(BadRequestException);
    });

    it('rejects a tier where maxQuantity < minQuantity', () => {
      expect(() =>
        validateAndSortPricingTiers(10, [
          { minQuantity: 50, maxQuantity: 40, unitPrice: 19 },
        ]),
      ).toThrow(BadRequestException);
    });
  });

  describe('validateOrderQuantity', () => {
    it('accepts quantities at MOQ and valid increments', () => {
      expect(() => validateOrderQuantity(10, 10, 5, 'Coffee')).not.toThrow();
      expect(() => validateOrderQuantity(25, 10, 5, 'Coffee')).not.toThrow();
    });

    it('rejects quantity below MOQ', () => {
      expect(() => validateOrderQuantity(9, 10, 1, 'Coffee')).toThrow(
        BadRequestException,
      );
    });

    it('rejects quantity not matching orderIncrement above MOQ', () => {
      expect(() => validateOrderQuantity(12, 10, 5, 'Coffee')).toThrow(
        BadRequestException,
      );
    });
  });

  describe('calculateTieredPrice', () => {
    const tiers = [
      { minQuantity: 10, maxQuantity: 49, unitPrice: 22.0 },
      { minQuantity: 50, maxQuantity: 199, unitPrice: 19.5 },
      { minQuantity: 200, unitPrice: 17.0 },
    ];

    it('applies exact tier boundary prices and computes savings', () => {
      const quote50 = calculateTieredPrice(50, 24.0, tiers);
      expect(quote50).toEqual({
        quantity: 50,
        baseUnitPrice: 24,
        unitPrice: 19.5,
        lineTotal: 975,
        savingsPerUnit: 4.5,
        totalSavings: 225,
        appliedTier: { minQuantity: 50, maxQuantity: 199, unitPrice: 19.5 },
      });

      const quote250 = calculateTieredPrice(250, 24.0, tiers);
      expect(quote250.unitPrice).toBe(17);
      expect(quote250.lineTotal).toBe(4250);
      expect(quote250.totalSavings).toBe(1750);
    });

    it('falls back to basePrice when no tiers match', () => {
      const quote = calculateTieredPrice(5, 24.0, tiers);
      expect(quote.unitPrice).toBe(24);
      expect(quote.lineTotal).toBe(120);
      expect(quote.appliedTier).toBeNull();
      expect(quote.totalSavings).toBe(0);
    });
  });
});
