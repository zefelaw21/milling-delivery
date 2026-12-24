import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Clock,
  Globe,
  Home,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Phone,
  ShieldCheck,
  Sparkles,
  Truck,
  User,
  UserPlus,
  Wheat,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import NotificationBell from '../components/NotificationBell';
import InstallPwaButton from '../components/InstallPwaButton';

const DEFAULT_FOOTER_SETTINGS = {
  aboutText:
    'Stone-milled Ethiopian Shiro, Beso, Kolo, and Berbere blended to your exact KG and delivered fresh across Addis Ababa.',
  aboutTextAm:
    'በመረጡት የኪሎግራም መጠን በዘመናዊ ወፍጮ የተፈጨ ሽሮ፣ በሶ፣ ቆሎ እና በርበሬ በአዲስ አበባ በፍጥነት ይደርስልዎታል።',
  address: 'Piassa / Arada, Addis Ababa, Ethiopia',
  addressAm: 'ፒያሳ / አራዳ፣ አዲስ አበባ፣ ኢትዮጵያ',
  phone: '+251 911 000 001',
  secondaryPhone: '+251 911 000 002',
  email: 'info@alemmill.et',
  workingHours: 'Mon – Sun: 7:00 AM – 8:00 PM',
  workingHoursAm: 'ሰኞ – እሑድ፡ ከጠዋቱ 1፡00 – ምሽቱ 2፡00',
  socialLinks: [],
  copyrightText: 'Freshly Milled • Exact KG Pricing in ETB • Live Delivery Tracking',
  copyrightTextAm: 'በትኩስነት የተፈጨ • ትክክለኛ የኪ.ግ ዋጋ በብር • የቀጥታ አቅርቦት ክትትል',
};

function SocialPlatformIcon({ platform }) {
  switch (String(platform || '').toLowerCase()) {
    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.7V4.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H8v3h2.4v8h3.1z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" className="fill-current stroke-none" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.34-6.34V8.81a8.2 8.2 0 004.76 1.52V6.89a4.85 4.85 0 01-1-.2z" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M12 2a10 10 0 00-8.66 15l-1.3 4.74 4.87-1.28A10 10 0 1012 2zm5.66 14.12c-.24.67-1.38 1.28-1.91 1.36-.49.07-1.11.1-1.79-.11-.42-.13-.95-.31-1.63-.6-2.87-1.24-4.74-4.14-4.88-4.33-.14-.19-1.17-1.56-1.17-2.97s.74-2.1 1-2.39c.26-.29.57-.36.76-.36h.55c.17 0 .41-.07.64.49.24.57.81 1.98.88 2.12.07.14.12.31.02.5-.09.19-.14.31-.28.48-.14.17-.3.38-.43.51-.14.14-.29.29-.12.58.17.29.74 1.22 1.59 1.98 1.1.98 2.02 1.28 2.31 1.43.29.14.45.12.62-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.64-.14.26.1 1.67.79 1.96.93.29.14.48.22.55.34.07.12.07.7-.17 1.37z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-current" aria-hidden="true">
          <path d="M21.58 7.19a2.75 2.75 0 00-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 002.42 7.2 28.6 28.6 0 002 12a28.6 28.6 0 00.42 4.81 2.75 2.75 0 001.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 001.94-1.95A28.6 28.6 0 0022 12a28.6 28.6 0 00-.42-4.81zM10 15V9l5.2 3L10 15z" />
        </svg>
      );
    case 'twitter':
      return (
        <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] fill-current" aria-hidden="true">
          <path d="M19 3a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h14m-.5 15.5v-5.3a3.26 3.26 0 00-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 011.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 001.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 00-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
        </svg>
      );
    default:
      return <Globe className="h-[18px] w-[18px]" />;
  }
}

