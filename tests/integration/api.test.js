/**
 * Integration Tests for Product API Endpoints
 * Tests the full API workflow including database and caching
 */
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const { Product } = require('../../src/models');
const { connectDB, disconnectDB } = require('../../src/config/database');
const { createRedisClient, disconnectRedis, getRedisClient } = require('../../src/config/redis');
const cacheService = require('../../src/services/cacheService');

// Test database URI
const TEST_MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://localhost:27017/product_catalog_test';

let redisClient;

beforeAll(async () => {
  // Connect to test database
  process.env.MONGO_URI = TEST_MONGO_URI;
  await mongoose.connect(TEST_MONGO_URI);
  
  // Initialize Redis
  redisClient = createRedisClient();
  await new Promise(resolve => setTimeout(resolve, 500));
});

afterAll(async () => {
  // Clean up
  await mongoose.connection.dropDatabase();
  await disconnectDB();
  await disconnectRedis();
});

beforeEach(async () => {
  // Clear products and cache before each test
  await Product.deleteMany({});
  if (redisClient) {
    await cacheService.flushAll();
  }
});

describe('POST /api/products', () => {
  const validProduct = {
    name: 'Test Product',
    description: 'A test product for integration testing',
    price: 99.99,
    category: 'Electronics',
    sku: 'TEST-INT-001',
    stock: 50,
  };

  it('should create a new product and return 201', async () => {
    const res = await request(app)
      .post('/api/products')
      .send(validProduct)
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data.name).toBe(validProduct.name);
    expect(res.body.data.price).toBe(validProduct.price);
    expect(res.body.data.sku).toBe(validProduct.sku.toUpperCase());
    expect(res.body.data.stock).toBe(validProduct.stock);
  });

  it('should return 400 for missing required fields', async () => {
    const incompleteProduct = {
      name: 'Test Product',
      // Missing: price, category, sku, stock
    };

    const res = await request(app)
      .post('/api/products')
      .send(incompleteProduct)
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toBeDefined();
  });

  it('should return 400 for invalid price (negative)', async () => {
    const invalidProduct = {
      ...validProduct,
      sku: 'TEST-NEG-001',
      price: -10,
    };

    const res = await request(app)
      .post('/api/products')
      .send(invalidProduct)
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('should return 409 for duplicate SKU', async () => {
    // Create first product
    await request(app)
      .post('/api/products')
      .send(validProduct)
      .expect(201);

    // Try to create another with same SKU
    const res = await request(app)
      .post('/api/products')
      .send({
        ...validProduct,
        name: 'Different Product',
      })
      .expect(409);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('DUPLICATE_KEY');
  });

  it('should convert SKU to uppercase', async () => {
    const productWithLowerSku = {
      ...validProduct,
      sku: 'lowercase-sku-001',
    };

    const res = await request(app)
      .post('/api/products')
      .send(productWithLowerSku)
      .expect(201);

    expect(res.body.data.sku).toBe('LOWERCASE-SKU-001');
  });
});

describe('GET /api/products', () => {
  beforeEach(async () => {
    // Seed test products
    const products = [];
    for (let i = 1; i <= 15; i++) {
      products.push({
        name: `Product ${i}`,
        description: `Description for product ${i}`,
        price: 10 * i,
        category: i % 2 === 0 ? 'Electronics' : 'Clothing',
        sku: `TEST-GET-${String(i).padStart(3, '0')}`,
        stock: 100 - i,
      });
    }
    await Product.insertMany(products);
  });

  it('should return paginated products with default pagination', async () => {
    const res = await request(app)
      .get('/api/products')
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.products).toHaveLength(10); // Default limit
    expect(res.body.data.page).toBe(1);
    expect(res.body.data.limit).toBe(10);
    expect(res.body.data.total).toBe(15);
    expect(res.body.data.totalPages).toBe(2);
  });

  it('should return correct page when specified', async () => {
    const res = await request(app)
      .get('/api/products?page=2&limit=10')
      .expect(200);

    expect(res.body.data.products).toHaveLength(5); // 15 total - 10 on page 1
    expect(res.body.data.page).toBe(2);
  });

  it('should respect custom limit parameter', async () => {
    const res = await request(app)
      .get('/api/products?limit=5')
      .expect(200);

    expect(res.body.data.products).toHaveLength(5);
    expect(res.body.data.limit).toBe(5);
    expect(res.body.data.totalPages).toBe(3);
  });

  it('should enforce maximum limit of 100', async () => {
    const res = await request(app)
      .get('/api/products?limit=200')
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error).toBeDefined();
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toBeDefined();
    expect(res.body.error.details[0].message).toContain('Limit must be between 1 and 100');
  });

  it('should cache results on first request', async () => {
    // First request - cache miss
    const res1 = await request(app)
      .get('/api/products?page=1&limit=10')
      .expect(200);

    // Verify cache was set
    const cacheKey = cacheService.getProductListKey(1, 10);
    const cachedData = await cacheService.get(cacheKey);
    
    expect(cachedData).toBeDefined();
    expect(cachedData.total).toBe(res1.body.data.total);
  });

  it('should return cached results on subsequent requests', async () => {
    // First request
    await request(app)
      .get('/api/products?page=1&limit=10')
      .expect(200);

    // Second request should hit cache
    const res2 = await request(app)
      .get('/api/products?page=1&limit=10')
      .expect(200);

    expect(res2.body.success).toBe(true);
    expect(res2.body.data.products).toHaveLength(10);
  });
});

