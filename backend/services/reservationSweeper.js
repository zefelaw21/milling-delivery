const { Order, OrderItem, Payment } = require('../models');
const { releaseReservedStockForOrder } = require('./inventoryService');
const { emitRealtimeEvent } = require('./notificationService');

/**
 * Releases reserved stock for orders whose checkout payment reservation expired
 * without verification, marking them Cancelled so inventory is never stuck.
 */
const sweepExpiredReservations = async () => {
  const now = new Date();
  const expiredOrders = await Order.find({
    status: 'Awaiting Payment',
    paymentStatus: 'pending',
    inventoryState: 'reserved',
    reservationExpiresAt: { $lte: now },
  }).limit(50);

  for (const order of expiredOrders) {
    try {
      const items = await OrderItem.find({ order: order._id });
      await releaseReservedStockForOrder({
        items: items.map((it) => ({
          ingredientId: it.ingredient,
          quantityKg: it.quantityKg,
        })),
        orderId: order._id,
        reason: 'Checkout reservation expired',
      });

      order.inventoryState = 'released';
      order.paymentStatus = 'cancelled';
      order.status = 'Cancelled';
      order.cancelledAt = now;
      order.cancellationReason = 'Payment window expired';
      order.statusHistory.push({
        status: 'Cancelled',
        role: 'system',
        note: 'Checkout reservation expired automatically',
        timestamp: now,
      });
      await order.save();

      await Payment.updateMany(
        { order: order._id, status: { $in: ['initiated', 'pending'] } },
        { status: 'cancelled', failureReason: 'Payment reservation expired' }
      );

      emitRealtimeEvent(
        'order:updated',
        { orderId: order._id, orderNumber: order.orderNumber, status: order.status },
        { roles: ['admin'], userIds: [order.customer], orderId: order._id }
      );
      emitRealtimeEvent('payment:updated', { orderId: order._id, status: 'cancelled' }, { roles: ['admin'] });
      emitRealtimeEvent('inventory:updated', { orderId: order._id }, { roles: ['admin'] });
    } catch (err) {
      console.error(`Reservation sweep error for order ${order.orderNumber}:`, err.message);
    }
  }
};

module.exports = {
  sweepExpiredReservations,
};
