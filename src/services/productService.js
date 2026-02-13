/**
 * Product Service
 * Business logic layer for product operations
 * Handles database interactions and caching
 */
const { Product } = require('../models');
const cacheService = require('./cacheService');
const config = require('../config');
const logger = require('../utils/logger');
const { ApiError } = require('../middlewares/errorHandler');

/**
 * Create a new product
 * @param {Object} productData - Product data
 * @returns {Promise<Object>}
 */
const createProduct = async (productData) => {
  try {
    const product = new Product(productData);
    await product.save();
    
    logger.info(`Product created: ${product.id} - ${product.name}`);
    
    // Invalidate all list caches since a new product is added
    await cacheService.invalidateAllLists();
    
    return product.toJSON();
  } catch (error) {
    logger.error(`Error creating product: ${error.message}`);
    throw error;
  }
};

/**
 * Get all products with pagination and optional filtering
 * @param {number} page - Page number
 * @param {number} limit - Items per page
 * @param {string} category - Optional category filter
 * @param {number} minPrice - Optional minimum price filter
 * @param {number} maxPrice - Optional maximum price filter
 * @returns {Promise<Object>}
 */
const getProducts = async (page = 1, limit = 10, category = null, minPrice = null, maxPrice = null) => {
  // Create a filter key that includes filter parameters
  const filterKey = `${category || 'all'}_${minPrice || 'min'}_${maxPrice || 'max'}`;
  const cacheKey = cacheService.getProductListKey(page, limit, filterKey);
  
  try {
    // Check cache first
    const cachedData = await cacheService.get(cacheKey);
    if (cachedData) {
      logger.info(`Products list retrieved from cache (page: ${page}, limit: ${limit}, filters: category=${category}, minPrice=${minPrice}, maxPrice=${maxPrice})`);
      return cachedData;
    }
    
    // Build MongoDB filter object
    const filter = {};
    if (category && category !== 'all') {
      filter.category = category;
    }
    if (minPrice !== null || maxPrice !== null) {
      filter.price = {};
      if (minPrice !== null) filter.price.$gte = parseFloat(minPrice);
      if (maxPrice !== null) filter.price.$lte = parseFloat(maxPrice);
    }
    
    // Calculate skip value for pagination
    const skip = (page - 1) * limit;
    
    // Fetch from database with optimized projection
    const [products, total] = await Promise.all([
      Product.find(filter)
        .select('-__v') // Exclude version field
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      Product.countDocuments(filter),
    ]);

    // Transform products (add id, remove _id and __v)
    const transformedProducts = products.map((product) => ({
      ...product,
      id: product._id,
      _id: undefined,
      __v: undefined,
    }));

    const result = {
      products: transformedProducts,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
    
    // Cache the result
    await cacheService.set(cacheKey, result, config.cache.ttl);
    
    logger.info(`Products list fetched from database (page: ${page}, limit: ${limit}, total: ${total})`);
    
    return result;
  } catch (error) {
    logger.error(`Error fetching products: ${error.message}`);
    throw error;
  }
};

/**
 * Get a single product by ID
 * @param {string} id - Product ID
 * @returns {Promise<Object|null>}
 */
const getProductById = async (id) => {
  const cacheKey = cacheService.getProductKey(id);
  
  try {
    // Check cache first
    const cachedData = await cacheService.get(cacheKey);
    if (cachedData) {
      logger.info(`Product ${id} retrieved from cache`);
      return cachedData;
    }
    
    // Fetch from database
    const product = await Product.findById(id);
    
    if (!product) {
      return null;
    }
    
    const productData = product.toJSON();
    
    // Cache the result
    await cacheService.set(cacheKey, productData, config.cache.ttl);
    
    logger.info(`Product ${id} fetched from database`);
    
    return productData;
  } catch (error) {
    logger.error(`Error fetching product ${id}: ${error.message}`);
    throw error;
  }
};

/**
 * Update a product by ID
 * @param {string} id - Product ID
 * @param {Object} updateData - Data to update
 * @returns {Promise<Object|null>}
 */
const updateProduct = async (id, updateData) => {
  try {
    // Remove undefined values and prevent updating certain fields
    const cleanUpdateData = Object.entries(updateData)
      .filter(([key, value]) => value !== undefined && !['_id', 'id', 'createdAt'].includes(key))
      .reduce((obj, [key, value]) => ({ ...obj, [key]: value }), {});

    if (Object.keys(cleanUpdateData).length === 0) {
      throw ApiError.badRequest('No valid fields to update');
    }

    const product = await Product.findByIdAndUpdate(
      id,
      { $set: cleanUpdateData },
      { new: true, runValidators: true }
    );
    
    if (!product) {
      return null;
    }
    
    const productData = product.toJSON();
    
    // Invalidate cache for this product and all lists
    await cacheService.invalidateProduct(id);
    
    logger.info(`Product ${id} updated`);
    
    return productData;
  } catch (error) {
    logger.error(`Error updating product ${id}: ${error.message}`);
    throw error;
  }
};

/**
 * Delete a product by ID
 * @param {string} id - Product ID
 * @returns {Promise<boolean>}
 */
const deleteProduct = async (id) => {
  try {
    const product = await Product.findByIdAndDelete(id);
    
    if (!product) {
      return false;
    }
    
    // Invalidate cache for this product and all lists
    await cacheService.invalidateProduct(id);
    
    logger.info(`Product ${id} deleted`);
    
    return true;
  } catch (error) {
    logger.error(`Error deleting product ${id}: ${error.message}`);
    throw error;
  }
};

/**
 * Check if a product exists by ID
 * @param {string} id - Product ID
 * @returns {Promise<boolean>}
 */
const productExists = async (id) => {
  try {
    const count = await Product.countDocuments({ _id: id });
    return count > 0;
  } catch (error) {
    return false;
  }
};

/**
 * Check if SKU already exists
 * @param {string} sku - Product SKU
 * @param {string} excludeId - ID to exclude from check (for updates)
 * @returns {Promise<boolean>}
 */
const skuExists = async (sku, excludeId = null) => {
  try {
    const query = { sku: sku.toUpperCase() };
    if (excludeId) {
      query._id = { $ne: excludeId };
    }
    const count = await Product.countDocuments(query);
    return count > 0;
  } catch (error) {
    return false;
  }
};

module.exports = {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  productExists,
  skuExists,
};
