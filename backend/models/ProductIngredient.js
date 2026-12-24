const mongoose = require('mongoose');

/**
 * ProductIngredient schema defining dynamic admin-configured compatibility and mixing rules
 * between a final Product and an Ingredient.
 */
const productIngredientSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required'],
      index: true,
    },
    ingredient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ingredient',
      required: [true, 'Ingredient reference is required'],
      index: true,
    },
    isAllowed: {
      type: Boolean,
      default: true,
      index: true,
    },
    isMixable: {
      type: Boolean,
      default: true,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    minQuantityKg: {
      type: Number,
      default: 0.5,
      min: [0.1, 'Minimum quantity per ingredient must be at least 0.1 KG'],
    },
    maxQuantityKg: {
      type: Number,
      default: 200,
      min: [0.1, 'Maximum quantity per ingredient must be at least 0.1 KG'],
    },
    recommendedRatioPercent: {
      type: Number,
      min: [0, 'Ratio cannot be negative'],
      max: [100, 'Ratio cannot exceed 100%'],
      default: null,
    },
    preparationNotes: {
      type: String,
      trim: true,
      default: '',
    },
    preparationNotesAm: {
      type: String,
      trim: true,
      default: '',
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

productIngredientSchema.index({ product: 1, ingredient: 1 }, { unique: true });
productIngredientSchema.index({ product: 1, isAllowed: 1, displayOrder: 1 });

productIngredientSchema.pre('validate', function validateQuantityBounds(next) {
  if (this.maxQuantityKg < this.minQuantityKg) {
    this.invalidate('maxQuantityKg', 'maxQuantityKg must be >= minQuantityKg');
  }
  next();
});

module.exports = mongoose.model('ProductIngredient', productIngredientSchema);
