/**
 * Jest Test Setup
 * Common setup and teardown for all tests
 */

// Increase timeout for integration tests
jest.setTimeout(30000);

// Suppress console output during tests unless explicitly needed
if (process.env.NODE_ENV === 'test') {
  global.console = {
    ...console,
    log: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };
}

// Global test utilities
global.testUtils = {
  /**
   * Generate a valid MongoDB ObjectId-like string
   */
  generateObjectId: () => {
    const timestamp = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
    const random = Array.from({ length: 16 }, () => 
      Math.floor(Math.random() * 16).toString(16)
    ).join('');
    return timestamp + random;
  },

  /**
   * Create a sample product object
   */
  createSampleProduct: (overrides = {}) => ({
    name: 'Test Product',
    description: 'A test product description',
    price: 99.99,
    category: 'Test Category',
    sku: `TEST-SKU-${Date.now()}`,
    stock: 100,
    ...overrides,
  }),

  /**
   * Wait for a specified duration
   */
  sleep: (ms) => new Promise(resolve => setTimeout(resolve, ms)),
};
