import { useEffect } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function ProtectedRoute({ children, roles = [] }) {
  const { isAuthenticated, user, loading, openLoginModal, suppressAuthPromptRef } = useAuth();
  const { markMatchingAsRead } = useSocket() || {};
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const forRole = searchParams.get('forRole') || '';
  const forUser = searchParams.get('forUser') || '';
  const notifId = searchParams.get('notifId') || '';
  const targetRole = forRole || (roles.length === 1 ? roles[0] : '');

  const wrongRoleForRoute =
    isAuthenticated && roles.length > 0 && !roles.includes(user?.role);
  const wrongRoleForNotification =
    isAuthenticated && Boolean(forRole && forRole !== user?.role);
  const wrongUserForNotification =
    isAuthenticated && Boolean(forUser && String(forUser) !== String(user?._id || ''));
  const isNotificationTarget = Boolean(forUser || notifId || forRole);
  const recipientMismatch =
    wrongRoleForRoute || wrongRoleForNotification || wrongUserForNotification;

  useEffect(() => {
    if (
      !loading &&
      isAuthenticated &&
      notifId &&
      markMatchingAsRead &&
      !recipientMismatch
    ) {
      markMatchingAsRead({ notifId });
    }
  }, [loading, isAuthenticated, notifId, recipientMismatch, markMatchingAsRead]);

  useEffect(() => {
    if (loading || suppressAuthPromptRef?.current) return;
    if (!isAuthenticated) {
      openLoginModal({
        redirectTo: `${location.pathname}${location.search}`,
        noticeRole: targetRole,
        noticeUserId: forUser,
      });
    } else if (recipientMismatch && isNotificationTarget) {
      openLoginModal({
        redirectTo: `${location.pathname}${location.search}`,
        noticeRole: targetRole,
        noticeUserId: forUser,
      });
    }
  }, [
    loading,
    isAuthenticated,
    recipientMismatch,
    isNotificationTarget,
    location.pathname,
    location.search,
    targetRole,
    forUser,
    openLoginModal,
  ]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-wheat-600 border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  if (recipientMismatch) {
    const homeForCurrentRole =
      user?.role === 'admin' ? '/admin' : user?.role === 'delivery' ? '/delivery' : '/';
    return <Navigate to={homeForCurrentRole} replace />;
  }

  return children;
}
