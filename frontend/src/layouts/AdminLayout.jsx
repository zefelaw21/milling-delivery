import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  ClipboardList,
  CreditCard,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelBottom,
  Sliders,
  Store,
  User,
  Users,
  Wheat,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import NotificationBell from '../components/NotificationBell';
import InstallPwaButton from '../components/InstallPwaButton';

const ADMIN_LINKS = [
  { to: '/admin', labelKey: 'navAdminOverview', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', labelKey: 'navAdminOrders', icon: ClipboardList },
  { to: '/admin/products', labelKey: 'navAdminProducts', icon: Package },
  { to: '/admin/ingredients', labelKey: 'navAdminIngredients', icon: Boxes },
  { to: '/admin/pricing', labelKey: 'navAdminPricing', icon: Sliders },
  { to: '/admin/payments', labelKey: 'navAdminPayments', icon: CreditCard },
  { to: '/admin/users', labelKey: 'navAdminUsers', icon: Users },
  { to: '/admin/reports', labelKey: 'navAdminReports', icon: BarChart3 },
  { to: '/admin/footer', labelKey: 'navAdminFooter', icon: PanelBottom },
  { to: '/admin/profile', labelKey: 'navProfile', icon: User },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    navigate('/', { replace: true });
    logout();
  };

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
      isActive
        ? 'bg-espresso text-white shadow-sm'
        : 'text-stone-600 hover:bg-stone-100 hover:text-espresso'
    }`;

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-[#F6F7F9] text-espresso">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-stone-200/80 bg-white lg:flex">
        <div className="flex items-center gap-2.5 border-b border-stone-100 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-espresso text-wheat-400">
            <Wheat className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-extrabold text-espresso">{t('brandName')}</p>
            <p className="text-[11px] font-medium text-stone-400">{t('operationsConsole')}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {ADMIN_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
                <Icon className="h-4 w-4" />
                {t(item.labelKey)}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-stone-100 p-4">
          <div className="rounded-xl bg-stone-50 p-3">
            <p className="truncate text-xs font-bold text-espresso">{user?.fullName}</p>
            <p className="truncate text-[11px] text-stone-500">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-stone-200 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <LogOut className="h-3.5 w-3.5" /> {t('signOut')}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-espresso/40 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col justify-between overflow-y-auto bg-white p-4 shadow-elevated">
            <div>
              <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-espresso text-wheat-400">
                    <Wheat className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-extrabold">{t('adminMenu')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="rounded-lg p-1 hover:bg-stone-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {ADMIN_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setSidebarOpen(false)}
                      className={linkClass}
                    >
                      <Icon className="h-4 w-4" />
                      {t(item.labelKey)}
                    </NavLink>
                  );
                })}
              </nav>
            </div>

            <div className="mt-6 border-t border-stone-100 pt-4">
              <div className="rounded-xl bg-stone-50 p-3">
                <p className="truncate text-xs font-bold text-espresso">{user?.fullName}</p>
                <p className="truncate text-[11px] text-stone-500">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-stone-200 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                <LogOut className="h-3.5 w-3.5" /> {t('signOut')}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-stone-200/80 bg-white/90 px-3 py-3 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="shrink-0 rounded-xl border border-stone-200 p-2 lg:hidden"
              aria-label={t('openMenu')}
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="truncate text-xs font-extrabold text-espresso sm:hidden">
              {t('adminConsoleTitle')}
            </span>
            <span className="hidden truncate text-sm font-bold text-stone-500 sm:inline">
              {t('adminConsoleSubtitle')}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <InstallPwaButton />
            <NavLink
              to="/"
              title={t('viewStorefront')}
              aria-label={t('viewStorefront')}
              className="btn-secondary px-2.5 py-1.5 text-xs sm:px-3.5"
            >
              <Store className="h-3.5 w-3.5 text-wheat-600" />
              <span className="hidden sm:inline">{t('storefront')}</span>
            </NavLink>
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
              onClick={handleLogout}
              title={t('signOut')}
              aria-label={t('signOut')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 transition hover:bg-stone-50 sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs sm:font-semibold"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('signOut')}</span>
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-3 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
