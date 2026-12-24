import { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, KeyRound, MapPin, Navigation, Phone, Package, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { useLanguage } from '../../context/LanguageContext';
import StatusBadge from '../../components/StatusBadge';
import GoogleMapPicker from '../../components/GoogleMapPicker';

export default function DeliveryDashboardPage() {
  const { socket } = useSocket();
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

  const loadDeliveries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/deliveries/my-assigned?scope=${scope}`);
      setDeliveries(res.data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries]);

  useEffect(() => {
    if (!socket) return undefined;
    const onAssigned = () => loadDeliveries();
    socket.on('delivery:assigned', onAssigned);
    return () => socket.off('delivery:assigned', onAssigned);
  }, [socket, loadDeliveries]);

  const handleStartDelivery = async (deliveryId) => {
    setError('');
    setMessage('');
    setSubmittingId(deliveryId);
    try {
      await api.patch(`/deliveries/${deliveryId}/status`, { status: 'Out for Delivery' });
      setMessage(t('deliveryStartedMsg'));
      loadDeliveries();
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
      loadDeliveries();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-espresso">{t('assignedDeliveriesTitle')}</h1>
          <p className="text-xs text-stone-500">{t('assignedDeliveriesSubtitle')}</p>
        </div>

        <div className="flex gap-1.5 rounded-full border border-stone-200 bg-white p-1">
          {[
            { id: 'active', label: t('activeQueueTab') },
            { id: 'history', label: t('completedHistoryTab') },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScope(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                scope === tab.id ? 'bg-espresso text-white' : 'text-stone-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {message && (
        <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-stone-200/70" />
          ))}
        </div>
      ) : deliveries.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <Package className="mx-auto h-10 w-10 text-wheat-600" />
          <p className="mt-3 text-sm font-bold text-espresso">
            {scope === 'active' ? t('noActiveDeliveries') : t('noCompletedDeliveries')}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {deliveries.map((d) => {
            const isCompleted = ['Delivered', 'Cancelled'].includes(d.status);
            const isAwaitingOtp = Boolean(awaitingCode[d._id]);
            const productName = localizedText(
              d.order?.productSnapshot?.name,
              d.order?.productSnapshot?.nameAm
            );

            if (isCompleted) {
              return (
                <div key={d._id} className="surface-card space-y-2.5 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-espresso tabular-nums">
                        {d.order?.orderNumber}
                      </span>
                      <StatusBadge status={d.status} />
                    </div>
                    <span className="text-xs font-semibold text-stone-500 tabular-nums">
                      {d.deliveredAt
                        ? new Date(d.deliveredAt).toLocaleString()
                        : new Date(d.updatedAt).toLocaleString()}
                    </span>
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
              <div key={d._id} className="surface-card space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-espresso tabular-nums">
                        {d.order?.orderNumber}
                      </span>
                      <StatusBadge status={d.status} />
                    </div>
                    <p className="mt-1 text-xs font-semibold text-stone-600">
                      {productName} • {d.order?.totalQuantityKg} {t('kg')} •{' '}
                      <span className="tabular-nums">
                        {d.distanceKm} {t('km')}
                      </span>
                    </p>
                  </div>

                  <a
                    href={`tel:${d.dropoffLocation?.contactPhone}`}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Phone className="h-3.5 w-3.5 text-emerald-700" />
                    {d.dropoffLocation?.contactPhone}
                  </a>
                </div>

                <div className="space-y-1 text-xs text-stone-600">
                  <p className="font-bold text-espresso">
                    {t('customerWord')}: {d.customer?.fullName}
                  </p>
                  <p className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-wheat-700" />
                    <span>
                      {d.dropoffLocation?.addressText}{' '}
                      {d.dropoffLocation?.additionalDetails
                        ? `— ${d.dropoffLocation.additionalDetails}`
                        : ''}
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
                    className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-xs font-extrabold text-espresso">
                        <KeyRound className="h-4 w-4 text-wheat-700" />
                        {t('enterHandoverCodeTitle')}
                      </p>
                      <button
                        type="button"
                        disabled={submittingId === d._id}
                        onClick={() => handleRequestCustomerCode(d._id)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-wheat-800 hover:underline"
                      >
                        <RefreshCw className="h-3 w-3" /> {t('resendCodeBtn')}
                      </button>
                    </div>
                    <p className="text-[11px] text-stone-600">{t('handoverOtpInstructions')}</p>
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
                        className="input-field text-center font-extrabold tracking-[0.25em] tabular-nums"
                      />
                      <input
                        type="text"
                        placeholder={t('recipientNamePlaceholder')}
                        value={recipientInputs[d._id] || ''}
                        onChange={(e) =>
                          setRecipientInputs((prev) => ({ ...prev, [d._id]: e.target.value }))
                        }
                        className="input-field"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submittingId === d._id}
                      className="btn-primary w-full justify-center bg-emerald-700 py-2.5 text-xs hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-4 w-4" /> {t('verifyCodeCompleteBtn')}
                    </button>
                  </form>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${d.pickupLocation?.latitude},${d.pickupLocation?.longitude}&destination=${d.dropoffLocation?.latitude},${d.dropoffLocation?.longitude}&travelmode=driving`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary text-xs"
                  >
                    <Navigation className="h-3.5 w-3.5 text-wheat-700" /> {t('openDirectionsBtn')}
                  </a>

                  {d.status === 'Assigned for Delivery' && (
                    <button
                      type="button"
                      disabled={submittingId === d._id}
                      onClick={() => handleStartDelivery(d._id)}
                      className="btn-amber text-xs"
                    >
                      {t('startTripBtn')}
                    </button>
                  )}

                  {d.status === 'Out for Delivery' && !isAwaitingOtp && (
                    <button
                      type="button"
                      disabled={submittingId === d._id}
                      onClick={() => handleRequestCustomerCode(d._id)}
                      className="btn-primary bg-emerald-700 text-xs hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-4 w-4" /> {t('markAsDeliveredBtn')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
