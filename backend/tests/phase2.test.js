const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'phase2_test_secret_key_for_verification_only_12345';

const app = require('../app');
const { User } = require('../models');
const { signAccessToken, verifyAccessToken } = require('../utils/jwt');
const { calculateDeliveryCost } = require('../services/pricingService');

function requestJson(server, method, path, body = null, token = null) {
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
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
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

async function runPhase2Verification() {
  // 1. Verify JWT round-trip
  const fakeUserId = new mongoose.Types.ObjectId();
  const customerToken = signAccessToken({ _id: fakeUserId, role: 'customer' });
  const decoded = verifyAccessToken(customerToken);
  assert.equal(decoded.sub, fakeUserId.toString());
  assert.equal(decoded.role, 'customer');

  // 2. Verify Delivery Pricing calculation & rules
  const samplePricing = {
    deliveryPricePerKm: 10,
    baseDeliveryFee: 0,
    minimumDeliveryFee: 30,
    maxDeliveryDistanceKm: 50,
    deliveryRules: [
      { label: 'Inner', minKm: 0, maxKm: 5, ratePerKm: 10, flatFee: 10 },
      { label: 'Metro', minKm: 5.01, maxKm: 15, ratePerKm: 12, flatFee: 15 },
    ],
  };

  assert.equal(calculateDeliveryCost(1, samplePricing).deliveryCost, 30); // minimum fee applies (10 + 10 = 20 < 30)
  assert.equal(calculateDeliveryCost(5, samplePricing).deliveryCost, 60); // 10 + 5*10
  assert.equal(calculateDeliveryCost(10, samplePricing).deliveryCost, 135); // 15 + 10*12
  assert.equal(calculateDeliveryCost(20, samplePricing).deliveryCost, 200); // fallback 0 + 20*10
  assert.throws(() => calculateDeliveryCost(75, samplePricing), /exceeds maximum service radius/);

  // 3. Spin up Express app on ephemeral port for HTTP route, validation, and RBAC checks
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  // Stub User.findById so protect middleware resolves without needing a running mongod
  const originalFindById = User.findById;
  User.findById = () => ({
    select: async () => ({
      _id: fakeUserId,
      fullName: 'Mock Customer',
      role: 'customer',
      isActive: true,
    }),
  });

  try {
    // Health endpoint
    const health = await requestJson(server, 'GET', '/api/v1/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.success, true);

    // 404 route handler
    const notFound = await requestJson(server, 'GET', '/api/v1/does-not-exist');
    assert.equal(notFound.status, 404);
    assert.equal(notFound.body.success, false);

    // Register input validation (422)
    const badReg = await requestJson(server, 'POST', '/api/v1/auth/register', {
      fullName: 'A',
      email: 'bad-email',
      phone: '123',
      password: '123',
    });
    assert.equal(badReg.status, 422);
    assert.equal(badReg.body.message, 'Validation failed');
    assert.ok(Array.isArray(badReg.body.details) && badReg.body.details.length >= 3);

    // Unauthenticated protected route -> 401
    const unauth = await requestJson(server, 'GET', '/api/v1/users');
    assert.equal(unauth.status, 401);

    // Customer accessing Admin route -> 403
    const forbidden = await requestJson(server, 'GET', '/api/v1/users', null, customerToken);
    assert.equal(forbidden.status, 403);

    // Customer accessing /auth/me -> 200
    const me = await requestJson(server, 'GET', '/api/v1/auth/me', null, customerToken);
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.role, 'customer');

    console.log('PASS: Phase 2 Express app, JWT, validation, RBAC, and pricing rules verified.');
  } finally {
    User.findById = originalFindById;
    await new Promise((resolve) => server.close(resolve));
  }
}

runPhase2Verification().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
