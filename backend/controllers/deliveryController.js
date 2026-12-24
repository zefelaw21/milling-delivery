const crypto = require('crypto');
const { Order, Delivery, User } = require('../models');
const { getActivePricing } = require('../services/pricingService');
const { createNotification, getSocketServer, emitRealtimeEvent } = require('../services/notificationService');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../utils/pagination');

/**
 * POST /api/v1/deliveries/assign
 * Admin: Assigns a paid order to a delivery personnel user.
 */
const assignDelivery = asyncHandler(async (req, res) => {
  const { orderId, deliveryPersonId } = req.body;

  const [order, driver] = await Promise.all([
    Order.findById(orderId),
    User.findOne({ _id: deliveryPersonId, role: 'delivery', isActive: true }),
  ]);

  if (!order) throw new ApiError(404, 'Order not found.');
  if (!driver) throw new ApiError(404, 'Active delivery personnel not found.');
  if (order.paymentStatus !== 'paid') {
    throw new ApiError(400, 'Cannot assign delivery for an unpaid order.');
  }
  if (order.status === 'Cancelled' || order.status === 'Delivered') {
    throw new ApiError(400, `Cannot assign delivery when order status is ${order.status}.`);
  }

  const pricing = await getActivePricing();
  const pickupLocation = {
    name: pricing.millLocation?.name || 'Alem Smart Flour Mill',
    latitude: pricing.millLocation?.latitude || 9.032,
    longitude: pricing.millLocation?.longitude || 38.7469,
  };

  const delivery = await Delivery.findOneAndUpdate(
    { order: order._id },
    {
      order: order._id,
      customer: order.customer,
      deliveryPerson: driver._id,
      assignedBy: req.user._id,
      status: 'Assigned for Delivery',
      pickupLocation,
      dropoffLocation: {
        addressText: order.deliveryAddress.addressText,
        additionalDetails: order.deliveryAddress.additionalDetails || '',
        contactPhone: order.deliveryAddress.contactPhone,
        latitude: order.deliveryAddress.latitude,
        longitude: order.deliveryAddress.longitude,
      },
      distanceKm: order.deliveryAddress.distanceKm,
      estimatedDurationMinutes: order.deliveryAddress.estimatedDurationMinutes || 0,
      routePolyline: order.deliveryAddress.routePolyline || '',
      assignedAt: new Date(),
    },
    { upsert: true, new: true, runValidators: true }
  );

  order.assignedDeliveryPerson = driver._id;
  order.status = 'Assigned for Delivery';
  order.statusHistory.push({
    status: 'Assigned for Delivery',
    changedBy: req.user._id,
    role: 'admin',
    note: `Assigned to ${driver.fullName} (${driver.phone})`,
    timestamp: new Date(),
  });
  await order.save();

  const assignPayload = {
    deliveryId: delivery._id,
    orderId: order._id,
    orderNumber: order.orderNumber,
    status: order.status,
  };
  emitRealtimeEvent('order:status_updated', assignPayload, {
    roles: ['admin'],
    orderId: order._id,
    userIds: [order.customer, driver._id],
  });
  emitRealtimeEvent('order:updated', assignPayload, {
    roles: ['admin'],
    orderId: order._id,
    userIds: [order.customer, driver._id],
  });
  emitRealtimeEvent('delivery:assigned', assignPayload, {
    roles: ['admin'],
    userIds: [driver._id],
  });
  emitRealtimeEvent('delivery:updated', assignPayload, {
    roles: ['admin'],
    userIds: [driver._id],
  });

  await Promise.all([
    createNotification({
      recipient: order.customer,
      recipientRole: 'customer',
      type: 'delivery_assigned',
      title: `Delivery Assigned (${order.orderNumber})`,
      titleAm: `አድራሽ ተመድቧል (${order.orderNumber})`,
      message: `${driver.fullName} (${driver.phone}) has been assigned to deliver your order.`,
      messageAm: `${driver.fullName} (${driver.phone}) ትዕዛዝዎን ለማድረስ ተመድበዋል።`,
      relatedOrder: order._id,
    }),
    createNotification({
      recipient: driver._id,
      recipientRole: 'delivery',
      type: 'delivery_assigned',
      title: `New Delivery Task: ${order.orderNumber}`,
      titleAm: `አዲስ የማድረስ ስራ: ${order.orderNumber}`,
      message: `Deliver ${order.totalQuantityKg} KG to ${order.deliveryAddress.addressText} (${order.deliveryAddress.distanceKm} KM).`,
      messageAm: `${order.totalQuantityKg} ኪ.ግ ወደ ${order.deliveryAddress.addressText} (${order.deliveryAddress.distanceKm} ኪ.ሜ) ያድርሱ።`,
      relatedOrder: order._id,
    }),
  ]).catch(() => {});

  res.status(201).json({
    success: true,
    message: 'Delivery personnel assigned successfully',
    data: { delivery, order },
  });
});

