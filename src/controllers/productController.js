/**
 * Product Controller
 * Handles HTTP requests and responses for product endpoints
 */
const { productService } = require('../services');
const { ApiError, asyncHandler } = require('../middlewares');
const config = require('../config');
const logger = require('../utils/logger');

/**
 * Create a new product
 * POST /api/products
 */
const createProduct = asyncHandler(async (req, res) => {
  const productData = {
    name: req.body.name,
    description: req.body.description || '',
    price: req.body.price,
    category: req.body.category,
    sku: req.body.sku,
    stock: req.body.stock,
  };

  const product = await productService.createProduct(productData);

  logger.info(`POST /api/products - Product created: ${product.id}`);

  res.status(201).json({
    success: true,
    data: product,
  });
});

/**
 * Get all products with pagination and optional filtering
 * GET /api/products
 */
const getProducts = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page, 10) || config.pagination.defaultPage;
  const limit = Math.min(
    parseInt(req.query.limit, 10) || config.pagination.defaultLimit,
    config.pagination.maxLimit
  );
  const category = req.query.category || null;
  const minPrice = req.query.minPrice ? parseFloat(req.query.minPrice) : null;
  const maxPrice = req.query.maxPrice ? parseFloat(req.query.maxPrice) : null;

  const result = await productService.getProducts(page, limit, category, minPrice, maxPrice);

  logger.info(`GET /api/products - Retrieved ${result.products.length} products (page: ${page}, limit: ${limit}, category: ${category}, minPrice: ${minPrice}, maxPrice: ${maxPrice})`);

  res.status(200).json({
    success: true,
    data: result,
  });
});

/**
 * Get a single product by ID
 * GET /api/products/:id
 */
const getProductById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const product = await productService.getProductById(id);

  if (!product) {
    throw ApiError.notFound(`Product with ID ${id} not found`);
  }

  logger.info(`GET /api/products/${id} - Product retrieved`);

  res.status(200).json({
    success: true,
    data: product,
  });
});

/**
 * Update a product by ID
 * PUT /api/products/:id
 */
const updateProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Check if product exists first
  const existingProduct = await productService.getProductById(id);
  if (!existingProduct) {
    throw ApiError.notFound(`Product with ID ${id} not found`);
  }

  // Check for SKU conflict if SKU is being updated
  if (req.body.sku && req.body.sku.toUpperCase() !== existingProduct.sku) {
    const skuExists = await productService.skuExists(req.body.sku, id);
    if (skuExists) {
      throw ApiError.conflict(`SKU ${req.body.sku.toUpperCase()} already exists`);
    }
  }

  const updateData = {
    name: req.body.name,
    description: req.body.description,
    price: req.body.price,
    category: req.body.category,
    sku: req.body.sku,
    stock: req.body.stock,
  };

  const product = await productService.updateProduct(id, updateData);

  logger.info(`PUT /api/products/${id} - Product updated`);

  res.status(200).json({
    success: true,
    data: product,
  });
});

/**
 * Delete a product by ID
 * DELETE /api/products/:id
 */
const deleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const deleted = await productService.deleteProduct(id);

  if (!deleted) {
    throw ApiError.notFound(`Product with ID ${id} not found`);
  }

  logger.info(`DELETE /api/products/${id} - Product deleted`);

  res.status(204).send();
});

module.exports = {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};
