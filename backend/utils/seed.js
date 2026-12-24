require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const {
  User,
  Product,
  Ingredient,
  ProductIngredient,
  GrindingService,
  Pricing,
  InventoryTransaction,
} = require('../models');

/**
 * Seeds authentic Ethiopian flour mill data:
 * - Admin, Delivery Personnel, and Sample Customer accounts
 * - Global Pricing rules (ETB, KG, KM)
 * - Products: Shiro (ሽሮ), Beso (በሶ), Kolo (ቆሎ), Berbere (በርበሬ)
 * - Ethiopian grains/spices with stock & pricing
 * - Dynamic ProductIngredient compatibility mappings
 * - GrindingService tiers
 */
const seedDatabase = async ({ skipConnect = false } = {}) => {
  if (!skipConnect) {
    await connectDB();
  }

  // 1. Default Pricing
  await Pricing.findOneAndUpdate(
    { key: 'DEFAULT_PRICING' },
    {
      key: 'DEFAULT_PRICING',
      defaultGrindingPricePerKg: 5,
      deliveryPricePerKm: 10,
      baseDeliveryFee: 0,
      minimumDeliveryFee: 30,
      maxDeliveryDistanceKm: 50,
      reservationExpiryMinutes: 20,
      currency: 'ETB',
      millLocation: {
        name: process.env.MILL_NAME || 'Alem Smart Flour Mill',
        address: process.env.MILL_ADDRESS || 'Addis Ababa, Ethiopia',
        latitude: Number(process.env.MILL_LATITUDE) || 9.032,
        longitude: Number(process.env.MILL_LONGITUDE) || 38.7469,
      },
      deliveryRules: [
        { label: 'Inner City (0-5 KM)', minKm: 0, maxKm: 5, ratePerKm: 10, flatFee: 10 },
        { label: 'Metro Zone (5-15 KM)', minKm: 5.01, maxKm: 15, ratePerKm: 12, flatFee: 15 },
        { label: 'Outer Zone (15-50 KM)', minKm: 15.01, maxKm: 50, ratePerKm: 15, flatFee: 25 },
      ],
    },
    { upsert: true, new: true }
  );

  // 2. Users (Admin, Delivery, Customer)
  const ensureUser = async (data) => {
    let user = await User.findOne({ email: data.email });
    if (!user) {
      user = await User.create(data);
    }
    return user;
  };

  const admin = await ensureUser({
    fullName: 'Dawit Bekele (Mill Admin)',
    email: 'admin@alemmill.et',
    phone: '+251911000001',
    passwordHash: 'Admin@1234',
    role: 'admin',
    preferredLanguage: 'en',
  });

  await ensureUser({
    fullName: 'Yonas Tadesse (Courier)',
    email: 'driver@alemmill.et',
    phone: '+251911000002',
    passwordHash: 'Driver@1234',
    role: 'delivery',
    preferredLanguage: 'am',
    deliveryProfile: {
      vehicleType: 'van',
      plateNumber: 'AA-3-45821',
      isAvailable: true,
    },
  });

  await ensureUser({
    fullName: 'Selamawit Girma',
    email: 'customer@alemmill.et',
    phone: '+251911000003',
    passwordHash: 'Customer@1234',
    role: 'customer',
    preferredLanguage: 'en',
    defaultAddress: {
      label: 'Home - Bole',
      streetDetails: 'Near Bole Medhanialem, House #24',
      latitude: 8.9974,
      longitude: 38.7892,
    },
  });

  // 3. Products
  const productCatalog = [
    {
      name: 'Shiro',
      nameAm: 'ሽሮ',
      slug: 'shiro',
      category: 'shiro',
      description: 'Traditional Ethiopian spiced legume flour prepared to your exact grain ratio and fineness.',
      descriptionAm: 'በመረጡት የጥራጥሬ መጠን እና ልስላሴ የሚዘጋጅ የሽሮ ዱቄት።',
      minTotalKg: 1,
      maxTotalKg: 200,
      displayOrder: 1,
      preparationOptions: [
        {
          code: 'cleaning',
          label: 'Deep Grain Cleaning & Sorting',
          labelAm: 'ጥልቅ የእህል ማጽዳት እና መለየት',
          extraFeePerKg: 2,
          isRequired: false,
        },
        {
          code: 'roasting',
          label: 'Traditional Pan Roasting',
          labelAm: 'ባህላዊ መቁላት',
          extraFeePerKg: 4,
          isRequired: false,
        },
      ],
    },
    {
      name: 'Beso',
      nameAm: 'በሶ',
      slug: 'beso',
      category: 'beso',
      description: 'Roasted barley and select cereal flour prized for quick energy drinks and traditional porridge.',
      descriptionAm: 'ከተቆላ ገብስ እና ስንዴ የሚዘጋጅ ጣፋጭ የበሶ ዱቄት።',
      minTotalKg: 1,
      maxTotalKg: 200,
      displayOrder: 2,
      preparationOptions: [
        {
          code: 'roasting',
          label: 'Aromatic Barley Roasting',
          labelAm: 'የገብስ መቁላት',
          extraFeePerKg: 5,
          isRequired: true,
        },
      ],
    },
    {
      name: 'Kolo',
      nameAm: 'ቆሎ',
      slug: 'kolo',
      category: 'kolo',
      description: 'Crunchy roasted Ethiopian barley, wheat, and chickpea blend ready for snacking or coarse milling.',
      descriptionAm: 'በሚገባ የተቆላ የገብስ፣ የስንዴ እና የሽምብራ ቆሎ።',
      minTotalKg: 1,
      maxTotalKg: 150,
      displayOrder: 3,
      preparationOptions: [
        {
          code: 'roasting',
          label: 'Slow Hearth Roasting',
          labelAm: 'በዝግታ መቁላት',
          extraFeePerKg: 5,
          isRequired: true,
        },
      ],
    },
    {
      name: 'Berbere',
      nameAm: 'በርበሬ',
      slug: 'berbere',
      category: 'berbere',
      description: 'Sun-dried Ethiopian red chili pepper custom-milled with aromatic spices to your heat preference.',
      descriptionAm: 'በፀሐይ የደረቀ ቀይ ሚጥሚጣ ከተመረጡ ቅመማ ቅመሞች ጋር የተፈጨ።',
      minTotalKg: 1,
      maxTotalKg: 100,
      displayOrder: 4,
      preparationOptions: [
        {
          code: 'stem_removal',
          label: 'Stem & Seed Sorting',
          labelAm: 'ዘር እና ግንድ ማጽዳት',
          extraFeePerKg: 6,
          isRequired: false,
        },
      ],
    },
    {
      name: 'Teff & Maize Injera Flour',
      nameAm: 'የጤፍ እና በቆሎ ዱቄት',
      slug: 'teff-injera-flour',
      category: 'other',
      description: 'Pure White Teff, Highland Barley, Wheat, and Yellow Maize custom-milled for soft injera and porridge.',
      descriptionAm: 'ነጭ ጤፍ፣ ገብስ፣ ስንዴ እና በቆሎ በመረጡት መጠን ተቀላቅሎ የተፈጨ።',
      minTotalKg: 2,
      maxTotalKg: 300,
      displayOrder: 5,
      preparationOptions: [
        {
          code: 'sifting',
          label: 'Fine Double Sifting',
          labelAm: 'ጥልቅ መንፋት',
          extraFeePerKg: 3,
          isRequired: false,
        },
      ],
    },
  ];

  const productsBySlug = {};
  for (const item of productCatalog) {
    const doc = await Product.findOneAndUpdate(
      { slug: item.slug },
      { ...item, createdBy: admin._id, isActive: true, isAvailable: true },
      { upsert: true, new: true, runValidators: true }
    );
    productsBySlug[item.slug] = doc;
  }

  // 4. Ingredients (each with per-KG ingredient price AND per-KG grinding price)
  const ingredientCatalog = [
    { name: 'Chickpeas', nameAm: 'ሽምብራ', sku: 'ING-SHIM-01', category: 'legume', origin: 'Ada\'a', pricePerKg: 120, grindingPricePerKg: 10, stockKg: 500, minStockLevelKg: 40 },
    { name: 'Yellow Peas', nameAm: 'አተር', sku: 'ING-ATER-02', category: 'legume', origin: 'Arsi', pricePerKg: 95, grindingPricePerKg: 10, stockKg: 450, minStockLevelKg: 40 },
    { name: 'Fava Beans', nameAm: 'ባቄላ', sku: 'ING-BAKE-03', category: 'legume', origin: 'Bale', pricePerKg: 110, grindingPricePerKg: 10, stockKg: 350, minStockLevelKg: 35 },
    { name: 'Highland Barley', nameAm: 'ገብስ', sku: 'ING-GEBS-04', category: 'grain', origin: 'Bale', pricePerKg: 85, grindingPricePerKg: 8, stockKg: 600, minStockLevelKg: 50 },
    { name: 'Hard Wheat', nameAm: 'ስንዴ', sku: 'ING-SIND-05', category: 'grain', origin: 'Arsi', pricePerKg: 90, grindingPricePerKg: 8, stockKg: 550, minStockLevelKg: 50 },
    { name: 'White Teff', nameAm: 'ነጭ ጤፍ', sku: 'ING-TEFF-06', category: 'grain', origin: 'Gojjam', pricePerKg: 145, grindingPricePerKg: 10, stockKg: 400, minStockLevelKg: 40 },
    { name: 'Roasted Sunflower & Flax', nameAm: 'ተልባና ሱፍ', sku: 'ING-SEED-07', category: 'seed', origin: 'Wollega', pricePerKg: 160, grindingPricePerKg: 12, stockKg: 150, minStockLevelKg: 20 },
    { name: 'Mareko Red Chili Pepper', nameAm: 'የማረቆ በርበሬ', sku: 'ING-CHIL-08', category: 'spice', origin: 'Mareko', pricePerKg: 340, grindingPricePerKg: 15, stockKg: 250, minStockLevelKg: 25 },
    { name: 'Berbere Spice Blend', nameAm: 'የበርበሬ ቅመም', sku: 'ING-SPIC-09', category: 'spice', origin: 'Gondar', pricePerKg: 280, grindingPricePerKg: 15, stockKg: 120, minStockLevelKg: 15 },
    { name: 'Yellow Maize', nameAm: 'በቆሎ', sku: 'ING-MAIZ-10', category: 'grain', origin: 'Hawassa', pricePerKg: 70, grindingPricePerKg: 8, stockKg: 700, minStockLevelKg: 60 },
  ];

  const ingredientsBySku = {};
  for (const ing of ingredientCatalog) {
    let doc = await Ingredient.findOne({ sku: ing.sku });
    if (!doc) {
      doc = await Ingredient.create(ing);
      await InventoryTransaction.create({
        ingredient: doc._id,
        performedBy: admin._id,
        type: 'restock',
        quantityKg: ing.stockKg,
        stockBeforeKg: 0,
        stockAfterKg: ing.stockKg,
        reservedBeforeKg: 0,
        reservedAfterKg: 0,
        reason: 'Initial database seed stock',
      });
    } else if (doc.grindingPricePerKg !== ing.grindingPricePerKg) {
      doc.grindingPricePerKg = ing.grindingPricePerKg;
      await doc.save();
    }
    ingredientsBySku[ing.sku] = doc;
  }

  // 5. Dynamic Product-Ingredient Mappings
  const mappings = [
    // Shiro
    { product: 'shiro', sku: 'ING-SHIM-01', isDefault: true, minQuantityKg: 0.5, maxQuantityKg: 150, recommendedRatioPercent: 50, displayOrder: 1 },
    { product: 'shiro', sku: 'ING-ATER-02', isDefault: true, minQuantityKg: 0.5, maxQuantityKg: 150, recommendedRatioPercent: 30, displayOrder: 2 },
    { product: 'shiro', sku: 'ING-BAKE-03', isDefault: false, minQuantityKg: 0.5, maxQuantityKg: 100, recommendedRatioPercent: 20, displayOrder: 3 },
    { product: 'shiro', sku: 'ING-SPIC-09', isDefault: false, minQuantityKg: 0.2, maxQuantityKg: 20, recommendedRatioPercent: 5, displayOrder: 4 },
    // Beso
    { product: 'beso', sku: 'ING-GEBS-04', isDefault: true, minQuantityKg: 1, maxQuantityKg: 150, recommendedRatioPercent: 70, displayOrder: 1 },
    { product: 'beso', sku: 'ING-SIND-05', isDefault: false, minQuantityKg: 0.5, maxQuantityKg: 100, recommendedRatioPercent: 20, displayOrder: 2 },
    { product: 'beso', sku: 'ING-MAIZ-10', isDefault: false, minQuantityKg: 0.5, maxQuantityKg: 100, recommendedRatioPercent: 10, displayOrder: 3 },
    { product: 'beso', sku: 'ING-SEED-07', isDefault: false, minQuantityKg: 0.2, maxQuantityKg: 30, recommendedRatioPercent: 5, displayOrder: 4 },
    // Kolo
    { product: 'kolo', sku: 'ING-GEBS-04', isDefault: true, minQuantityKg: 0.5, maxQuantityKg: 100, recommendedRatioPercent: 50, displayOrder: 1 },
    { product: 'kolo', sku: 'ING-SIND-05', isDefault: false, minQuantityKg: 0.5, maxQuantityKg: 100, recommendedRatioPercent: 20, displayOrder: 2 },
    { product: 'kolo', sku: 'ING-MAIZ-10', isDefault: false, minQuantityKg: 0.5, maxQuantityKg: 100, recommendedRatioPercent: 15, displayOrder: 3 },
    { product: 'kolo', sku: 'ING-SHIM-01', isDefault: false, minQuantityKg: 0.5, maxQuantityKg: 80, recommendedRatioPercent: 15, displayOrder: 4 },
    // Berbere
    { product: 'berbere', sku: 'ING-CHIL-08', isDefault: true, minQuantityKg: 0.5, maxQuantityKg: 80, recommendedRatioPercent: 80, displayOrder: 1 },
    { product: 'berbere', sku: 'ING-SPIC-09', isDefault: true, minQuantityKg: 0.2, maxQuantityKg: 30, recommendedRatioPercent: 20, displayOrder: 2 },
    // Teff & Maize Injera Flour
    { product: 'teff-injera-flour', sku: 'ING-TEFF-06', isDefault: true, minQuantityKg: 1, maxQuantityKg: 250, recommendedRatioPercent: 60, displayOrder: 1 },
    { product: 'teff-injera-flour', sku: 'ING-MAIZ-10', isDefault: false, minQuantityKg: 0.5, maxQuantityKg: 200, recommendedRatioPercent: 20, displayOrder: 2 },
    { product: 'teff-injera-flour', sku: 'ING-GEBS-04', isDefault: false, minQuantityKg: 0.5, maxQuantityKg: 150, recommendedRatioPercent: 10, displayOrder: 3 },
    { product: 'teff-injera-flour', sku: 'ING-SIND-05', isDefault: false, minQuantityKg: 0.5, maxQuantityKg: 150, recommendedRatioPercent: 10, displayOrder: 4 },
  ];

  for (const m of mappings) {
    await ProductIngredient.findOneAndUpdate(
      {
        product: productsBySlug[m.product]._id,
        ingredient: ingredientsBySku[m.sku]._id,
      },
      {
        product: productsBySlug[m.product]._id,
        ingredient: ingredientsBySku[m.sku]._id,
        isAllowed: true,
        isMixable: true,
        isDefault: m.isDefault,
        minQuantityKg: m.minQuantityKg,
        maxQuantityKg: m.maxQuantityKg,
        recommendedRatioPercent: m.recommendedRatioPercent,
        displayOrder: m.displayOrder,
      },
      { upsert: true, new: true }
    );
  }

  // 6. Grinding Services
  const grindingTiers = [
    {
      name: 'Fine Stone Milling',
      nameAm: 'ለስላሳ የድንጋይ ወፍጮ',
      finenessLevel: 'fine',
      pricePerKg: 5,
      product: null,
      description: 'Smooth fine flour ideal for Shiro and Beso.',
    },
    {
      name: 'Extra-Fine Silky Milling',
      nameAm: 'እጅግ በጣም ለስላሳ ወፍጮ',
      finenessLevel: 'extra_fine',
      pricePerKg: 7,
      product: null,
      description: 'Double-pass ultra-fine sifted milling.',
    },
    {
      name: 'Coarse Cracked Milling',
      nameAm: 'ሸካራ ወፍጮ',
      finenessLevel: 'coarse',
      pricePerKg: 4,
      product: productsBySlug.kolo._id,
      description: 'Coarse crack or whole-roasted prep for Kolo.',
    },
  ];

  for (const tier of grindingTiers) {
    await GrindingService.findOneAndUpdate(
      { name: tier.name },
      { ...tier, isActive: true },
      { upsert: true, new: true }
    );
  }

  console.log('Seed completed successfully.');
  console.log('Demo logins -> Admin: admin@alemmill.et / Admin@1234 | Driver: driver@alemmill.et / Driver@1234 | Customer: customer@alemmill.et / Customer@1234');
};

if (require.main === module) {
  seedDatabase()
    .then(() => mongoose.disconnect())
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    });
}

module.exports = seedDatabase;
