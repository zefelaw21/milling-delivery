import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, KeyRound, MessageSquare, Phone, Send, Truck, CreditCard } from 'lucide-react';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { useLanguage } from '../../context/LanguageContext';
import StatusBadge from '../../components/StatusBadge';
import OrderProgressTracker from '../../components/OrderProgressTracker';
import GoogleMapPicker from '../../components/GoogleMapPicker';
import ReceiptModal from '../../components/ReceiptModal';

export default function OrderTrackingPage() {
  const { id } = useParams();
  const { socket } = useSocket();
  const { t, tStatus, localizedText, formatMoney } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [receiptData, setReceiptData] = useState(null);
  const [paying, setPaying] = useState(false);
  const [appealText, setAppealText] = useState('');
  const [sendingAppeal, setSendingAppeal] = useState(false);
  const [appealNotice, setAppealNotice] = useState('');
  const [appealError, setAppealError] = useState('');

  const loadOrder = useCallback(async () => {
    try {
      const res = await api.get(`/orders/${id}`);
      setData(res.data.data);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  useEffect(() => {
    if (!socket || !id) return undefined;
    socket.emit('order:join', id);
    const handler = (evt) => {
      if (String(evt.orderId) === String(id)) {
        loadOrder();
      }
    };
    socket.on('order:status_updated', handler);
    socket.on('delivery:location_updated', handler);
    socket.on('delivery:code_generated', handler);
    return () => {
      socket.emit('order:leave', id);
      socket.off('order:status_updated', handler);
      socket.off('delivery:location_updated', handler);
      socket.off('delivery:code_generated', handler);
    };
  }, [socket, id, loadOrder]);

  const handleResumePayment = async () => {
    setPaying(true);
    try {
      const res = await api.post('/payments/initiate', { orderId: id, provider: 'chapa' });
      window.location.href = res.data.data.checkoutUrl;
    } finally {
      setPaying(false);
    }
  };

  const handleOpenReceipt = async () => {
    const res = await api.get(`/payments/order/${id}/receipt`);
    setReceiptData(res.data.data);
  };

  const handleSubmitAppeal = async (e) => {
    e.preventDefault();
    if (!appealText.trim()) return;
    setSendingAppeal(true);
    setAppealNotice('');
    setAppealError('');
    try {
      await api.post(`/orders/${id}/appeal`, { message: appealText.trim() });
      setAppealNotice(t('replySentSuccessMsg'));
      setAppealText('');
      loadOrder();
    } catch (err) {
      setAppealError(err.message);
    } finally {
      setSendingAppeal(false);
    }
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-3xl bg-stone-200/70" />;
  }

  if (!data?.order) {
    return <div className="surface-card p-8 text-center text-sm">{t('orderNotFound')}</div>;
  }

  const { order, delivery, deliveryVerificationCode } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/orders" className="btn-secondary px-3 py-2">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-extrabold text-espresso tabular-nums">
                {order.orderNumber}
              </h1>
              <StatusBadge status={order.status} />
            </div>
            <p className="text-xs text-stone-500">
              {localizedText(order.productSnapshot?.name, order.productSnapshot?.nameAm)} •{' '}
              {order.totalQuantityKg} {t('kg')} • {t('placedOn')}{' '}
              {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {order.status === 'Awaiting Payment' && (
            <button
              type="button"
              disabled={paying}
              onClick={handleResumePayment}
              className="btn-amber text-xs"
            >
              <CreditCard className="h-3.5 w-3.5" /> {t('completePaymentNow')}
            </button>
          )}
          {order.paymentStatus === 'paid' && (
            <button type="button" onClick={handleOpenReceipt} className="btn-secondary text-xs">
              <FileText className="h-3.5 w-3.5" /> {t('viewReceipt')}
            </button>
          )}
        </div>
      </div>

      {/* Delivery Handover OTP Code Banner */}
      {deliveryVerificationCode && order.status === 'Out for Delivery' && (
        <section className="rounded-2xl border-2 border-wheat-500 bg-gradient-to-r from-amber-50 to-wheat-100/70 p-5 shadow-card">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-espresso text-wheat-400">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-espresso">{t('courierArrivedTitle')}</p>
                <p className="mt-0.5 text-xs text-stone-700">{t('courierArrivedDesc')}</p>
              </div>
            </div>
            <div className="rounded-2xl border border-wheat-400 bg-white px-5 py-2.5 text-center shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                {t('verificationCodeLabel')}
              </p>
              <p className="text-2xl font-extrabold tracking-[0.25em] text-espresso tabular-nums">
                {deliveryVerificationCode}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Real-time 10-Stage Progress Tracker */}
      <section className="surface-card p-4 sm:p-6">
        <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-stone-500">
          {t('liveMillingDeliveryProgress')}
        </h2>
        <OrderProgressTracker status={order.status} />
      </section>

      {/* Cancellation Reason & Customer Reply Box */}
      {order.status === 'Cancelled' && (
        <section className="surface-card space-y-4 border-red-200 p-4 sm:p-6">
          {order.cancellationReason && (
            <div className="rounded-2xl border border-red-200 bg-red-50/70 p-3.5 text-xs">
              <p className="font-bold text-red-800">{t('cancellationReasonLabel')}:</p>
              <p className="mt-1 text-espresso">{order.cancellationReason}</p>
            </div>
          )}

          {order.customerAppealMessage && (
            <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 font-bold text-sky-900">
                  <MessageSquare className="h-3.5 w-3.5" /> {t('yourReplyLabel')}
                </p>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  {t('sentToAdminBadge')}
                </span>
              </div>
              <p className="mt-1 text-espresso">{order.customerAppealMessage}</p>
            </div>
          )}

          <form onSubmit={handleSubmitAppeal} className="space-y-2.5">
            <label className="block text-xs font-extrabold text-espresso">
              {t('replyToAdminTitle')}
            </label>
            {appealNotice && (
              <div className="rounded-xl bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-700">
                {appealNotice}
              </div>
            )}
            {appealError && (
              <div className="rounded-xl bg-red-50 p-2.5 text-xs font-semibold text-red-700">
                {appealError}
              </div>
            )}
            <textarea
              rows={2}
              required
              minLength={2}
              value={appealText}
              onChange={(e) => setAppealText(e.target.value)}
              placeholder={t('replyToAdminPlaceholder')}
              className="input-field"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={sendingAppeal || !appealText.trim()}
                className="btn-primary text-xs"
              >
                <Send className="h-3.5 w-3.5" /> {t('sendReplyBtn')}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Mix & Pricing Snapshot */}
        <section className="surface-card space-y-4 p-4 sm:p-6 lg:col-span-6">
          <h2 className="text-base font-extrabold text-espresso">{t('customGrainMixReceipt')}</h2>
          <div className="divide-y divide-stone-100 rounded-2xl border border-stone-100">
            {(order.items || []).map((item) => (
              <div key={item._id} className="flex items-center justify-between px-4 py-3 text-xs">
                <div>
                  <p className="font-bold text-espresso">
                    {localizedText(item.ingredientSnapshot?.name, item.ingredientSnapshot?.nameAm)}
                  </p>
                  <p className="text-stone-400 tabular-nums">
                    {item.quantityKg} {t('kg')} × {item.ingredientSnapshot?.pricePerKg} {t('etb')}/
                    {t('kg')}
                  </p>
                </div>
                <span className="font-bold text-espresso tabular-nums">{formatMoney(item.subtotal)}</span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-stone-600">
              <span>
                {t('grindingLabel')} ({localizedText(order.grindingSnapshot?.name, order.grindingSnapshot?.nameAm)})
              </span>
              <span className="tabular-nums">{formatMoney(order.pricingSnapshot?.grindingCost)}</span>
            </div>
            {order.pricingSnapshot?.preparationCost > 0 && (
              <div className="flex justify-between text-stone-600">
                <span>{t('preparationServices')}</span>
                <span className="tabular-nums">{formatMoney(order.pricingSnapshot?.preparationCost)}</span>
              </div>
            )}
            <div className="flex justify-between text-stone-600">
              <span>
                {t('deliveryLabel')} ({order.deliveryAddress?.distanceKm} {t('km')})
              </span>
              <span className="tabular-nums">{formatMoney(order.pricingSnapshot?.deliveryCost)}</span>
            </div>
            <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-extrabold text-espresso">
              <span>{t('totalLabel')}</span>
              <span className="tabular-nums">{formatMoney(order.pricingSnapshot?.totalAmount)}</span>
            </div>
          </div>

          {delivery?.deliveryPerson && (
            <div className="rounded-2xl bg-sky-50 p-4 text-xs text-sky-900">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-bold">
                  <Truck className="h-4 w-4" /> {t('assignedCourier')}:{' '}
                  {delivery.deliveryPerson.fullName}
                </span>
                <a
                  href={`tel:${delivery.deliveryPerson.phone}`}
                  className="inline-flex items-center gap-1 font-bold underline"
                >
                  <Phone className="h-3.5 w-3.5" /> {delivery.deliveryPerson.phone}
                </a>
              </div>
            </div>
          )}
        </section>

        {/* Delivery Details / Map Route */}
        <section className="surface-card space-y-3 p-4 sm:p-6 lg:col-span-6">
          <h2 className="text-base font-extrabold text-espresso">
            {['Delivered', 'Cancelled'].includes(order.status)
              ? t('deliveryHistorySummary')
              : t('deliveryLocationAndRoute')}
          </h2>
          <p className="text-xs text-stone-500">
            {order.deliveryAddress?.addressText}{' '}
            {order.deliveryAddress?.additionalDetails
              ? `(${order.deliveryAddress.additionalDetails})`
              : ''}
          </p>
          {['Delivered', 'Cancelled'].includes(order.status) ? (
            <div className="space-y-2 rounded-2xl border border-stone-100 bg-stone-50 p-4 text-xs text-stone-600">
              <p>
                <strong className="text-espresso">{t('statusLabel')}:</strong> {tStatus(order.status)}
              </p>
              <p className="tabular-nums">
                <strong className="text-espresso">{t('distanceLabel')}:</strong>{' '}
                {order.deliveryAddress?.distanceKm} {t('km')}
              </p>
              {order.deliveredAt && (
                <p>
                  <strong className="text-espresso">{t('deliveredAtLabel')}:</strong>{' '}
                  {new Date(order.deliveredAt).toLocaleString()}
                </p>
              )}
              {delivery?.recipientConfirmationName && (
                <p>
                  <strong className="text-espresso">{t('receivedByLabel')}:</strong>{' '}
                  {delivery.recipientConfirmationName}
                </p>
              )}
            </div>
          ) : (
            <GoogleMapPicker
              readOnly
              latitude={order.deliveryAddress?.latitude}
              longitude={order.deliveryAddress?.longitude}
              routePolyline={order.deliveryAddress?.routePolyline}
            />
          )}
        </section>
      </div>

      <ReceiptModal receiptData={receiptData} onClose={() => setReceiptData(null)} />
    </div>
  );
}
