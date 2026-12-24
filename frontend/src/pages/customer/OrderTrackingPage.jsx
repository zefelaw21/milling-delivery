import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, KeyRound, MessageSquare, Phone, Send, Truck, CreditCard } from 'lucide-react';
import api from '../../services/api';
import { useSocket, useAutoReadNotifications } from '../../context/SocketContext';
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
  const [actionError, setActionError] = useState('');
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

  useAutoReadNotifications({ orderId: id }, Boolean(id));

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
    setActionError('');
    setPaying(true);
    try {
      const provider = data?.payment?.provider && data.payment.provider !== 'mock_sandbox'
        ? data.payment.provider
        : 'chapa';
      const res = await api.post('/payments/initiate', { orderId: id, provider });
      const { checkoutUrl } = res.data?.data || {};
      if (checkoutUrl) {
        window.location.href = checkoutUrl;
      }
    } catch (err) {
      setActionError(err.message);
    } finally {
      setPaying(false);
    }
  };

  const handleOpenReceipt = async () => {
    setActionError('');
    try {
      const res = await api.get(`/payments/order/${id}/receipt`);
      setReceiptData(res.data.data);
    } catch (err) {
      setActionError(err.message);
    }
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
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <Link to="/orders" className="btn-secondary px-2.5 py-1.5">
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="whitespace-nowrap text-xs font-extrabold text-espresso tabular-nums sm:text-xl">
                {order.orderNumber}
              </h1>
              <StatusBadge status={order.status} />
            </div>
            <p className="mt-0.5 text-[11px] text-stone-500 sm:text-xs">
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
              className="btn-amber px-2.5 py-1 text-[11px] sm:px-4 sm:py-2 sm:text-xs"
            >
              <CreditCard className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> {t('completePaymentNow')}
            </button>
          )}
          {order.paymentStatus === 'paid' && (
            <button
              type="button"
              onClick={handleOpenReceipt}
              className="btn-secondary px-2.5 py-1 text-[11px] sm:px-3.5 sm:py-1.5 sm:text-xs"
            >
              <FileText className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> {t('viewReceipt')}
            </button>
          )}
        </div>
      </div>

      {/* Delivery Handover OTP Code Banner (compact ~0.3x size) */}
      {actionError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {actionError}
        </div>
      )}
      {deliveryVerificationCode && order.status === 'Out for Delivery' && (
        <section className="flex items-center justify-between gap-2 rounded-xl border border-wheat-400 bg-amber-50/90 px-3 py-1.5 shadow-sm">
          <div className="flex min-w-0 items-center gap-1.5">
            <KeyRound className="h-3.5 w-3.5 shrink-0 text-wheat-700" />
            <span className="truncate text-[11px] font-bold text-espresso">
              {t('verificationCodeLabel')}:
            </span>
          </div>
          <span className="shrink-0 rounded-lg border border-wheat-300 bg-white px-2.5 py-0.5 text-sm font-extrabold tracking-[0.2em] text-espresso tabular-nums">
            {deliveryVerificationCode}
          </span>
        </section>
      )}

      {/* Real-time 10-Stage Progress Tracker */}
      <section className={`surface-card ${order.status === 'Cancelled' ? 'p-3 sm:p-6' : 'p-4 sm:p-6'}`}>
        <h2
          className={`font-extrabold uppercase tracking-wider text-stone-500 ${
            order.status === 'Cancelled' ? 'mb-2 text-[10px] sm:mb-4 sm:text-sm' : 'mb-4 text-xs sm:text-sm'
          }`}
        >
          {t('liveMillingDeliveryProgress')}
        </h2>
        <OrderProgressTracker status={order.status} />
      </section>

      {/* Cancellation Reason & Customer Reply Box (compact on mobile, full on desktop) */}
      {order.status === 'Cancelled' && (
        <section className="surface-card space-y-2.5 border-red-200 p-3 sm:space-y-4 sm:p-6">
          {order.cancellationReason && (
            <div className="flex flex-wrap items-baseline gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3 py-2 text-[11px] sm:block sm:rounded-2xl sm:p-3.5 sm:text-xs">
              <p className="font-bold text-red-800">{t('cancellationReasonLabel')}:</p>
              <p className="text-espresso sm:mt-1">{order.cancellationReason}</p>
            </div>
          )}

          {order.customerAppealMessage && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-[11px] sm:rounded-2xl sm:p-3.5 sm:text-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1 font-bold text-sky-900 sm:gap-1.5">
                  <MessageSquare className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> {t('yourReplyLabel')}
                </p>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  {t('sentToAdminBadge')}
                </span>
              </div>
              <p className="mt-0.5 text-espresso sm:mt-1">{order.customerAppealMessage}</p>
            </div>
          )}

          <form onSubmit={handleSubmitAppeal} className="space-y-2 sm:space-y-2.5">
            <label className="block text-[11px] font-extrabold text-espresso sm:text-xs">
              {t('replyToAdminTitle')}
            </label>
            {appealNotice && (
              <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 sm:rounded-xl sm:p-2.5 sm:text-xs">
                {appealNotice}
              </div>
            )}
            {appealError && (
              <div className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 sm:rounded-xl sm:p-2.5 sm:text-xs">
                {appealError}
              </div>
            )}
            <div className="flex flex-col gap-2">
              <textarea
                rows={1}
                required
                minLength={2}
                value={appealText}
                onChange={(e) => setAppealText(e.target.value)}
                placeholder={t('replyToAdminPlaceholder')}
                className="input-field py-1.5 text-xs sm:min-h-[68px] sm:py-2.5 sm:text-sm"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={sendingAppeal || !appealText.trim()}
                  className="btn-primary w-full justify-center px-3 py-1.5 text-[11px] sm:w-auto sm:px-5 sm:py-2.5 sm:text-xs"
                >
                  <Send className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> {t('sendReplyBtn')}
                </button>
              </div>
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
