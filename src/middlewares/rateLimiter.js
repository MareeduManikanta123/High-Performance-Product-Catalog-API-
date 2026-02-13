/**
 * Rate Limiter Middleware
 * Implements sliding window rate limiting using Redis
 * Limits requests per IP address to prevent API abuse
 */
const { getRedisClient, isRedisConnected } = require('../config/redis');
const config = require('../config');
const logger = require('../utils/logger');

const RATE_LIMIT_PREFIX = 'rate_limit';
const WINDOW_MS = config.rateLimit.windowMs;
const MAX_REQUESTS = config.rateLimit.maxRequests;
const WINDOW_SECONDS = Math.floor(WINDOW_MS / 1000);

/**
 * Get client IP address from request
 * Handles proxied requests (X-Forwarded-For) and direct connections
 * @param {Object} req - Express request object
 * @returns {string}
 */
const getClientIp = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.connection?.remoteAddress || 'unknown';
};

/**
 * Generate rate limit key for an IP address
 * @param {string} ip - Client IP address
 * @returns {string}
 */
const getRateLimitKey = (ip) => `${RATE_LIMIT_PREFIX}:${ip}`;

/**
 * Sliding Window Counter Rate Limiter
 * Uses Redis to track request counts within a time window
 * 
 * Algorithm:
 * 1. Increment the counter for the IP address
 * 2. If it's a new key, set expiration to window duration
 * 3. If counter exceeds max requests, reject the request
 * 4. Return remaining requests and retry-after information
 */
const rateLimiter = async (req, res, next) => {
  const clientIp = getClientIp(req);
  const key = getRateLimitKey(clientIp);

  // If Redis is not connected, allow the request but log a warning
  if (!isRedisConnected()) {
    logger.warn('Redis not connected, rate limiter bypassed');
    res.setHeader('X-RateLimit-Limit', MAX_REQUESTS);
    res.setHeader('X-RateLimit-Remaining', MAX_REQUESTS);
    return next();
  }

  try {
    const client = getRedisClient();
    
    // Use Redis multi for atomic operations
    const pipeline = client.multi();
    pipeline.incr(key);
    pipeline.ttl(key);
    
    const results = await pipeline.exec();
    
    const currentCount = results[0][1];
    let ttl = results[1][1];

    // If this is a new key (ttl is -1), set the expiration
    if (ttl === -1) {
      await client.expire(key, WINDOW_SECONDS);
      ttl = WINDOW_SECONDS;
    }

    // Calculate remaining requests
    const remaining = Math.max(0, MAX_REQUESTS - currentCount);
    const resetTime = Math.ceil(Date.now() / 1000) + ttl;

    // Set rate limit headers
    res.setHeader('X-RateLimit-Limit', MAX_REQUESTS);
    res.setHeader('X-RateLimit-Remaining', remaining);
    res.setHeader('X-RateLimit-Reset', resetTime);

    // Check if rate limit exceeded
    if (currentCount > MAX_REQUESTS) {
      const retryAfter = ttl;
      
      res.setHeader('Retry-After', retryAfter);
      
      logger.warn(`Rate limit exceeded for IP: ${clientIp}, requests: ${currentCount}/${MAX_REQUESTS}`);
      
      return res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please try again later.',
          retryAfter: retryAfter,
          limit: MAX_REQUESTS,
          windowMs: WINDOW_MS,
        },
      });
    }

    logger.debug(`Rate limit check passed for IP: ${clientIp}, requests: ${currentCount}/${MAX_REQUESTS}`);
    next();
  } catch (error) {
    logger.error(`Rate limiter error: ${error.message}`);
    // On error, allow the request but log the issue
    res.setHeader('X-RateLimit-Limit', MAX_REQUESTS);
    res.setHeader('X-RateLimit-Remaining', MAX_REQUESTS);
    next();
  }
};

/**
 * Reset rate limit for an IP address (useful for testing)
 * @param {string} ip - Client IP address
 * @returns {Promise<boolean>}
 */
const resetRateLimit = async (ip) => {
  try {
    if (!isRedisConnected()) {
      return false;
    }
    
    const client = getRedisClient();
    const key = getRateLimitKey(ip);
    await client.del(key);
    logger.info(`Rate limit reset for IP: ${ip}`);
    return true;
  } catch (error) {
    logger.error(`Rate limit reset error: ${error.message}`);
    return false;
  }
};

/**
 * Get current rate limit status for an IP
 * @param {string} ip - Client IP address
 * @returns {Promise<Object>}
 */
const getRateLimitStatus = async (ip) => {
  try {
    if (!isRedisConnected()) {
      return { limit: MAX_REQUESTS, remaining: MAX_REQUESTS, reset: null };
    }
    
    const client = getRedisClient();
    const key = getRateLimitKey(ip);
    
    const [count, ttl] = await Promise.all([
      client.get(key),
      client.ttl(key),
    ]);
    
    const currentCount = parseInt(count, 10) || 0;
    const remaining = Math.max(0, MAX_REQUESTS - currentCount);
    const reset = ttl > 0 ? Math.ceil(Date.now() / 1000) + ttl : null;
    
    return {
      limit: MAX_REQUESTS,
      remaining,
      reset,
      current: currentCount,
    };
  } catch (error) {
    logger.error(`Rate limit status error: ${error.message}`);
    return { limit: MAX_REQUESTS, remaining: MAX_REQUESTS, reset: null };
  }
};

module.exports = {
  rateLimiter,
  resetRateLimit,
  getRateLimitStatus,
  getClientIp,
  getRateLimitKey,
};
