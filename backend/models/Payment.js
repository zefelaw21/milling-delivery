const mongoose = require('mongoose');

const PAYMENT_PROVIDERS = ['chapa', 'telebirr', 'mock_sandbox'];
const TRANSACTION_STATUSES = ['initiated', 'pending', 'success', 'failed', 'cancelled', 'refunded'];
const REFUND_STATUSES = ['none', 'requested', 'refunded', 'failed'];

/**
 * Payment schema recording gateway initiation, server-verified transaction references,
 * idempotency keys (txRef), receipts, and refund lifecycle.
 */
const paymentSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: [true, 'Order reference is required'],
      index: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer reference is required'],
      index: true,
    },
    provider: {
      type: String,
      enum: PAYMENT_PROVIDERS,
      required: [true, 'Payment provider is required'],
    },
    txRef: {
      type: String,
      required: [true, 'Transaction reference (txRef) is required'],
      unique: true,
      trim: true,
    },
    providerReference: {
      type: String,
      trim: true,
      sparse: true,
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0, 'Payment amount cannot be negative'],
    },
    currency: {
      type: String,
      default: 'ETB',
      uppercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: TRANSACTION_STATUSES,
      default: 'initiated',
      index: true,
    },
    checkoutUrl: {
      type: String,
      trim: true,
      default: '',
    },
    receiptNumber: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    verifiedBy: {
      type: String,
      enum: ['webhook', 'verify_api', 'admin', null],
      default: null,
    },
    refund: {
      status: { type: String, enum: REFUND_STATUSES, default: 'none' },
      amount: { type: Number, min: 0, default: 0 },
      reason: { type: String, trim: true, default: '' },
      refundedAt: { type: Date, default: null },
      refundReference: { type: String, trim: true, default: '' },
      processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    },
    gatewayPayload: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    failureReason: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

paymentSchema.index({ order: 1, status: 1 });
paymentSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
module.exports.PAYMENT_PROVIDERS = PAYMENT_PROVIDERS;
module.exports.TRANSACTION_STATUSES = TRANSACTION_STATUSES;
module.exports.REFUND_STATUSES = REFUND_STATUSES;