export default function CustomerLayout() {
  const { user, isAuthenticated, logout } = useAuth();
  const { lang, toggleLanguage, t, localizedText } = useLanguage();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [siteSettings, setSiteSettings] = useState(DEFAULT_FOOTER_SETTINGS);

  useEffect(() => {
    api
      .get('/site-settings')
      .then((res) => {
        if (res.data?.data) setSiteSettings(res.data.data);
      })
      .catch(() => {});

    const onSettingsUpdated = (evt) => {
      if (evt.detail) setSiteSettings(evt.detail);
    };
    window.addEventListener('site-settings-updated', onSettingsUpdated);
    return () => window.removeEventListener('site-settings-updated', onSettingsUpdated);
  }, []);

  const activeSocialLinks = (siteSettings.socialLinks || []).filter(
    (s) => s && s.isActive !== false && String(s.url || '').trim() !== ''
  );

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
      isActive
        ? 'bg-espresso text-white'
        : 'text-stone-600 hover:bg-stone-100 hover:text-espresso'
    }`;

  return (
    <div className="min-h-screen overflow-x-hidden bg-ivory text-espresso">
      <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-ivory/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-espresso text-wheat-400 shadow-sm">
              <Wheat className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-extrabold tracking-tight text-espresso">
                {t('brandName')}
              </span>
              <span className="hidden text-[11px] font-medium text-stone-500 sm:block">
                {t('brandTagline')}
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1.5 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              <Home className="h-3.5 w-3.5" />
              {t('navHome')}
            </NavLink>
            <NavLink to="/builder" className={navLinkClass}>
              <Sparkles className="h-3.5 w-3.5" />
              {t('navBuilder')}
            </NavLink>
            {isAuthenticated && (
              <>
                <NavLink to="/orders" className={navLinkClass}>
                  <ClipboardList className="h-3.5 w-3.5" />
                  {t('navOrders')}
                </NavLink>
                <NavLink to="/profile" className={navLinkClass}>
                  <User className="h-3.5 w-3.5" />
                  {t('navProfile')}
                </NavLink>
              </>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin" className={navLinkClass}>
                <ShieldCheck className="h-3.5 w-3.5" />
                {t('navAdmin')}
              </NavLink>
            )}
            {user?.role === 'delivery' && (
              <NavLink to="/delivery" className={navLinkClass}>
                <Truck className="h-3.5 w-3.5" />
                {t('navDelivery')}
              </NavLink>
            )}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <InstallPwaButton />
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-2.5 py-2 text-xs font-bold text-espresso transition hover:bg-stone-50 sm:px-3"
              title={t('switchLanguage')}
            >
              <Globe className="h-3.5 w-3.5 text-wheat-600" />
              {lang === 'en' ? 'አማ' : 'EN'}
            </button>

            {isAuthenticated ? (
              <>
                <NotificationBell />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 transition hover:bg-stone-50 sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-xs sm:font-semibold"
                  title={t('logout')}
                  aria-label={t('logout')}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t('logout')}</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-espresso transition hover:bg-stone-50 sm:hidden"
                  title={t('login')}
                  aria-label={t('login')}
                >
                  <LogIn className="h-4 w-4" />
                </Link>
                <div className="hidden items-center gap-2 sm:flex">
                  <Link to="/login" className="btn-secondary py-2 text-xs">
                    <LogIn className="h-3.5 w-3.5" />
                    {t('login')}
                  </Link>
                  <Link to="/register" className="btn-primary py-2 text-xs">
                    <UserPlus className="h-3.5 w-3.5" />
                    {t('register')}
                  </Link>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white md:hidden"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-stone-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-1.5">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-stone-50"
              >
                <Home className="h-4 w-4 text-stone-500" />
                {t('navHome')}
              </Link>
              <Link
                to="/builder"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-stone-50"
              >
                <Sparkles className="h-4 w-4 text-wheat-600" />
                {t('navBuilder')}
              </Link>
              {isAuthenticated ? (
                <>
                  <Link
                    to="/orders"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-stone-50"
                  >
                    <ClipboardList className="h-4 w-4 text-stone-500" />
                    {t('navOrders')}
                  </Link>
                  <Link
                    to="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-stone-50"
                  >
                    <User className="h-4 w-4 text-stone-500" />
                    {t('navProfile')}
                  </Link>
                  {user?.role === 'admin' && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-wheat-700 hover:bg-wheat-50"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      {t('navAdmin')}
                    </Link>
                  )}
                  {user?.role === 'delivery' && (
                    <Link
                      to="/delivery"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-wheat-700 hover:bg-wheat-50"
                    >
                      <Truck className="h-4 w-4" />
                      {t('navDelivery')}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      handleLogout();
                    }}
                    className="mt-1 flex items-center gap-2.5 rounded-xl bg-stone-100 px-3 py-2 text-left text-sm font-semibold text-red-700"
                  >
                    <LogOut className="h-4 w-4" />
                    {t('logout')}
                  </button>
                </>
              ) : (
                <div className="mt-2 flex gap-2">
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary flex-1 justify-center text-xs">
                    <LogIn className="h-3.5 w-3.5" />
                    {t('login')}
                  </Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary flex-1 justify-center text-xs">
                    <UserPlus className="h-3.5 w-3.5" />
                    {t('register')}
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-stone-200/80 bg-espresso text-stone-300">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {/* Brand & About */}
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-white">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-wheat-500/20 text-wheat-400">
                  <Wheat className="h-5 w-5" />
                </div>
                <div>
                  <span className="block text-base font-extrabold">{t('brandName')}</span>
                  <span className="block text-[11px] text-stone-400">{t('brandTagline')}</span>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-stone-400">
                {localizedText(siteSettings.aboutText, siteSettings.aboutTextAm)}
              </p>
            </div>

            {/* Quick Links */}
            <div className="space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-wheat-300">
                {t('footerQuickLinksTitle')}
              </h3>
              <ul className="space-y-2 text-xs">
                <li>
                  <Link to="/" className="transition hover:text-white">
                    {t('navHome')}
                  </Link>
                </li>
                <li>
                  <Link to="/builder" className="transition hover:text-white">
                    {t('navBuilder')}
                  </Link>
                </li>
                {isAuthenticated ? (
                  <>
                    <li>
                      <Link to="/orders" className="transition hover:text-white">
                        {t('navOrders')}
                      </Link>
                    </li>
                    <li>
                      <Link to="/profile" className="transition hover:text-white">
                        {t('navProfile')}
                      </Link>
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <Link to="/login" className="transition hover:text-white">
                        {t('login')}
                      </Link>
                    </li>
                    <li>
                      <Link to="/register" className="transition hover:text-white">
                        {t('register')}
                      </Link>
                    </li>
                  </>
                )}
              </ul>
            </div>

            {/* Contact & Address */}
            <div className="space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-wheat-300">
                {t('footerContactTitle')}
              </h3>
              <ul className="space-y-2.5 text-xs">
                {(siteSettings.address || siteSettings.addressAm) && (
                  <li className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-wheat-400" />
                    <span>{localizedText(siteSettings.address, siteSettings.addressAm)}</span>
                  </li>
                )}
                {siteSettings.phone && (
                  <li className="flex items-center gap-2">
                    <Phone className="h-4 w-4 shrink-0 text-wheat-400" />
                    <a
                      href={`tel:${siteSettings.phone.replace(/\s+/g, '')}`}
                      className="tabular-nums transition hover:text-white"
                    >
                      {siteSettings.phone}
                    </a>
                  </li>
                )}
                {siteSettings.secondaryPhone && (
                  <li className="flex items-center gap-2">
                    <Phone className="h-4 w-4 shrink-0 text-wheat-400" />
                    <a
                      href={`tel:${siteSettings.secondaryPhone.replace(/\s+/g, '')}`}
                      className="tabular-nums transition hover:text-white"
                    >
                      {siteSettings.secondaryPhone}
                    </a>
                  </li>
                )}
                {siteSettings.email && (
                  <li className="flex items-center gap-2">
                    <Mail className="h-4 w-4 shrink-0 text-wheat-400" />
                    <a
                      href={`mailto:${siteSettings.email}`}
                      className="truncate transition hover:text-white"
                    >
                      {siteSettings.email}
                    </a>
                  </li>
                )}
                {(siteSettings.workingHours || siteSettings.workingHoursAm) && (
                  <li className="flex items-start gap-2">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-wheat-400" />
                    <span>
                      {t('footerHoursLabel')}:{' '}
                      {localizedText(siteSettings.workingHours, siteSettings.workingHoursAm)}
                    </span>
                  </li>
                )}
              </ul>
            </div>

            {/* Social & Media Links */}
            <div className="space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-wheat-300">
                {t('footerFollowUsTitle')}
              </h3>
              {activeSocialLinks.length === 0 ? (
                <p className="text-xs text-stone-400">{t('noMediaLinksHint')}</p>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  {activeSocialLinks.map((item, idx) => (
                    <a
                      key={`${item.platform}-${idx}`}
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      title={item.label || item.platform}
                      aria-label={item.label || item.platform}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-stone-200 transition hover:border-wheat-400/60 hover:bg-white/10 hover:text-white"
                    >
                      <SocialPlatformIcon platform={item.platform} />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-stone-400 sm:flex-row">
            <span>
              © {new Date().getFullYear()} {t('brandName')} •{' '}
              {localizedText(siteSettings.address, siteSettings.addressAm) || t('footerLocation')}
            </span>
            <span>
              {localizedText(siteSettings.copyrightText, siteSettings.copyrightTextAm) ||
                t('footerTagline')}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
