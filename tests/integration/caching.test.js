/**
 * Integration Tests for Caching Behavior
 */
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const { Product } = require('../../src/models');
const { createRedisClient, disconnectRedis, getRedisClient } = require('../../src/config/redis');
const cacheService = require('../../src/services/cacheService');
const { resetRateLimit } = require('../../src/middlewares/rateLimiter');

const TEST_MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://localhost:27017/product_catalog_test';

beforeAll(async () => {
  process.env.MONGO_URI = TEST_MONGO_URI;
  await mongoose.connect(TEST_MONGO_URI);
  createRedisClient();
  await new Promise(resolve => setTimeout(resolve, 500));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await disconnectRedis();
});

beforeEach(async () => {
  await Product.deleteMany({});
  await cacheService.flushAll();
  await resetRateLimit('127.0.0.1');
  await resetRateLimit('::ffff:127.0.0.1');
});

describe('Caching Behavior', () => {
  describe('GET /api/products Caching', () => {
    beforeEach(async () => {
      // Create test products
      for (let i = 1; i <= 5; i++) {
        await Product.create({
          name: `Cache Test Product ${i}`,
          price: 10 * i,
          category: 'Test',
          sku: `CACHE-TEST-${i}`,
          stock: 100,
        });
      }
    });

    it('should cache product list on first request', async () => {
      // First request - should hit database
      await request(app)
        .get('/api/products?page=1&limit=10')
        .expect(200);

      // Check if data is cached
      const cacheKey = cacheService.getProductListKey(1, 10);
      const cachedData = await cacheService.get(cacheKey);

      expect(cachedData).not.toBeNull();
      expect(cachedData.products).toHaveLength(5);
      expect(cachedData.total).toBe(5);
    });

    it('should return cached data on subsequent requests', async () => {
      // First request
      const res1 = await request(app)
        .get('/api/products?page=1&limit=10')
        .expect(200);

      // Modify database directly (without API)
      await Product.create({
        name: 'Sneaky Product',
        price: 999,
        category: 'Sneaky',
        sku: 'SNEAKY-001',
        stock: 1,
      });

      // Second request should return cached data (still 5 products)
      const res2 = await request(app)
        .get('/api/products?page=1&limit=10')
        .expect(200);

      // Should be same count as cache hasn't been invalidated
      expect(res2.body.data.products.length).toBe(res1.body.data.products.length);
    });

    it('should cache different pages separately', async () => {
      await request(app)
        .get('/api/products?page=1&limit=2')
        .expect(200);

      await request(app)
        .get('/api/products?page=2&limit=2')
        .expect(200);

      const cacheKey1 = cacheService.getProductListKey(1, 2);
      const cacheKey2 = cacheService.getProductListKey(2, 2);

      const cached1 = await cacheService.get(cacheKey1);
      const cached2 = await cacheService.get(cacheKey2);

      expect(cached1).not.toBeNull();
      expect(cached2).not.toBeNull();
      expect(cached1.page).toBe(1);
      expect(cached2.page).toBe(2);
    });
  });

  describe('GET /api/products/:id Caching', () => {
    let testProduct;

    beforeEach(async () => {
      testProduct = await Product.create({
        name: 'Single Cache Test',
        price: 50,
        category: 'Test',
        sku: 'SINGLE-CACHE-001',
        stock: 25,
      });
    });

    it('should cache individual product', async () => {
      await request(app)
        .get(`/api/products/${testProduct._id}`)
        .expect(200);

      const cacheKey = cacheService.getProductKey(testProduct._id.toString());
      const cachedData = await cacheService.get(cacheKey);

      expect(cachedData).not.toBeNull();
      expect(cachedData.name).toBe('Single Cache Test');
    });

    it('should return cached individual product', async () => {
      // First request
      await request(app)
        .get(`/api/products/${testProduct._id}`)
        .expect(200);

      // Modify in database directly
      await Product.findByIdAndUpdate(testProduct._id, { name: 'Modified Behind Cache' });

      // Second request should return cached data
      const res = await request(app)
        .get(`/api/products/${testProduct._id}`)
        .expect(200);

      expect(res.body.data.name).toBe('Single Cache Test');
    });
  });

  describe('Cache Invalidation on CREATE', () => {
    beforeEach(async () => {
      // Create initial product
      await Product.create({
        name: 'Initial Product',
        price: 100,
        category: 'Test',
        sku: 'INITIAL-001',
        stock: 50,
      });

      // Cache the list
      await request(app)
        .get('/api/products?page=1&limit=10')
        .expect(200);
    });

    it('should invalidate list cache when product is created', async () => {
      const cacheKey = cacheService.getProductListKey(1, 10);
      
      // Verify cache exists
      let cachedData = await cacheService.get(cacheKey);
      expect(cachedData).not.toBeNull();
      expect(cachedData.total).toBe(1);

      // Create new product via API
      await request(app)
        .post('/api/products')
        .send({
          name: 'New Product',
          price: 200,
          category: 'New',
          sku: 'NEW-001',
          stock: 100,
        })
        .expect(201);

      // Cache should be invalidated
      cachedData = await cacheService.get(cacheKey);
      expect(cachedData).toBeNull();

      // Fresh request should show 2 products
      const res = await request(app)
        .get('/api/products?page=1&limit=10')
        .expect(200);

      expect(res.body.data.total).toBe(2);
    });
  });

  describe('Cache Invalidation on UPDATE', () => {
    let testProduct;

    beforeEach(async () => {
      testProduct = await Product.create({
        name: 'Update Test',
        price: 100,
        category: 'Test',
        sku: 'UPDATE-001',
        stock: 50,
      });

      // Cache individual product
      await request(app)
        .get(`/api/products/${testProduct._id}`)
        .expect(200);

      // Cache product list
      await request(app)
        .get('/api/products?page=1&limit=10')
        .expect(200);
    });

    it('should invalidate individual product cache on update', async () => {
      const cacheKey = cacheService.getProductKey(testProduct._id.toString());

      // Verify cache exists
      let cachedData = await cacheService.get(cacheKey);
      expect(cachedData).not.toBeNull();

      // Update product
      await request(app)
        .put(`/api/products/${testProduct._id}`)
        .send({ name: 'Updated Name' })
        .expect(200);

      // Cache should be invalidated
      cachedData = await cacheService.get(cacheKey);
      expect(cachedData).toBeNull();
    });

    it('should invalidate list cache on update', async () => {
      const listCacheKey = cacheService.getProductListKey(1, 10);

      // Verify list cache exists
      let cachedData = await cacheService.get(listCacheKey);
      expect(cachedData).not.toBeNull();

      // Update product
      await request(app)
        .put(`/api/products/${testProduct._id}`)
        .send({ price: 999 })
        .expect(200);

      // List cache should be invalidated
      cachedData = await cacheService.get(listCacheKey);
      expect(cachedData).toBeNull();
    });
  });

  describe('Cache Invalidation on DELETE', () => {
    let testProduct;

    beforeEach(async () => {
      testProduct = await Product.create({
        name: 'Delete Test',
        price: 100,
        category: 'Test',
        sku: 'DELETE-001',
        stock: 50,
      });

      // Cache individual product
      await request(app)
        .get(`/api/products/${testProduct._id}`)
        .expect(200);

      // Cache product list
      await request(app)
        .get('/api/products?page=1&limit=10')
        .expect(200);
    });

    it('should invalidate individual product cache on delete', async () => {
      const cacheKey = cacheService.getProductKey(testProduct._id.toString());

      // Verify cache exists
      let cachedData = await cacheService.get(cacheKey);
      expect(cachedData).not.toBeNull();

      // Delete product
      await request(app)
        .delete(`/api/products/${testProduct._id}`)
        .expect(204);

      // Cache should be invalidated
      cachedData = await cacheService.get(cacheKey);
      expect(cachedData).toBeNull();
    });

    it('should invalidate list cache on delete', async () => {
      const listCacheKey = cacheService.getProductListKey(1, 10);

      // Verify list cache exists
      let cachedData = await cacheService.get(listCacheKey);
      expect(cachedData).not.toBeNull();

      // Delete product
      await request(app)
        .delete(`/api/products/${testProduct._id}`)
        .expect(204);

      // List cache should be invalidated
      cachedData = await cacheService.get(listCacheKey);
      expect(cachedData).toBeNull();
    });
  });

  describe('Cache TTL', () => {
    it('should set cache TTL of at least 60 seconds', async () => {
      const testProduct = await Product.create({
        name: 'TTL Test',
        price: 100,
        category: 'Test',
        sku: 'TTL-001',
        stock: 50,
      });

      await request(app)
        .get(`/api/products/${testProduct._id}`)
        .expect(200);

      const cacheKey = cacheService.getProductKey(testProduct._id.toString());
      const client = getRedisClient();
      const ttl = await client.ttl(cacheKey);

      // TTL should be at least 60 seconds (may be slightly less due to execution time)
      expect(ttl).toBeGreaterThanOrEqual(55);
      expect(ttl).toBeLessThanOrEqual(60);
    });
  });
});
