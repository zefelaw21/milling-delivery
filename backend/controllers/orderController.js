const { Order, OrderItem, Payment, Delivery } = require('../models');
const { ORDER_STATUSES } = require('../models/Order');
const { calculateOrderQuote } = require('../services/pricingService');
const { calculateDrivingRoute } = require('../services/mapsService');
const {
  reserveStockForOrder,
  releaseReservedStockForOrder,
  restoreStockForOrder,
} = require('../services/inventoryService');
const { createNotification, getSocketServer } = require('../services/notificationService');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../utils/pagination');

const STATUS_NOTIFICATION_MAP = {
  'Preparing Ingredients': {
    type: 'preparation_started',
    title: 'Ingredient Preparation Started',
    titleAm: 'የእህል ዝግጅት ተጀምሯል',
    message: 'Our team has started cleaning and preparing your selected grains.',
    messageAm: 'የመረጡትን እህል ማጽዳት እና ማዘጋጀት ጀምረናል።',
  },
  'Grinding in Progress': {
    type: 'preparation_started',
    title: 'Milling in Progress',
    titleAm: 'በመፈጨት ላይ ነው',
    message: 'Your custom grain mix is currently being milled.',
    messageAm: 'የእህል ድብልቅዎ አሁን በመፈጨት ላይ ነው።',
  },
  'Grinding Completed': {
    type: 'grinding_completed',
    title: 'Grinding Completed',
    titleAm: 'መፈጨቱ ተጠናቋል',
    message: 'Your freshly milled flour is packed and awaiting delivery assignment.',
    messageAm: 'ትኩስ የተፈጨው ዱቄትዎ ተዘጋጅቶ ለማድረስ ተራ ይጠብቃል።',
  },
  Cancelled: {
    type: 'order_cancelled',
    title: 'Order Cancelled',
    titleAm: 'ትዕዛዝ ተሰርዟል',
    message: 'Your order has been cancelled.',
    messageAm: 'ትዕዛዝዎ ተሰርዟል።',
  },
};

/**
 * POST /api/v1/orders/quote
 * Calculates live authoritative price breakdown before placing an order.
 */
const previewOrderQuote = asyncHandler(async (req, res) => {
  const {
    productId,
    items,
    grindingServiceId,
    preparationCodes,
    latitude,
    longitude,
  } = req.body;

  let routeInfo = null;
  let distanceKm = 0;

  if (latitude !== undefined && longitude !== undefined) {
    routeInfo = await calculateDrivingRoute({
      destinationLat: Number(latitude),
      destinationLng: Number(longitude),
    });
    distanceKm = routeInfo.distanceKm;
  }

  const quote = await calculateOrderQuote({
    productId,
    items,
    grindingServiceId,
    preparationCodes,
    distanceKm,
  });

  res.json({
    success: true,
    data: {
      productSnapshot: quote.productSnapshot,
      grindingSnapshot: quote.grindingSnapshot,
      preparationPreferences: quote.preparationPreferences,
      items: quote.items,
      totalQuantityKg: quote.totalQuantityKg,
      pricingSnapshot: quote.pricingSnapshot,
      route: routeInfo,
    },
  });
});

/**
 * POST /api/v1/orders
 * Creates an order in 'Awaiting Payment' state, atomically reserves inventory,
 * and computes authoritative server-side distance & pricing snapshots.
 */
