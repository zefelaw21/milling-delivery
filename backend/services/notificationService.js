const { Notification, User } = require('../models');
const { sendPushToUser } = require('./pushService');

let socketServer = null;

/**
 * Registers the active Socket.IO instance for real-time notification push.
 */
const setSocketServer = (io) => {
  socketServer = io;
};

const getSocketServer = () => socketServer;

/**
 * Broadcasts a real-time Socket.IO event to roles, specific users, and/or an order room.
 */
const emitRealtimeEvent = (event, payload = {}, { roles = [], userIds = [], orderId = null } = {}) => {
  if (!socketServer || !event) return;
  for (const role of roles) {
    if (role) socketServer.to(`role:${role}`).emit(event, payload);
  }
  for (const uid of userIds) {
    if (uid) socketServer.to(`user:${uid.toString()}`).emit(event, payload);
  }
  if (orderId) {
    socketServer.to(`order:${orderId.toString()}`).emit(event, payload);
  }
};

/**
 * Sends a notification to a specific user and pushes over Socket.IO if connected.
 */
const createNotification = async ({
  recipient,
  recipientRole,
  type,
  title,
  titleAm = '',
  message,
  messageAm = '',
  relatedOrder = null,
  relatedIngredient = null,
  sendSms = false,
}) => {
  const doc = await Notification.create({
    recipient,
    recipientRole,
    type,
    title,
    titleAm,
    message,
    messageAm,
    relatedOrder,
    relatedIngredient,
    channels: {
      inApp: true,
      sms: Boolean(sendSms && process.env.SMS_PROVIDER_ENABLED === 'true'),
    },
    smsStatus:
      sendSms && process.env.SMS_PROVIDER_ENABLED === 'true'
        ? 'pending'
        : 'not_applicable',
  });

  if (socketServer) {
    socketServer.to(`user:${recipient.toString()}`).emit('notification:new', doc);
  }

  // Send background OS/browser Web Push popup (works even over YouTube/Facebook or closed tabs)
  sendPushToUser(recipient, doc).catch(() => {});

  return doc;
};

/**
 * Broadcasts a notification to all active admin users (e.g. low stock or paid order).
 */
const notifyAllAdmins = async (payload) => {
  const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
  if (!admins.length) return [];

  const created = await Promise.all(
    admins.map((admin) =>
      createNotification({
        ...payload,
        recipient: admin._id,
        recipientRole: 'admin',
      })
    )
  );

  if (socketServer) {
    socketServer.to('role:admin').emit('admin:alert', payload);
  }

  return created;
};

/**
 * Alerts admins when an ingredient's available stock falls at or below minStockLevelKg.
 */
const notifyAdminsLowStock = async (ingredient) => {
  const availableKg = Math.max(
    0,
    Number((ingredient.stockKg - ingredient.reservedKg).toFixed(2))
  );

  return notifyAllAdmins({
    type: 'low_stock_alert',
    title: `Low Stock Alert: ${ingredient.name}`,
    titleAm: `ዝቅተኛ ክምችት ማስጠንቀቂያ: ${ingredient.nameAm || ingredient.name}`,
    message: `${ingredient.name} available stock is ${availableKg} KG (minimum threshold: ${ingredient.minStockLevelKg} KG).`,
    messageAm: `የ${ingredient.nameAm || ingredient.name} ቀሪ ክምችት ${availableKg} ኪ.ግ ነው (ዝቅተኛ ገደብ: ${ingredient.minStockLevelKg} ኪ.ግ)።`,
    relatedIngredient: ingredient._id,
  });
};

module.exports = {
  setSocketServer,
  getSocketServer,
  emitRealtimeEvent,
  createNotification,
  notifyAllAdmins,
  notifyAdminsLowStock,
};
