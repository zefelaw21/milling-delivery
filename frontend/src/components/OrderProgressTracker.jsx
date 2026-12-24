import { CheckCircle2, Circle, XCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { translations } from '../utils/i18n';

const WORKFLOW_STEPS = [
  'Awaiting Payment',
  'Payment Successful',
  'Order Confirmed',
  'Preparing Ingredients',
  'Grinding in Progress',
  'Grinding Completed',
  'Assigned for Delivery',
  'Out for Delivery',
  'Delivered',
];

export default function OrderProgressTracker({ status }) {
  const { lang, t } = useLanguage();
  const labels = translations[lang]?.statusLabels || {};

  if (status === 'Cancelled') {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-red-800 sm:gap-3 sm:rounded-2xl sm:p-4">
        <XCircle className="h-4 w-4 shrink-0 text-red-600 sm:h-6 sm:w-6" />
        <div className="flex flex-wrap items-baseline gap-1 sm:block">
          <p className="text-[11px] font-extrabold sm:text-sm sm:font-bold">
            {labels.Cancelled || 'Cancelled'}
          </p>
          <span className="text-[11px] text-red-400 sm:hidden">•</span>
          <p className="text-[11px] text-red-700 sm:text-xs sm:text-red-600">
            {t('orderCancelledNote')}
          </p>
        </div>
      </div>
    );
  }

  const currentIdx = WORKFLOW_STEPS.indexOf(status);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-9">
        {WORKFLOW_STEPS.map((step, idx) => {
          const completed = idx <= currentIdx;
          const isCurrent = idx === currentIdx;
          return (
            <div
              key={step}
              className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs transition sm:flex-col sm:items-start sm:gap-1.5 ${
                isCurrent
                  ? 'border-wheat-500 bg-wheat-50 text-espresso ring-2 ring-wheat-200'
                  : completed
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                  : 'border-stone-200 bg-stone-50/60 text-stone-400'
              }`}
            >
              {completed ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-stone-300" />
              )}
              <span className="font-semibold leading-tight">{labels[step] || step}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
