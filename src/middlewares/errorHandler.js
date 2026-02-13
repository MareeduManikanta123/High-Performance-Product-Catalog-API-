/**
 * Error Handling Middleware
 * Centralized error handling for consistent API responses
 */
const logger = require('../utils/logger');
const config = require('../config');

/**
 * Custom API Error class
 */
class ApiError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Bad request', details = null) {
    return new ApiError(400, 'BAD_REQUEST', message, details);
  }

  static notFound(message = 'Resource not found', details = null) {
    return new ApiError(404, 'NOT_FOUND', message, details);
  }

  static conflict(message = 'Resource conflict', details = null) {
    return new ApiError(409, 'CONFLICT', message, details);
  }

  static internal(message = 'Internal server error', details = null) {
    return new ApiError(500, 'INTERNAL_ERROR', message, details);
  }

  static serviceUnavailable(message = 'Service unavailable', details = null) {
    return new ApiError(503, 'SERVICE_UNAVAILABLE', message, details);
  }
}

/**
 * Handle 404 Not Found for unknown routes
 */
const notFoundHandler = (req, res, next) => {
  const error = ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`);
  next(error);
};

/**
 * Main error handler middleware
 * Handles all errors and returns consistent JSON responses
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected error occurred';
  let details = err.details || null;

  // Handle MongoDB duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_KEY';
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `Duplicate value for ${field}. This ${field} already exists.`;
    details = { field, value: err.keyValue?.[field] };
  }

  // Handle MongoDB validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // Handle MongoDB CastError (invalid ObjectId)
  if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = `Invalid ${err.path}: ${err.value}`;
    details = { field: err.path, value: err.value };
  }

  // Handle JSON parsing errors
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Invalid JSON in request body';
  }

  // Handle Redis connection errors
  if (err.message && err.message.includes('Redis')) {
    statusCode = 503;
    code = 'REDIS_ERROR';
    message = 'Cache service temporarily unavailable';
  }

  // Log the error
  if (statusCode >= 500) {
    logger.error(`Error ${statusCode} [${code}]: ${message}`, {
      stack: err.stack,
      path: req.path,
      method: req.method,
    });
  } else {
    logger.warn(`Error ${statusCode} [${code}]: ${message}`, {
      path: req.path,
      method: req.method,
    });
  }

  // Don't expose internal error details in production
  if (config.server.nodeEnv === 'production' && statusCode === 500) {
    message = 'An unexpected error occurred';
    details = null;
  }

  // Send error response
  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(details && { details }),
    },
  });
};

/**
 * Async handler wrapper to catch async errors
 * @param {Function} fn - Async route handler
 * @returns {Function}
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = {
  ApiError,
  notFoundHandler,
  errorHandler,
  asyncHandler,
};
