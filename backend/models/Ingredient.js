const mongoose = require('mongoose');

const INGREDIENT_CATEGORIES = ['legume', 'grain', 'spice', 'seed', 'other'];

/**
 * Ingredient / grain schema tracking per-KG pricing, physical stock, reserved checkout stock,
 * and low-stock thresholds in KG.
 */
const ingredientSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Ingredient name is required'],
      unique: true,
      trim: true,
      maxlength: [100, 'Ingredient name cannot exceed 100 characters'],
    },
    nameAm: {
      type: String,
      trim: true,
      default: '',
      maxlength: [100, 'Amharic name cannot exceed 100 characters'],
    },
    sku: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },
    category: {
      type: String,
      enum: INGREDIENT_CATEGORIES,
      default: 'grain',
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    descriptionAm: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Amharic description cannot exceed 500 characters'],
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    origin: {
      type: String,
      trim: true,
      default: '',
    },
    pricePerKg: {
      type: Number,
      required: [true, 'Price per KG is required'],
      min: [0, 'Price per KG cannot be negative'],
    },
    grindingPricePerKg: {
      type: Number,
      min: [0, 'Grinding price per KG cannot be negative'],
      default: 10,
    },
    stockKg: {
      type: Number,
      required: [true, 'Stock quantity in KG is required'],
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    reservedKg: {
      type: Number,
      required: true,
      min: [0, 'Reserved stock cannot be negative'],
      default: 0,
      validate: {
        validator(val) {
          return val <= this.stockKg;
        },
        message: 'Reserved stock cannot exceed total physical stock',
      },
    },
    minStockLevelKg: {
      type: Number,
      required: true,
      min: [0, 'Minimum stock level cannot be negative'],
      default: 20,
    },
    isAvailable: {
      type: Boolean,
      default: true,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

ingredientSchema.virtual('availableKg').get(function getAvailableKg() {
  return Math.max(0, Number((this.stockKg - this.reservedKg).toFixed(3)));
});

ingredientSchema.virtual('isLowStock').get(function getIsLowStock() {
  return this.availableKg <= this.minStockLevelKg;
});

ingredientSchema.index({ isActive: 1, isAvailable: 1 });
ingredientSchema.index({ stockKg: 1, minStockLevelKg: 1 });
ingredientSchema.index({ name: 'text', nameAm: 'text', origin: 'text' });

module.exports = mongoose.model('Ingredient', ingredientSchema);
module.exports.INGREDIENT_CATEGORIES = INGREDIENT_CATEGORIES;
