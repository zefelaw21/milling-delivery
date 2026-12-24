const mongoose = require('mongoose');

const NOTIFICATION_TYPES = [
  'payment_success',
  'order_confirmed',
  'preparation_started',
  'grinding_completed',
  'delivery_assigned',
  'out_for_delivery',
  'delivered',
  'order_cancelled',
  'order_appeal',
  'order_placed',
  'refund_update',
  'low_stock_alert',
  'system',
];

/**
 * Notification schema supporting bilingual in-app real-time notifications and optional SMS status.
 */
const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Recipient reference is required'],
      index: true,
    },
    recipientRole: {
      type: String,
      enum: ['customer', 'admin', 'delivery'],
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Notification title is required'],
      trim: true,
    },
    titleAm: {
      type: String,
      trim: true,
      default: '',
    },
    message: {
      type: String,
      required: [true, 'Notification message is required'],
      trim: true,
    },
    messageAm: {
      type: String,
      trim: true,
      default: '',
    },
    relatedOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    relatedIngredient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ingredient',
      default: null,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    channels: {
      inApp: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
    },
    smsStatus: {
      type: String,
      enum: ['not_applicable', 'pending', 'sent', 'failed'],
      default: 'not_applicable',
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
module.exports.NOTIFICATION_TYPES = NOTIFICATION_TYPES;
