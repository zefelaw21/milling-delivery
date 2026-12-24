import { Printer, X, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function ReceiptModal({ receiptData, onClose }) {
  const { t, localizedText, formatMoney } = useLanguage();
  if (!receiptData) return null;
  const { receiptNumber, payment, order } = receiptData;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between border-b border-stone-100 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> {t('officialPaymentReceipt')}
            </span>
            <h3 className="mt-2 text-lg font-extrabold text-espresso">{t('brandFullName')}</h3>
            <p className="text-xs text-stone-500 tabular-nums">
              {t('receiptHash')}
              {receiptNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-espresso"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-stone-50 p-3 text-xs">
            <div>
              <p className="text-stone-400">{t('orderNumberLabel')}</p>
              <p className="whitespace-nowrap text-[11px] font-bold text-espresso tabular-nums sm:text-xs">{order?.orderNumber}</p>
            </div>
            <div>
              <p className="text-stone-400">{t('gatewayReference')}</p>
              <p className="font-bold text-espresso tabular-nums">{payment?.txRef}</p>
            </div>
            <div>
              <p className="text-stone-400">{t('providerLabel')}</p>
              <p className="font-semibold uppercase text-espresso">{payment?.provider}</p>
            </div>
            <div>
              <p className="text-stone-400">{t('paidAtLabel')}</p>
              <p className="font-semibold text-espresso">
                {payment?.paidAt ? new Date(payment.paidAt).toLocaleString() : '-'}
              </p>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-400">
              {t('mixBreakdown')} ({localizedText(order?.productSnapshot?.name, order?.productSnapshot?.nameAm)})
            </p>
            <div className="divide-y divide-stone-100 rounded-2xl border border-stone-100">
              {(order?.items || []).map((item) => (
                <div key={item._id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <span>
                    {localizedText(item.ingredientSnapshot?.name, item.ingredientSnapshot?.nameAm)} (
                    {item.quantityKg} {t('kg')} × {item.ingredientSnapshot?.pricePerKg} {t('etb')})
                  </span>
                  <span className="font-bold tabular-nums">{formatMoney(item.subtotal)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 border-t border-stone-100 pt-3 text-xs">
            <div className="flex justify-between text-stone-600">
              <span>{t('ingredientsSubtotal')}</span>
              <span className="tabular-nums">{formatMoney(order?.pricingSnapshot?.ingredientCost)}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>
                {t('grindingLabel')} ({order?.totalQuantityKg} {t('kg')})
              </span>
              <span className="tabular-nums">{formatMoney(order?.pricingSnapshot?.grindingCost)}</span>
            </div>
            {order?.pricingSnapshot?.preparationCost > 0 && (
              <div className="flex justify-between text-stone-600">
                <span>{t('preparationServices')}</span>
                <span className="tabular-nums">{formatMoney(order?.pricingSnapshot?.preparationCost)}</span>
              </div>
            )}
            <div className="flex justify-between text-stone-600">
              <span>
                {t('deliveryLabel')} ({order?.pricingSnapshot?.distanceKm} {t('km')})
              </span>
              <span className="tabular-nums">{formatMoney(order?.pricingSnapshot?.deliveryCost)}</span>
            </div>
            <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-extrabold text-espresso">
              <span>{t('totalPaid')}</span>
              <span className="tabular-nums">{formatMoney(payment?.amount)}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={() => window.print()} className="btn-secondary">
            <Printer className="h-4 w-4" /> {t('printReceipt')}
          </button>
          <button type="button" onClick={onClose} className="btn-primary">
            {t('close')}
          </button>
        </div>
      </div>
    </div>
  );
}