const createOrder = asyncHandler(async (req, res) => {
  const {
    productId,
    items,
    grindingServiceId,
    preparationCodes,
    customerNotes,
    deliveryAddress,
  } = req.body;

  const routeInfo = await calculateDrivingRoute({
    destinationLat: Number(deliveryAddress.latitude),
    destinationLng: Number(deliveryAddress.longitude),
  });

  const quote = await calculateOrderQuote({
    productId,
    items,
    grindingServiceId,
    preparationCodes,
    distanceKm: routeInfo.distanceKm,
  });

  const reservationExpiresAt = new Date(
    Date.now() + quote.reservationExpiryMinutes * 60 * 1000
  );

  const order = new Order({
    customer: req.user._id,
    product: quote.product._id,
    productSnapshot: quote.productSnapshot,
    grindingService: quote.grindingServiceId,
    grindingSnapshot: quote.grindingSnapshot,
    preparationPreferences: quote.preparationPreferences,
    customerNotes: customerNotes || '',
    totalQuantityKg: quote.totalQuantityKg,
    pricingSnapshot: quote.pricingSnapshot,
    deliveryAddress: {
      contactPhone: deliveryAddress.contactPhone,
      addressText: deliveryAddress.addressText || routeInfo.destination.resolvedAddress || 'Pinned Location',
      additionalDetails: deliveryAddress.additionalDetails || '',
      latitude: Number(deliveryAddress.latitude),
      longitude: Number(deliveryAddress.longitude),
      distanceKm: routeInfo.distanceKm,
      routePolyline: routeInfo.routePolyline || '',
      estimatedDurationMinutes: routeInfo.estimatedDurationMinutes || 0,
    },
    status: 'Awaiting Payment',
    paymentStatus: 'pending',
    inventoryState: 'none',
    reservationExpiresAt,
    statusHistory: [
      {
        status: 'Awaiting Payment',
        changedBy: req.user._id,
        role: 'customer',
        note: 'Order created and stock reserved pending payment verification',
      },
    ],
  });

  // Atomically reserve stock before saving finalized order items
  await reserveStockForOrder({
    items: quote.items.map((it) => ({
      ingredientId: it.ingredientId,
      quantityKg: it.quantityKg,
    })),
    orderId: order._id,
    performedBy: req.user._id,
  });

  try {
    order.inventoryState = 'reserved';
    const createdItems = await OrderItem.insertMany(
      quote.items.map((it) => ({
        order: order._id,
        ingredient: it.ingredientId,
        ingredientSnapshot: it.ingredientSnapshot,
        quantityKg: it.quantityKg,
        subtotal: it.subtotal,
        grindingSubtotal: it.grindingSubtotal || 0,
      }))
    );

    order.items = createdItems.map((i) => i._id);
    await order.save();
  } catch (err) {
    // Release reserved stock if order document persistence fails
    await releaseReservedStockForOrder({
      items: quote.items.map((it) => ({
        ingredientId: it.ingredientId,
        quantityKg: it.quantityKg,
      })),
      orderId: order._id,
      performedBy: req.user._id,
      reason: 'Order persistence rollback',
    }).catch(() => {});
    throw err;
  }

  const populated = await Order.findById(order._id)
    .populate('items')
    .populate('customer', 'fullName email phone');

  res.status(201).json({
    success: true,
    message: 'Order created. Please complete payment to confirm your order.',
    data: {
      order: populated,
      route: routeInfo,
    },
  });
});

/**
 * GET /api/v1/orders
 * Lists orders: customers see their own orders; admin sees all with filters.
 */
const listOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { status, paymentStatus, search } = req.query;

  const filter = {};
  if (req.user.role === 'customer') {
    filter.customer = req.user._id;
  } else if (req.user.role === 'delivery') {
    filter.assignedDeliveryPerson = req.user._id;
  }

  if (status && status !== 'all') filter.status = status;
  if (paymentStatus && paymentStatus !== 'all') filter.paymentStatus = paymentStatus;
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { orderNumber: regex },
      { 'productSnapshot.name': regex },
      { 'deliveryAddress.addressText': regex },
      { 'deliveryAddress.contactPhone': regex },
    ];
  }

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('customer', 'fullName email phone')
      .populate('assignedDeliveryPerson', 'fullName phone deliveryProfile')
      .populate('items')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Order.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: orders,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

/**
 * GET /api/v1/orders/:id
 * Returns full order details, items, payment receipt info, and delivery assignment.
 */
const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('customer', 'fullName email phone')
    .populate('assignedDeliveryPerson', 'fullName phone deliveryProfile')
    .populate('items');

  if (!order) {
    throw new ApiError(404, 'Order not found.');
  }

  if (
    req.user.role === 'customer' &&
    order.customer._id.toString() !== req.user._id.toString()
  ) {
    throw new ApiError(403, 'You are not authorized to view this order.');
  }
  if (
    req.user.role === 'delivery' &&
    (!order.assignedDeliveryPerson ||
      order.assignedDeliveryPerson._id.toString() !== req.user._id.toString())
  ) {
    throw new ApiError(403, 'This order is not assigned to you.');
  }

  const deliveryQuery = Delivery.findOne({ order: order._id }).populate(
    'deliveryPerson',
    'fullName phone deliveryProfile'
  );
  if (req.user.role === 'customer' || req.user.role === 'admin') {
    deliveryQuery.select('+verificationCode');
  }

  const [payment, deliveryDoc] = await Promise.all([
    Payment.findOne({ order: order._id }).sort({ createdAt: -1 }),
    deliveryQuery,
  ]);

  let delivery = deliveryDoc ? deliveryDoc.toObject() : null;
  let deliveryVerificationCode = null;
  if (delivery && delivery.verificationCode) {
    if (req.user.role === 'customer' || req.user.role === 'admin') {
      deliveryVerificationCode = delivery.verificationCode;
    }
    delete delivery.verificationCode;
  }

  res.json({
    success: true,
    data: {
      order,
      payment,
      delivery,
      ...(deliveryVerificationCode ? { deliveryVerificationCode } : {}),
    },
  });
});

/**
 * PATCH /api/v1/orders/:id/status
 * Admin: Advances or updates order processing status (strictly rejects confirming unpaid orders).
 */
