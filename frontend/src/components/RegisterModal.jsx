import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, UserPlus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import CompactSelect from './CompactSelect';

export function RegisterFormContent({ onSuccess, onLoginClick }) {
  const { register, openLoginModal } = useAuth();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    preferredLanguage: lang || 'en',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await register(form);
      if (onSuccess) {
        onSuccess(user);
      } else {
        navigate('/builder');
      }
    } catch (err) {
      setError(err.details ? err.details.map((d) => d.message).join(' • ') : err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-wheat-100 text-wheat-700 sm:h-11 sm:w-11">
          <UserPlus className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-espresso sm:text-xl">
            {t('createCustomerAccount')}
          </h2>
          <p className="text-xs text-stone-500">{t('registerSubtitle')}</p>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-bold text-stone-600">{t('fullName')}</label>
          <input
            type="text"
            required
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            placeholder="Selamawit Girma"
            className="input-field"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-600">{t('email')}</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-600">{t('phoneNumber')}</label>
            <input
              type="tel"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+251911223344"
              className="input-field"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-600">{t('password')}</label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={t('passwordPlaceholderMin6')}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-600">
              {t('preferredLanguage')}
            </label>
            <CompactSelect
              value={form.preferredLanguage}
              onChange={(val) => setForm({ ...form, preferredLanguage: val })}
              options={[
                { value: 'en', label: t('englishOption') },
                { value: 'am', label: t('amharicOption') },
              ]}
            />
          </div>
        </div>

        <button type="submit" disabled={loading} className="btn-amber w-full justify-center py-2.5 sm:py-3">
          {loading ? t('creatingAccount') : t('registerAndStartMilling')} <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <p className="mt-4 text-center text-xs text-stone-500">
        {t('alreadyRegistered')}{' '}
        <button
          type="button"
          onClick={() => (onLoginClick ? onLoginClick() : openLoginModal())}
          className="font-bold text-wheat-700 hover:underline"
        >
          {t('login')}
        </button>
      </p>
    </div>
  );
}

export default function RegisterModal() {
  const {
    registerModalOpen,
    closeRegisterModal,
    openLoginModal,
    pendingRedirect,
    loginNoticeRole,
    loginNoticeUserId,
  } = useAuth();
  const navigate = useNavigate();

  if (!registerModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/55 p-4 backdrop-blur-sm"
      onClick={closeRegisterModal}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-stone-200 bg-white p-5 shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeRegisterModal}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-full p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-espresso"
        >
          <X className="h-5 w-5" />
        </button>

        <RegisterFormContent
          onSuccess={(user) => {
            const redirectTarget = pendingRedirect;
            const expectedRole = loginNoticeRole;
            const expectedUserId = loginNoticeUserId;
            closeRegisterModal();
            const roleMatches = !expectedRole || user?.role === expectedRole;
            const userMatches = !expectedUserId || String(user?._id) === String(expectedUserId);
            if (redirectTarget && roleMatches && userMatches) {
              try {
                const u = new URL(redirectTarget, window.location.origin);
                u.searchParams.delete('forRole');
                u.searchParams.delete('forUser');
                const qs = u.searchParams.toString();
                navigate(`${u.pathname}${qs ? `?${qs}` : ''}`);
                return;
              } catch {
                // fallback below
              }
            }
            navigate('/builder');
          }}
          onLoginClick={() => {
            const redirectTarget = pendingRedirect;
            const expectedRole = loginNoticeRole;
            const expectedUserId = loginNoticeUserId;
            closeRegisterModal();
            openLoginModal({
              redirectTo: redirectTarget,
              noticeRole: expectedRole,
              noticeUserId: expectedUserId,
            });
          }}
        />
      </div>
    </div>
  );
}
