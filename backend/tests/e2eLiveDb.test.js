require('dotenv').config();
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const app = require('../app');
const { connectDB } = require('../config/db');
const { Ingredient, Order, OrderItem, Payment, Delivery, InventoryTransaction } = require('../models');

function apiCall(server, method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path,
        method,
        headers: {
          ...(payload
            ? {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
              }
            : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => {
          raw += c;
        });
        res.on('end', () => {
          resolve({ status: res.statusCode, body: JSON.parse(raw) });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runLiveE2E() {
  await connectDB();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  let createdOrderId = null;

  try {
    // 1. Login Customer, Admin, Driver
    const custLogin = await apiCall(server, 'POST', '/api/v1/auth/login', {
      identifier: 'customer@alemmill.et',
      password: 'Customer@1234',
    });
    assert.equal(custLogin.status, 200);
    const customerToken = custLogin.body.data.token;

    const adminLogin = await apiCall(server, 'POST', '/api/v1/auth/login', {
      identifier: 'admin@alemmill.et',
      password: 'Admin@1234',
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.body.data.token;

    const driverLogin = await apiCall(server, 'POST', '/api/v1/auth/login', {
      identifier: 'driver@alemmill.et',
      password: 'Driver@1234',
    });
    assert.equal(driverLogin.status, 200);
    const driverToken = driverLogin.body.data.token;
    const driverId = driverLogin.body.data.user._id;

    // 2. Browse Products & Select Shiro first
    const prodRes = await apiCall(server, 'GET', '/api/v1/products');
    assert.equal(prodRes.status, 200);
    const shiro = prodRes.data ? prodRes.data : prodRes.body.data.find((p) => p.slug === 'shiro');
    assert.ok(shiro, 'Shiro product must exist from seed');

    const shiroDetail = await apiCall(server, 'GET', `/api/v1/products/${shiro._id}`);
    assert.equal(shiroDetail.status, 200);
    const compat = shiroDetail.body.data.compatibleIngredients;
    assert.ok(compat.length >= 2, 'Shiro should have >= 2 compatible ingredients');

    const chickpeas = compat.find((c) => c.ingredient.sku === 'ING-SHIM-01').ingredient;
    const peas = compat.find((c) => c.ingredient.sku === 'ING-ATER-02').ingredient;
    const initialChickStock = chickpeas.stockKg;
    const initialPeaStock = peas.stockKg;

    // 3. Create Custom Mix Order (5 KG Chickpeas + 3 KG Peas = 8 KG) -> Awaiting Payment + Stock Reserved
    const orderRes = await apiCall(
      server,
      'POST',
      '/api/v1/orders',
      {
        productId: shiro._id,
        items: [
          { ingredientId: chickpeas._id, quantityKg: 5 },
          { ingredientId: peas._id, quantityKg: 3 },
        ],
        deliveryAddress: {
          contactPhone: '+251911000003',
          addressText: 'Bole Medhanialem, Addis Ababa',
          latitude: 8.9974,
          longitude: 38.7892,
        },
      },
      customerToken
    );
    assert.equal(orderRes.status, 201);
    const order = orderRes.body.data.order;
    createdOrderId = order._id;
    assert.equal(order.status, 'Awaiting Payment');
    assert.equal(order.totalQuantityKg, 8);
    assert.equal(order.inventoryState, 'reserved');

    const reservedChick = await Ingredient.findById(chickpeas._id);
    assert.equal(reservedChick.reservedKg, chickpeas.reservedKg + 5);

    // 4. Verify Admin cannot bypass Payment-First rule on unpaid order
    const bypassAttempt = await apiCall(
      server,
      'PATCH',
      `/api/v1/orders/${order._id}/status`,
      { status: 'Grinding in Progress' },
      adminToken
    );
    assert.equal(bypassAttempt.status, 400);

    // 5. Initiate Payment & Complete via Server-Verified Sandbox -> Order Confirmed & Stock Deducted
    const payInit = await apiCall(
      server,
      'POST',
      '/api/v1/payments/initiate',
      { orderId: order._id, provider: 'chapa' },
      customerToken
    );
    assert.equal(payInit.status, 201);
    const { txRef } = payInit.body.data;

    const payDone = await apiCall(
      server,
      'POST',
      '/api/v1/payments/sandbox/complete',
      { txRef, outcome: 'success' },
      customerToken
    );
    assert.equal(payDone.status, 200);
    assert.equal(payDone.body.data.order.status, 'Order Confirmed');
    assert.equal(payDone.body.data.order.paymentStatus, 'paid');

    const deductedChick = await Ingredient.findById(chickpeas._id);
    assert.equal(deductedChick.stockKg, initialChickStock - 5);
    assert.equal(deductedChick.reservedKg, chickpeas.reservedKg);

    // 6. Admin Grinding Workflow -> Assign Delivery -> Driver Out for Delivery -> Delivered
    for (const stage of ['Preparing Ingredients', 'Grinding in Progress', 'Grinding Completed']) {
      const stRes = await apiCall(
        server,
        'PATCH',
        `/api/v1/orders/${order._id}/status`,
        { status: stage },
        adminToken
      );
      assert.equal(stRes.status, 200);
    }

    const assignRes = await apiCall(
      server,
      'POST',
      '/api/v1/deliveries/assign',
      { orderId: order._id, deliveryPersonId: driverId },
      adminToken
    );
    assert.equal(assignRes.status, 201);
    const deliveryId = assignRes.body.data.delivery._id;

    const outRes = await apiCall(
      server,
      'PATCH',
      `/api/v1/deliveries/${deliveryId}/status`,
      { status: 'Out for Delivery' },
      driverToken
    );
    assert.equal(outRes.status, 200);

    // Driver cannot mark Delivered before generating & entering customer OTP code
    const noCodeRes = await apiCall(
      server,
      'PATCH',
      `/api/v1/deliveries/${deliveryId}/status`,
      { status: 'Delivered' },
      driverToken
    );
    assert.equal(noCodeRes.status, 400);

    // Driver clicks "Mark as Delivered" -> generates 6-digit code on customer side
    const reqCodeRes = await apiCall(
      server,
      'POST',
      `/api/v1/deliveries/${deliveryId}/request-completion-code`,
      null,
      driverToken
    );
    assert.equal(reqCodeRes.status, 200);
    assert.equal(reqCodeRes.body.data.code, undefined); // never leaked to driver

    // Customer sees the code on Order Tracking
    const custOrderDetail = await apiCall(
      server,
      'GET',
      `/api/v1/orders/${order._id}`,
      null,
      customerToken
    );
    assert.equal(custOrderDetail.status, 200);
    const otpCode = custOrderDetail.body.data.deliveryVerificationCode;
    assert.match(otpCode, /^\d{6}$/);

    // Wrong code is rejected
    const wrongCodeRes = await apiCall(
      server,
      'PATCH',
      `/api/v1/deliveries/${deliveryId}/status`,
      { status: 'Delivered', verificationCode: '000000' },
      driverToken
    );
    assert.equal(wrongCodeRes.status, 400);

    // Exact customer OTP code completes delivery
    const delivRes = await apiCall(
      server,
      'PATCH',
      `/api/v1/deliveries/${deliveryId}/status`,
      {
        status: 'Delivered',
        verificationCode: otpCode,
        recipientConfirmationName: 'Selamawit',
      },
      driverToken
    );
    assert.equal(delivRes.status, 200);
    assert.equal(delivRes.body.data.order.status, 'Delivered');

    // 7. Admin Dashboard Analytics check
    const dashRes = await apiCall(server, 'GET', '/api/v1/analytics/dashboard', null, adminToken);
    assert.equal(dashRes.status, 200);
    assert.ok(dashRes.body.data.kpis.deliveredOrders >= 1);

    // Cleanup test order & restore exact initial seeded stock
    await OrderItem.deleteMany({ order: order._id });
    await Payment.deleteMany({ order: order._id });
    await Delivery.deleteMany({ order: order._id });
    await InventoryTransaction.deleteMany({ order: order._id });
    await Order.deleteOne({ _id: order._id });
    await Ingredient.findByIdAndUpdate(chickpeas._id, { stockKg: initialChickStock, reservedKg: 0 });
    await Ingredient.findByIdAndUpdate(peas._id, { stockKg: initialPeaStock, reservedKg: 0 });

    console.log('PASS: Live MongoDB E2E workflow (Auth -> Mix -> Reserve -> Pay -> Deduct -> Grind -> Deliver -> Analytics) verified.');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
}

runLiveE2E().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