const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, note = '' } = req.body;
  if (!ORDER_STATUSES.includes(status)) {
    throw new ApiError(400, `Invalid order status: ${status}`);
  }

  const order = await Order.findById(req.params.id).populate('items');
  if (!order) {
    throw new ApiError(404, 'Order not found.');
  }

  if (['Delivered', 'Cancelled'].includes(order.status)) {
    throw new ApiError(
      400,
      `Order is already ${order.status} and is locked for viewing only.`
    );
  }

  const postPaymentStatuses = [
    'Order Confirmed',
    'Preparing Ingredients',
    'Grinding in Progress',
    'Grinding Completed',
    'Assigned for Delivery',
    'Out for Delivery',
    'Delivered',
  ];

  if (postPaymentStatuses.includes(status) && order.paymentStatus !== 'paid') {
    throw new ApiError(
      400,
      'Payment must be verified before moving an order into processing or delivery.'
    );
  }

  if (status === 'Cancelled' && order.status !== 'Cancelled') {
    if (order.inventoryState === 'reserved') {
      await releaseReservedStockForOrder({
        items: order.items.map((it) => ({
          ingredientId: it.ingredient,
          quantityKg: it.quantityKg,
        })),
        orderId: order._id,
        performedBy: req.user._id,
        reason: note || 'Order cancelled by admin',
      });
      order.inventoryState = 'released';
    } else if (order.inventoryState === 'deducted' && order.paymentStatus === 'paid') {
      await restoreStockForOrder({
        items: order.items.map((it) => ({
          ingredientId: it.ingredient,
          quantityKg: it.quantityKg,
        })),
        orderId: order._id,
        performedBy: req.user._id,
        reason: note || 'Order cancelled by admin',
      });
      order.inventoryState = 'restored';
    }
    order.cancelledAt = new Date();
    order.cancellationReason = note || 'Cancelled by admin';
  }

  if (status === 'Grinding Completed') order.grindingCompletedAt = new Date();
  if (status === 'Delivered') order.deliveredAt = new Date();

  order.status = status;
  order.statusHistory.push({
    status,
    changedBy: req.user._id,
    role: 'admin',
    note,
    timestamp: new Date(),
  });
  await order.save();

  const io = getSocketServer();
  if (io) {
    io.to(`order:${order._id}`).emit('order:status_updated', {
      orderId: order._id,
      orderNumber: order.orderNumber,
      status: order.status,
    });
    io.to(`user:${order.customer}`).emit('order:status_updated', {
      orderId: order._id,
      orderNumber: order.orderNumber,
      status: order.status,
    });
  }

  const notifTemplate = STATUS_NOTIFICATION_MAP[status];
  if (notifTemplate) {
    await createNotification({
      recipient: order.customer,
      recipientRole: 'customer',
      type: notifTemplate.type,
      title: `${notifTemplate.title} (${order.orderNumber})`,
      titleAm: `${notifTemplate.titleAm} (${order.orderNumber})`,
      message: note || notifTemplate.message,
      messageAm: notifTemplate.messageAm,
      relatedOrder: order._id,
      sendSms: ['Grinding Completed', 'Cancelled'].includes(status),
    }).catch(() => {});
  }

  res.json({
    success: true,
    message: `Order status updated to "${status}"`,
    data: order,
  });
});

/**
 * POST /api/v1/orders/:id/cancel
 * Customer/Admin: Cancels an eligible order and releases reserved stock (if unpaid).
 */
const cancelOrder = asyncHandler(async (req, res) => {
  const { reason = 'Cancelled by user' } = req.body;
  const order = await Order.findById(req.params.id).populate('items');
  if (!order) {
    throw new ApiError(404, 'Order not found.');
  }

  if (['Delivered', 'Cancelled'].includes(order.status)) {
    throw new ApiError(
      400,
      `Order is already ${order.status} and is locked for viewing only.`
    );
  }

  if (
    req.user.role === 'customer' &&
    order.customer.toString() !== req.user._id.toString()
  ) {
    throw new ApiError(403, 'Not authorized to cancel this order.');
  }

  if (['Grinding in Progress', 'Grinding Completed', 'Assigned for Delivery', 'Out for Delivery', 'Delivered'].includes(order.status)) {
    throw new ApiError(
      400,
      `Order cannot be cancelled once status reaches "${order.status}".`
    );
  }

  if (order.status === 'Cancelled') {
    return res.json({ success: true, message: 'Order is already cancelled.', data: order });
  }

  if (order.inventoryState === 'reserved') {
    await releaseReservedStockForOrder({
      items: order.items.map((it) => ({
        ingredientId: it.ingredient,
        quantityKg: it.quantityKg,
      })),
      orderId: order._id,
      performedBy: req.user._id,
      reason,
    });
    order.inventoryState = 'released';
  }

  order.status = 'Cancelled';
  if (order.paymentStatus === 'pending') {
    order.paymentStatus = 'cancelled';
  }
  order.cancelledAt = new Date();
  order.cancellationReason = reason;
  order.statusHistory.push({
    status: 'Cancelled',
    changedBy: req.user._id,
    role: req.user.role,
    note: reason,
  });
  await order.save();

  res.json({
    success: true,
    message: 'Order cancelled successfully.',
    data: order,
  });
});

module.exports = {
  previewOrderQuote,
  createOrder,
  listOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
};
