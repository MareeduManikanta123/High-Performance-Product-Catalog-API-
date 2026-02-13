/**
 * Services Index
 * Export all services from a single point
 */
const productService = require('./productService');
const cacheService = require('./cacheService');

module.exports = {
  productService,
  cacheService,
};
