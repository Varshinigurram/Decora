import './testEnv.js';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { connectDB, disconnectDB } from '../src/config/db.js';
import Product from '../src/models/Product.js';
import Offer from '../src/models/Offer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function prepareTestDb() {
  await connectDB();

  // Ensure deterministic 0-offer baseline in isolated test database
  await Offer.deleteMany({});

  // Sync canonical 16 products into decora_test
  const productsPath = path.resolve(__dirname, '../../client/src/data/products.js');
  const { PRODUCTS } = await import(pathToFileURL(productsPath).href);

  for (const prod of PRODUCTS) {
    const productId = prod.id || prod.productId;
    await Product.findOneAndUpdate(
      { productId },
      {
        $set: {
          productId,
          slug: prod.slug,
          name: prod.name,
          title: prod.title || prod.name,
          category: prod.category,
          roomType: prod.roomType,
          style: prod.style,
          basePrice: prod.basePrice,
          inStock: prod.inStock !== false,
          stockCount: typeof prod.stockCount === 'number' ? prod.stockCount : 10,
          featured: Boolean(prod.featured),
          dimensions: prod.dimensions,
          weightKg: prod.weightKg,
          materials: prod.materials || [],
          primaryMaterial: prod.primaryMaterial,
          description: prod.description,
          editorialNote: prod.editorialNote,
          image: prod.image,
          gallery: prod.gallery || [],
          fallback: prod.fallback || '/assets/placeholders/placeholder-product.svg',
          tag: prod.tag,
          customizable: Boolean(prod.customizable),
          customizationOptions: prod.customizationOptions || { fabrics: [], finishes: [], sizes: [] },
          specifications: prod.specifications || {},
          relatedProductIds: prod.relatedProductIds || [],
          prompt: prod.prompt,
        },
      },
      { upsert: true, runValidators: true }
    );
  }

  console.log(`[Test Setup] Isolated test database ready (${PRODUCTS.length} canonical products, 0 baseline offers).`);
  await disconnectDB();
}

prepareTestDb().catch((err) => {
  console.error('[Test Setup] Failed to prepare decora_test:', err);
  process.exit(1);
});
