/**
 * Health Check Routes
 * Endpoints for service health monitoring
 */
const express = require('express');
const router = express.Router();
const { isConnected: isMongoConnected } = require('../config/database');
const { isRedisConnected } = require('../config/redis');
const logger = require('../utils/logger');

/**
 * @route   GET /health
 * @desc    Health check endpoint for Docker and load balancers
 * @access  Public
 */
router.get('/', async (req, res) => {
  const mongoStatus = isMongoConnected();
  const redisStatus = isRedisConnected();
  
  const health = {
    status: mongoStatus && redisStatus ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    services: {
      mongodb: {
        status: mongoStatus ? 'connected' : 'disconnected',
      },
      redis: {
        status: redisStatus ? 'connected' : 'disconnected',
      },
    },
  };

  const statusCode = mongoStatus ? 200 : 503;
  
  if (statusCode !== 200) {
    logger.warn(`Health check failed: MongoDB=${mongoStatus}, Redis=${redisStatus}`);
  }
  
  res.status(statusCode).json(health);
});

/**
 * @route   GET /health/ready
 * @desc    Readiness probe - checks if app can serve traffic
 * @access  Public
 */
router.get('/ready', async (req, res) => {
  const mongoStatus = isMongoConnected();
  
  if (mongoStatus) {
    res.status(200).json({ status: 'ready' });
  } else {
    res.status(503).json({ status: 'not ready', reason: 'MongoDB not connected' });
  }
});

/**
 * @route   GET /health/live
 * @desc    Liveness probe - checks if app is running
 * @access  Public
 */
router.get('/live', (req, res) => {
  res.status(200).json({ status: 'alive' });
});

module.exports = router;
