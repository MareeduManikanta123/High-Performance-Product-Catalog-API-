/**
 * Redis Client Configuration
 * Handles Redis connection with proper error handling and reconnection logic
 */
const Redis = require('ioredis');
const config = require('./index');
const logger = require('../utils/logger');

let redisClient = null;

/**
 * Create and configure Redis client
 * @returns {Redis}
 */
const createRedisClient = () => {
  if (redisClient) {
    return redisClient;
  }

  const redisConfig = {
    host: config.redis.host,
    port: config.redis.port,
    db: config.redis.db,
    retryStrategy: (times) => {
      // Stop retrying after 10 attempts
      if (times > 10) {
        logger.error('Redis max retry attempts reached');
        return null;
      }
      // Exponential backoff with max delay of 3 seconds
      const delay = Math.min(times * 100, 3000);
      logger.warn(`Redis reconnecting... attempt ${times}, delay ${delay}ms`);
      return delay;
    },
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: false,
    keepAlive: 30000, // Keep connection alive for 30 seconds
    connectTimeout: 10000, // Connection timeout: 10 seconds
    commandTimeout: 5000, // Command timeout: 5 seconds
  };

  if (config.redis.password) {
    redisConfig.password = config.redis.password;
  }

  redisClient = new Redis(redisConfig);

  // Handle Redis events
  redisClient.on('connect', () => {
    logger.info('Redis client connecting...');
  });

  redisClient.on('ready', () => {
    logger.info('Redis client ready');
  });

  redisClient.on('error', (err) => {
    logger.error(`Redis client error: ${err.message}`);
  });

  redisClient.on('close', () => {
    logger.warn('Redis client connection closed');
  });

  redisClient.on('reconnecting', () => {
    logger.info('Redis client reconnecting...');
  });

  return redisClient;
};

/**
 * Get the Redis client instance
 * @returns {Redis}
 */
const getRedisClient = () => {
  if (!redisClient) {
    return createRedisClient();
  }
  return redisClient;
};

/**
 * Disconnect Redis client
 * @returns {Promise<void>}
 */
const disconnectRedis = async () => {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
    logger.info('Redis client disconnected');
  }
};

/**
 * Check Redis connection status
 * @returns {boolean}
 */
const isRedisConnected = () => {
  return redisClient && redisClient.status === 'ready';
};

module.exports = {
  createRedisClient,
  getRedisClient,
  disconnectRedis,
  isRedisConnected,
};
