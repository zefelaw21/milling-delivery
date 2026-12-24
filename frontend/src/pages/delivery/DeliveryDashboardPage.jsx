import { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, KeyRound, MapPin, Navigation, Phone, Package, RefreshCw, Loader2, Trash2, User, X } from 'lucide-react';
import api from '../../services/api';
import { useRealtimeRefresh, useAutoReadNotifications } from '../../context/SocketContext';
import { useLanguage } from '../../context/LanguageContext';
import StatusBadge from '../../components/StatusBadge';
import GoogleMapPicker from '../../components/GoogleMapPicker';

const DRIVER_REALTIME_EVENTS = [
  'delivery:assigned',
  'delivery:updated',
  'order:updated',
  'order:status_updated',
  'notification:new',
];

export default function DeliveryDashboardPage() {
  const { t, localizedText } = useLanguage();
  const [scope, setScope] = useState('active');
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [codeInputs, setCodeInputs] = useState({});
  const [recipientInputs, setRecipientInputs] = useState({});
  const [awaitingCode, setAwaitingCode] = useState({});
  const [submittingId, setSubmittingId] = useState(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);

  const loadDeliveries = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const res = await api.get(`/deliveries/my-assigned?scope=${scope}`);
        setDeliveries(res.data.data || []);
      } catch (err) {
        if (!silent) setError(err.message);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [scope]
  );

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries]);

  const silentRefresh = useCallback(() => {
    loadDeliveries({ silent: true });
  }, [loadDeliveries]);

  useRealtimeRefresh(DRIVER_REALTIME_EVENTS, silentRefresh);
  useAutoReadNotifications({
    types: ['delivery_assigned', 'out_for_delivery', 'delivered', 'order_cancelled'],
  });

  const handleStartDelivery = async (deliveryId) => {
    setError('');
    setMessage('');
    setSubmittingId(deliveryId);
    try {
      await api.patch(`/deliveries/${deliveryId}/status`, { status: 'Out for Delivery' });
      setMessage(t('deliveryStartedMsg'));
      loadDeliveries({ silent: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingId(null);
    }
  };

  const handleRequestCustomerCode = async (deliveryId) => {
    setError('');
    setMessage('');
    setSubmittingId(deliveryId);
    try {
      const res = await api.post(`/deliveries/${deliveryId}/request-completion-code`);
      setAwaitingCode((prev) => ({ ...prev, [deliveryId]: true }));
      setMessage(res.data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingId(null);
    }
  };

  const handleVerifyAndDeliver = async (e, deliveryId) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const code = (codeInputs[deliveryId] || '').trim();
    if (!code) {
      setError(t('enterOtpError'));
      return;
    }

    setSubmittingId(deliveryId);
    try {
      await api.patch(`/deliveries/${deliveryId}/status`, {
        status: 'Delivered',
        verificationCode: code,
        recipientConfirmationName: (recipientInputs[deliveryId] || '').trim(),
      });
      setAwaitingCode((prev) => ({ ...prev, [deliveryId]: false }));
      setCodeInputs((prev) => ({ ...prev, [deliveryId]: '' }));
      setMessage(t('codeVerifiedDeliveredMsg'));
      loadDeliveries({ silent: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingId(null);
    }
  };

  const handleClearSingleHistory = async (deliveryId) => {
    try {
      await api.delete(`/deliveries/${deliveryId}/hide`);
      setDeliveries((prev) => prev.filter((item) => item._id !== deliveryId));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleClearAllHistory = async () => {
    try {
      await api.delete('/deliveries/clear-history');
      setDeliveries([]);
      setConfirmClearHistory(false);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold text-espresso sm:text-xl">
                {t('assignedDeliveriesTitle')}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                {t('liveWord')}
              </span>
            </div>
            <p className="text-[11px] text-stone-500 sm:text-xs">{t('assignedDeliveriesSubtitle')}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="grid w-full grid-cols-2 gap-1 rounded-full border border-stone-200 bg-white p-1 shadow-sm sm:inline-flex sm:w-auto">
            {[
              { id: 'active', label: t('activeQueueTab') },
              { id: 'history', label: t('completedHistoryTab') },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setScope(tab.id);
                  setConfirmClearHistory(false);
                }}
                className={`rounded-full px-3 py-1.5 text-center text-xs font-bold transition ${
                  scope === tab.id ? 'bg-espresso text-white shadow-sm' : 'text-stone-600 hover:bg-stone-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {scope === 'history' && deliveries.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearHistory((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" /> {t('clearHistoryBtn')}
            </button>
          )}
        </div>
      </div>

      {confirmClearHistory && scope === 'history' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs">
          <span className="font-bold text-red-800">{t('confirmClearOrdersTitle')}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmClearHistory(false)}
              className="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-600"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              onClick={handleClearAllHistory}
              className="rounded-full bg-red-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-red-700"
            >
              {t('confirmDeleteBtn')}
            </button>
          </div>
        </div>
      )}

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-stone-200/70" />
          ))}
        </div>
      ) : deliveries.length === 0 ? (
        <div className="surface-card p-8 text-center sm:p-10">
          <Package className="mx-auto h-10 w-10 text-wheat-600" />
          <p className="mt-3 text-sm font-bold text-espresso">
            {scope === 'active' ? t('noActiveDeliveries') : t('noCompletedDeliveries')}
          </p>
        </div>
      ) : (
        <div className="space-y-4 sm:space-y-5">
          {deliveries.map((d) => {
            const isCompleted = ['Delivered', 'Cancelled'].includes(d.status);
            const isAwaitingOtp = Boolean(awaitingCode[d._id]);
            const isBusy = submittingId === d._id;
            const productName = localizedText(
              d.order?.productSnapshot?.name,
              d.order?.productSnapshot?.nameAm
            );

            if (isCompleted) {
              return (
                <div key={d._id} className="surface-card space-y-2.5 p-3.5 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="whitespace-nowrap text-[11px] font-extrabold text-espresso tabular-nums sm:text-sm">
                        {d.order?.orderNumber}
                      </span>
                      <StatusBadge status={d.status} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-stone-500 tabular-nums sm:text-xs">
                        {d.deliveredAt
                          ? new Date(d.deliveredAt).toLocaleString()
                          : new Date(d.updatedAt).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleClearSingleHistory(d._id)}
                        aria-label={t('removeOrderAria')}
                        className="flex h-6 w-6 items-center justify-center rounded-full text-stone-400 transition hover:bg-red-50 hover:text-red-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
                    <div>
                      <p className="font-bold text-espresso">
                        {d.customer?.fullName} • {productName} ({d.order?.totalQuantityKg} {t('kg')})
                      </p>
                      <p className="mt-0.5 text-stone-500">
                        {d.dropoffLocation?.addressText} •{' '}
                        <span className="tabular-nums">
                          {d.distanceKm} {t('km')}
                        </span>
                      </p>
                    </div>
                    {d.recipientConfirmationName && (
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">
                        {t('receivedByLabel')}: {d.recipientConfirmationName}
                      </span>
                    )}
                  </div>
                </div>
              );
            }

            return (
              <div key={d._id} className="surface-card overflow-hidden">
                {/* Clean Top Strip */}
                <div className="flex items-start justify-between gap-2 border-b border-stone-100 bg-stone-50/70 px-3.5 py-3 sm:px-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="whitespace-nowrap text-[11px] font-extrabold text-espresso tabular-nums sm:text-sm">
                        {d.order?.orderNumber}
                      </span>
                      <StatusBadge status={d.status} />
                    </div>
                    <p className="mt-1 text-[11px] font-semibold text-stone-600 sm:text-xs">
                      {productName} •{' '}
                      <span className="font-bold text-espresso tabular-nums">
                        {d.order?.totalQuantityKg} {t('kg')}
                      </span>{' '}
                      •{' '}
                      <span className="tabular-nums">
                        {d.distanceKm} {t('km')}
                      </span>
                    </p>
                  </div>

                  <a
                    href={`tel:${d.dropoffLocation?.contactPhone}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-100 sm:px-3 sm:text-xs"
                  >
                    <Phone className="h-3.5 w-3.5 text-emerald-700" />
                    <span className="tabular-nums">{d.dropoffLocation?.contactPhone}</span>
                  </a>
                </div>

                <div className="space-y-3 p-3.5 sm:space-y-4 sm:p-5">
                  {/* Structured Customer & Dropoff Box */}
                  <div className="space-y-1.5 rounded-xl border border-stone-200/70 bg-stone-50/60 p-3 text-xs">
                    <p className="flex items-center gap-1.5 font-bold text-espresso">
                      <User className="h-3.5 w-3.5 shrink-0 text-stone-500" />
                      <span>
                        {t('customerWord')}: {d.customer?.fullName}
                      </span>
                    </p>
                    <p className="flex items-start gap-1.5 text-stone-700">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-wheat-700" />
                      <span className="leading-relaxed">
                        {d.dropoffLocation?.addressText}{' '}
                        {d.dropoffLocation?.additionalDetails ? (
                          <span className="font-medium text-stone-500">
                            — {d.dropoffLocation.additionalDetails}
                          </span>
                        ) : null}
                      </span>
                    </p>
                  </div>

                  <GoogleMapPicker
                    readOnly
                    latitude={d.dropoffLocation?.latitude}
                    longitude={d.dropoffLocation?.longitude}
                    millLocation={d.pickupLocation}
                    routePolyline={d.routePolyline}
                  />

                  {d.status === 'Out for Delivery' && isAwaitingOtp && (
                    <form
                      onSubmit={(e) => handleVerifyAndDeliver(e, d._id)}
                      className="space-y-3 rounded-2xl border border-wheat-300 bg-gradient-to-br from-amber-50/80 to-white p-3.5 shadow-sm sm:p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 text-xs font-extrabold text-espresso">
                          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-wheat-800">
                            <KeyRound className="h-3.5 w-3.5" />
                          </span>
                          {t('enterHandoverCodeTitle')}
                        </p>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRequestCustomerCode(d._id)}
                          className="inline-flex items-center gap-1 rounded-full border border-wheat-300 bg-white px-2.5 py-1 text-[10px] font-bold text-wheat-800 hover:bg-amber-50"
                        >
                          <RefreshCw className="h-3 w-3" /> {t('resendCodeBtn')}
                        </button>
                      </div>
                      <p className="text-[11px] leading-relaxed text-stone-600">
                        {t('handoverOtpInstructions')}
                      </p>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          placeholder={t('otpInputPlaceholder')}
                          value={codeInputs[d._id] || ''}
                          onChange={(e) =>
                            setCodeInputs((prev) => ({
                              ...prev,
                              [d._id]: e.target.value.replace(/\D/g, ''),
                            }))
                          }
                          className="input-field h-11 text-center text-base font-extrabold tracking-[0.35em] tabular-nums"
                        />
                        <input
                          type="text"
                          placeholder={t('recipientNamePlaceholder')}
                          value={recipientInputs[d._id] || ''}
                          onChange={(e) =>
                            setRecipientInputs((prev) => ({ ...prev, [d._id]: e.target.value }))
                          }
                          className="input-field h-11 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="btn-primary w-full justify-center bg-emerald-700 py-2.5 text-xs shadow-sm hover:bg-emerald-800"
                      >
                        {isBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        {t('verifyCodeCompleteBtn')}
                      </button>
                    </form>
                  )}

                  {/* Mobile-Clean Action Bar */}
                  <div className="grid grid-cols-2 gap-2 border-t border-stone-100 pt-3 sm:flex sm:items-center sm:justify-between">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&origin=${d.pickupLocation?.latitude},${d.pickupLocation?.longitude}&destination=${d.dropoffLocation?.latitude},${d.dropoffLocation?.longitude}&travelmode=driving`}
                      target="_blank"
                      rel="noreferrer"
                      className={`btn-secondary justify-center py-2 text-xs ${
                        d.status === 'Out for Delivery' && isAwaitingOtp ? 'col-span-2 sm:col-span-1' : ''
                      }`}
                    >
                      <Navigation className="h-3.5 w-3.5 text-wheat-700" /> {t('openDirectionsBtn')}
                    </a>

                    {d.status === 'Assigned for Delivery' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStartDelivery(d._id)}
                        className="btn-amber justify-center py-2 text-xs"
                      >
                        {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {t('startTripBtn')}
                      </button>
                    )}

                    {d.status === 'Out for Delivery' && !isAwaitingOtp && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRequestCustomerCode(d._id)}
                        className="btn-primary justify-center bg-emerald-700 py-2 text-xs hover:bg-emerald-800"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        {t('markAsDeliveredBtn')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
