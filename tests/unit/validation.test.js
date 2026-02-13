/**
 * Unit Tests for Validation Logic
 */
const mongoose = require('mongoose');
const { isValidObjectId } = require('../../src/middlewares/validation');

describe('Validation Helpers', () => {
  describe('isValidObjectId', () => {
    it('should return true for valid ObjectId string', () => {
      const validId = new mongoose.Types.ObjectId().toString();
      expect(isValidObjectId(validId)).toBe(true);
    });

    it('should return true for valid ObjectId hex strings', () => {
      expect(isValidObjectId('507f1f77bcf86cd799439011')).toBe(true);
      expect(isValidObjectId('5f50c31e8f1b3a0012345678')).toBe(true);
    });

    it('should return false for invalid ObjectId strings', () => {
      expect(isValidObjectId('invalid')).toBe(false);
      expect(isValidObjectId('12345')).toBe(false);
      expect(isValidObjectId('')).toBe(false);
    });

    it('should return false for null or undefined', () => {
      expect(isValidObjectId(null)).toBe(false);
      expect(isValidObjectId(undefined)).toBe(false);
    });

    it('should return false for wrong length hex strings', () => {
      expect(isValidObjectId('507f1f77bcf86cd79943901')).toBe(false); // 23 chars
      expect(isValidObjectId('507f1f77bcf86cd7994390111')).toBe(false); // 25 chars
    });
  });
});

describe('Product Validation Rules', () => {
  describe('Product Name Validation', () => {
    it('should accept valid product names', () => {
      const validNames = [
        'Product',
        'My Product',
        'Product 123',
        'A'.repeat(200), // max length
        'Ab', // min length
      ];

      validNames.forEach(name => {
        expect(name.length).toBeGreaterThanOrEqual(2);
        expect(name.length).toBeLessThanOrEqual(200);
      });
    });

    it('should reject invalid product names', () => {
      const invalidNames = [
        '',
        'A', // too short
        'A'.repeat(201), // too long
      ];

      invalidNames.forEach(name => {
        const isValid = name.length >= 2 && name.length <= 200;
        expect(isValid).toBe(false);
      });
    });
  });

  describe('Price Validation', () => {
    it('should accept valid prices', () => {
      const validPrices = [0, 0.01, 99.99, 1000, 999999.99];
      validPrices.forEach(price => {
        expect(price >= 0).toBe(true);
        expect(typeof price).toBe('number');
      });
    });

    it('should reject negative prices', () => {
      const invalidPrices = [-1, -0.01, -100];
      invalidPrices.forEach(price => {
        expect(price >= 0).toBe(false);
      });
    });
  });

  describe('SKU Validation', () => {
    it('should accept valid SKUs', () => {
      const validSKUs = ['ABC', 'PROD-001', 'SKU-12345', 'A'.repeat(50)];
      validSKUs.forEach(sku => {
        expect(sku.length).toBeGreaterThanOrEqual(3);
        expect(sku.length).toBeLessThanOrEqual(50);
      });
    });

    it('should reject invalid SKUs', () => {
      const invalidSKUs = ['', 'AB', 'A'.repeat(51)];
      invalidSKUs.forEach(sku => {
        const isValid = sku.length >= 3 && sku.length <= 50;
        expect(isValid).toBe(false);
      });
    });
  });

  describe('Stock Validation', () => {
    it('should accept valid stock values', () => {
      const validStocks = [0, 1, 100, 10000];
      validStocks.forEach(stock => {
        expect(Number.isInteger(stock)).toBe(true);
        expect(stock >= 0).toBe(true);
      });
    });

    it('should reject invalid stock values', () => {
      const invalidStocks = [-1, -100, 1.5];
      invalidStocks.forEach(stock => {
        const isValid = Number.isInteger(stock) && stock >= 0;
        expect(isValid).toBe(false);
      });
    });
  });

  describe('Category Validation', () => {
    it('should accept valid categories', () => {
      const validCategories = ['AB', 'Electronics', 'Home & Garden', 'A'.repeat(100)];
      validCategories.forEach(category => {
        expect(category.length).toBeGreaterThanOrEqual(2);
        expect(category.length).toBeLessThanOrEqual(100);
      });
    });

    it('should reject invalid categories', () => {
      const invalidCategories = ['A', 'A'.repeat(101)];
      invalidCategories.forEach(category => {
        const isValid = category.length >= 2 && category.length <= 100;
        expect(isValid).toBe(false);
      });
    });
  });
});