/**
 * GET /api/v1/deliveries/my-assigned
 * Delivery Personnel: Lists assigned deliveries (active or completed history).
 */
const getMyAssignedDeliveries = asyncHandler(async (req, res) => {
  const { scope = 'all' } = req.query;
  const filter = { deliveryPerson: req.user._id, hiddenForDriver: { $ne: true } };

  if (scope === 'active') {
    filter.status = { $in: ['Assigned for Delivery', 'Out for Delivery'] };
  } else if (scope === 'history') {
    filter.status = { $in: ['Delivered', 'Cancelled'] };
  }

  const deliveries = await Delivery.find(filter)
    .populate('customer', 'fullName phone email')
    .populate({
      path: 'order',
      select: 'orderNumber productSnapshot totalQuantityKg pricingSnapshot status customerNotes items',
      populate: { path: 'items', select: 'ingredientSnapshot quantityKg subtotal' },
    })
    .sort({ updatedAt: -1 });

  res.json({
    success: true,
    data: deliveries,
  });
});

/**
 * GET /api/v1/deliveries
 * Admin: Lists all deliveries with pagination and status filtering.
 */
const listAllDeliveries = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { status } = req.query;
  const filter = {};
  if (status && status !== 'all') filter.status = status;

  const [deliveries, total] = await Promise.all([
    Delivery.find(filter)
      .populate('customer', 'fullName phone')
      .populate('deliveryPerson', 'fullName phone deliveryProfile')
      .populate('order', 'orderNumber productSnapshot totalQuantityKg status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Delivery.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: deliveries,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

/**
 * POST /api/v1/deliveries/:id/request-completion-code
 * Delivery Personnel: Generates a 6-digit handover OTP code sent to the customer
 * when the driver clicks "Mark as Delivered". The driver must enter this code to complete delivery.
 */
const requestCompletionCode = asyncHandler(async (req, res) => {
  const delivery = await Delivery.findById(req.params.id);
  if (!delivery) throw new ApiError(404, 'Delivery record not found.');

  if (
    req.user.role === 'delivery' &&
    delivery.deliveryPerson.toString() !== req.user._id.toString()
  ) {
    throw new ApiError(403, 'You can only request a completion code for deliveries assigned to you.');
  }

  if (delivery.status !== 'Out for Delivery') {
    throw new ApiError(
      400,
      'Delivery must be "Out for Delivery" before requesting customer confirmation.'
    );
  }

  const order = await Order.findById(delivery.order);
  if (!order) throw new ApiError(404, 'Associated order not found.');

  const code = String(crypto.randomInt(100000, 1000000));
  delivery.verificationCode = code;
  delivery.verificationCodeGeneratedAt = new Date();
  delivery.verificationAttempts = 0;
  await delivery.save();

  const codePayload = {
    orderId: order._id,
    orderNumber: order.orderNumber,
    code,
  };
  emitRealtimeEvent('delivery:code_generated', codePayload, {
    roles: ['admin'],
    orderId: order._id,
    userIds: [order.customer, delivery.deliveryPerson],
  });

  await createNotification({
    recipient: order.customer,
    recipientRole: 'customer',
    type: 'out_for_delivery',
    title: `Delivery Handover Code: ${code} (${order.orderNumber})`,
    titleAm: `የማስረከቢያ ሚስጥር ቁጥር: ${code} (${order.orderNumber})`,
    message: `Your courier has arrived. Share verification code ${code} ONLY after receiving your flour order.`,
    messageAm: `አድራሹ ደርሷል። ዱቄትዎን ከተረከቡ በኋላ ብቻ ይህን ቁጥር ${code} ለአድራሹ ይስጡ።`,
    relatedOrder: order._id,
    sendSms: true,
  }).catch(() => {});

  res.json({
    success: true,
    message:
      'Verification code sent to the customer. Ask the customer for the 6-digit code to complete delivery.',
    data: {
      deliveryId: delivery._id,
      codeSentAt: delivery.verificationCodeGeneratedAt,
    },
  });
});

/**
 * PATCH /api/v1/deliveries/:id/status
 * Delivery Personnel (own deliveries) or Admin: Updates delivery status to 'Out for Delivery' or 'Delivered'.
 * Completing delivery ('Delivered') requires the 6-digit customer verification code.
 */
const updateDeliveryStatus = asyncHandler(async (req, res) => {
  const {
    status,
    deliveryNotes = '',
    recipientConfirmationName = '',
    verificationCode = '',
  } = req.body;
  if (!['Out for Delivery', 'Delivered'].includes(status)) {
    throw new ApiError(400, 'Delivery status must be "Out for Delivery" or "Delivered".');
  }

  const delivery = await Delivery.findById(req.params.id).select('+verificationCode');
  if (!delivery) throw new ApiError(404, 'Delivery record not found.');

  if (
    req.user.role === 'delivery' &&
    delivery.deliveryPerson.toString() !== req.user._id.toString()
  ) {
    throw new ApiError(403, 'You can only update deliveries assigned to you.');
  }

  const order = await Order.findById(delivery.order);
  if (!order) throw new ApiError(404, 'Associated order not found.');

  const now = new Date();

  if (status === 'Delivered') {
    if (!delivery.verificationCode) {
      throw new ApiError(
        400,
        'Click "Mark as Delivered" to generate and send a 6-digit verification code to the customer first.'
      );
    }
    if (delivery.verificationAttempts >= 5) {
      throw new ApiError(
        429,
        'Too many invalid code attempts. Please generate a new verification code for the customer.'
      );
    }
    const submitted = String(verificationCode || '').trim();
    if (!submitted || submitted !== delivery.verificationCode) {
      delivery.verificationAttempts = (delivery.verificationAttempts || 0) + 1;
      await delivery.save();
      throw new ApiError(
        400,
        'Invalid delivery verification code. You cannot complete delivery without the customer’s 6-digit code.'
      );
    }
    delivery.verifiedAt = now;
    delivery.verificationCode = null;
  }

  delivery.status = status;
  if (deliveryNotes) delivery.deliveryNotes = deliveryNotes;
  if (recipientConfirmationName) delivery.recipientConfirmationName = recipientConfirmationName;
  if (status === 'Out for Delivery' && !delivery.dispatchedAt) {
    delivery.dispatchedAt = now;
  }
  if (status === 'Delivered') {
    delivery.deliveredAt = now;
    order.deliveredAt = now;
  }
  await delivery.save();

  order.status = status;
  order.statusHistory.push({
    status,
    changedBy: req.user._id,
    role: req.user.role,
    note:
      status === 'Delivered'
        ? `Customer handover code verified${recipientConfirmationName ? ` (${recipientConfirmationName})` : ''}`
        : deliveryNotes || `Delivery status updated to ${status}`,
    timestamp: now,
  });
  await order.save();

  const statusPayload = {
    orderId: order._id,
    orderNumber: order.orderNumber,
    status: order.status,
    deliveryId: delivery._id,
  };
  emitRealtimeEvent('order:status_updated', statusPayload, {
    roles: ['admin'],
    orderId: order._id,
    userIds: [order.customer, delivery.deliveryPerson],
  });
  emitRealtimeEvent('order:updated', statusPayload, {
    roles: ['admin'],
    orderId: order._id,
    userIds: [order.customer, delivery.deliveryPerson],
  });
  emitRealtimeEvent('delivery:updated', statusPayload, {
    roles: ['admin'],
    userIds: [delivery.deliveryPerson],
  });

  const isDelivered = status === 'Delivered';
  await createNotification({
    recipient: order.customer,
    recipientRole: 'customer',
    type: isDelivered ? 'delivered' : 'out_for_delivery',
    title: isDelivered
      ? `Order Delivered (${order.orderNumber})`
      : `Out for Delivery (${order.orderNumber})`,
    titleAm: isDelivered
      ? `ትዕዛዝ ደርሷል (${order.orderNumber})`
      : `ትዕዛዝዎ በመንገድ ላይ ነው (${order.orderNumber})`,
    message: isDelivered
      ? 'Your flour order has been delivered and confirmed. Thank you for choosing Alem Smart Flour Mill!'
      : 'Your courier is on the way with your freshly milled order.',
    messageAm: isDelivered
      ? 'የዱቄት ትዕዛዝዎ በተሳካ ሁኔታ ደርሷል። እናመሰግናለን!'
      : 'አድራሹ ትኩስ ትዕዛዝዎን ይዞ ወደ እርስዎ በመምጣት ላይ ነው።',
    relatedOrder: order._id,
    sendSms: true,
  }).catch(() => {});

  const safeDelivery = delivery.toObject();
  delete safeDelivery.verificationCode;

  res.json({
    success: true,
    message: `Delivery updated to "${status}"`,
    data: { delivery: safeDelivery, order },
  });
});

/**
 * PATCH /api/v1/deliveries/:id/location
 * Delivery Personnel: Updates live GPS coordinates for real-time tracking.
 */
const updateDriverLocation = asyncHandler(async (req, res) => {
  const { latitude, longitude } = req.body;
  const delivery = await Delivery.findById(req.params.id);
  if (!delivery) throw new ApiError(404, 'Delivery record not found.');

  if (
    req.user.role === 'delivery' &&
    delivery.deliveryPerson.toString() !== req.user._id.toString()
  ) {
    throw new ApiError(403, 'Not authorized for this delivery.');
  }

  delivery.currentDriverLocation = {
    latitude: Number(latitude),
    longitude: Number(longitude),
    updatedAt: new Date(),
  };
  await delivery.save();

  const io = getSocketServer();
  if (io) {
    io.to(`order:${delivery.order}`).emit('delivery:location_updated', {
      orderId: delivery.order,
      location: delivery.currentDriverLocation,
    });
  }

  res.json({
    success: true,
    data: delivery.currentDriverLocation,
  });
});

/**
 * DELETE /api/v1/deliveries/clear-history
 * Delivery Personnel: Clears completed/cancelled items from their history view.
 */
const clearDeliveryHistory = asyncHandler(async (req, res) => {
  await Delivery.updateMany(
    {
      deliveryPerson: req.user._id,
      status: { $in: ['Delivered', 'Cancelled'] },
      hiddenForDriver: { $ne: true },
    },
    { $set: { hiddenForDriver: true } }
  );
  res.json({ success: true, message: 'Completed delivery history cleared.' });
});

/**
 * DELETE /api/v1/deliveries/:id/hide
 * Delivery Personnel: Hides one completed/cancelled item from their history view.
 */
const hideDeliveryHistoryItem = asyncHandler(async (req, res) => {
  const delivery = await Delivery.findOne({
    _id: req.params.id,
    deliveryPerson: req.user._id,
  });
  if (!delivery) {
    throw new ApiError(404, 'Delivery record not found.');
  }
  if (!['Delivered', 'Cancelled'].includes(delivery.status)) {
    throw new ApiError(400, 'Active deliveries cannot be cleared from history.');
  }
  delivery.hiddenForDriver = true;
  await delivery.save();
  res.json({ success: true, message: 'Delivery removed from history.' });
});

module.exports = {
  assignDelivery,
  getMyAssignedDeliveries,
  listAllDeliveries,
  requestCompletionCode,
  updateDeliveryStatus,
  updateDriverLocation,
  clearDeliveryHistory,
  hideDeliveryHistoryItem,
};
