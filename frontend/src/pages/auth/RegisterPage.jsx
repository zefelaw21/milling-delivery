import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export default function RegisterPage() {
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
      await register(form);
      navigate('/builder');
    } catch (err) {
      setError(err.details ? err.details.map((d) => d.message).join(' • ') : err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg rounded-3xl border border-stone-200 bg-white p-8 shadow-card">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-wheat-100 text-wheat-700">
          <UserPlus className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-espresso">{t('createCustomerAccount')}</h1>
          <p className="text-xs text-stone-500">{t('registerSubtitle')}</p>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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

        <div className="grid gap-4 sm:grid-cols-2">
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

        <div className="grid gap-4 sm:grid-cols-2">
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
            <label className="mb-1 block text-xs font-bold text-stone-600">{t('preferredLanguage')}</label>
            <select
              value={form.preferredLanguage}
              onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}
              className="input-field"
            >
              <option value="en">{t('englishOption')}</option>
              <option value="am">{t('amharicOption')}</option>
            </select>
          </div>
        </div>

        <button type="submit" disabled={loading} className="btn-amber w-full justify-center py-3">
          {loading ? t('creatingAccount') : t('registerAndStartMilling')} <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-stone-500">
        {t('alreadyRegistered')}{' '}
        <button
          type="button"
          onClick={openLoginModal}
          className="font-bold text-wheat-700 hover:underline"
        >
          {t('login')}
        </button>
      </p>
    </div>
  );
}
