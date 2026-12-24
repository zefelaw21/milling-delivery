const mongoose = require('mongoose');
const { Notification, User } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../utils/pagination');
const { getSocketServer, emitRealtimeEvent } = require('../services/notificationService');
const { getVapidPublicKey, sendPushToUser } = require('../services/pushService');

/**
 * GET /api/v1/notifications
 * Returns notifications for the authenticated user plus unread count.
 */
const listMyNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { limit: 25 });
  const filter = { recipient: req.user._id };

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: req.user._id, isRead: false }),
  ]);

  res.json({
    success: true,
    data: notifications,
    unreadCount,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

/**
 * PATCH /api/v1/notifications/:id/read
 */
const markAsRead = asyncHandler(async (req, res) => {
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { isRead: true, readAt: new Date() },
    { new: true }
  );
  if (!notif) {
    throw new ApiError(404, 'Notification not found.');
  }
  res.json({ success: true, data: notif });
});

/**
 * PATCH /api/v1/notifications/read-all
 */
const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user._id, isRead: false },
    { isRead: true, readAt: new Date() }
  );
  res.json({ success: true, message: 'All notifications marked as read.' });
});

/**
 * PATCH /api/v1/notifications/read-matching
 * Marks unread notifications matching a specific notifId, orderId, ingredientId, or types as read.
 */
const markMatchingAsRead = asyncHandler(async (req, res) => {
  const { notifId, orderId, ingredientId, types } = req.body || {};
  const orConditions = [];

  if (notifId && mongoose.isValidObjectId(notifId)) {
    orConditions.push({ _id: notifId });
  }
  if (orderId && mongoose.isValidObjectId(orderId)) {
    orConditions.push({ relatedOrder: orderId });
  }
  if (ingredientId && mongoose.isValidObjectId(ingredientId)) {
    orConditions.push({ relatedIngredient: ingredientId });
  }
  if (Array.isArray(types) && types.length > 0) {
    orConditions.push({ type: { $in: types.map(String) } });
  }

  if (orConditions.length > 0) {
    const filter = {
      recipient: req.user._id,
      isRead: false,
      ...(orConditions.length === 1 ? orConditions[0] : { $or: orConditions }),
    };
    await Notification.updateMany(filter, { isRead: true, readAt: new Date() });
  }

  const unreadCount = await Notification.countDocuments({
    recipient: req.user._id,
    isRead: false,
  });

  res.json({
    success: true,
    unreadCount,
  });
});

/**
 * DELETE /api/v1/notifications/:id
 * Deletes a single notification for the authenticated user.
 */
const deleteNotification = asyncHandler(async (req, res) => {
  const deleted = await Notification.findOneAndDelete({
    _id: req.params.id,
    recipient: req.user._id,
  });
  if (!deleted) {
    throw new ApiError(404, 'Notification not found.');
  }
  const unreadCount = await Notification.countDocuments({
    recipient: req.user._id,
    isRead: false,
  });
  res.json({
    success: true,
    message: 'Notification deleted.',
    data: { id: deleted._id, unreadCount },
  });
});

/**
 * DELETE /api/v1/notifications/clear-all
 * Deletes all notifications belonging to the authenticated user from MongoDB.
 */
const clearMyNotifications = asyncHandler(async (req, res) => {
  const result = await Notification.deleteMany({ recipient: req.user._id });
  emitRealtimeEvent(
    'notifications:cleared',
    { scope: 'user', userId: req.user._id },
    { userIds: [req.user._id] }
  );
  res.json({
    success: true,
    message: 'All your notifications have been cleared.',
    data: { deletedCount: result.deletedCount || 0 },
  });
});

/**
 * DELETE /api/v1/notifications/admin/purge
 * Admin: Deletes ALL notifications across the entire database to keep storage clean.
 */
