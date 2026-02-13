/**
 * Database Reseed Script
 * Clears existing products and seeds with new data
 */
const mongoose = require('mongoose');
const { forceReseed } = require('./src/utils/seeder');
const config = require('./src/config');
const logger = require('./src/utils/logger');

async function reseedDatabase() {
  try {
    console.log('🔄 Connecting to MongoDB...');
    await mongoose.connect(config.mongoUri);
    console.log('✅ Connected to MongoDB');
    
    console.log('🗑️  Clearing existing products...');
    console.log('📦 Seeding new products...');
    const products = await forceReseed();
    
    console.log(`✅ Database successfully reseeded with ${products.length} products!`);
    console.log('\n📊 Product Categories:');
    
    // Count products by category
    const categories = {};
    products.forEach(product => {
      categories[product.category] = (categories[product.category] || 0) + 1;
    });
    
    Object.entries(categories).forEach(([category, count]) => {
      console.log(`   - ${category}: ${count} products`);
    });
    
    console.log('\n🎉 Reseed complete! Restart your server to see the changes.');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error reseeding database:', error.message);
    process.exit(1);
  }
}

reseedDatabase();
