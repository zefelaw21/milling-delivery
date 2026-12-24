const webpush = require('web-push');
const { SiteSettings, User } = require('../models');

let cachedKeys = null;
let vapidInitPromise = null;

const isRealKey = (val) =>
  Boolean(val && !String(val).startsWith('your_') && String(val).trim().length > 20);

/**
 * Resolves VAPID keys from environment variables or generates and persists
 * a reusable keypair in MongoDB SiteSettings (locked via singleton promise).
 */
const ensureVapidConfigured = async () => {
  if (cachedKeys) return cachedKeys;
  if (vapidInitPromise) return vapidInitPromise;

  vapidInitPromise = (async () => {
    const subject =
      process.env.VAPID_SUBJECT ||
      `mailto:${process.env.MILL_CONTACT_EMAIL || 'admin@alemmill.et'}`;

    let publicKey = String(process.env.VAPID_PUBLIC_KEY || '').trim();
    let privateKey = String(process.env.VAPID_PRIVATE_KEY || '').trim();

    if (!isRealKey(publicKey) || !isRealKey(privateKey)) {
      let settings = await SiteSettings.findOne({ key: 'DEFAULT_SITE_SETTINGS' }).select(
        '+vapidPublicKey +vapidPrivateKey'
      );
      if (!settings) {
        settings = await SiteSettings.create({ key: 'DEFAULT_SITE_SETTINGS' });
        settings = await SiteSettings.findById(settings._id).select(
          '+vapidPublicKey +vapidPrivateKey'
        );
      }

      if (!isRealKey(settings.vapidPublicKey) || !isRealKey(settings.vapidPrivateKey)) {
        const generated = webpush.generateVAPIDKeys();
        settings.vapidPublicKey = generated.publicKey;
        settings.vapidPrivateKey = generated.privateKey;
        await settings.save();
      }

      publicKey = String(settings.vapidPublicKey).trim();
      privateKey = String(settings.vapidPrivateKey).trim();
    }

    webpush.setVapidDetails(subject, publicKey, privateKey);
    cachedKeys = { publicKey, privateKey, subject };
    return cachedKeys;
  })();

  try {
    return await vapidInitPromise;
  } finally {
    vapidInitPromise = null;
  }
};

const getVapidPublicKey = async () => {
  const { publicKey } = await ensureVapidConfigured();
  return publicKey;
};

const resolveNotificationTargetUrl = (userRole, notifDoc, userId = null) => {
  const params = [];
  if (userRole) params.push(`forRole=${encodeURIComponent(userRole)}`);
  const targetUserId = userId || notifDoc?.recipient;
  if (targetUserId) params.push(`forUser=${encodeURIComponent(String(targetUserId))}`);
  if (notifDoc?._id) params.push(`notifId=${encodeURIComponent(String(notifDoc._id))}`);
  const query = params.join('&');

  if (userRole === 'admin') {
    const base = notifDoc.type === 'low_stock_alert' ? '/admin/ingredients' : '/admin/orders';
    return `${base}?${query}`;
  }
  if (userRole === 'delivery') {
    return `/delivery?${query}`;
  }
  if (notifDoc.relatedOrder) {
    return `/orders/${notifDoc.relatedOrder.toString()}?${query}`;
  }
  return `/orders?${query}`;
};

/**
 * Sends a W3C Web Push payload to every registered subscription for a user
 * and automatically prunes invalid/expired/mismatched push endpoints.
 */
const sendPushToUser = async (userId, notifDoc) => {
  if (!userId || !notifDoc) return { sent: 0, failed: 0 };

  const user = await User.findById(userId).select(
    'preferredLanguage role pushSubscriptions'
  );
  if (!user || !Array.isArray(user.pushSubscriptions) || user.pushSubscriptions.length === 0) {
    return { sent: 0, failed: 0, reason: 'no_subscriptions' };
  }

  await ensureVapidConfigured();

  const isAm = user.preferredLanguage === 'am';
  const title = isAm && notifDoc.titleAm ? notifDoc.titleAm : notifDoc.title;
  const body = isAm && notifDoc.messageAm ? notifDoc.messageAm : notifDoc.message;
  const url = resolveNotificationTargetUrl(user.role, notifDoc, user._id);

  const payload = JSON.stringify({
    title: title || 'Alem Smart Mill',
    body: body || '',
    url,
    tag: String(notifDoc._id || `alem-${Date.now()}`),
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
  });

  const staleEndpoints = [];
  let sent = 0;
  let failed = 0;
  let lastError = '';

  await Promise.all(
    user.pushSubscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            expirationTime: sub.expirationTime || null,
            keys: sub.keys,
          },
          payload,
          { TTL: 86400, urgency: 'high' }
        );
        sent += 1;
      } catch (err) {
        failed += 1;
        lastError = err?.body || err?.message || `HTTP ${err?.statusCode || 'error'}`;
        console.error(`Web Push failed for user ${user._id}:`, err?.statusCode, lastError);
        if ([400, 401, 403, 404, 410].includes(err?.statusCode)) {
          staleEndpoints.push(sub.endpoint);
        }
      }
    })
  );

  if (staleEndpoints.length > 0) {
    await User.updateOne(
      { _id: user._id },
      { $pull: { pushSubscriptions: { endpoint: { $in: staleEndpoints } } } }
    ).catch(() => {});
  }

  return { sent, failed, lastError };
};

module.exports = {
  getVapidPublicKey,
  sendPushToUser,
};
