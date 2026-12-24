import { Link, Outlet, useNavigate } from 'react-router-dom';
import { Globe, LogOut, Store, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import NotificationBell from '../components/NotificationBell';
import InstallPwaButton from '../components/InstallPwaButton';

export default function DeliveryLayout() {
  const { user, logout } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-espresso">
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-espresso text-wheat-400">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold">{t('deliveryConsoleTitle')}</p>
              <p className="text-xs text-stone-500">{user?.fullName}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <InstallPwaButton />
            <Link
              to="/"
              title={t('viewStorefront')}
              aria-label={t('viewStorefront')}
              className="btn-secondary px-2.5 py-1.5 text-xs sm:px-3.5"
            >
              <Store className="h-3.5 w-3.5 text-wheat-600" />
              <span className="hidden sm:inline">{t('storefront')}</span>
            </Link>
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-bold sm:px-3"
              title={t('switchLanguage')}
            >
              <Globe className="h-3.5 w-3.5 text-wheat-600" />
              {lang === 'en' ? 'አማ' : 'EN'}
            </button>
            <NotificationBell />
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 transition hover:bg-stone-50 sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs sm:font-semibold"
              title={t('signOut')}
              aria-label={t('signOut')}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('signOut')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl p-4 sm:p-6">
        <Outlet />
      </main>
    </div>
  );
}
