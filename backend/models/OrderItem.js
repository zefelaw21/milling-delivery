const mongoose = require('mongoose');

/**
 * OrderItem schema capturing each mixed ingredient in an order with a frozen price snapshot.
 */
const orderItemSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: [true, 'Order reference is required'],
      index: true,
    },
    ingredient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ingredient',
      required: [true, 'Ingredient reference is required'],
      index: true,
    },
    ingredientSnapshot: {
      name: { type: String, required: true, trim: true },
      nameAm: { type: String, trim: true, default: '' },
      sku: { type: String, trim: true, default: '' },
      imageUrl: { type: String, trim: true, default: '' },
      pricePerKg: { type: Number, required: true, min: 0 },
      grindingPricePerKg: { type: Number, min: 0, default: 0 },
    },
    quantityKg: {
      type: Number,
      required: [true, 'Quantity in KG is required'],
      min: [0.1, 'Quantity must be at least 0.1 KG'],
    },
    subtotal: {
      type: Number,
      required: [true, 'Subtotal is required'],
      min: [0, 'Subtotal cannot be negative'],
    },
    grindingSubtotal: {
      type: Number,
      min: [0, 'Grinding subtotal cannot be negative'],
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

orderItemSchema.index({ order: 1, ingredient: 1 });

orderItemSchema.pre('validate', function computeSubtotal(next) {
  if (
    this.quantityKg != null &&
    this.ingredientSnapshot &&
    this.ingredientSnapshot.pricePerKg != null
  ) {
    this.subtotal = Number((this.quantityKg * this.ingredientSnapshot.pricePerKg).toFixed(2));
    this.grindingSubtotal = Number(
      (this.quantityKg * (this.ingredientSnapshot.grindingPricePerKg || 0)).toFixed(2)
    );
  }
  next();
});

module.exports = mongoose.model('OrderItem', orderItemSchema);
