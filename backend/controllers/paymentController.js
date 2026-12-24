const { Order, Payment } = require('../models');
const {
  initiateOrderPayment,
  verifyWithChapaApi,
  verifyChapaWebhookSignature,
  verifyWithTelebirrApi,
  verifyTelebirrWebhookSignature,
  confirmVerifiedPayment,
  failOrCancelPayment,
  refundOrderPayment,
} = require('../services/paymentService');
const { emitRealtimeEvent } = require('../services/notificationService');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../utils/pagination');

/**
 * POST /api/v1/payments/initiate
 * Customer: Initiates payment for an 'Awaiting Payment' order.
 */
const initiatePayment = asyncHandler(async (req, res) => {
  const { orderId, provider = 'chapa', returnUrl } = req.body;

  const order = await Order.findById(orderId);
  if (!order) {
    throw new ApiError(404, 'Order not found.');
  }
  if (order.customer.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'You can only pay for your own orders.');
  }

  const result = await initiateOrderPayment({
    order,
    customer: req.user,
    provider,
    returnUrl,
  });

  res.status(201).json({
    success: true,
    message: result.isSandbox
      ? result.sandboxNote
      : 'Payment initialized. Redirect customer to checkoutUrl.',
    data: {
      payment: result.payment,
      checkoutUrl: result.payment.checkoutUrl,
      txRef: result.payment.txRef,
      isSandbox: result.isSandbox,
    },
  });
});

/**
 * GET /api/v1/payments/verify/:txRef
 * Verifies payment status against provider API (or returns confirmed status if webhook already ran).
 */
const verifyPayment = asyncHandler(async (req, res) => {
  const { txRef } = req.params;
  const payment = await Payment.findOne({ txRef });
  if (!payment) {
    throw new ApiError(404, 'Payment transaction not found.');
  }

  if (
    req.user.role === 'customer' &&
    payment.customer.toString() !== req.user._id.toString()
  ) {
    throw new ApiError(403, 'Not authorized to verify this transaction.');
  }

  if (payment.status === 'success') {
    const order = await Order.findById(payment.order).populate('items');
    return res.json({
      success: true,
      message: 'Payment already verified.',
      data: { payment, order, alreadyConfirmed: true },
    });
  }

  if (payment.provider === 'chapa') {
    const verified = await verifyWithChapaApi(txRef);
    const result = await confirmVerifiedPayment({
      txRef,
      providerReference: verified.providerReference,
      expectedAmount: verified.paidAmount,
      verifiedBy: 'verify_api',
      gatewayPayload: verified.payload,
    });
    return res.json({
      success: true,
      message: 'Payment verified and order confirmed.',
      data: result,
    });
  }

  if (payment.provider === 'telebirr') {
    const verified = await verifyWithTelebirrApi(txRef);
    const result = await confirmVerifiedPayment({
      txRef,
      providerReference: verified.providerReference,
      expectedAmount: verified.paidAmount,
      verifiedBy: 'verify_api',
      gatewayPayload: verified.payload,
    });
    return res.json({
      success: true,
      message: 'Telebirr payment verified and order confirmed.',
      data: result,
    });
  }

  if (payment.provider === 'mock_sandbox') {
    return res.status(202).json({
      success: false,
      message: 'Sandbox payment is pending completion.',
      data: { payment, isSandbox: true },
    });
  }

  return res.status(202).json({
    success: false,
    message: 'Payment is still pending gateway confirmation.',
    data: { payment },
  });
});

/**
 * POST /api/v1/payments/sandbox/complete
 * Development-only sandbox completion endpoint when gateway credentials are unconfigured.
 */
const completeSandboxPayment = asyncHandler(async (req, res) => {
  const sandboxAllowed =
    process.env.NODE_ENV !== 'production' || process.env.ALLOW_PAYMENT_SANDBOX === 'true';
  if (!sandboxAllowed) {
    throw new ApiError(403, 'Sandbox payment endpoint is disabled in production.');
  }

  const { txRef, outcome = 'success' } = req.body;
  const payment = await Payment.findOne({ txRef });
  if (!payment) {
    throw new ApiError(404, 'Payment record not found.');
  }
  if (payment.provider !== 'mock_sandbox') {
    throw new ApiError(400, 'Only sandbox payments can use this endpoint.');
  }
  if (
    req.user.role === 'customer' &&
    payment.customer.toString() !== req.user._id.toString()
  ) {
    throw new ApiError(403, 'Not authorized.');
  }

  if (outcome === 'success') {
    const result = await confirmVerifiedPayment({
      txRef,
      providerReference: `SANDBOX-${txRef}`,
      expectedAmount: payment.amount,
      verifiedBy: 'verify_api',
      gatewayPayload: { sandboxOutcome: 'success', verifiedAt: new Date().toISOString() },
    });
    return res.json({
      success: true,
      message: 'Sandbox payment verified and order confirmed.',
      data: result,
    });
  }

  const cancelled = await failOrCancelPayment({
    txRef,
    status: outcome === 'cancelled' ? 'cancelled' : 'failed',
    reason: `Sandbox payment ${outcome}`,
  });

  return res.json({
    success: true,
    message: `Sandbox payment marked as ${outcome} and reserved stock released.`,
    data: cancelled,
  });
});

