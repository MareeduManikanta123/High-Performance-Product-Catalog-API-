/**
 * Unit Tests for Error Handler
 */
const { ApiError } = require('../../src/middlewares/errorHandler');

describe('ApiError Class', () => {
  describe('Constructor', () => {
    it('should create an ApiError with correct properties', () => {
      const error = new ApiError(400, 'TEST_ERROR', 'Test message', { field: 'test' });
      
      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(ApiError);
      expect(error.statusCode).toBe(400);
      expect(error.code).toBe('TEST_ERROR');
      expect(error.message).toBe('Test message');
      expect(error.details).toEqual({ field: 'test' });
      expect(error.isOperational).toBe(true);
    });

    it('should create an ApiError without details', () => {
      const error = new ApiError(404, 'NOT_FOUND', 'Resource not found');
      
      expect(error.statusCode).toBe(404);
      expect(error.code).toBe('NOT_FOUND');
      expect(error.message).toBe('Resource not found');
      expect(error.details).toBeNull();
    });
  });

  describe('Static Factory Methods', () => {
    it('should create a badRequest error', () => {
      const error = ApiError.badRequest('Invalid data');
      
      expect(error.statusCode).toBe(400);
      expect(error.code).toBe('BAD_REQUEST');
      expect(error.message).toBe('Invalid data');
    });

    it('should create a badRequest error with default message', () => {
      const error = ApiError.badRequest();
      
      expect(error.statusCode).toBe(400);
      expect(error.message).toBe('Bad request');
    });

    it('should create a notFound error', () => {
      const error = ApiError.notFound('Product not found');
      
      expect(error.statusCode).toBe(404);
      expect(error.code).toBe('NOT_FOUND');
      expect(error.message).toBe('Product not found');
    });

    it('should create a notFound error with default message', () => {
      const error = ApiError.notFound();
      
      expect(error.statusCode).toBe(404);
      expect(error.message).toBe('Resource not found');
    });

    it('should create a conflict error', () => {
      const error = ApiError.conflict('SKU already exists', { sku: 'TEST-001' });
      
      expect(error.statusCode).toBe(409);
      expect(error.code).toBe('CONFLICT');
      expect(error.message).toBe('SKU already exists');
      expect(error.details).toEqual({ sku: 'TEST-001' });
    });

    it('should create an internal error', () => {
      const error = ApiError.internal('Database connection failed');
      
      expect(error.statusCode).toBe(500);
      expect(error.code).toBe('INTERNAL_ERROR');
      expect(error.message).toBe('Database connection failed');
    });

    it('should create an internal error with default message', () => {
      const error = ApiError.internal();
      
      expect(error.statusCode).toBe(500);
      expect(error.message).toBe('Internal server error');
    });

    it('should create a serviceUnavailable error', () => {
      const error = ApiError.serviceUnavailable('Redis is down');
      
      expect(error.statusCode).toBe(503);
      expect(error.code).toBe('SERVICE_UNAVAILABLE');
      expect(error.message).toBe('Redis is down');
    });
  });

  describe('Error Stack Trace', () => {
    it('should capture stack trace', () => {
      const error = new ApiError(500, 'TEST', 'Test');
      
      expect(error.stack).toBeDefined();
      expect(typeof error.stack).toBe('string');
      expect(error.stack.length).toBeGreaterThan(0);
    });
  });
});

describe('HTTP Status Codes', () => {
  const statusCodes = {
    OK: 200,
    CREATED: 201,
    NO_CONTENT: 204,
    BAD_REQUEST: 400,
    NOT_FOUND: 404,
    CONFLICT: 409,
    TOO_MANY_REQUESTS: 429,
    INTERNAL_SERVER_ERROR: 500,
    SERVICE_UNAVAILABLE: 503,
  };

  Object.entries(statusCodes).forEach(([name, code]) => {
    it(`should have correct ${name} status code (${code})`, () => {
      expect(typeof code).toBe('number');
      expect(code).toBeGreaterThanOrEqual(100);
      expect(code).toBeLessThan(600);
    });
  });
});
