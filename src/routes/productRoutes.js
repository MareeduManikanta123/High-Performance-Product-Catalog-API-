/**
 * Product Routes
 * API routes for product CRUD operations
 */
const express = require('express');
const router = express.Router();
const { productController } = require('../controllers');
const {
  createProductValidation,
  updateProductValidation,
  productIdValidation,
  paginationValidation,
} = require('../middlewares');

/**
 * @route   POST /api/products
 * @desc    Create a new product
 * @access  Public
 */
router.post('/', createProductValidation, productController.createProduct);

/**
 * @route   GET /api/products
 * @desc    Get all products with pagination
 * @access  Public
 * @query   page: number (default: 1)
 * @query   limit: number (default: 10, max: 100)
 */
router.get('/', paginationValidation, productController.getProducts);

/**
 * @route   GET /api/products/:id
 * @desc    Get a single product by ID
 * @access  Public
 */
router.get('/:id', productIdValidation, productController.getProductById);

/**
 * @route   PUT /api/products/:id
 * @desc    Update a product by ID
 * @access  Public
 */
router.put('/:id', updateProductValidation, productController.updateProduct);

/**
 * @route   DELETE /api/products/:id
 * @desc    Delete a product by ID
 * @access  Public
 */
router.delete('/:id', productIdValidation, productController.deleteProduct);

module.exports = router;
