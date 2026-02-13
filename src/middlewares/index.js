/**
 * Middlewares Index
 * Export all middleware from a single point
 */
const { rateLimiter, resetRateLimit, getRateLimitStatus, getClientIp } = require('./rateLimiter');
const {
  createProductValidation,
  updateProductValidation,
  productIdValidation,
  paginationValidation,
  handleValidationErrors,
  isValidObjectId,
} = require('./validation');
const {
  ApiError,
  notFoundHandler,
  errorHandler,
  asyncHandler,
} = require('./errorHandler');

module.exports = {
  // Rate Limiter
  rateLimiter,
  resetRateLimit,
  getRateLimitStatus,
  getClientIp,
  
  // Validation
  createProductValidation,
  updateProductValidation,
  productIdValidation,
  paginationValidation,
  handleValidationErrors,
  isValidObjectId,
  
  // Error Handling
  ApiError,
  notFoundHandler,
  errorHandler,
  asyncHandler,
};