describe('GET /api/products/:id', () => {
  let testProduct;

  beforeEach(async () => {
    testProduct = await Product.create({
      name: 'Single Test Product',
      description: 'Product for single retrieve test',
      price: 149.99,
      category: 'Test Category',
      sku: 'TEST-SINGLE-001',
      stock: 25,
    });
  });

  it('should return single product by ID with 200', async () => {
    const res = await request(app)
      .get(`/api/products/${testProduct._id}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(testProduct._id.toString());
    expect(res.body.data.name).toBe(testProduct.name);
    expect(res.body.data.price).toBe(testProduct.price);
  });

  it('should return 404 for non-existent product', async () => {
    const fakeId = new mongoose.Types.ObjectId();
    
    const res = await request(app)
      .get(`/api/products/${fakeId}`)
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('should return 400 for invalid ObjectId format', async () => {
    const res = await request(app)
      .get('/api/products/invalid-id')
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('should cache individual product', async () => {
    // First request
    await request(app)
      .get(`/api/products/${testProduct._id}`)
      .expect(200);

    // Verify cache was set
    const cacheKey = cacheService.getProductKey(testProduct._id.toString());
    const cachedData = await cacheService.get(cacheKey);
    
    expect(cachedData).toBeDefined();
    expect(cachedData.name).toBe(testProduct.name);
  });
});

describe('PUT /api/products/:id', () => {
  let testProduct;

  beforeEach(async () => {
    testProduct = await Product.create({
      name: 'Product to Update',
      description: 'Original description',
      price: 50.00,
      category: 'Original Category',
      sku: 'TEST-UPDATE-001',
      stock: 100,
    });

    // Pre-cache the product
    await request(app)
      .get(`/api/products/${testProduct._id}`)
      .expect(200);
  });

  it('should update product and return 200', async () => {
    const updates = {
      name: 'Updated Product Name',
      price: 75.00,
    };

    const res = await request(app)
      .put(`/api/products/${testProduct._id}`)
      .send(updates)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe(updates.name);
    expect(res.body.data.price).toBe(updates.price);
    // Unchanged fields should remain
    expect(res.body.data.category).toBe(testProduct.category);
  });

  it('should return 404 for non-existent product', async () => {
    const fakeId = new mongoose.Types.ObjectId();
    
    const res = await request(app)
      .put(`/api/products/${fakeId}`)
      .send({ name: 'New Name' })
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('should return 400 for invalid update data', async () => {
    const res = await request(app)
      .put(`/api/products/${testProduct._id}`)
      .send({ price: -50 })
      .expect(400);

    expect(res.body.success).toBe(false);
  });

  it('should invalidate cache after update', async () => {
    const cacheKey = cacheService.getProductKey(testProduct._id.toString());
    
    // Ensure product is cached
    let cachedData = await cacheService.get(cacheKey);
    expect(cachedData).toBeDefined();

    // Update the product
    await request(app)
      .put(`/api/products/${testProduct._id}`)
      .send({ name: 'Cache Invalidation Test' })
      .expect(200);

    // Cache should be invalidated
    cachedData = await cacheService.get(cacheKey);
    expect(cachedData).toBeNull();
  });

  it('should return 409 when updating to duplicate SKU', async () => {
    // Create another product
    const anotherProduct = await Product.create({
      name: 'Another Product',
      price: 30.00,
      category: 'Test',
      sku: 'ANOTHER-SKU-001',
      stock: 50,
    });

    const res = await request(app)
      .put(`/api/products/${testProduct._id}`)
      .send({ sku: 'ANOTHER-SKU-001' })
      .expect(409);

    expect(res.body.error.code).toBe('CONFLICT');
  });
});

describe('DELETE /api/products/:id', () => {
  let testProduct;

  beforeEach(async () => {
    testProduct = await Product.create({
      name: 'Product to Delete',
      description: 'Will be deleted',
      price: 25.00,
      category: 'Test Category',
      sku: 'TEST-DELETE-001',
      stock: 10,
    });

    // Pre-cache the product
    await request(app)
      .get(`/api/products/${testProduct._id}`)
      .expect(200);
  });

  it('should delete product and return 204', async () => {
    await request(app)
      .delete(`/api/products/${testProduct._id}`)
      .expect(204);

    // Verify product is deleted from database
    const deleted = await Product.findById(testProduct._id);
    expect(deleted).toBeNull();
  });

  it('should return 404 for non-existent product', async () => {
    const fakeId = new mongoose.Types.ObjectId();
    
    const res = await request(app)
      .delete(`/api/products/${fakeId}`)
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('should return 400 for invalid ObjectId', async () => {
    const res = await request(app)
      .delete('/api/products/invalid-id')
      .expect(400);

    expect(res.body.success).toBe(false);
  });

  it('should invalidate cache after deletion', async () => {
    const cacheKey = cacheService.getProductKey(testProduct._id.toString());
    
    // Ensure product is cached
    let cachedData = await cacheService.get(cacheKey);
    expect(cachedData).toBeDefined();

    // Delete the product
    await request(app)
      .delete(`/api/products/${testProduct._id}`)
      .expect(204);

    // Cache should be invalidated
    cachedData = await cacheService.get(cacheKey);
    expect(cachedData).toBeNull();
  });
});

describe('Health Check Endpoint', () => {
  it('should return 200 for healthy service', async () => {
    const res = await request(app)
      .get('/health')
      .expect(200);

    expect(res.body.status).toBeDefined();
    expect(res.body.timestamp).toBeDefined();
    expect(res.body.services).toHaveProperty('mongodb');
    expect(res.body.services).toHaveProperty('redis');
  });

  it('should return liveness check', async () => {
    const res = await request(app)
      .get('/health/live')
      .expect(200);

    expect(res.body.status).toBe('alive');
  });
});

describe('Error Handling', () => {
  it('should return 404 for unknown routes', async () => {
    const res = await request(app)
      .get('/api/unknown-route')
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('should return 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/products')
      .set('Content-Type', 'application/json')
      .send('{ invalid json }')
      .expect(400);

    expect(res.body.success).toBe(false);
  });
});
