const crypto = require('crypto');
const axios = require('axios');
const { Order, OrderItem, Payment } = require('../models');
const ApiError = require('../utils/ApiError');
const {
  deductReservedStockForOrder,
  releaseReservedStockForOrder,
  restoreStockForOrder,
} = require('./inventoryService');
const {
  createNotification,
  notifyAllAdmins,
  getSocketServer,
  emitRealtimeEvent,
} = require('./notificationService');

const isConfigured = (val) =>
  Boolean(val && !val.startsWith('your_') && !val.includes('your_chapa_secret_key') && val.trim().length > 10);

const generateTxRef = (orderNumber) =>
  `TX-${orderNumber}-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

const generateReceiptNumber = () =>
  `RCP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto
    .randomBytes(3)
    .toString('hex')
    .toUpperCase()}`;

/**
 * Initiates a payment session with Chapa, Telebirr, or explicit development sandbox
 * when gateway credentials are not yet configured.
 */
const initiateOrderPayment = async ({ order, customer, provider = 'chapa', returnUrl }) => {
  if (order.paymentStatus === 'paid') {
    throw new ApiError(400, 'This order has already been paid.');
  }
  if (order.status === 'Cancelled') {
    throw new ApiError(400, 'Cannot initiate payment for a cancelled order.');
  }
  if (order.reservationExpiresAt && order.reservationExpiresAt < new Date()) {
    throw new ApiError(410, 'Order reservation expired. Please create a fresh order.');
  }

  const txRef = generateTxRef(order.orderNumber);
  const amount = order.pricingSnapshot.totalAmount;
  const clientBase = String(process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');
  const resolvedReturnUrl = returnUrl || `${clientBase}/payment/callback?txRef=${txRef}&orderId=${order._id}`;
  const callbackBase = (
    process.env.API_PUBLIC_URL || `http://localhost:${process.env.PORT || 5000}`
  ).replace(/\/+$/, '');

  if (provider === 'chapa' && isConfigured(process.env.CHAPA_SECRET_KEY)) {
    const chapaBase = process.env.CHAPA_BASE_URL || 'https://api.chapa.co/v1';
    const [firstName, ...restName] = (customer.fullName || 'Customer').split(' ');
    const lastName = restName.join(' ') || 'User';

    const resp = await axios.post(
      `${chapaBase}/transaction/initialize`,
      {
        amount: String(amount),
        currency: 'ETB',
        email: customer.email,
        first_name: firstName,
        last_name: lastName,
        phone_number: order.deliveryAddress.contactPhone,
        tx_ref: txRef,
        callback_url: `${callbackBase}/api/v1/payments/webhook/chapa`,
        return_url: resolvedReturnUrl,
        customization: {
          title: 'Alem Smart Flour Mill',
          description: `Order ${order.orderNumber}`,
        },
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      }
    );

    const checkoutUrl = resp.data?.data?.checkout_url;
    if (!checkoutUrl) {
      throw new ApiError(502, 'Chapa gateway did not return a checkout URL.');
    }

    const payment = await Payment.create({
      order: order._id,
      customer: customer._id,
      provider: 'chapa',
      txRef,
      amount,
      currency: 'ETB',
      status: 'pending',
      checkoutUrl,
      gatewayPayload: resp.data,
    });

    return { payment, isSandbox: false };
  }

  if (provider === 'telebirr' && isConfigured(process.env.TELEBIRR_APP_ID) && isConfigured(process.env.TELEBIRR_APP_KEY)) {
    // Telebirr H5 Web Checkout signed request structure
    const nonceStr = crypto.randomBytes(16).toString('hex');
    const timestamp = String(Date.now());
    const payloadToSign = {
      appId: process.env.TELEBIRR_APP_ID,
      notifyUrl: `${callbackBase}/api/v1/payments/webhook/telebirr`,
      outTradeNo: txRef,
      receiveName: process.env.MILL_NAME || 'Alem Smart Flour Mill',
      returnUrl: resolvedReturnUrl,
      shortCode: process.env.TELEBIRR_SHORT_CODE || '',
      subject: `Mill Order ${order.orderNumber}`,
      timeoutExpress: '20',
      timestamp,
      totalAmount: String(amount),
      nonce: nonceStr,
    };
    const canonical = Object.keys(payloadToSign)
      .sort()
      .map((k) => `${k}=${payloadToSign[k]}`)
      .join('&');
    const sign = crypto
      .createHash('sha256')
      .update(`${canonical}&appKey=${process.env.TELEBIRR_APP_KEY}`)
      .digest('hex')
      .toUpperCase();

    const gatewayEndpoint =
      process.env.TELEBIRR_API_URL || 'https://app.ethiomobilemoney.et:2121/ammapi/payment/service-openup/toTradeWebPay';

    const resp = await axios.post(
      gatewayEndpoint,
      { appid: process.env.TELEBIRR_APP_ID, sign, ussd: Buffer.from(JSON.stringify(payloadToSign)).toString('base64') },
      { timeout: 15000 }
    );

    const checkoutUrl = resp.data?.data?.toPayUrl;
    if (!checkoutUrl) {
      throw new ApiError(502, 'Telebirr gateway did not return a payment URL.');
    }

    const payment = await Payment.create({
      order: order._id,
      customer: customer._id,
      provider: 'telebirr',
      txRef,
      amount,
      currency: 'ETB',
      status: 'pending',
      checkoutUrl,
      gatewayPayload: resp.data,
    });

    return { payment, isSandbox: false };
  }

  // Sandbox mode when live Ethiopian gateway credentials are not yet configured
  const sandboxAllowed =
    process.env.NODE_ENV !== 'production' || process.env.ALLOW_PAYMENT_SANDBOX === 'true';
  if (!sandboxAllowed) {
    throw new ApiError(
      503,
      `Payment gateway (${provider}) credentials are not configured on the server.`
    );
  }

  const sandboxUrl = `${clientBase}/payment/callback?txRef=${txRef}&orderId=${order._id}&sandbox=true&provider=${provider}`;
  const payment = await Payment.create({
    order: order._id,
    customer: customer._id,
    provider: 'mock_sandbox',
    txRef,
    amount,
    currency: 'ETB',
    status: 'pending',
    checkoutUrl: sandboxUrl,
    gatewayPayload: {
      requestedProvider: provider,
      mode: 'development_sandbox',
      note: 'Configure CHAPA_SECRET_KEY or TELEBIRR_* credentials for live gateway processing.',
    },
  });

  return {
    payment,
    isSandbox: true,
    sandboxNote: `Live ${provider.toUpperCase()} credentials are not configured; initialized development sandbox session.`,
  };
};