/**
 * POST /api/v1/payments/webhook/chapa
 * Authenticated Chapa webhook handler.
 */
const chapaWebhook = asyncHandler(async (req, res) => {
  if (!verifyChapaWebhookSignature(req)) {
    throw new ApiError(401, 'Invalid Chapa webhook signature.');
  }

  const { tx_ref: txRef, status } = req.body;
  if (!txRef) {
    throw new ApiError(400, 'Missing tx_ref in webhook payload.');
  }

  if (status === 'success') {
    const verified = await verifyWithChapaApi(txRef);
    await confirmVerifiedPayment({
      txRef,
      providerReference: verified.providerReference,
      expectedAmount: verified.paidAmount,
      verifiedBy: 'webhook',
      gatewayPayload: verified.payload,
    });
  } else {
    await failOrCancelPayment({
      txRef,
      status: status === 'cancelled' ? 'cancelled' : 'failed',
      reason: `Chapa webhook status: ${status}`,
    });
  }

  res.status(200).json({ received: true });
});

/**
 * POST /api/v1/payments/webhook/telebirr
 * Telebirr callback handler.
 */
const telebirrWebhook = asyncHandler(async (req, res) => {
  if (!verifyTelebirrWebhookSignature(req)) {
    throw new ApiError(401, 'Invalid Telebirr webhook signature.');
  }

  const { outTradeNo, tradeStatus, transactionNo, totalAmount } = req.body;
  if (!outTradeNo) {
    throw new ApiError(400, 'Missing outTradeNo.');
  }

  if (tradeStatus === 'Completed' || tradeStatus === 'SUCCESS') {
    await confirmVerifiedPayment({
      txRef: outTradeNo,
      providerReference: transactionNo || outTradeNo,
      expectedAmount: totalAmount ? Number(totalAmount) : null,
      verifiedBy: 'webhook',
      gatewayPayload: req.body,
    });
  } else {
    await failOrCancelPayment({
      txRef: outTradeNo,
      status: 'failed',
      reason: `Telebirr status: ${tradeStatus}`,
    });
  }

  res.status(200).json({ code: 0, msg: 'success' });
});

/**
 * GET /api/v1/payments
 * Admin: Lists payment transactions with filters & pagination.
 */
const listPayments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { status, provider, search } = req.query;

  const filter = {};
  if (status && status !== 'all') filter.status = status;
  if (provider && provider !== 'all') filter.provider = provider;
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ txRef: regex }, { receiptNumber: regex }, { providerReference: regex }];
  }

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('customer', 'fullName email phone')
      .populate('order', 'orderNumber status totalQuantityKg pricingSnapshot')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Payment.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: payments,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

/**
 * GET /api/v1/payments/order/:orderId/receipt
 * Customer/Admin: Returns verified payment receipt for an order.
 */
const getOrderReceipt = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.orderId)
    .populate('customer', 'fullName email phone')
    .populate('items');
  if (!order) throw new ApiError(404, 'Order not found.');

  if (
    req.user.role === 'customer' &&
    order.customer._id.toString() !== req.user._id.toString()
  ) {
    throw new ApiError(403, 'Not authorized to view this receipt.');
  }

  const payment = await Payment.findOne({ order: order._id, status: { $in: ['success', 'refunded'] } });
  if (!payment) {
    throw new ApiError(404, 'No verified payment receipt found for this order.');
  }

  res.json({
    success: true,
    data: {
      receiptNumber: payment.receiptNumber,
      payment,
      order,
    },
  });
});

/**
 * POST /api/v1/payments/order/:orderId/refund
 * Admin: Issues an eligible refund and restores order stock.
 */
const refundPayment = asyncHandler(async (req, res) => {
  const result = await refundOrderPayment({
    orderId: req.params.orderId,
    adminUserId: req.user._id,
    reason: req.body.reason || 'Admin approved refund',
  });

  res.json({
    success: true,
    message: 'Refund processed and inventory restored.',
    data: result,
  });
});

/**
 * DELETE /api/v1/payments/:id
 * Admin: Deletes a single payment transaction from the database.
 */
const deletePayment = asyncHandler(async (req, res) => {
  const deleted = await Payment.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new ApiError(404, 'Payment record not found.');
  }
  emitRealtimeEvent('payment:updated', { paymentId: deleted._id, deleted: true }, { roles: ['admin'] });
  res.json({
    success: true,
    message: 'Payment record deleted.',
  });
});

/**
 * DELETE /api/v1/payments/clear-all
 * Admin: Deletes ALL payment records from the database.
 */
const clearAllPayments = asyncHandler(async (_req, res) => {
  const result = await Payment.deleteMany({});
  emitRealtimeEvent('payment:updated', { clearedAll: true }, { roles: ['admin'] });
  res.json({
    success: true,
    message: 'All payment records cleared from database.',
    data: { deletedCount: result.deletedCount || 0 },
  });
});

module.exports = {
  initiatePayment,
  verifyPayment,
  completeSandboxPayment,
  chapaWebhook,
  telebirrWebhook,
  listPayments,
  getOrderReceipt,
  refundPayment,
  deletePayment,
  clearAllPayments,
};
