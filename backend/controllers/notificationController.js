const { Notification } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../utils/pagination');
const { getSocketServer, emitRealtimeEvent } = require('../services/notificationService');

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

module.exports = {
  listMyNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearMyNotifications,
  purgeAllNotifications,
};
