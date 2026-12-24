import {
  BarChart3,
  Boxes,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  Package,
  PanelBottom,
  Sliders,
  User,
  Users,
  Wheat,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import ConsoleShell from '../components/ConsoleShell';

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
  const { t } = useLanguage();

  return (
    <ConsoleShell
      links={ADMIN_LINKS}
      brandIcon={Wheat}
      brandTitle={t('brandName')}
      brandSubtitle={t('operationsConsole')}
      mobileMenuLabel={t('adminMenu')}
      headerMobileTitle={t('adminConsoleTitle')}
      headerDesktopTitle={t('adminConsoleSubtitle')}
      sidebarWidthClass="w-64"
      mainClassName="min-w-0 flex-1 p-3 sm:p-6 lg:p-8"
    />
  );
}
