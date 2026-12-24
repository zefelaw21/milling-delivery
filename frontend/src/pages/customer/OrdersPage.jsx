import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileText, Package } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useRealtimeRefresh } from '../../context/SocketContext';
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

  const loadOrders = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/orders');
      setOrders(res.data.data || []);
    } catch {
      // Ignore silent refresh error
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const silentRefresh = useCallback(() => loadOrders({ silent: true }), [loadOrders]);
  useRealtimeRefresh(CUSTOMER_ORDERS_EVENTS, silentRefresh);

  const openReceipt = async (orderId) => {
    try {
      const res = await api.get(`/payments/order/${orderId}/receipt`);
      setReceiptData(res.data.data);
    } catch {
      // ignore if unpaid
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-extrabold text-espresso sm:text-2xl">{t('navOrders')}</h1>
        <Link
          to="/builder"
          className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-espresso px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-wheat-700"
        >
          {t('newCustomOrder')}
        </Link>
      </div>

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
                <span className="shrink-0 text-xs font-extrabold text-espresso tabular-nums sm:text-sm">
                  {formatMoney(order.pricingSnapshot?.totalAmount)}
                </span>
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
