const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const models = require('../models');
const { connectDB, supportsTransactions } = require('../config/db');

async function runModelVerification() {
  // 1. Verify all 12 required models exist
  const expectedModels = [
    'User',
    'Product',
    'Ingredient',
    'ProductIngredient',
    'GrindingService',
    'Pricing',
    'Order',
    'OrderItem',
    'Payment',
    'Delivery',
    'InventoryTransaction',
    'Notification',
  ];

  for (const name of expectedModels) {
    assert.ok(models[name], `Missing model export: ${name}`);
  }
  assert.equal(typeof connectDB, 'function');
  assert.equal(typeof supportsTransactions, 'function');

  const {
    User,
    Product,
    Ingredient,
    ProductIngredient,
    GrindingService,
    Pricing,
    Order,
    OrderItem,
    Payment,
    Delivery,
    InventoryTransaction,
    Notification,
  } = models;

  // 2. User validation & role checks
  const validUser = new User({
    fullName: 'Abebe Bikila',
    email: 'abebe@example.com',
    phone: '+251911223344',
    passwordHash: 'SecurePass123!',
    role: 'customer',
    preferredLanguage: 'am',
  });
  await validUser.validate();

  const invalidPhoneUser = new User({
    fullName: 'Test User',
    email: 'test@example.com',
    phone: '12345',
    passwordHash: 'SecurePass123!',
  });
  await assert.rejects(() => invalidPhoneUser.validate(), /valid Ethiopian phone number/);

  // 3. Product auto-slug & min/max KG check
  const shiro = new Product({
    name: 'Shiro',
    nameAm: 'ሽሮ',
    category: 'shiro',
    description: 'Traditional spiced chickpea/pea flour',
    minTotalKg: 1,
    maxTotalKg: 200,
    preparationOptions: [
      { code: 'roast', label: 'Light Roasting', labelAm: 'ቀላል መቁላት', extraFeePerKg: 2 },
    ],
  });
  await shiro.validate();
  assert.equal(shiro.slug, 'shiro');

  const badRangeProduct = new Product({
    name: 'Bad Product',
    category: 'other',
    minTotalKg: 50,
    maxTotalKg: 10,
  });
  await assert.rejects(() => badRangeProduct.validate(), /maxTotalKg/);

  // 4. Ingredient virtuals & reserved <= stock invariant
  const chickpea = new Ingredient({
    name: 'Chickpeas',
    nameAm: 'ሽምብራ',
    sku: 'ING-CHICK-01',
    category: 'legume',
    pricePerKg: 120,
    stockKg: 100,
    reservedKg: 15,
    minStockLevelKg: 20,
  });
  await chickpea.validate();
  assert.equal(chickpea.availableKg, 85);
  assert.equal(chickpea.isLowStock, false);

  chickpea.reservedKg = 85;
  assert.equal(chickpea.availableKg, 15);
  assert.equal(chickpea.isLowStock, true);

  const overReserved = new Ingredient({
    name: 'Peas',
    pricePerKg: 90,
    stockKg: 10,
    reservedKg: 12,
  });
  await assert.rejects(() => overReserved.validate(), /Reserved stock cannot exceed/);

  // 5. ProductIngredient dynamic junction
  const link = new ProductIngredient({
    product: shiro._id,
    ingredient: chickpea._id,
    isAllowed: true,
    isMixable: true,
    minQuantityKg: 0.5,
    maxQuantityKg: 100,
    recommendedRatioPercent: 50,
  });
  await link.validate();

  // 6. GrindingService & Pricing
  const grinding = new GrindingService({
    name: 'Fine Stone Milling',
    nameAm: 'ለስላሳ ወፍጮ',
    product: shiro._id,
    finenessLevel: 'fine',
    pricePerKg: 5,
  });
  await grinding.validate();

  const pricing = new Pricing({
    defaultGrindingPricePerKg: 5,
    deliveryPricePerKm: 10,
    minimumDeliveryFee: 30,
  });
  await pricing.validate();

  // 7. Order & OrderItem snapshot + subtotal calculation
  const orderId = new mongoose.Types.ObjectId();
  const orderItem = new OrderItem({
    order: orderId,
    ingredient: chickpea._id,
    ingredientSnapshot: {
      name: 'Chickpeas',
      nameAm: 'ሽምብራ',
      sku: 'ING-CHICK-01',
      pricePerKg: 120,
    },
    quantityKg: 5,
  });
  await orderItem.validate();
  assert.equal(orderItem.subtotal, 600);

  const order = new Order({
    _id: orderId,
    customer: validUser._id,
    product: shiro._id,
    productSnapshot: { name: 'Shiro', nameAm: 'ሽሮ', category: 'shiro' },
    grindingService: grinding._id,
    grindingSnapshot: { name: 'Fine Stone Milling', finenessLevel: 'fine', pricePerKg: 5 },
    items: [orderItem._id],
    totalQuantityKg: 8,
    pricingSnapshot: {
      ingredientCost: 870,
      grindingPricePerKg: 5,
      grindingCost: 40,
      preparationCost: 0,
      deliveryPricePerKm: 10,
      distanceKm: 5,
      deliveryCost: 50,
      totalAmount: 960,
    },
    deliveryAddress: {
      contactPhone: '+251911223344',
      addressText: 'Bole Sub-City, Addis Ababa',
      latitude: 8.9974,
      longitude: 38.7892,
      distanceKm: 5,
    },
  });
  await order.validate();
  assert.match(order.orderNumber, /^MILL-\d{8}-[A-Z0-9]{5}$/);
  assert.equal(order.status, 'Awaiting Payment');
  assert.equal(order.paymentStatus, 'pending');

  const badStatusOrder = new Order({
    customer: validUser._id,
    product: shiro._id,
    productSnapshot: { name: 'Shiro' },
    grindingSnapshot: { pricePerKg: 5 },
    totalQuantityKg: 1,
    pricingSnapshot: {
      ingredientCost: 120,
      grindingPricePerKg: 5,
      grindingCost: 5,
      deliveryPricePerKm: 10,
      distanceKm: 2,
      deliveryCost: 30,
      totalAmount: 155,
    },
    deliveryAddress: {
      contactPhone: '+251911223344',
      addressText: 'Addis Ababa',
      latitude: 9.0,
      longitude: 38.7,
      distanceKm: 2,
    },
    status: 'InvalidStatus',
  });
  await assert.rejects(() => badStatusOrder.validate(), /is not a valid enum value/);

  // 8. Payment, Delivery, InventoryTransaction, Notification
  const payment = new Payment({
    order: order._id,
    customer: validUser._id,
    provider: 'chapa',
    txRef: 'CHAPA-MILL-TEST-001',
    amount: 960,
  });
  await payment.validate();

  const deliveryPersonId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  const delivery = new Delivery({
    order: order._id,
    customer: validUser._id,
    deliveryPerson: deliveryPersonId,
    assignedBy: adminId,
    pickupLocation: { latitude: 9.032, longitude: 38.7469 },
    dropoffLocation: {
      addressText: 'Bole Sub-City, Addis Ababa',
      contactPhone: '+251911223344',
      latitude: 8.9974,
      longitude: 38.7892,
    },
    distanceKm: 5,
  });
  await delivery.validate();

  const invTx = new InventoryTransaction({
    ingredient: chickpea._id,
    order: order._id,
    performedBy: validUser._id,
    type: 'reserve',
    quantityKg: 5,
    stockBeforeKg: 100,
    stockAfterKg: 100,
    reservedBeforeKg: 0,
    reservedAfterKg: 5,
    reason: 'Checkout stock reservation',
  });
  await invTx.validate();

  const notif = new Notification({
    recipient: validUser._id,
    recipientRole: 'customer',
    type: 'order_confirmed',
    title: 'Order Confirmed',
    titleAm: 'ትዕዛዝ ተረጋግጧል',
    message: 'Your Shiro order has been confirmed.',
    relatedOrder: order._id,
  });
  await notif.validate();

  console.log('PASS: All 12 Mongoose models, validations, virtuals, and hooks verified.');
}

runModelVerification().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
