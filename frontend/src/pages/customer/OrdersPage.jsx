import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileText, Package, Trash2, X } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useRealtimeRefresh, useAutoReadNotifications } from '../../context/SocketContext';
import StatusBadge from '../../components/StatusBadge';
import ReceiptModal from '../../components/ReceiptModal';

const CUSTOMER_ORDERS_EVENTS = [
  'order:created',
  'order:updated',
  'order:status_updated',
  'payment:updated',
  'delivery:code_generated',
  'notification:new',
];

export default function OrdersPage() {
  const { t, localizedText, formatMoney } = useLanguage();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [receiptData, setReceiptData] = useState(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingBusy, setClearingBusy] = useState(false);
  const [error, setError] = useState('');

  const loadOrders = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await api.get('/orders');
      setOrders(res.data.data || []);
    } catch (err) {
      if (!silent) setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const silentRefresh = useCallback(() => loadOrders({ silent: true }), [loadOrders]);
  useRealtimeRefresh(CUSTOMER_ORDERS_EVENTS, silentRefresh);
  useAutoReadNotifications({
    types: [
      'payment_success',
      'order_confirmed',
      'preparation_started',
      'grinding_completed',
      'delivery_assigned',
      'out_for_delivery',
      'delivered',
      'order_cancelled',
      'refund_update',
      'order_appeal',
      'order_placed',
    ],
  });

  const openReceipt = async (orderId) => {
    setError('');
    try {
      const res = await api.get(`/payments/order/${orderId}/receipt`);
      setReceiptData(res.data.data);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleClearSingleOrder = async (orderId) => {
    setError('');
    setClearingBusy(true);
    try {
      await api.delete(`/orders/${orderId}`);
      setOrders((prev) => prev.filter((o) => o._id !== orderId));
    } catch (err) {
      setError(err.message);
    } finally {
      setClearingBusy(false);
    }
  };

  const handleClearAllOrders = async () => {
    setError('');
    setClearingBusy(true);
    try {
      await api.delete('/orders/clear-all');
      setOrders([]);
      setConfirmClearAll(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setClearingBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-extrabold text-espresso sm:text-2xl">{t('navOrders')}</h1>
        <div className="flex items-center gap-1.5">
          {orders.length > 0 && (
            <button
              type="button"
              disabled={clearingBusy}
              onClick={() => setConfirmClearAll((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 transition hover:bg-red-100"
            >
              <Trash2 className="h-3 w-3" /> {t('clearOrdersBtn')}
            </button>
          )}
          <Link
            to="/builder"
            className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-espresso px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-wheat-700"
          >
            {t('newCustomOrder')}
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {confirmClearAll && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs">
          <span className="font-bold text-red-800">{t('confirmClearOrdersTitle')}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmClearAll(false)}
              className="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-600"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              disabled={clearingBusy}
              onClick={handleClearAllOrders}
              className="rounded-full bg-red-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-red-700"
            >
              {t('confirmDeleteBtn')}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-stone-200/70" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <Package className="mx-auto h-9 w-9 text-wheat-600" />
          <p className="mt-2.5 text-sm font-bold text-espresso">{t('noOrdersYet')}</p>
          <Link
            to="/builder"
            className="btn-amber mt-3 px-3.5 py-1.5 text-[11px]"
          >
            {t('newCustomOrder')}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div key={order._id} className="surface-card p-3.5 sm:p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="whitespace-nowrap text-[11px] font-extrabold text-espresso tabular-nums sm:text-sm">
                    {order.orderNumber}
                  </span>
                  <StatusBadge status={order.status} />
                </div>
                <div className="flex items-center gap-2">
                  <span className="shrink-0 text-xs font-extrabold text-espresso tabular-nums sm:text-sm">
                    {formatMoney(order.pricingSnapshot?.totalAmount)}
                  </span>
                  <button
                    type="button"
                    disabled={clearingBusy}
                    onClick={() => handleClearSingleOrder(order._id)}
                    aria-label={t('removeOrderAria')}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-stone-400 transition hover:bg-red-50 hover:text-red-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p className="mt-1.5 text-xs font-semibold text-stone-700">
                {localizedText(order.productSnapshot?.name, order.productSnapshot?.nameAm)} •{' '}
                <span className="tabular-nums">
                  {order.totalQuantityKg} {t('kg')}
                </span>{' '}
                •{' '}
                <span className="text-[11px] font-normal text-stone-400 tabular-nums">
                  {new Date(order.createdAt).toLocaleDateString()}
                </span>
              </p>

              {order.deliveryAddress?.addressText && (
                <p className="mt-0.5 truncate text-[11px] text-stone-500">
                  {order.deliveryAddress.addressText}
                </p>
              )}

              <div className="mt-3 flex items-center justify-end gap-2 border-t border-stone-100 pt-2.5">
                {order.paymentStatus === 'paid' && (
                  <button
                    type="button"
                    onClick={() => openReceipt(order._id)}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-espresso transition hover:bg-stone-50"
                  >
                    <FileText className="h-3 w-3" /> {t('viewReceipt')}
                  </button>
                )}

                <Link
                  to={`/orders/${order._id}`}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-espresso px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-wheat-700"
                >
                  {t('trackOrder')} <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <ReceiptModal receiptData={receiptData} onClose={() => setReceiptData(null)} />
    </div>
  );
}