const purgeAllNotifications = asyncHandler(async (_req, res) => {
  const result = await Notification.deleteMany({});
  const io = getSocketServer();
  if (io) {
    io.emit('notifications:cleared', { scope: 'database' });
  }
  res.json({
    success: true,
    message: 'All notifications cleared from database.',
    data: { deletedCount: result.deletedCount || 0 },
  });
});

/**
 * GET /api/v1/notifications/push/vapid-public-key
 * Returns the public VAPID key needed by browsers to subscribe for Web Push popups.
 */
const getPushPublicKey = asyncHandler(async (_req, res) => {
  const publicKey = await getVapidPublicKey();
  res.json({
    success: true,
    data: { publicKey },
  });
});

/**
 * POST /api/v1/notifications/push/subscribe
 * Saves or updates a browser PushSubscription for the current user.
 */
const subscribePush = asyncHandler(async (req, res) => {
  const { endpoint, expirationTime = null, keys, preferredLanguage } = req.body || {};
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    throw new ApiError(400, 'Valid push subscription endpoint and keys are required.');
  }

  const user = await User.findById(req.user._id).select('+pushSubscriptions');
  if (!user) throw new ApiError(404, 'User not found.');

  if (preferredLanguage === 'en' || preferredLanguage === 'am') {
    user.preferredLanguage = preferredLanguage;
  }

  // Ensure this browser endpoint belongs only to the currently signed-in account
  await User.updateMany(
    { _id: { $ne: req.user._id } },
    { $pull: { pushSubscriptions: { endpoint } } }
  );

  const existing = (user.pushSubscriptions || []).filter((s) => s.endpoint !== endpoint);
  existing.unshift({
    endpoint,
    expirationTime,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
    userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
    createdAt: new Date(),
  });
  user.pushSubscriptions = existing.slice(0, 5);
  await user.save();

  res.json({
    success: true,
    message: 'Background popup notifications enabled.',
    data: { deviceCount: user.pushSubscriptions.length },
  });
});

/**
 * POST /api/v1/notifications/push/test
 * Sends a real Web Push popup to the authenticated user (with optional delay so they can switch apps).
 */
const sendTestPush = asyncHandler(async (req, res) => {
  const { preferredLanguage } = req.body || {};
  if (preferredLanguage === 'en' || preferredLanguage === 'am') {
    await User.updateOne({ _id: req.user._id }, { $set: { preferredLanguage } });
  }
  const delayMs = Math.min(5000, Math.max(0, Number(req.body?.delayMs) || 0));
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  const result = await sendPushToUser(req.user._id, {
    _id: `test-${Date.now()}`,
    type: 'order_confirmed',
    title: 'Alem Smart Mill Alert Active',
    titleAm: 'የዓለም ወፍጮ ማሳወቂያ ነቅቷል',
    message: 'Popups work even while you are on Telegram, YouTube, or other apps!',
    messageAm: 'ቴሌግራም፣ ዩቲዩብ ወይም ሌሎች መተግበሪያዎች ላይ ሲሆኑም ማሳወቂያ ይደርስዎታል!',
  });

  if (result.sent === 0) {
    throw new ApiError(
      400,
      result.lastError || 'No active push subscription found on this device. Please tap Enable Popups again.'
    );
  }

  res.json({
    success: true,
    message: 'Test popup sent to your device!',
    data: result,
  });
});

/**
 * POST /api/v1/notifications/push/unsubscribe
 * Removes a browser PushSubscription for the current user.
 */
const unsubscribePush = asyncHandler(async (req, res) => {
  const { endpoint } = req.body || {};
  if (endpoint) {
    await User.updateOne(
      { _id: req.user._id },
      { $pull: { pushSubscriptions: { endpoint } } }
    );
  }
  res.json({
    success: true,
    message: 'Background popup notifications disabled for this device.',
  });
});

module.exports = {
  listMyNotifications,
  markAsRead,
  markAllAsRead,
  markMatchingAsRead,
  deleteNotification,
  clearMyNotifications,
  purgeAllNotifications,
  getPushPublicKey,
  subscribePush,
  unsubscribePush,
  sendTestPush,
};
