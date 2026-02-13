/**
 * Database Seeder
 * Seeds the database with initial product data if empty
 */
const { Product } = require('../models');
const logger = require('./logger');

/**
 * Sample product data for seeding
 * 50 products across multiple categories for comprehensive testing
 */
const sampleProducts = [
  // Electronics (15 products)
  {
    name: 'Wireless Bluetooth Headphones',
    description: 'Premium over-ear wireless headphones with active noise cancellation, 30-hour battery life, and superior sound quality. Perfect for music lovers and professionals.',
    price: 199.99,
    category: 'Electronics',
    sku: 'ELEC-WBH-001',
    stock: 150,
  },
  {
    name: 'Smart Fitness Watch Pro',
    description: 'Advanced fitness tracker with heart rate monitoring, GPS, sleep tracking, and 50+ workout modes. Water-resistant up to 50 meters.',
    price: 279.99,
    category: 'Electronics',
    sku: 'ELEC-SFW-002',
    stock: 200,
  },
  {
    name: 'Portable Power Bank 20000mAh',
    description: 'High-capacity portable charger with fast charging support. Features 3 USB ports and LED display. Compatible with all smartphones and tablets.',
    price: 49.99,
    category: 'Electronics',
    sku: 'ELEC-PPB-003',
    stock: 400,
  },
  {
    name: 'Wireless Mechanical Keyboard',
    description: 'RGB backlit mechanical keyboard with hot-swappable switches. Features Bluetooth and USB-C connectivity. Ideal for gaming and typing.',
    price: 129.99,
    category: 'Electronics',
    sku: 'ELEC-WMK-004',
    stock: 175,
  },
  {
    name: 'Smart LED Light Bulbs (4-Pack)',
    description: 'WiFi-enabled LED bulbs compatible with Alexa and Google Home. 16 million colors, dimmable, and energy efficient. No hub required.',
    price: 39.99,
    category: 'Electronics',
    sku: 'ELEC-SLB-005',
    stock: 450,
  },
  {
    name: '4K Ultra HD Smart TV 55-inch',
    description: 'Stunning 4K resolution with HDR support, built-in streaming apps, and voice control. Ultra-slim bezel design with 120Hz refresh rate.',
    price: 599.99,
    category: 'Electronics',
    sku: 'ELEC-TV4-006',
    stock: 85,
  },
  {
    name: 'Wireless Gaming Mouse',
    description: 'Ergonomic wireless gaming mouse with 16000 DPI sensor, programmable buttons, and customizable RGB lighting. 70-hour battery life.',
    price: 79.99,
    category: 'Electronics',
    sku: 'ELEC-WGM-007',
    stock: 220,
  },
  {
    name: 'USB-C Hub Multi-Port Adapter',
    description: '7-in-1 USB-C hub with HDMI, USB 3.0 ports, SD card reader, and power delivery. Perfect for laptops and tablets.',
    price: 44.99,
    category: 'Electronics',
    sku: 'ELEC-HUB-008',
    stock: 350,
  },
  {
    name: 'Bluetooth Speaker Waterproof',
    description: 'Portable Bluetooth 5.0 speaker with 360° sound, 24-hour battery, and IPX7 waterproof rating. Perfect for outdoor adventures.',
    price: 89.99,
    category: 'Electronics',
    sku: 'ELEC-SPK-009',
    stock: 280,
  },
  {
    name: 'Digital Camera Mirrorless 24MP',
    description: 'Professional mirrorless camera with 24MP sensor, 4K video, flip screen, and WiFi connectivity. Includes 18-55mm lens.',
    price: 899.99,
    category: 'Electronics',
    sku: 'ELEC-CAM-010',
    stock: 45,
  },
  {
    name: 'Wireless Earbuds Pro',
    description: 'True wireless earbuds with active noise cancellation, transparency mode, and spatial audio. 30-hour total battery life.',
    price: 179.99,
    category: 'Electronics',
    sku: 'ELEC-EAR-011',
    stock: 320,
  },
  {
    name: 'Smart Home Security Camera',
    description: '1080p HD security camera with night vision, two-way audio, motion detection, and cloud storage. Works with Alexa.',
    price: 69.99,
    category: 'Electronics',
    sku: 'ELEC-CAM-012',
    stock: 190,
  },
  {
    name: 'Laptop Stand Adjustable',
    description: 'Aluminum laptop stand with adjustable height and angle. Improves posture and cooling. Compatible with 10-17 inch laptops.',
    price: 34.99,
    category: 'Electronics',
    sku: 'ELEC-STD-013',
    stock: 400,
  },
  {
    name: 'Wireless Charging Pad Fast',
    description: 'Qi-certified 15W fast wireless charger with LED indicator. Compatible with iPhone, Samsung, and other Qi-enabled devices.',
    price: 24.99,
    category: 'Electronics',
    sku: 'ELEC-CHG-014',
    stock: 500,
  },
  {
    name: 'External SSD 1TB Portable',
    description: 'Ultra-fast USB 3.2 Gen 2 external SSD with 1TB capacity. Transfer speeds up to 1050MB/s. Shock-resistant and compact.',
    price: 119.99,
    category: 'Electronics',
    sku: 'ELEC-SSD-015',
    stock: 160,
  },

  // Furniture (8 products)
  {
    name: 'Ergonomic Office Chair',
    description: 'Adjustable ergonomic office chair with lumbar support, breathable mesh back, and memory foam seat. Designed for all-day comfort.',
    price: 349.99,
    category: 'Furniture',
    sku: 'FURN-EOC-016',
    stock: 75,
  },
  {
    name: 'Standing Desk Electric Adjustable',
    description: 'Electric height-adjustable standing desk with memory presets, cable management, and sturdy steel frame. 48x30 inch surface.',
    price: 499.99,
    category: 'Furniture',
    sku: 'FURN-DSK-017',
    stock: 55,
  },
  {
    name: 'Modern Bookshelf 5-Tier',
    description: 'Industrial style bookshelf with 5 spacious shelves. Made from wood and metal. Perfect for living room or office.',
    price: 159.99,
    category: 'Furniture',
    sku: 'FURN-BKS-018',
    stock: 90,
  },
  {
    name: 'Velvet Accent Chair',
    description: 'Luxurious velvet accent chair with gold metal legs. Perfect for living room, bedroom, or reading nook. Available in multiple colors.',
    price: 229.99,
    category: 'Furniture',
    sku: 'FURN-CHR-019',
    stock: 65,
  },
  {
    name: 'Coffee Table Rustic Wood',
    description: 'Handcrafted rustic coffee table with storage shelf. Made from solid wood with distressed finish. 48x24 inch top.',
    price: 279.99,
    category: 'Furniture',
    sku: 'FURN-TBL-020',
    stock: 50,
  },
  {
    name: 'TV Stand Modern 65-inch',
    description: 'Contemporary TV stand with open shelving and cable management. Accommodates TVs up to 65 inches. Durable engineered wood.',
    price: 199.99,
    category: 'Furniture',
    sku: 'FURN-TVS-021',
    stock: 70,
  },
  {
    name: 'Dining Table Set 5-Piece',
    description: 'Complete dining set with table and 4 cushioned chairs. Modern design with solid wood construction. Seats 4 comfortably.',
    price: 649.99,
    category: 'Furniture',
    sku: 'FURN-DIN-022',
    stock: 35,
  },
  {
    name: 'Bed Frame Queen Size Metal',
    description: 'Sturdy metal platform bed frame with headboard. No box spring needed. Easy assembly. Supports up to 900 lbs.',
    price: 249.99,
    category: 'Furniture',
    sku: 'FURN-BED-023',
    stock: 60,
  },

  // Kitchen (7 products)
  {
    name: 'Professional Chef Knife Set',
    description: 'High-carbon stainless steel 8-piece knife set with wooden block. Includes chef knife, bread knife, santoku, and utility knives.',
    price: 149.99,
    category: 'Kitchen',
    sku: 'KTCH-CKS-024',
    stock: 100,
  },
  {
    name: 'Air Fryer XL 6-Quart',
    description: 'Digital air fryer with 8 preset cooking functions. Cook healthier meals with up to 85% less oil. Non-stick basket.',
    price: 119.99,
    category: 'Kitchen',
    sku: 'KTCH-AFR-025',
    stock: 140,
  },
  {
    name: 'Stainless Steel Cookware Set',
    description: '10-piece stainless steel cookware set with glass lids. Induction-compatible, oven-safe, and dishwasher-safe.',
    price: 249.99,
    category: 'Kitchen',
    sku: 'KTCH-CKW-026',
    stock: 80,
  },
  {
    name: 'Coffee Maker Programmable',
    description: '12-cup programmable coffee maker with thermal carafe, brew strength control, and auto shut-off. Keep coffee hot for hours.',
    price: 89.99,
    category: 'Kitchen',
    sku: 'KTCH-COF-027',
    stock: 150,
  },
  {
    name: 'Blender Professional 1500W',
    description: 'High-power blender with 6-blade system for smoothies, soups, and frozen desserts. 64oz BPA-free container.',
    price: 159.99,
    category: 'Kitchen',
    sku: 'KTCH-BLD-028',
    stock: 110,
  },
  {
    name: 'Cast Iron Skillet 12-inch',
    description: 'Pre-seasoned cast iron skillet perfect for stovetop and oven. Excellent heat retention. Lifelong durability.',
    price: 39.99,
    category: 'Kitchen',
    sku: 'KTCH-SKL-029',
    stock: 200,
  },
  {
    name: 'Food Processor 14-Cup',
    description: 'Powerful food processor with multiple attachments for slicing, shredding, and chopping. Large capacity bowl.',
    price: 179.99,
    category: 'Kitchen',
    sku: 'KTCH-FPR-030',
    stock: 95,
  },

  // Sports & Fitness (7 products)
  {
    name: 'Yoga Mat Premium',
    description: 'Extra thick 6mm eco-friendly yoga mat with non-slip surface. Perfect for yoga, pilates, and floor exercises. Includes carrying strap.',
    price: 39.99,
    category: 'Sports & Fitness',
    sku: 'SPRT-YMP-031',
    stock: 300,
  },
  {
    name: 'Stainless Steel Water Bottle',
    description: 'Double-wall vacuum insulated water bottle that keeps drinks cold for 24 hours or hot for 12 hours. BPA-free, 32oz capacity.',
    price: 29.99,
    category: 'Sports & Fitness',
    sku: 'SPRT-SWB-032',
    stock: 600,
  },
  {
    name: 'Adjustable Dumbbells Pair',
    description: 'Space-saving adjustable dumbbells from 5-52.5 lbs per hand. Quick adjustment with turn dial. Replaces 15 sets of weights.',
    price: 349.99,
    category: 'Sports & Fitness',
    sku: 'SPRT-DBL-033',
    stock: 85,
  },
  {
    name: 'Resistance Bands Set',
    description: 'Complete set of 5 resistance bands with different strength levels, door anchor, handles, and ankle straps. Portable gym.',
    price: 29.99,
    category: 'Sports & Fitness',
    sku: 'SPRT-RBS-034',
    stock: 450,
  },
  {
    name: 'Treadmill Folding Electric',
    description: 'Space-saving folding treadmill with 12 workout programs, heart rate monitor, and LCD display. Max speed 10 mph.',
    price: 599.99,
    category: 'Sports & Fitness',
    sku: 'SPRT-TRM-035',
    stock: 40,
  },
  {
    name: 'Exercise Bike Stationary',
    description: 'Quiet magnetic resistance bike with adjustable seat, LCD monitor, and tablet holder. Perfect for home cardio workouts.',
    price: 299.99,
    category: 'Sports & Fitness',
    sku: 'SPRT-BKE-036',
    stock: 70,
  },
  {
    name: 'Foam Roller Muscle Recovery',
    description: 'High-density foam roller for muscle recovery and myofascial release. 36-inch length with textured surface.',
    price: 24.99,
    category: 'Sports & Fitness',
    sku: 'SPRT-FMR-037',
    stock: 350,
  },

  // Home & Garden (8 products)
  {
    name: 'Luxury Scented Candle Set',
    description: 'Hand-poured soy wax candles in 6 relaxing fragrances: lavender, vanilla, ocean breeze, sandalwood, jasmine, and rose. 40-hour burn time each.',
    price: 59.99,
    category: 'Home & Garden',
    sku: 'HOME-SCS-038',
    stock: 250,
  },
  {
    name: 'Robot Vacuum Cleaner',
    description: 'Smart robot vacuum with app control, auto-recharge, and scheduled cleaning. Works on carpets and hard floors.',
    price: 249.99,
    category: 'Home & Garden',
    sku: 'HOME-VAC-039',
    stock: 120,
  },
  {
    name: 'Memory Foam Pillow Set',
    description: 'Set of 2 premium memory foam pillows with cooling gel and adjustable loft. Hypoallergenic bamboo cover.',
    price: 79.99,
    category: 'Home & Garden',
    sku: 'HOME-PIL-040',
    stock: 180,
  },
  {
    name: 'Garden Tool Set 10-Piece',
    description: 'Complete gardening tool set with trowel, pruner, rake, and more. Durable stainless steel with ergonomic handles.',
    price: 44.99,
    category: 'Home & Garden',
    sku: 'HOME-GDN-041',
    stock: 200,
  },
  {
    name: 'Indoor Plant Grow Light',
    description: 'Full spectrum LED grow light for indoor plants. Timer function, adjustable brightness, and flexible gooseneck.',
    price: 34.99,
    category: 'Home & Garden',
    sku: 'HOME-PLT-042',
    stock: 280,
  },
  {
    name: 'Humidifier Cool Mist 6L',
    description: 'Large capacity ultrasonic humidifier with essential oil tray, LED night light, and auto shut-off. Runs up to 50 hours.',
    price: 69.99,
    category: 'Home & Garden',
    sku: 'HOME-HUM-043',
    stock: 160,
  },
  {
    name: 'Bath Towel Set Luxury',
    description: 'Premium 6-piece towel set made from 100% cotton. Includes 2 bath towels, 2 hand towels, and 2 washcloths.',
    price: 54.99,
    category: 'Home & Garden',
    sku: 'HOME-TWL-044',
    stock: 220,
  },
  {
    name: 'Air Purifier HEPA Filter',
    description: 'True HEPA air purifier removes 99.97% of airborne particles. 3-stage filtration system. Covers up to 500 sq ft.',
    price: 149.99,
    category: 'Home & Garden',
    sku: 'HOME-APR-045',
    stock: 140,
  },

  // Health & Nutrition (5 products)
  {
    name: 'Plant-Based Protein Powder',
    description: 'Organic plant-based protein blend with 25g protein per serving. Made from pea, hemp, and brown rice protein. Vanilla flavor, 2lb container.',
    price: 44.99,
    category: 'Health & Nutrition',
    sku: 'HLTH-PPP-046',
    stock: 350,
  },
  {
    name: 'Omega-3 Fish Oil Capsules',
    description: 'High-potency fish oil with 1400mg EPA+DHA per serving. Molecularly distilled for purity. 180 softgels.',
    price: 29.99,
    category: 'Health & Nutrition',
    sku: 'HLTH-OMG-047',
    stock: 400,
  },
  {
    name: 'Multivitamin for Adults',
    description: 'Complete daily multivitamin with 23 essential vitamins and minerals. Non-GMO, gluten-free. 100 tablets.',
    price: 24.99,
    category: 'Health & Nutrition',
    sku: 'HLTH-MLT-048',
    stock: 500,
  },
  {
    name: 'Collagen Peptides Powder',
    description: 'Grass-fed collagen powder for hair, skin, nails, and joints. Unflavored and easily dissolves. 16oz container.',
    price: 34.99,
    category: 'Health & Nutrition',
    sku: 'HLTH-COL-049',
    stock: 300,
  },
  {
    name: 'Pre-Workout Energy Powder',
    description: 'Clean energy pre-workout with caffeine, beta-alanine, and citrulline. Enhances focus and performance. Fruit punch flavor.',
    price: 39.99,
    category: 'Health & Nutrition',
    sku: 'HLTH-PRE-050',
    stock: 250,
  },
];

