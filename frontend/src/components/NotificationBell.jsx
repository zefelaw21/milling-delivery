import { useState, useRef, useEffect } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { useLanguage } from '../context/LanguageContext';

export default function NotificationBell() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useSocket();
  const { t, localizedText } = useLanguage();
  const [open, setOpen] = useState(false);
  const panelRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white text-espresso transition hover:bg-stone-50"
        aria-label={t('notifications')}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-wheat-600 px-1 text-[11px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-elevated sm:w-96">
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
            <span className="text-sm font-bold text-espresso">{t('notifications')}</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-wheat-700 hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" /> {t('markAllRead')}
              </button>
            )}
          </div>
          <div className="max-h-80 divide-y divide-stone-100 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-stone-500">
                {t('noNotificationsYet')}
              </div>
            ) : (
              notifications.slice(0, 15).map((n) => (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => !n.isRead && markAsRead(n._id)}
                  className={`block w-full px-4 py-3 text-left transition hover:bg-stone-50 ${
                    n.isRead ? 'opacity-70' : 'bg-wheat-50/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-espresso">
                      {localizedText(n.title, n.titleAm)}
                    </p>
                    {!n.isRead && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-wheat-600" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-stone-600">
                    {localizedText(n.message, n.messageAm)}
                  </p>
                  <p className="mt-1 text-[10px] text-stone-400">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
