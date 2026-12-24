const mongoose = require('mongoose');

const DELIVERY_STATUSES = ['Assigned for Delivery', 'Out for Delivery', 'Delivered', 'Cancelled'];

/**
 * Delivery schema linking an Order to assigned Delivery Personnel with GPS coordinates,
 * road distance, route polyline, and dispatch/completion timestamps.
 */
const deliverySchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: [true, 'Order reference is required'],
      unique: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer reference is required'],
      index: true,
    },
    deliveryPerson: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Delivery person reference is required'],
      index: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Assigning admin reference is required'],
    },
    status: {
      type: String,
      enum: DELIVERY_STATUSES,
      default: 'Assigned for Delivery',
      index: true,
    },
    pickupLocation: {
      name: { type: String, trim: true, default: 'Alem Smart Flour Mill' },
      latitude: { type: Number, required: true, min: -90, max: 90 },
      longitude: { type: Number, required: true, min: -180, max: 180 },
    },
    dropoffLocation: {
      addressText: { type: String, required: true, trim: true },
      additionalDetails: { type: String, trim: true, default: '' },
      contactPhone: { type: String, required: true, trim: true },
      latitude: { type: Number, required: true, min: -90, max: 90 },
      longitude: { type: Number, required: true, min: -180, max: 180 },
    },
    distanceKm: {
      type: Number,
      required: true,
      min: [0, 'Distance cannot be negative'],
    },
    estimatedDurationMinutes: {
      type: Number,
      min: 0,
      default: 0,
    },
    routePolyline: {
      type: String,
      default: '',
    },
    currentDriverLocation: {
      latitude: { type: Number, min: -90, max: 90, default: null },
      longitude: { type: Number, min: -180, max: 180, default: null },
      updatedAt: { type: Date, default: null },
    },
    assignedAt: {
      type: Date,
      default: Date.now,
    },
    dispatchedAt: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    deliveryNotes: {
      type: String,
      trim: true,
      default: '',
    },
    recipientConfirmationName: {
      type: String,
      trim: true,
      default: '',
    },
    verificationCode: {
      type: String,
      select: false,
      default: null,
    },
    verificationCodeGeneratedAt: {
      type: Date,
      default: null,
    },
    verificationAttempts: {
      type: Number,
      default: 0,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    hiddenForDriver: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

deliverySchema.index({ deliveryPerson: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Delivery', deliverySchema);
module.exports.DELIVERY_STATUSES = DELIVERY_STATUSES;
