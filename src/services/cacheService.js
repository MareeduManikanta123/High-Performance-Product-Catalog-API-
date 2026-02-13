/**
 * Cache Service
 * Redis caching operations for product data
 */
const { getRedisClient, isRedisConnected } = require('../config/redis');
const config = require('../config');
const logger = require('../utils/logger');

const CACHE_PREFIX = config.cache.prefix;
const DEFAULT_TTL = config.cache.ttl;

/**
 * Generate cache key for a single product
 * @param {string} id - Product ID
 * @returns {string}
 */
const getProductKey = (id) => `${CACHE_PREFIX}:id:${id}`;

/**
 * Generate cache key for paginated product list
 * @param {number} page - Page number
 * @param {number} limit - Items per page
 * @param {string} filterKey - Optional filter string for cache differentiation
 * @returns {string}
 */
const getProductListKey = (page, limit, filterKey = 'all') => `${CACHE_PREFIX}:list:${filterKey}:page:${page}:limit:${limit}`;

/**
 * Get pattern for all product list cache keys
 * @returns {string}
 */
const getProductListPattern = () => `${CACHE_PREFIX}:all:*`;

/**
 * Get data from cache
 * @param {string} key - Cache key
 * @returns {Promise<Object|null>}
 */
const get = async (key) => {
  try {
    if (!isRedisConnected()) {
      logger.warn('Redis not connected, skipping cache get');
      return null;
    }

    const client = getRedisClient();
    const data = await client.get(key);
    
    if (data) {
      logger.debug(`Cache HIT: ${key}`);
      return JSON.parse(data);
    }
    
    logger.debug(`Cache MISS: ${key}`);
    return null;
  } catch (error) {
    logger.error(`Cache get error for key ${key}: ${error.message}`);
    return null;
  }
};

/**
 * Set data in cache
 * @param {string} key - Cache key
 * @param {Object} data - Data to cache
 * @param {number} ttl - Time to live in seconds
 * @returns {Promise<boolean>}
 */
const set = async (key, data, ttl = DEFAULT_TTL) => {
  try {
    if (!isRedisConnected()) {
      logger.warn('Redis not connected, skipping cache set');
      return false;
    }

    const client = getRedisClient();
    await client.setex(key, ttl, JSON.stringify(data));
    logger.debug(`Cache SET: ${key} (TTL: ${ttl}s)`);
    return true;
  } catch (error) {
    logger.error(`Cache set error for key ${key}: ${error.message}`);
    return false;
  }
};

/**
 * Delete data from cache
 * @param {string} key - Cache key
 * @returns {Promise<boolean>}
 */
const del = async (key) => {
  try {
    if (!isRedisConnected()) {
      logger.warn('Redis not connected, skipping cache delete');
      return false;
    }

    const client = getRedisClient();
    await client.del(key);
    logger.debug(`Cache DEL: ${key}`);
    return true;
  } catch (error) {
    logger.error(`Cache delete error for key ${key}: ${error.message}`);
    return false;
  }
};

/**
 * Delete all keys matching a pattern
 * @param {string} pattern - Key pattern (e.g., 'products:all:*')
 * @returns {Promise<number>} Number of deleted keys
 */
const delByPattern = async (pattern) => {
  try {
    if (!isRedisConnected()) {
      logger.warn('Redis not connected, skipping cache delete by pattern');
      return 0;
    }

    const client = getRedisClient();
    let cursor = '0';
    let deletedCount = 0;

    do {
      const [newCursor, keys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = newCursor;

      if (keys.length > 0) {
        await client.del(...keys);
        deletedCount += keys.length;
        logger.debug(`Cache DEL (pattern): Deleted ${keys.length} keys matching ${pattern}`);
      }
    } while (cursor !== '0');

    logger.info(`Cache invalidation: Deleted ${deletedCount} keys matching pattern ${pattern}`);
    return deletedCount;
  } catch (error) {
    logger.error(`Cache delete by pattern error for ${pattern}: ${error.message}`);
    return 0;
  }
};

/**
 * Invalidate cache for a specific product
 * @param {string} id - Product ID
 * @returns {Promise<void>}
 */
const invalidateProduct = async (id) => {
  try {
    // Delete the specific product cache
    await del(getProductKey(id));
    
    // Delete all paginated list caches (they may contain this product)
    await delByPattern(getProductListPattern());
    
    logger.info(`Cache invalidated for product ${id} and all list caches`);
  } catch (error) {
    logger.error(`Cache invalidation error for product ${id}: ${error.message}`);
  }
};

/**
 * Invalidate all product list caches
 * @returns {Promise<void>}
 */
const invalidateAllLists = async () => {
  try {
    await delByPattern(getProductListPattern());
    logger.info('All product list caches invalidated');
  } catch (error) {
    logger.error(`Cache invalidation error for lists: ${error.message}`);
  }
};

/**
 * Flush all cache
 * @returns {Promise<boolean>}
 */
const flushAll = async () => {
  try {
    if (!isRedisConnected()) {
      logger.warn('Redis not connected, skipping cache flush');
      return false;
    }

    const client = getRedisClient();
    await client.flushdb();
    logger.info('Cache flushed completely');
    return true;
  } catch (error) {
    logger.error(`Cache flush error: ${error.message}`);
    return false;
  }
};

module.exports = {
  get,
  set,
  del,
  delByPattern,
  getProductKey,
  getProductListKey,
  getProductListPattern,
  invalidateProduct,
  invalidateAllLists,
  flushAll,
};
