const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'full_backend_test_secret_key_1234567890';

const app = require('../app');
const { User, Pricing } = require('../models');
const { signAccessToken } = require('../utils/jwt');
const { verifyChapaWebhookSignature } = require('../services/paymentService');
const { calculateDrivingRoute } = require('../services/mapsService');

function requestJson(server, method, path, body = null, token = null, extraHeaders = {}) {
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
          ...extraHeaders,
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, body: raw });
          }
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runFullBackendVerification() {
  const customerId = new mongoose.Types.ObjectId();
  const deliveryId = new mongoose.Types.ObjectId();
  const customerToken = signAccessToken({ _id: customerId, role: 'customer' });
  const deliveryToken = signAccessToken({ _id: deliveryId, role: 'delivery' });

  // Stub Pricing.findOne and User.findById so we can test routes & services without live MongoDB
  const origPricingFindOne = Pricing.findOne;
  const origUserFindById = User.findById;

  Pricing.findOne = async () => ({
    key: 'DEFAULT_PRICING',
    defaultGrindingPricePerKg: 5,
    deliveryPricePerKm: 10,
    baseDeliveryFee: 0,
    minimumDeliveryFee: 30,
    maxDeliveryDistanceKm: 50,
    deliveryRules: [],
    reservationExpiryMinutes: 20,
    currency: 'ETB',
    millLocation: {
      name: 'Alem Smart Flour Mill',
      address: 'Addis Ababa',
      latitude: 9.032,
      longitude: 38.7469,
    },
  });

  User.findById = (id) => ({
    select: async () => {
      if (id.toString() === deliveryId.toString()) {
        return { _id: deliveryId, role: 'delivery', isActive: true, fullName: 'Driver' };
      }
      return { _id: customerId, role: 'customer', isActive: true, fullName: 'Customer' };
    },
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    // 1. Maps fallback estimation flags unconfigured Google Maps key honestly
    delete process.env.GOOGLE_MAPS_API_KEY;
    const routeData = await calculateDrivingRoute({
      destinationLat: 8.9974,
      destinationLng: 38.7892,
    });
    assert.equal(routeData.isEstimated, true);
    assert.equal(routeData.source, 'estimated_road_factor');
    assert.ok(routeData.distanceKm > 0);

    // 2. Maps route endpoint computes deliveryCost from Pricing
    const mapsRes = await requestJson(
      server,
      'POST',
      '/api/v1/maps/route',
      { latitude: 8.9974, longitude: 38.7892 },
      customerToken
    );
    assert.equal(mapsRes.status, 200);
    assert.equal(mapsRes.body.success, true);
    assert.ok(mapsRes.body.data.deliveryCost >= 30);

    // 3. Chapa webhook signature verification
    process.env.CHAPA_WEBHOOK_SECRET = 'super_secret_chapa_webhook_key_12345';
    const webhookBody = { tx_ref: 'TX-TEST-001', status: 'success' };
    const validSig = crypto
      .createHmac('sha256', process.env.CHAPA_WEBHOOK_SECRET)
      .update(JSON.stringify(webhookBody))
      .digest('hex');

    assert.equal(
      verifyChapaWebhookSignature({ body: webhookBody, headers: { 'chapa-signature': validSig } }),
      true
    );
    assert.equal(
      verifyChapaWebhookSignature({ body: webhookBody, headers: { 'chapa-signature': 'tampered' } }),
      false
    );

    const badWebhook = await requestJson(
      server,
      'POST',
      '/api/v1/payments/webhook/chapa',
      webhookBody,
      null,
      { 'chapa-signature': 'invalid_sig' }
    );
    assert.equal(badWebhook.status, 401);

    // 4. Role-based access across Orders, Deliveries, Analytics
    const analyticsDenied = await requestJson(
      server,
      'GET',
      '/api/v1/analytics/dashboard',
      null,
      customerToken
    );
    assert.equal(analyticsDenied.status, 403);

    const deliveryAssignDenied = await requestJson(
      server,
      'POST',
      '/api/v1/deliveries/assign',
      {
        orderId: new mongoose.Types.ObjectId(),
        deliveryPersonId: deliveryId,
      },
      deliveryToken
    );
    assert.equal(deliveryAssignDenied.status, 403);

    const orderValidation = await requestJson(
      server,
      'POST',
      '/api/v1/orders',
      { productId: 'bad', items: [] },
      customerToken
    );
    assert.equal(orderValidation.status, 422);

    console.log('PASS: Full backend routes, Maps estimation, Chapa webhook security, and RBAC verified.');
  } finally {
    Pricing.findOne = origPricingFindOne;
    User.findById = origUserFindById;
    await new Promise((resolve) => server.close(resolve));
  }
}

runFullBackendVerification().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
