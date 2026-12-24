import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, LogIn, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export default function LoginPage() {
  const { login } = useAuth();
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
      if (user.role === 'admin') navigate('/admin');
      else if (user.role === 'delivery') navigate('/delivery');
      else navigate('/builder');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-card sm:p-8">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-wheat-100 text-wheat-700">
            <LogIn className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-espresso">{t('signInTitle')}</h1>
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
            <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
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
            <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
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

        <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-3">
          <LogIn className="h-4 w-4" /> {loading ? t('signingIn') : t('signInTitle')}
        </button>

        <p className="text-center text-xs text-stone-500">
          {t('newCustomerQuestion')}{' '}
          <Link to="/register" className="font-bold text-wheat-700 hover:underline">
            {t('createAnAccount')}
          </Link>
        </p>
      </form>
    </div>
  );
}
