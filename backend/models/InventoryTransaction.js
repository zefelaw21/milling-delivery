const mongoose = require('mongoose');

const INVENTORY_TRANSACTION_TYPES = [
  'restock',
  'adjustment',
  'reserve',
  'deduct',
  'release',
  'restore',
];

/**
 * InventoryTransaction schema providing an immutable audit log of every stock
 * movement (restocks, checkout reservations, payment deductions, expiries, refunds).
 */
const inventoryTransactionSchema = new mongoose.Schema(
  {
    ingredient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ingredient',
      required: [true, 'Ingredient reference is required'],
      index: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
      index: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    type: {
      type: String,
      enum: INVENTORY_TRANSACTION_TYPES,
      required: [true, 'Transaction type is required'],
      index: true,
    },
    quantityKg: {
      type: Number,
      required: [true, 'Quantity in KG is required'],
    },
    stockBeforeKg: {
      type: Number,
      required: true,
      min: 0,
    },
    stockAfterKg: {
      type: Number,
      required: true,
      min: 0,
    },
    reservedBeforeKg: {
      type: Number,
      required: true,
      min: 0,
    },
    reservedAfterKg: {
      type: Number,
      required: true,
      min: 0,
    },
    reason: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

inventoryTransactionSchema.index({ ingredient: 1, createdAt: -1 });
inventoryTransactionSchema.index({ order: 1, type: 1 });

module.exports = mongoose.model('InventoryTransaction', inventoryTransactionSchema);
module.exports.INVENTORY_TRANSACTION_TYPES = INVENTORY_TRANSACTION_TYPES;
