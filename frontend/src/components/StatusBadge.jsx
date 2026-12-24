import { useLanguage } from '../context/LanguageContext';
import { translations } from '../utils/i18n';

const STATUS_STYLES = {
  'Awaiting Payment': 'bg-amber-50 text-amber-800 border-amber-200',
  'Payment Successful': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Order Confirmed': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Preparing Ingredients': 'bg-orange-50 text-orange-800 border-orange-200',
  'Grinding in Progress': 'bg-wheat-100 text-wheat-800 border-wheat-300',
  'Grinding Completed': 'bg-teal-50 text-teal-800 border-teal-200',
  'Assigned for Delivery': 'bg-sky-50 text-sky-800 border-sky-200',
  'Out for Delivery': 'bg-blue-50 text-blue-700 border-blue-200',
  Delivered: 'bg-green-50 text-green-800 border-green-200',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
};

const DOT_COLORS = {
  'Awaiting Payment': 'bg-amber-500',
  'Payment Successful': 'bg-emerald-500',
  'Order Confirmed': 'bg-emerald-600',
  'Preparing Ingredients': 'bg-orange-500',
  'Grinding in Progress': 'bg-wheat-600',
  'Grinding Completed': 'bg-teal-600',
  'Assigned for Delivery': 'bg-sky-600',
  'Out for Delivery': 'bg-blue-600',
  Delivered: 'bg-green-600',
  Cancelled: 'bg-red-600',
};

export default function StatusBadge({ status }) {
  const { lang } = useLanguage();
  const label = translations[lang]?.statusLabels?.[status] || status;
  const style = STATUS_STYLES[status] || 'bg-stone-100 text-stone-700 border-stone-200';
  const dot = DOT_COLORS[status] || 'bg-stone-400';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${style}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
