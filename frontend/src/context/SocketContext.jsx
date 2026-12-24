import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import api from '../services/api';

const SocketContext = createContext(null);

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const getInitialPermission = () => {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
};

function uint8ArraysEqual(a, b) {
  if (!a || !b || a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function SocketProvider({ children }) {
  const { user, token, isAuthenticated } = useAuth();
  const [socket, setSocket] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notificationsRef = useRef([]);
  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);
  const [pushPermission, setPushPermission] = useState(getInitialPermission);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushError, setPushError] = useState('');

  const registerWebPush = useCallback(async () => {
    if (
      !isAuthenticated ||
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    ) {
      return false;
    }

    if (Notification.permission !== 'granted') return false;

    setPushError('');
    try {
      let reg = await navigator.serviceWorker.getRegistration('/');
      if (!reg) {
        reg = await navigator.serviceWorker.register('/sw.js');
      }
      reg.update().catch(() => {});
      reg = await navigator.serviceWorker.ready;

      const keyRes = await api.get('/notifications/push/vapid-public-key');
      const publicKey = keyRes.data?.data?.publicKey;
      if (!publicKey) return false;

      const expectedAppKey = urlBase64ToUint8Array(publicKey);
      let subscription = await reg.pushManager.getSubscription();

      if (subscription?.options?.applicationServerKey) {
        const existingKey = new Uint8Array(subscription.options.applicationServerKey);
        if (!uint8ArraysEqual(existingKey, expectedAppKey)) {
          await subscription.unsubscribe().catch(() => {});
          subscription = null;
        }
      }

      if (!subscription) {
        try {
          subscription = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: expectedAppKey,
          });
        } catch {
          const old = await reg.pushManager.getSubscription();
          if (old) await old.unsubscribe().catch(() => {});
          subscription = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: expectedAppKey,
          });
        }
      }

      const subJson = subscription.toJSON();
      const currentLang = localStorage.getItem('mill_lang') || user?.preferredLanguage || 'en';
      await api.post('/notifications/push/subscribe', {
        ...subJson,
        preferredLanguage: currentLang,
      });
      setPushSubscribed(true);
      return true;
    } catch (err) {
      setPushSubscribed(false);
      setPushError(err?.message || 'Push setup failed');
      return false;
    }
  }, [isAuthenticated, user?._id, user?.preferredLanguage]);

  const sendTestPush = useCallback(async (delayMs = 3000) => {
    const currentLang = localStorage.getItem('mill_lang') || 'en';
    const res = await api.post('/notifications/push/test', {
      delayMs,
      preferredLanguage: currentLang,
    });
    return res.data;
  }, []);

  const enablePushNotifications = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushPermission('unsupported');
      return false;
    }

    try {
      const perm = await Notification.requestPermission();
      setPushPermission(perm);
      if (perm !== 'granted') return false;
      return await registerWebPush();
    } catch {
      return false;
    }
  }, [registerWebPush]);

  const disablePushNotifications = useCallback(async () => {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await api.post('/notifications/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {});
          await sub.unsubscribe();
        }
      }
    } finally {
      setPushSubscribed(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated && pushPermission === 'granted') {
      registerWebPush();
    } else if (!isAuthenticated) {
      setPushSubscribed(false);
    }
  }, [isAuthenticated, pushPermission, registerWebPush]);

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated || !user?._id) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // Ignore silent background notification refresh failure
    }
  }, [isAuthenticated, user?._id]);

  useEffect(() => {
    setNotifications([]);
    setUnreadCount(0);
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    if (!token || !isAuthenticated) {
      setSocket(null);
      return undefined;
    }

    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    const client = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    client.on('notification:new', (notif) => {
      setNotifications((prev) => [notif, ...prev]);
      setUnreadCount((c) => c + 1);

      // Show immediate OS popup when user is on another tab (e.g., YouTube/Facebook)
      if (
        typeof document !== 'undefined' &&
        document.hidden &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        const currentLang =
          localStorage.getItem('mill_lang') || user?.preferredLanguage || 'en';
        const isAm = currentLang === 'am';
        const title = (isAm && notif.titleAm) || notif.title || 'Alem Smart Mill';
        const body = (isAm && notif.messageAm) || notif.message || '';
        const targetRole = user?.role || 'customer';
        const params = new URLSearchParams({ forRole: targetRole });
        if (user?._id) params.set('forUser', String(user._id));
        if (notif?._id) params.set('notifId', String(notif._id));
        const query = params.toString();
        const targetUrl =
          user?.role === 'admin'
            ? `${notif.type === 'low_stock_alert' ? '/admin/ingredients' : '/admin/orders'}?${query}`
            : user?.role === 'delivery'
            ? `/delivery?${query}`
            : notif.relatedOrder
            ? `/orders/${notif.relatedOrder}?${query}`
            : `/orders?${query}`;

        if ('serviceWorker' in navigator) {
          const isAndroid = /Android/i.test(navigator.userAgent || '');
          navigator.serviceWorker.ready
            .then((reg) =>
              reg.showNotification(title, {
                body,
                badge: '/icons/badge-96.png',
                ...(isAndroid ? {} : { icon: '/icons/icon-192.png' }),
                tag: String(notif._id),
                data: { url: targetUrl },
              })
            )
            .catch(() => {});
        }
      }
    });

    client.on('notifications:cleared', () => {
      setNotifications([]);
      setUnreadCount(0);
    });

    client.on('connect', () => {
      fetchNotifications();
    });

    setSocket(client);

    return () => {
      client.disconnect();
    };
  }, [token, isAuthenticated, user?.role, user?.preferredLanguage, fetchNotifications]);

  const markAsRead = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllAsRead = async () => {
    await api.patch('/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  const markMatchingAsRead = useCallback(
    async ({ notifId, orderId, ingredientId, types } = {}) => {
      if (!isAuthenticated) return;

      const matchesNotif = (n) => {
        if (!n || n.isRead) return false;
        if (notifId && String(n._id) === String(notifId)) return true;
        if (orderId && n.relatedOrder && String(n.relatedOrder) === String(orderId)) return true;
        if (
          ingredientId &&
          n.relatedIngredient &&
          String(n.relatedIngredient) === String(ingredientId)
        ) {
          return true;
        }
        if (Array.isArray(types) && types.length > 0 && types.includes(n.type)) return true;
        return false;
      };

      const matchedCount = notificationsRef.current.filter(matchesNotif).length;
      if (matchedCount > 0) {
        setNotifications((prev) => prev.map((n) => (matchesNotif(n) ? { ...n, isRead: true } : n)));
        setUnreadCount((c) => Math.max(0, c - matchedCount));
      }

      const notifInList = notifId
        ? notificationsRef.current.find((n) => String(n._id) === String(notifId))
        : null;
      const needsNotifIdRead = Boolean(notifId && (!notifInList || !notifInList.isRead));
      if (matchedCount === 0 && !needsNotifIdRead) return;

      try {
        const res = await api.patch('/notifications/read-matching', {
          notifId,
          orderId,
          ingredientId,
          types,
        });
        if (typeof res.data?.unreadCount === 'number') {
          setUnreadCount(res.data.unreadCount);
        }
      } catch {
        // Ignore silent auto-read failure
      }
    },
    [isAuthenticated]
  );

  const deleteNotification = async (id) => {
    await api.delete(`/notifications/${id}`);
    setNotifications((prev) => {
      const removed = prev.find((n) => n._id === id);
      if (removed && !removed.isRead) {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
      return prev.filter((n) => n._id !== id);
    });
  };

  const clearMyNotifications = async () => {
    await api.delete('/notifications/clear-all');
    setNotifications([]);
    setUnreadCount(0);
  };

  const purgeAllNotificationsDatabase = async () => {
    const res = await api.delete('/notifications/admin/purge');
    setNotifications([]);
    setUnreadCount(0);
    return res.data;
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        notifications,
        unreadCount,
        fetchNotifications,
        markAsRead,
        markAllAsRead,
        markMatchingAsRead,
        deleteNotification,
        clearMyNotifications,
        purgeAllNotificationsDatabase,
        pushPermission,
        pushSubscribed,
        pushError,
        enablePushNotifications,
        disablePushNotifications,
        sendTestPush,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);

/**
 * Subscribes a page/component to real-time Socket.IO events (with debounce,
 * reconnect sync, tab-focus sync, and a silent fallback poll).
 */
export function useRealtimeRefresh(events = [], onRefresh, options = {}) {
  const { socket } = useSocket() || {};
  const { enabled = true, debounceMs = 150, fallbackPollMs = 20000 } = options;
  const refreshRef = useRef(onRefresh);
  const timerRef = useRef(null);

  useEffect(() => {
    refreshRef.current = onRefresh;
  }, [onRefresh]);

  const scheduleRefresh = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      refreshRef.current?.();
    }, debounceMs);
  }, [debounceMs]);

  const eventKey = events.join('|');

  useEffect(() => {
    if (!enabled) return undefined;

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        scheduleRefresh();
      }
    };
    window.addEventListener('focus', scheduleRefresh);
    document.addEventListener('visibilitychange', handleVisibility);

    let pollId;
    if (fallbackPollMs > 0) {
      pollId = setInterval(() => {
        if (document.visibilityState === 'visible') {
          refreshRef.current?.();
        }
      }, fallbackPollMs);
    }

    if (socket) {
      socket.on('connect', scheduleRefresh);
      events.forEach((evt) => socket.on(evt, scheduleRefresh));
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      window.removeEventListener('focus', scheduleRefresh);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (pollId) clearInterval(pollId);
      if (socket) {
        socket.off('connect', scheduleRefresh);
        events.forEach((evt) => socket.off(evt, scheduleRefresh));
      }
    };
  }, [socket, enabled, scheduleRefresh, fallbackPollMs, eventKey]);
}

