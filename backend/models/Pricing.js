const mongoose = require('mongoose');

const deliveryRuleSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, required: true },
    minKm: { type: Number, min: 0, required: true },
    maxKm: { type: Number, min: 0, required: true },
    ratePerKm: { type: Number, min: 0, required: true },
    flatFee: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

/**
 * Pricing schema storing global configurable grinding rates, delivery charges per KM,
 * tiered delivery rules, checkout reservation timeout, and mill GPS origin coordinates.
 */
const pricingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      default: 'DEFAULT_PRICING',
    },
    defaultGrindingPricePerKg: {
      type: Number,
      required: true,
      min: [0, 'Default grinding price cannot be negative'],
      default: 5,
    },
    deliveryPricePerKm: {
      type: Number,
      required: true,
      min: [0, 'Delivery price per KM cannot be negative'],
      default: 10,
    },
    baseDeliveryFee: {
      type: Number,
      min: [0, 'Base delivery fee cannot be negative'],
      default: 0,
    },
    minimumDeliveryFee: {
      type: Number,
      min: [0, 'Minimum delivery fee cannot be negative'],
      default: 30,
    },
    maxDeliveryDistanceKm: {
      type: Number,
      min: [1, 'Maximum delivery distance must be at least 1 KM'],
      default: 50,
    },
    deliveryRules: {
      type: [deliveryRuleSchema],
      default: [],
    },
    reservationExpiryMinutes: {
      type: Number,
      min: [5, 'Reservation expiry must be at least 5 minutes'],
      max: [120, 'Reservation expiry cannot exceed 120 minutes'],
      default: 20,
    },
    currency: {
      type: String,
      default: 'ETB',
      uppercase: true,
      trim: true,
    },
    millLocation: {
      name: { type: String, trim: true, default: 'Alem Smart Flour Mill' },
      address: { type: String, trim: true, default: 'Addis Ababa, Ethiopia' },
      latitude: { type: Number, min: -90, max: 90, default: 9.032 },
      longitude: { type: Number, min: -180, max: 180, default: 38.7469 },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Pricing', pricingSchema);
