const mongoose = require('mongoose');

const ORDER_STATUSES = [
  'Awaiting Payment',
  'Payment Successful',
  'Order Confirmed',
  'Preparing Ingredients',
  'Grinding in Progress',
  'Grinding Completed',
  'Assigned for Delivery',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'cancelled', 'refunded'];
const INVENTORY_STATES = ['none', 'reserved', 'deducted', 'released', 'restored'];

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ORDER_STATUSES,
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    role: {
      type: String,
      enum: ['customer', 'admin', 'delivery', 'system'],
      default: 'system',
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

/**
 * Order schema storing customer custom-mill orders, immutable price & product snapshots,
 * Google Maps delivery address + road distance, payment-first gate status, and 10-stage workflow.
 */
const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: [true, 'Order number is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer reference is required'],
      index: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required'],
      index: true,
    },
    productSnapshot: {
      name: { type: String, required: true, trim: true },
      nameAm: { type: String, trim: true, default: '' },
      category: { type: String, trim: true, default: '' },
      imageUrl: { type: String, trim: true, default: '' },
    },
    grindingService: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GrindingService',
      default: null,
    },
    grindingSnapshot: {
      name: { type: String, trim: true, default: 'Standard Milling' },
      nameAm: { type: String, trim: true, default: '' },
      finenessLevel: { type: String, trim: true, default: 'fine' },
      pricePerKg: { type: Number, required: true, min: 0 },
    },
    preparationPreferences: {
      type: [
        {
          code: { type: String, required: true, trim: true },
          label: { type: String, required: true, trim: true },
          labelAm: { type: String, trim: true, default: '' },
          extraFeePerKg: { type: Number, min: 0, default: 0 },
        },
      ],
      default: [],
    },
    customerNotes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    items: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'OrderItem',
      },
    ],
    totalQuantityKg: {
      type: Number,
      required: [true, 'Total quantity in KG is required'],
      min: [0.1, 'Total quantity must be at least 0.1 KG'],
    },
    pricingSnapshot: {
      ingredientCost: { type: Number, required: true, min: 0 },
      grindingPricePerKg: { type: Number, required: true, min: 0 },
      grindingCost: { type: Number, required: true, min: 0 },
      preparationCost: { type: Number, min: 0, default: 0 },
      deliveryPricePerKm: { type: Number, required: true, min: 0 },
      distanceKm: { type: Number, required: true, min: 0 },
      deliveryCost: { type: Number, required: true, min: 0 },
      totalAmount: { type: Number, required: true, min: 0 },
      currency: { type: String, default: 'ETB', uppercase: true },
    },
    deliveryAddress: {
      contactPhone: { type: String, required: [true, 'Contact phone is required'], trim: true },
      addressText: { type: String, required: [true, 'Delivery address is required'], trim: true },
      additionalDetails: { type: String, trim: true, default: '' },
      latitude: { type: Number, required: true, min: -90, max: 90 },
      longitude: { type: Number, required: true, min: -180, max: 180 },
      distanceKm: { type: Number, required: true, min: 0 },
      routePolyline: { type: String, default: '' },
      estimatedDurationMinutes: { type: Number, min: 0, default: 0 },
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'Awaiting Payment',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'pending',
      index: true,
    },
    inventoryState: {
      type: String,
      enum: INVENTORY_STATES,
      default: 'none',
    },
    reservationExpiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    assignedDeliveryPerson: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    confirmedAt: { type: Date, default: null },
    grindingCompletedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancellationReason: { type: String, trim: true, default: '' },
    previousStatus: { type: String, trim: true, default: '' },
    customerAppealMessage: { type: String, trim: true, maxlength: 1000, default: '' },
    customerAppealAt: { type: Date, default: null },
    hiddenForCustomer: { type: Boolean, default: false, index: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ assignedDeliveryPerson: 1, status: 1 });

orderSchema.pre('validate', function generateOrderNumber(next) {
  if (!this.orderNumber) {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randPart = Math.random().toString(36).substring(2, 7).toUpperCase();
    this.orderNumber = `MILL-${datePart}-${randPart}`;
  }
  next();
});

module.exports = mongoose.model('Order', orderSchema);
module.exports.ORDER_STATUSES = ORDER_STATUSES;
module.exports.PAYMENT_STATUSES = PAYMENT_STATUSES;
module.exports.INVENTORY_STATES = INVENTORY_STATES;
