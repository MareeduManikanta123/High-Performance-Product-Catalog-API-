/**
 * Routes Index
 * Register all API routes
 */
const express = require('express');
const router = express.Router();
const productRoutes = require('./productRoutes');
const healthRoutes = require('./healthRoutes');

// Health check routes (without /api prefix)
router.use('/health', healthRoutes);

// API routes
router.use('/api/products', productRoutes);

// Root endpoint
router.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'High-Performance Product Catalog API',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      products: '/api/products',
    },
    documentation: '/api-docs',
  });
});

module.exports = router;