/**
 * Automatically marks matching unread notifications as read when a user navigates to
 * or receives an update on the corresponding page (clearing the bell counter immediately).
 */
export function useAutoReadNotifications(criteria = {}, enabled = true) {
  const { isAuthenticated } = useAuth();
  const { notifications, markMatchingAsRead } = useSocket() || {};
  const { notifId, orderId, ingredientId, types } = criteria;
  const typesKey = Array.isArray(types) ? types.join(',') : '';

  useEffect(() => {
    if (!enabled || !isAuthenticated || !markMatchingAsRead) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    const hasUnreadMatch = (notifications || []).some((n) => {
      if (!n || n.isRead) return false;
      if (notifId && String(n._id) === String(notifId)) return true;
      if (orderId && n.relatedOrder && String(n.relatedOrder) === String(orderId)) return true;
      if (
        ingredientId &&
        n.relatedIngredient &&
        String(n.relatedIngredient) === String(ingredientId)
      ) {
        return true;
      }
      if (typesKey && typesKey.split(',').includes(n.type)) return true;
      return false;
    });

    const notifAlreadyLoadedAsRead =
      Boolean(notifId) &&
      (notifications || []).some((n) => String(n._id) === String(notifId) && n.isRead);

    if (hasUnreadMatch || (notifId && !notifAlreadyLoadedAsRead)) {
      markMatchingAsRead({
        notifId,
        orderId,
        ingredientId,
        types: typesKey ? typesKey.split(',') : undefined,
      });
    }
  }, [
    enabled,
    isAuthenticated,
    notifications,
    markMatchingAsRead,
    notifId,
    orderId,
    ingredientId,
    typesKey,
  ]);
}
