import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Bell, BellRing, CheckCheck, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useLanguage } from '../context/LanguageContext';

export default function NotificationBell() {
  const { user, isAuthenticated } = useAuth();
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearMyNotifications,
    purgeAllNotificationsDatabase,
    pushPermission,
    pushSubscribed,
    pushError,
    enablePushNotifications,
    disablePushNotifications,
    sendTestPush,
  } = useSocket();
  const { t, localizedText } = useLanguage();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [panelStyle, setPanelStyle] = useState({});
  const [promptDismissed, setPromptDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('mill_push_prompt_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const buttonRef = useRef(null);
  const dropdownRef = useRef(null);

  const isAdmin = user?.role === 'admin';

  const updatePanelPosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const top = Math.max(8, Math.round(rect.bottom + 8));
    if (window.innerWidth < 640) {
      setPanelStyle({
        position: 'fixed',
        top: `${top}px`,
        left: '12px',
        right: '12px',
        zIndex: 90,
      });
    } else {
      const right = Math.max(12, Math.round(window.innerWidth - rect.right));
      setPanelStyle({
        position: 'fixed',
        top: `${top}px`,
        right: `${right}px`,
        width: '384px',
        zIndex: 90,
      });
    }
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    updatePanelPosition();

    const handleOutside = (e) => {
      const inButton = buttonRef.current && buttonRef.current.contains(e.target);
      const inDropdown = dropdownRef.current && dropdownRef.current.contains(e.target);
      if (!inButton && !inDropdown) {
        setOpen(false);
        setConfirmPurge(false);
      }
    };

    window.addEventListener('resize', updatePanelPosition);
    window.addEventListener('scroll', updatePanelPosition, true);
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      window.removeEventListener('resize', updatePanelPosition);
      window.removeEventListener('scroll', updatePanelPosition, true);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [open, updatePanelPosition]);

  const handleClearMine = async () => {
    setBusy(true);
    setStatusNotice('');
    try {
      await clearMyNotifications();
    } finally {
      setBusy(false);
    }
  };

  const handlePurgeDatabase = async () => {
    setBusy(true);
    setStatusNotice('');
    try {
      await purgeAllNotificationsDatabase();
      setConfirmPurge(false);
      setStatusNotice(t('dbNotificationsCleared'));
    } finally {
      setBusy(false);
    }
  };

  const dropdownNode = open ? (
    <div
      ref={dropdownRef}
      style={panelStyle}
      className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-elevated"
    >
      {/* Header with top-right X close button and clean action pills */}
      <div className="border-b border-stone-100 px-3.5 py-2.5 sm:px-4 sm:py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-extrabold text-espresso">{t('notifications')}</span>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setConfirmPurge(false);
            }}
            aria-label={t('close')}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-stone-200 text-stone-500 transition hover:bg-stone-100 hover:text-espresso"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        {(unreadCount > 0 || notifications.length > 0 || isAdmin) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={markAllAsRead}
                className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-wheat-800 hover:bg-amber-100"
              >
                <CheckCheck className="h-3.5 w-3.5" /> {t('markAllRead')}
              </button>
            )}
            {notifications.length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={handleClearMine}
                className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-600 hover:bg-stone-100"
              >
                <Trash2 className="h-3 w-3" /> {t('clearAllNotifications')}
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmPurge((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-3 w-3" /> {t('clearAllDbNotifications')}
              </button>
            )}
          </div>
        )}
      </div>

      {confirmPurge && isAdmin && (
        <div className="border-b border-red-100 bg-red-50/80 px-3.5 py-2.5 text-xs">
          <p className="font-semibold text-red-800">{t('confirmClearDbText')}</p>
          <div className="mt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmPurge(false)}
              className="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-600"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handlePurgeDatabase}
              className="rounded-full bg-red-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-red-700"
            >
              {t('confirmClearDbBtn')}
            </button>
          </div>
        </div>
      )}

      {statusNotice && (
        <div className="border-b border-emerald-100 bg-emerald-50 px-4 py-2 text-[11px] font-semibold text-emerald-700">
          {statusNotice}
        </div>
      )}

      {/* Background OS Popup Status Bar */}
      {pushPermission !== 'unsupported' && (
        <div className="space-y-1.5 border-b border-stone-100 bg-stone-50/70 px-3.5 py-2 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            {pushPermission === 'granted' && pushSubscribed ? (
              <>
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                  <BellRing className="h-3.5 w-3.5" /> {t('bgAlertsActive')}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setStatusNotice(t('testPopupSent'));
                      try {
                        await sendTestPush(3000);
                      } catch (err) {
                        setStatusNotice(err.message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-50"
                  >
                    {t('testPopupBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={disablePushNotifications}
                    className="font-semibold text-stone-400 hover:text-red-600"
                  >
                    {t('turnOffBtn')}
                  </button>
                </div>
              </>
            ) : pushPermission === 'denied' ? (
              <span className="text-[10px] font-medium text-amber-800">{t('bgAlertsDenied')}</span>
            ) : (
              <button
                type="button"
                onClick={enablePushNotifications}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-wheat-300 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-espresso transition hover:bg-amber-100"
              >
                <BellRing className="h-3.5 w-3.5 text-wheat-700" /> {t('enableBgAlerts')}
              </button>
            )}
          </div>
          {pushError && (
            <p className="text-[10px] font-semibold text-red-600">{pushError}</p>
          )}
        </div>
      )}

      <div className="max-h-[65vh] divide-y divide-stone-100 overflow-y-auto sm:max-h-80">
        {notifications.length === 0 ? (
          <div className="p-6 text-center text-xs text-stone-500">
            {t('noNotificationsYet')}
          </div>
        ) : (
          notifications.slice(0, 25).map((n) => (
            <div
              key={n._id}
              onClick={() => {
                if (!n.isRead) markAsRead(n._id);
                setOpen(false);
                if (user?.role === 'admin') {
                  navigate(n.type === 'low_stock_alert' ? '/admin/ingredients' : '/admin/orders');
                } else if (user?.role === 'delivery') {
                  navigate('/delivery');
                } else if (n.relatedOrder) {
                  navigate(`/orders/${n.relatedOrder}`);
                } else {
                  navigate('/orders');
                }
              }}
              className={`relative cursor-pointer px-4 py-3 pr-9 transition hover:bg-stone-50 ${
                n.isRead ? 'opacity-75' : 'bg-wheat-50/40'
              }`}
            >
              <button
                type="button"
                disabled={busy}
                onClick={(e) => {
                  e.stopPropagation();
                  deleteNotification(n._id);
                }}
                aria-label={t('removeNotification')}
                className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full text-stone-400 transition hover:bg-stone-200/70 hover:text-espresso"
              >
                <X className="h-3.5 w-3.5" />
              </button>

              <div className="flex items-start gap-2">
                {!n.isRead && (
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-wheat-600" />
                )}
                <p className="text-xs font-bold text-espresso">
                  {localizedText(n.title, n.titleAm)}
                </p>
              </div>
              <p className="mt-1 text-xs text-stone-600">
                {localizedText(n.message, n.messageAm)}
              </p>
              <p className="mt-1 text-[10px] text-stone-400">
                {new Date(n.createdAt).toLocaleString()}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  ) : null;

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setConfirmPurge(false);
          setStatusNotice('');
        }}
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-espresso transition hover:bg-stone-50 sm:h-10 sm:w-10"
        aria-label={t('notifications')}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-wheat-600 px-1 text-[11px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {dropdownNode && createPortal(dropdownNode, document.body)}

      {isAuthenticated &&
        (pushPermission === 'default' || (pushPermission === 'granted' && !pushSubscribed)) &&
        !promptDismissed &&
        createPortal(
          <div className="fixed bottom-3 left-3 right-3 z-[80] flex items-center justify-between gap-2 rounded-2xl border border-wheat-300 bg-white/95 px-3 py-2.5 shadow-elevated backdrop-blur-md sm:bottom-4 sm:left-auto sm:right-4 sm:max-w-xs">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-wheat-100 text-wheat-700">
                <BellRing className="h-3.5 w-3.5" />
              </div>
              <p className="text-[11px] font-semibold leading-tight text-espresso">
                {t('bgAlertsPromptTitle')}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={async () => {
                  await enablePushNotifications();
                  setPromptDismissed(true);
                }}
                className="rounded-full bg-espresso px-2.5 py-1 text-[11px] font-bold text-white hover:bg-wheat-700"
              >
                {t('allowBtn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPromptDismissed(true);
                  try {
                    sessionStorage.setItem('mill_push_prompt_dismissed', '1');
                  } catch {
                    // ignore
                  }
                }}
                aria-label={t('close')}
                className="flex h-6 w-6 items-center justify-center rounded-full text-stone-400 hover:bg-stone-100 hover:text-espresso"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
