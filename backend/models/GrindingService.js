const mongoose = require('mongoose');

const FINENESS_LEVELS = ['extra_fine', 'fine', 'medium', 'coarse', 'custom'];

/**
 * GrindingService schema representing admin-configurable milling services and per-KG rates,
 * optionally scoped to a specific Product or globally available when product is null.
 */
const grindingServiceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Grinding service name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    nameAm: {
      type: String,
      trim: true,
      default: '',
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
      index: true,
    },
    finenessLevel: {
      type: String,
      enum: FINENESS_LEVELS,
      default: 'fine',
    },
    pricePerKg: {
      type: Number,
      required: [true, 'Grinding price per KG is required'],
      min: [0, 'Price per KG cannot be negative'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    descriptionAm: {
      type: String,
      trim: true,
      default: '',
    },
    estimatedMinutesPer10Kg: {
      type: Number,
      default: 15,
      min: [1, 'Estimated duration must be at least 1 minute'],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

grindingServiceSchema.index({ product: 1, isActive: 1 });

module.exports = mongoose.model('GrindingService', grindingServiceSchema);
module.exports.FINENESS_LEVELS = FINENESS_LEVELS;