/**
 * Verifies a Chapa transaction directly with Chapa's server-to-server verify endpoint.
 */
const verifyWithChapaApi = async (txRef) => {
  const chapaBase = process.env.CHAPA_BASE_URL || 'https://api.chapa.co/v1';
  const resp = await axios.get(`${chapaBase}/transaction/verify/${encodeURIComponent(txRef)}`, {
    headers: {
      Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`,
    },
    timeout: 15000,
  });

  const data = resp.data?.data;
  if (!data || data.status !== 'success') {
    throw new ApiError(402, 'Chapa verification did not confirm a successful payment.');
  }

  return {
    providerReference: data.reference || data.tx_ref,
    paidAmount: Number(data.amount),
    payload: resp.data,
  };
};

/**
 * Verifies a Telebirr transaction directly against Telebirr's query API.
 */
const verifyWithTelebirrApi = async (txRef) => {
  if (!isConfigured(process.env.TELEBIRR_APP_ID) || !isConfigured(process.env.TELEBIRR_APP_KEY)) {
    throw new ApiError(503, 'Telebirr verification credentials are not configured on the server.');
  }

  const nonceStr = crypto.randomBytes(16).toString('hex');
  const timestamp = String(Date.now());
  const payloadToSign = {
    appId: process.env.TELEBIRR_APP_ID,
    nonce: nonceStr,
    outTradeNo: txRef,
    timestamp,
  };
  const canonical = Object.keys(payloadToSign)
    .sort()
    .map((k) => `${k}=${payloadToSign[k]}`)
    .join('&');
  const sign = crypto
    .createHash('sha256')
    .update(`${canonical}&appKey=${process.env.TELEBIRR_APP_KEY}`)
    .digest('hex')
    .toUpperCase();

  const queryEndpoint =
    process.env.TELEBIRR_QUERY_URL ||
    'https://app.ethiomobilemoney.et:2121/ammapi/payment/service-openup/queryOrder';

  const resp = await axios.post(
    queryEndpoint,
    { appid: process.env.TELEBIRR_APP_ID, sign, ussd: Buffer.from(JSON.stringify(payloadToSign)).toString('base64') },
    { timeout: 15000 }
  );

  const data = resp.data?.data || {};
  const status = String(data.tradeStatus || data.status || '').toUpperCase();
  if (!['COMPLETED', 'SUCCESS'].includes(status)) {
    throw new ApiError(402, 'Telebirr verification did not confirm a successful payment.');
  }

  return {
    providerReference: data.transactionNo || data.outTradeNo || txRef,
    paidAmount: data.totalAmount ? Number(data.totalAmount) : null,
    payload: resp.data,
  };
};

/**
 * Verifies Telebirr webhook authenticity using RSA public key, HMAC secret, or canonical SHA-256 appKey sign.
 */
const verifyTelebirrWebhookSignature = (req) => {
  const hmacSecret = process.env.TELEBIRR_WEBHOOK_SECRET;
  const headerSig = req.headers['x-telebirr-signature'] || req.headers['telebirr-signature'];

  if (hmacSecret && isConfigured(hmacSecret) && headerSig) {
    const expected = crypto
      .createHmac('sha256', hmacSecret)
      .update(JSON.stringify(req.body || {}))
      .digest('hex');
    const a = Buffer.from(String(headerSig).trim(), 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  const bodySign = String(req.body?.sign || '').trim();
  if (isConfigured(process.env.TELEBIRR_PUBLIC_KEY) && bodySign && req.body) {
    try {
      const signable = Object.keys(req.body)
        .filter((k) => k !== 'sign' && k !== 'sign_type' && req.body[k] !== undefined && req.body[k] !== '')
        .sort()
        .map((k) => `${k}=${req.body[k]}`)
        .join('&');
      const verifier = crypto.createVerify('RSA-SHA256');
      verifier.update(signable);
      return verifier.verify(process.env.TELEBIRR_PUBLIC_KEY, bodySign, 'base64');
    } catch {
      return false;
    }
  }

  if (isConfigured(process.env.TELEBIRR_APP_KEY) && bodySign && req.body) {
    const canonical = Object.keys(req.body)
      .filter((k) => k !== 'sign' && req.body[k] !== undefined && req.body[k] !== '')
      .sort()
      .map((k) => `${k}=${req.body[k]}`)
      .join('&');
    const expected = crypto
      .createHash('sha256')
      .update(`${canonical}&appKey=${process.env.TELEBIRR_APP_KEY}`)
      .digest('hex')
      .toUpperCase();
    const a = Buffer.from(bodySign.toUpperCase(), 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  return false;
};

/**
 * Verifies Chapa webhook HMAC signature.
 */
const verifyChapaWebhookSignature = (req) => {
  const secret = process.env.CHAPA_WEBHOOK_SECRET || process.env.CHAPA_SECRET_KEY;
  if (!secret || !isConfigured(secret)) return false;
  const sig = req.headers['chapa-signature'] || req.headers['x-chapa-signature'];
  if (!sig) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(req.body))
    .digest('hex');
  return sig === expected;
};

/**
 * Finalizes payment confirmation idempotently:
 * 1. Marks Payment as 'success' with receiptNumber
 * 2. Atomically deducts reserved stock
 * 3. Transitions Order from 'Awaiting Payment' -> 'Payment Successful' -> 'Order Confirmed'
 * 4. Notifies customer and admins in real time
 */
const confirmVerifiedPayment = async ({
  txRef,
  providerReference = '',
  verifiedBy = 'verify_api',
  gatewayPayload = {},
  expectedAmount = null,
}) => {
  const payment = await Payment.findOne({ txRef });
  if (!payment) {
    throw new ApiError(404, `Payment record not found for txRef: ${txRef}`);
  }

  const order = await Order.findById(payment.order);
  if (!order) {
    throw new ApiError(404, 'Associated order not found.');
  }

  // Idempotency guard: prevent duplicate confirmations & double stock deductions
  if (payment.status === 'success' && order.paymentStatus === 'paid') {
    return { payment, order, alreadyConfirmed: true };
  }

  if (expectedAmount !== null && Number(expectedAmount) < payment.amount) {
    throw new ApiError(400, 'Paid amount is less than the required order total.');
  }

  const orderItems = await OrderItem.find({ order: order._id });
  if (order.inventoryState === 'reserved') {
    await deductReservedStockForOrder({
      items: orderItems.map((it) => ({
        ingredientId: it.ingredient,
        quantityKg: it.quantityKg,
      })),
      orderId: order._id,
      performedBy: order.customer,
    });
    order.inventoryState = 'deducted';
  }

  const now = new Date();
  payment.status = 'success';
  payment.providerReference = providerReference || payment.providerReference || txRef;
  payment.receiptNumber = payment.receiptNumber || generateReceiptNumber();
  payment.paidAt = payment.paidAt || now;
  payment.verifiedAt = now;
  payment.verifiedBy = verifiedBy;
  payment.gatewayPayload = gatewayPayload;
  await payment.save();

  order.paymentStatus = 'paid';
  order.status = 'Order Confirmed';
  order.confirmedAt = now;
  order.statusHistory.push(
    {
      status: 'Payment Successful',
      role: 'system',
      note: `Verified via ${verifiedBy} (${payment.txRef})`,
      timestamp: now,
    },
    {
      status: 'Order Confirmed',
      role: 'system',
      note: 'Payment verified and inventory deducted',
      timestamp: now,
    }
  );
  await order.save();

  const confirmedPayload = {
    orderId: order._id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
  };
  emitRealtimeEvent('order:status_updated', confirmedPayload, {
    roles: ['admin'],
    orderId: order._id,
    userIds: [order.customer],
  });
  emitRealtimeEvent('order:updated', confirmedPayload, {
    roles: ['admin'],
    orderId: order._id,
    userIds: [order.customer],
  });
  emitRealtimeEvent('payment:updated', { paymentId: payment._id, orderId: order._id, status: payment.status }, { roles: ['admin'], userIds: [order.customer] });
  emitRealtimeEvent('inventory:updated', { orderId: order._id }, { roles: ['admin'] });

  await Promise.all([
    createNotification({
      recipient: order.customer,
      recipientRole: 'customer',
      type: 'payment_success',
      title: `Payment Confirmed (${order.orderNumber})`,
      titleAm: `ክፍያ ተረጋግጧል (${order.orderNumber})`,
      message: `Your payment of ${payment.amount} ETB was verified. Receipt: ${payment.receiptNumber}.`,
      messageAm: `የ ${payment.amount} ብር ክፍያዎ ተረጋግጧል። ደረሰኝ: ${payment.receiptNumber}።`,
      relatedOrder: order._id,
      sendSms: true,
    }),
    createNotification({
      recipient: order.customer,
      recipientRole: 'customer',
      type: 'order_confirmed',
      title: `Order Confirmed (${order.orderNumber})`,
      titleAm: `ትዕዛዝ ተረጋግጧል (${order.orderNumber})`,
      message: 'Our mill team has received your order and will begin preparing your grains.',
      messageAm: 'ወፍጮ ቤታችን ትዕዛዝዎን ተቀብሏል፤ እህሉን ማዘጋጀት እንጀምራለን።',
      relatedOrder: order._id,
    }),
    notifyAllAdmins({
      type: 'order_confirmed',
      title: `New Paid Order: ${order.orderNumber}`,
      titleAm: `አዲስ የተከፈለ ትዕዛዝ: ${order.orderNumber}`,
      message: `${order.productSnapshot.name} (${order.totalQuantityKg} KG) - ${payment.amount} ETB paid.`,
      messageAm: `${order.productSnapshot.nameAm || order.productSnapshot.name} (${order.totalQuantityKg} ኪ.ግ) - ${payment.amount} ብር ተከፍሏል።`,
      relatedOrder: order._id,
    }),
  ]).catch(() => {});

  return { payment, order, alreadyConfirmed: false };
};

/**
 * Handles failed or cancelled payment by marking Payment failed/cancelled
 * and releasing reserved stock back to available inventory.
 */
const failOrCancelPayment = async ({ txRef, status = 'failed', reason = 'Payment not completed' }) => {
  const payment = await Payment.findOne({ txRef });
  if (!payment) {
    throw new ApiError(404, 'Payment record not found.');
  }
  if (payment.status === 'success') {
    throw new ApiError(400, 'Cannot cancel a payment that already succeeded.');
  }

  payment.status = status === 'cancelled' ? 'cancelled' : 'failed';
  payment.failureReason = reason;
  await payment.save();

  const order = await Order.findById(payment.order);
  if (order && order.status === 'Awaiting Payment') {
    if (order.inventoryState === 'reserved') {
      const orderItems = await OrderItem.find({ order: order._id });
      await releaseReservedStockForOrder({
        items: orderItems.map((it) => ({
          ingredientId: it.ingredient,
          quantityKg: it.quantityKg,
        })),
        orderId: order._id,
        reason,
      });
      order.inventoryState = 'released';
    }
    order.paymentStatus = status === 'cancelled' ? 'cancelled' : 'failed';
    order.status = 'Cancelled';
    order.cancelledAt = new Date();
    order.cancellationReason = reason;
    order.statusHistory.push({
      status: 'Cancelled',
      role: 'system',
      note: reason,
    });
    await order.save();
  }

  emitRealtimeEvent(
    'payment:updated',
    { paymentId: payment._id, orderId: payment.order, status: payment.status },
    { roles: ['admin'], userIds: [payment.customer], orderId: payment.order }
  );
  if (order) {
    emitRealtimeEvent(
      'order:updated',
      { orderId: order._id, orderNumber: order.orderNumber, status: order.status },
      { roles: ['admin'], userIds: [order.customer], orderId: order._id }
    );
    emitRealtimeEvent('inventory:updated', { orderId: order._id }, { roles: ['admin'] });
  }

  return { payment, order };
};

/**
 * Processes an eligible refund for a paid order (Admin action) and restores inventory.
 */
const refundOrderPayment = async ({ orderId, adminUserId, reason = 'Admin approved refund' }) => {
  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Order not found.');
  if (order.paymentStatus !== 'paid') {
    throw new ApiError(400, 'Only paid orders are eligible for a refund.');
  }
  if (['Out for Delivery', 'Delivered'].includes(order.status)) {
    throw new ApiError(400, 'Orders already out for delivery or delivered cannot be refunded.');
  }

  const payment = await Payment.findOne({ order: order._id, status: 'success' });
  if (!payment) {
    throw new ApiError(404, 'Verified payment record not found for this order.');
  }

  let refundReference = `REF-${payment.txRef}`;

  if (payment.provider === 'chapa' && isConfigured(process.env.CHAPA_SECRET_KEY)) {
    const chapaBase = process.env.CHAPA_BASE_URL || 'https://api.chapa.co/v1';
    try {
      const resp = await axios.post(
        `${chapaBase}/refund/${encodeURIComponent(payment.txRef)}`,
        { reason, amount: String(payment.amount) },
        {
          headers: { Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}` },
          timeout: 15000,
        }
      );
      refundReference = resp.data?.data?.reference || refundReference;
    } catch (err) {
      throw new ApiError(
        502,
        `Chapa refund request failed: ${err.response?.data?.message || err.message}`
      );
    }
  }

  if (order.inventoryState === 'deducted') {
    const orderItems = await OrderItem.find({ order: order._id });
    await restoreStockForOrder({
      items: orderItems.map((it) => ({
        ingredientId: it.ingredient,
        quantityKg: it.quantityKg,
      })),
      orderId: order._id,
      performedBy: adminUserId,
      reason,
    });
    order.inventoryState = 'restored';
  }

  const now = new Date();
  payment.status = 'refunded';
  payment.refund = {
    status: 'refunded',
    amount: payment.amount,
    reason,
    refundedAt: now,
    refundReference,
    processedBy: adminUserId,
  };
  await payment.save();

  order.paymentStatus = 'refunded';
  order.status = 'Cancelled';
  order.cancelledAt = now;
  order.cancellationReason = reason;
  order.statusHistory.push({
    status: 'Cancelled',
    changedBy: adminUserId,
    role: 'admin',
    note: `Refunded ${payment.amount} ETB (${refundReference}): ${reason}`,
    timestamp: now,
  });
  await order.save();

  const refundPayload = {
    orderId: order._id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
  };
  emitRealtimeEvent('order:status_updated', refundPayload, {
    roles: ['admin'],
    orderId: order._id,
    userIds: [order.customer],
  });
  emitRealtimeEvent('order:updated', refundPayload, {
    roles: ['admin'],
    orderId: order._id,
    userIds: [order.customer],
  });
  emitRealtimeEvent('payment:updated', { paymentId: payment._id, orderId: order._id, status: payment.status }, { roles: ['admin'], userIds: [order.customer] });
  emitRealtimeEvent('inventory:updated', { orderId: order._id }, { roles: ['admin'] });

  await createNotification({
    recipient: order.customer,
    recipientRole: 'customer',
    type: 'refund_update',
    title: `Refund Processed (${order.orderNumber})`,
    titleAm: `ተመላሽ ገንዘብ ተፈጽሟል (${order.orderNumber})`,
    message: `${payment.amount} ETB has been refunded for order ${order.orderNumber}. Ref: ${refundReference}.`,
    messageAm: `ለትዕዛዝ ${order.orderNumber} ${payment.amount} ብር ተመላሽ ተደርጓል።`,
    relatedOrder: order._id,
    sendSms: true,
  }).catch(() => {});

  return { payment, order };
};

module.exports = {
  initiateOrderPayment,
  verifyWithChapaApi,
  verifyChapaWebhookSignature,
  verifyWithTelebirrApi,
  verifyTelebirrWebhookSignature,
  confirmVerifiedPayment,
  failOrCancelPayment,
  refundOrderPayment,
};
