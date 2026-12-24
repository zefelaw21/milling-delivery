import { Truck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import ConsoleShell from '../components/ConsoleShell';

const DELIVERY_LINKS = [
  { to: '/delivery', labelKey: 'assignedDeliveriesTitle', icon: Truck, end: true },
  { to: '/delivery/profile', labelKey: 'navProfile', icon: User },
];

export default function DeliveryLayout() {
  const { user } = useAuth();
  const { t } = useLanguage();

  return (
    <ConsoleShell
      links={DELIVERY_LINKS}
      brandIcon={Truck}
      brandTitle={t('deliveryConsoleTitle')}
      brandSubtitle={user?.fullName}
      mobileMenuLabel={t('deliveryConsoleTitle')}
      headerMobileTitle={t('deliveryConsoleTitle')}
      headerDesktopTitle={t('deliveryConsoleTitle')}
      headerSubtitle={user?.fullName}
      sidebarWidthClass="w-60"
      headerInnerClassName="mx-auto flex max-w-4xl items-center justify-between gap-2"
      mainClassName="mx-auto w-full max-w-4xl flex-1 p-4 sm:p-6"
    />
  );
}
