import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, ShieldAlert, XCircle } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useOrderBuilder } from '../../context/OrderBuilderContext';

export default function PaymentCallbackPage() {
  const { t, formatMoney } = useLanguage();
  const { resetBuilder } = useOrderBuilder();
  const [searchParams] = useSearchParams();
  const txRef = searchParams.get('txRef') || searchParams.get('trx_ref');
  const orderId = searchParams.get('orderId');
  const isSandbox = searchParams.get('sandbox') === 'true';
  const requestedProvider = searchParams.get('provider') || 'chapa';

  const [state, setState] = useState(isSandbox ? 'sandbox' : 'verifying');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!txRef || isSandbox) return;
    api
      .get(`/payments/verify/${txRef}`)
      .then((res) => {
        setResult(res.data.data);
        resetBuilder();
        setState('success');
      })
      .catch((err) => {
        setError(err.message);
        setState('error');
      });
  }, [txRef, isSandbox]);

  const handleSandboxAction = async (outcome) => {
    setState('verifying');
    setError('');
    try {
      const res = await api.post('/payments/sandbox/complete', { txRef, outcome });
      setResult(res.data.data);
      if (outcome === 'success') resetBuilder();
      setState(outcome === 'success' ? 'success' : 'cancelled');
    } catch (err) {
      setError(err.message);
      setState('error');
    }
  };

  return (
    <div className="mx-auto max-w-lg py-10">
      <div className="surface-card p-8 text-center">
        {state === 'verifying' && (
          <div className="space-y-3 py-6">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-wheat-600" />
            <h1 className="text-xl font-extrabold text-espresso">{t('verifyingPayment')}</h1>
            <p className="text-xs text-stone-500">{t('verifyingPaymentDesc')}</p>
          </div>
        )}

        {state === 'sandbox' && (
          <div className="space-y-5">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold uppercase text-amber-800">
                {t('devSandbox')} ({requestedProvider})
              </span>
              <h1 className="mt-3 text-xl font-extrabold text-espresso">{t('gatewayCheckoutSim')}</h1>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                {t('sandboxDesc', { provider: requestedProvider.toUpperCase() })}
              </p>
              <p className="mt-2 text-xs font-bold text-stone-500 tabular-nums">
                {t('refLabel')}: {txRef}
              </p>
            </div>

            <div className="grid gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => handleSandboxAction('success')}
                className="btn-amber w-full justify-center py-3"
              >
                {t('verifyCompletePaymentBtn')}
              </button>
              <button
                type="button"
                onClick={() => handleSandboxAction('failed')}
                className="btn-secondary w-full justify-center text-red-700"
              >
                {t('simulateFailedPaymentBtn')}
              </button>
            </div>
          </div>
        )}

        {state === 'success' && (
          <div className="space-y-4">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h1 className="text-2xl font-extrabold text-espresso">{t('paymentVerifiedTitle')}</h1>
            <p className="text-xs text-stone-600">
              {t('receiptNumberWord')} <strong>{result?.payment?.receiptNumber}</strong> •{' '}
              {t('paidWord')} <strong>{formatMoney(result?.payment?.amount)}</strong>
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link to={`/orders/${result?.order?._id || orderId}`} className="btn-primary">
                {t('trackOrderLive')}
              </Link>
              <Link to="/orders" className="btn-secondary">
                {t('viewMyOrders')}
              </Link>
            </div>
          </div>
        )}

        {(state === 'cancelled' || state === 'error') && (
          <div className="space-y-4">
            <XCircle className="mx-auto h-12 w-12 text-red-600" />
            <h1 className="text-xl font-extrabold text-espresso">
              {state === 'cancelled' ? t('paymentCancelled') : t('verificationFailed')}
            </h1>
            <p className="text-xs text-stone-600">{error || t('paymentNotCompletedDefault')}</p>
            <div className="flex justify-center gap-3 pt-2">
              <Link to="/builder" className="btn-primary">
                {t('returnToCustomMill')}
              </Link>
              <Link to="/orders" className="btn-secondary">
                {t('navOrders')}
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
