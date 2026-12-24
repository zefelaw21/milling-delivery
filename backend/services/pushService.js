const webpush = require('web-push');
const { SiteSettings, User } = require('../models');

let cachedKeys = null;

const isRealKey = (val) => Boolean(val && !String(val).startsWith('your_') && String(val).trim().length > 20);

/**
 * Resolves VAPID keys from environment variables or generates and persists
 * a reusable keypair in MongoDB SiteSettings so Web Push works out of the box.
 */
const ensureVapidConfigured = async () => {
  if (cachedKeys) return cachedKeys;

  const subject =
    process.env.VAPID_SUBJECT ||
    `mailto:${process.env.MILL_CONTACT_EMAIL || 'admin@alemmill.et'}`;

  let publicKey = process.env.VAPID_PUBLIC_KEY;
  let privateKey = process.env.VAPID_PRIVATE_KEY;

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

    publicKey = settings.vapidPublicKey;
    privateKey = settings.vapidPrivateKey;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  cachedKeys = { publicKey, privateKey, subject };
  return cachedKeys;
};

const getVapidPublicKey = async () => {
  const { publicKey } = await ensureVapidConfigured();
  return publicKey;
};

const resolveNotificationTargetUrl = (userRole, notifDoc) => {
  if (userRole === 'admin') {
    if (notifDoc.type === 'low_stock_alert') return '/admin/ingredients';
    return '/admin/orders';
  }
  if (userRole === 'delivery') {
    return '/delivery';
  }
  if (notifDoc.relatedOrder) {
    return `/orders/${notifDoc.relatedOrder.toString()}`;
  }
  return '/orders';
};

/**
 * Sends a W3C Web Push notification to all registered browser/PWA subscriptions
 * for a user (visible as a system popup even over YouTube, Facebook, or closed tabs).
 */
const sendPushToUser = async (userId, notifDoc) => {
  if (!userId || !notifDoc) return;
  const user = await User.findById(userId).select(
    'preferredLanguage role pushSubscriptions'
  );
  if (!user || !Array.isArray(user.pushSubscriptions) || user.pushSubscriptions.length === 0) {
    return;
  }

  await ensureVapidConfigured();

  const isAm = user.preferredLanguage === 'am';
  const title = isAm && notifDoc.titleAm ? notifDoc.titleAm : notifDoc.title;
  const body = isAm && notifDoc.messageAm ? notifDoc.messageAm : notifDoc.message;
  const url = resolveNotificationTargetUrl(user.role, notifDoc);

  const payload = JSON.stringify({
    title: title || 'Alem Smart Mill',
    body: body || '',
    url,
    tag: String(notifDoc._id),
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
  });

  const expiredEndpoints = [];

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
          { TTL: 86400 }
        );
      } catch (err) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          expiredEndpoints.push(sub.endpoint);
        }
      }
    })
  );

  if (expiredEndpoints.length > 0) {
    await User.updateOne(
      { _id: user._id },
      { $pull: { pushSubscriptions: { endpoint: { $in: expiredEndpoints } } } }
    ).catch(() => {});
  }
};

module.exports = {
  getVapidPublicKey,
  sendPushToUser,
};
