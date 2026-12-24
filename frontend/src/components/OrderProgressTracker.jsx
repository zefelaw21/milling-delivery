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
      <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">
        <XCircle className="h-6 w-6 shrink-0 text-red-600" />
        <div>
          <p className="text-sm font-bold">{labels.Cancelled || 'Cancelled'}</p>
          <p className="text-xs text-red-600">{t('orderCancelledNote')}</p>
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
