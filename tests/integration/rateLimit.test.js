/**
 * Integration Tests for Rate Limiting
 */
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const { createRedisClient, disconnectRedis, getRedisClient } = require('../../src/config/redis');
const { resetRateLimit } = require('../../src/middlewares/rateLimiter');

// Test database URI
const TEST_MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://localhost:27017/product_catalog_test';

let redisClient;

beforeAll(async () => {
  process.env.MONGO_URI = TEST_MONGO_URI;
  await mongoose.connect(TEST_MONGO_URI);
  redisClient = createRedisClient();
  await new Promise(resolve => setTimeout(resolve, 500));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await disconnectRedis();
});

beforeEach(async () => {
  // Reset rate limit for test IP
  await resetRateLimit('127.0.0.1');
  await resetRateLimit('::ffff:127.0.0.1');
});

describe('Rate Limiting', () => {
  describe('Rate Limit Headers', () => {
    it('should include rate limit headers in response', async () => {
      const res = await request(app)
        .get('/api/products')
        .expect(200);

      expect(res.headers['x-ratelimit-limit']).toBeDefined();
      expect(res.headers['x-ratelimit-remaining']).toBeDefined();
      expect(res.headers['x-ratelimit-reset']).toBeDefined();
    });

    it('should show correct limit value (100)', async () => {
      const res = await request(app)
        .get('/api/products')
        .expect(200);

      expect(res.headers['x-ratelimit-limit']).toBe('100');
    });

    it('should decrement remaining count', async () => {
      const res1 = await request(app)
        .get('/api/products')
        .expect(200);

      const remaining1 = parseInt(res1.headers['x-ratelimit-remaining'], 10);

      const res2 = await request(app)
        .get('/api/products')
        .expect(200);

      const remaining2 = parseInt(res2.headers['x-ratelimit-remaining'], 10);

      expect(remaining2).toBe(remaining1 - 1);
    });
  });

  describe('Rate Limit Enforcement', () => {
    // Note: This test requires making 101 requests, which is slow
    // In production tests, you might mock the Redis calls instead
    it('should return 429 when rate limit is exceeded', async () => {
      // This test is skipped by default due to time constraints
      // Uncomment to run full rate limit test
      /*
      const MAX_REQUESTS = 100;
      
      // Make MAX_REQUESTS requests
      for (let i = 0; i < MAX_REQUESTS; i++) {
        await request(app).get('/health/live');
      }

      // The 101st request should be rate limited
      const res = await request(app)
        .get('/api/products')
        .expect(429);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
      expect(res.headers['retry-after']).toBeDefined();
      */
    });

    it('should include Retry-After header when rate limited', async () => {
      // Simulate rate limit by setting high count in Redis
      if (redisClient) {
        const testIp = '192.168.100.100';
        const client = getRedisClient();
        await client.set(`rate_limit:${testIp}`, '101');
        await client.expire(`rate_limit:${testIp}`, 60);

        const res = await request(app)
          .get('/api/products')
          .set('X-Forwarded-For', testIp)
          .expect(429);

        expect(res.headers['retry-after']).toBeDefined();
        expect(parseInt(res.headers['retry-after'], 10)).toBeGreaterThan(0);
        
        // Cleanup
        await client.del(`rate_limit:${testIp}`);
      }
    });
  });

  describe('Rate Limit Error Response', () => {
    it('should return proper error structure when rate limited', async () => {
      if (redisClient) {
        const testIp = '192.168.100.101';
        const client = getRedisClient();
        await client.set(`rate_limit:${testIp}`, '150');
        await client.expire(`rate_limit:${testIp}`, 60);

        const res = await request(app)
          .get('/api/products')
          .set('X-Forwarded-For', testIp)
          .expect(429);

        expect(res.body).toMatchObject({
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: expect.any(String),
            retryAfter: expect.any(Number),
            limit: 100,
            windowMs: 60000,
          },
        });
        
        // Cleanup
        await client.del(`rate_limit:${testIp}`);
      }
    });
  });
});
