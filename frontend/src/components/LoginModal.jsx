import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, LogIn, Mail, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const stripInternalNotifParams = (target) => {
  try {
    const u = new URL(target, window.location.origin);
    u.searchParams.delete('forRole');
    u.searchParams.delete('forUser');
    const qs = u.searchParams.toString();
    return `${u.pathname}${qs ? `?${qs}` : ''}`;
  } catch {
    return '/';
  }
};

export function LoginFormContent({ onSuccess, onRegisterClick }) {
  const {
    login,
    logout,
    openRegisterModal,
    pendingRedirect,
    loginNoticeRole,
    loginNoticeUserId,
  } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login({ identifier, password });
      const isNotificationRedirect = Boolean(
        pendingRedirect && /(?:notifId|forUser|forRole)=/.test(pendingRedirect)
      );
      if (isNotificationRedirect) {
        const userMismatch = Boolean(
          loginNoticeUserId && String(user._id) !== String(loginNoticeUserId)
        );
        const roleMismatch = Boolean(loginNoticeRole && user.role !== loginNoticeRole);
        if (userMismatch || roleMismatch) {
          logout(true);
          setError(t('wrongNotificationAccountError'));
          return;
        }
      }

      if (onSuccess) {
        onSuccess(user);
      } else if (user.role === 'admin') {
        navigate('/admin');
      } else if (user.role === 'delivery') {
        navigate('/delivery');
      } else {
        navigate('/builder');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-wheat-100 text-wheat-700">
          <LogIn className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-espresso sm:text-xl">{t('signInTitle')}</h2>
          <p className="text-xs text-stone-500">{t('signInSubtitle')}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-bold text-stone-600">{t('emailOrPhone')}</label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-stone-400 sm:top-3" />
          <input
            type="text"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={t('emailOrPhonePlaceholder')}
            className="input-field pl-10"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-bold text-stone-600">{t('password')}</label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-stone-400 sm:top-3" />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="input-field pl-10"
          />
        </div>
      </div>

      <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-2.5 sm:py-3">
        <LogIn className="h-4 w-4" /> {loading ? t('signingIn') : t('signInTitle')}
      </button>

      <p className="text-center text-xs text-stone-500">
        {t('newCustomerQuestion')}{' '}
        <button
          type="button"
          onClick={() => (onRegisterClick ? onRegisterClick() : openRegisterModal())}
          className="font-bold text-wheat-700 hover:underline"
        >
          {t('createAnAccount')}
        </button>
      </p>
    </form>
  );
}

export default function LoginModal() {
  const {
    loginModalOpen,
    closeLoginModal,
    openRegisterModal,
    pendingRedirect,
    loginNoticeRole,
    loginNoticeUserId,
  } = useAuth();
  const navigate = useNavigate();

  if (!loginModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/55 p-4 backdrop-blur-sm"
      onClick={closeLoginModal}
    >
      <div
        className="relative w-full max-w-md rounded-3xl border border-stone-200 bg-white p-5 shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeLoginModal}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-full p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-espresso"
        >
          <X className="h-5 w-5" />
        </button>

        <LoginFormContent
          onRegisterClick={() => {
            openRegisterModal();
          }}
          onSuccess={(user) => {
            const redirectTarget = pendingRedirect;
            const expectedRole = loginNoticeRole;
            const expectedUserId = loginNoticeUserId;
            closeLoginModal();

            const roleMatches = !expectedRole || user.role === expectedRole;
            const userMatches = !expectedUserId || String(user._id) === String(expectedUserId);
            if (redirectTarget && roleMatches && userMatches) {
              const cleaned = stripInternalNotifParams(redirectTarget);
              if (user.role === 'admin') {
                navigate(cleaned.startsWith('/admin') ? cleaned : '/admin');
              } else if (user.role === 'delivery') {
                navigate(cleaned.startsWith('/delivery') ? cleaned : '/delivery');
              } else if (!cleaned.startsWith('/admin') && !cleaned.startsWith('/delivery')) {
                navigate(cleaned || '/');
              } else {
                navigate('/');
              }
              return;
            }
            if (user.role === 'admin') navigate('/admin');
            else if (user.role === 'delivery') navigate('/delivery');
          }}
        />
      </div>
    </div>
  );
}
