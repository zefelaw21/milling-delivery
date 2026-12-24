import { useEffect } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useSocket } from '../context/SocketContext';

export default function ProtectedRoute({ children, roles = [] }) {
  const { isAuthenticated, user, loading, openLoginModal } = useAuth();
  const { markMatchingAsRead } = useSocket() || {};
  const { t, tGroup } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const forRole = searchParams.get('forRole') || '';
  const notifId = searchParams.get('notifId') || '';
  const targetRole = forRole || (roles.length === 1 ? roles[0] : '');

  useEffect(() => {
    if (
      !loading &&
      isAuthenticated &&
      notifId &&
      markMatchingAsRead &&
      (!forRole || forRole === user?.role) &&
      (roles.length === 0 || roles.includes(user?.role))
    ) {
      markMatchingAsRead({ notifId });
    }
  }, [loading, isAuthenticated, notifId, forRole, user?.role, roles.join(','), markMatchingAsRead]);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      openLoginModal({
        redirectTo: `${location.pathname}${location.search}`,
        noticeRole: targetRole,
      });
    }
  }, [loading, isAuthenticated, location.pathname, location.search, targetRole, openLoginModal]);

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

  const wrongRoleForRoute = roles.length > 0 && !roles.includes(user?.role);
  const wrongRoleForNotification = Boolean(forRole && forRole !== user?.role);

  if (wrongRoleForRoute || wrongRoleForNotification) {
    const requiredRoleKey = forRole || roles[0] || 'customer';
    const requiredRoleLabel = tGroup('roleLabels', requiredRoleKey) || requiredRoleKey;
    const currentRoleLabel = tGroup('roleLabels', user?.role) || user?.role;
    const homeForCurrentRole =
      user?.role === 'admin' ? '/admin' : user?.role === 'delivery' ? '/delivery' : '/';

    return (
      <div className="flex min-h-[65vh] items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4 rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-elevated">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-extrabold text-espresso sm:text-lg">
              {t('wrongAccountRoleTitle', { role: requiredRoleLabel })}
            </h2>
            <p className="text-xs leading-relaxed text-stone-600">
              {t('wrongAccountRoleDesc', {
                requiredRole: requiredRoleLabel,
                currentRole: currentRoleLabel,
              })}
            </p>
          </div>
          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <button
              type="button"
              onClick={() => navigate(homeForCurrentRole, { replace: true })}
              className="btn-secondary flex-1 justify-center py-2 text-xs"
            >
              {t('returnToMyAccountBtn')}
            </button>
            <button
              type="button"
              onClick={() =>
                openLoginModal({
                  redirectTo: `${location.pathname}${location.search}`,
                  noticeRole: requiredRoleKey,
                })
              }
              className="btn-primary flex-1 justify-center py-2 text-xs"
            >
              <LogIn className="h-3.5 w-3.5" />{' '}
              {t('signInAsRoleBtn', { role: requiredRoleLabel })}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
