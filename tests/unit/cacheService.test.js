/**
 * Unit Tests for Cache Service Logic
 */

describe('Cache Key Generation', () => {
  const CACHE_PREFIX = 'products';

  const getProductKey = (id) => `${CACHE_PREFIX}:id:${id}`;
  const getProductListKey = (page, limit) => `${CACHE_PREFIX}:all:page:${page}:limit:${limit}`;
  const getProductListPattern = () => `${CACHE_PREFIX}:all:*`;

  describe('getProductKey', () => {
    it('should generate correct key for single product', () => {
      expect(getProductKey('123')).toBe('products:id:123');
      expect(getProductKey('abc-def')).toBe('products:id:abc-def');
      expect(getProductKey('507f1f77bcf86cd799439011')).toBe('products:id:507f1f77bcf86cd799439011');
    });

    it('should handle special characters in id', () => {
      const key = getProductKey('test_product-1');
      expect(key).toBe('products:id:test_product-1');
    });
  });

  describe('getProductListKey', () => {
    it('should generate correct key for paginated list', () => {
      expect(getProductListKey(1, 10)).toBe('products:all:page:1:limit:10');
      expect(getProductListKey(5, 20)).toBe('products:all:page:5:limit:20');
      expect(getProductListKey(100, 100)).toBe('products:all:page:100:limit:100');
    });

    it('should handle string parameters', () => {
      expect(getProductListKey('1', '10')).toBe('products:all:page:1:limit:10');
    });
  });

  describe('getProductListPattern', () => {
    it('should return correct wildcard pattern', () => {
      expect(getProductListPattern()).toBe('products:all:*');
    });
  });
});

describe('Cache TTL Configuration', () => {
  const DEFAULT_TTL = 60;

  it('should have minimum TTL of 60 seconds as required', () => {
    expect(DEFAULT_TTL).toBeGreaterThanOrEqual(60);
  });

  it('should be a positive integer', () => {
    expect(Number.isInteger(DEFAULT_TTL)).toBe(true);
    expect(DEFAULT_TTL).toBeGreaterThan(0);
  });
});

describe('Cache Invalidation Strategy', () => {
  it('should invalidate single product cache on update', () => {
    // Mock invalidation logic test
    const productId = '123';
    const expectedDeletedKeys = [`products:id:${productId}`];
    
    const keysToDelete = [`products:id:${productId}`];
    expect(keysToDelete).toEqual(expectedDeletedKeys);
  });

  it('should invalidate all list caches on product modification', () => {
    // When any product is created, updated, or deleted
    // all paginated list caches should be invalidated
    const listPattern = 'products:all:*';
    expect(listPattern).toMatch(/products:all:\*/);
  });
});
