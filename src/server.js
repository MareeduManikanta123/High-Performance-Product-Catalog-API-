/**
 * Server Entry Point
 * Starts the application server and initializes connections
 */
require('dotenv').config();

const app = require('./app');
const config = require('./config');
const { connectDB, disconnectDB } = require('./config/database');
const { createRedisClient, disconnectRedis } = require('./config/redis');
const { seedProducts, forceReseed } = require('./utils/seeder');
const logger = require('./utils/logger');

let server;

/**
 * Start the server
 */
const startServer = async () => {
  try {
    logger.info('Starting High-Performance Product Catalog API...');
    
    // Connect to MongoDB
    logger.info('Connecting to MongoDB...');
    await connectDB();
    
    // Initialize Redis client
    logger.info('Connecting to Redis...');
    createRedisClient();
    
    // Wait a bit for Redis to connect
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Seed database - force reseed to get 50 products
    logger.info('Force reseeding database with 50 products...');
    const products = await forceReseed();
    logger.info(`Database seeded with ${products.length} products across multiple categories`);
    
    // Start the HTTP server
    server = app.listen(config.server.port, () => {
      logger.info(`Server running on port ${config.server.port} in ${config.server.nodeEnv} mode`);
      logger.info(`Health check available at http://localhost:${config.server.port}/health`);
      logger.info(`API available at http://localhost:${config.server.port}/api/products`);
    });

    // Handle server errors
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        logger.error(`Port ${config.server.port} is already in use`);
      } else {
        logger.error(`Server error: ${error.message}`);
      }
      process.exit(1);
    });

  } catch (error) {
    logger.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

/**
 * Graceful shutdown handler
 */
const gracefulShutdown = async (signal) => {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);
  
  try {
    // Close HTTP server
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      logger.info('HTTP server closed');
    }
    
    // Disconnect from Redis
    await disconnectRedis();
    
    // Disconnect from MongoDB
    await disconnectDB();
    
    logger.info('Graceful shutdown completed');
    process.exit(0);
  } catch (error) {
    logger.error(`Error during shutdown: ${error.message}`);
    process.exit(1);
  }
};

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error(`Uncaught Exception: ${error.message}`, { stack: error.stack });
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error(`Unhandled Rejection at: ${promise}, reason: ${reason}`);
  process.exit(1);
});

// Start the server
startServer();

module.exports = { startServer, gracefulShutdown };