/**
 * Seed the database with sample products
 * Only seeds if the products collection is empty
 */
const seedProducts = async () => {
  try {
    const count = await Product.countDocuments();
    
    if (count === 0) {
      logger.info('Database is empty. Seeding with sample products...');
      
      const products = await Product.insertMany(sampleProducts);
      
      logger.info(`Successfully seeded ${products.length} products`);
      return products;
    } else {
      logger.info(`Database already contains ${count} products. Skipping seed.`);
      return [];
    }
  } catch (error) {
    logger.error(`Error seeding database: ${error.message}`);
    throw error;
  }
};

/**
 * Clear all products from the database
 * WARNING: This will delete all product data
 */
const clearProducts = async () => {
  try {
    const result = await Product.deleteMany({});
    logger.info(`Cleared ${result.deletedCount} products from database`);
    return result.deletedCount;
  } catch (error) {
    logger.error(`Error clearing products: ${error.message}`);
    throw error;
  }
};

/**
 * Force reseed the database
 * Clears existing products and adds sample data
 */
const forceReseed = async () => {
  try {
    await clearProducts();
    return await seedProducts();
  } catch (error) {
    logger.error(`Error force reseeding: ${error.message}`);
    throw error;
  }
};

// Export functions
module.exports = seedProducts;
module.exports.seedProducts = seedProducts;
module.exports.clearProducts = clearProducts;
module.exports.forceReseed = forceReseed;
module.exports.sampleProducts = sampleProducts;
