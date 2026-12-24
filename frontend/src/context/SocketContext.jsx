import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import api from '../services/api';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const [socket, setSocket] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated) {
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
  }, [isAuthenticated]);

  useEffect(() => {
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
  }, [token, isAuthenticated, fetchNotifications]);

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
        deleteNotification,
        clearMyNotifications,
        purgeAllNotificationsDatabase,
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
