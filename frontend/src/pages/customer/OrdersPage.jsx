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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-espresso">{t('navOrders')}</h1>
          <p className="text-xs text-stone-500">{t('trackOrdersSubtitle')}</p>
        </div>
        <Link to="/builder" className="btn-primary text-xs">
          {t('newCustomOrder')}
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-stone-200/70" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="surface-card p-12 text-center">
          <Package className="mx-auto h-10 w-10 text-wheat-600" />
          <p className="mt-3 text-sm font-bold text-espresso">{t('noOrdersYet')}</p>
          <Link to="/builder" className="btn-amber mt-4">
            {t('startCustomOrder')}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order._id}
              className="surface-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-sm font-extrabold text-espresso tabular-nums">
                    {order.orderNumber}
                  </span>
                  <StatusBadge status={order.status} />
                </div>
                <p className="text-sm font-semibold text-stone-700">
                  {localizedText(order.productSnapshot?.name, order.productSnapshot?.nameAm)} •{' '}
                  <span className="tabular-nums">
                    {order.totalQuantityKg} {t('kg')}
                  </span>
                </p>
                <p className="text-xs text-stone-500">
                  {new Date(order.createdAt).toLocaleString()} • {order.deliveryAddress?.addressText}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="text-right">
                  <p className="text-xs text-stone-400">{t('totalLabel')}</p>
                  <p className="text-base font-extrabold text-espresso tabular-nums">
                    {formatMoney(order.pricingSnapshot?.totalAmount)}
                  </p>
                </div>

                {order.paymentStatus === 'paid' && (
                  <button
                    type="button"
                    onClick={() => openReceipt(order._id)}
                    className="btn-secondary text-xs"
                  >
                    <FileText className="h-3.5 w-3.5" /> {t('viewReceipt')}
                  </button>
                )}

                <Link to={`/orders/${order._id}`} className="btn-primary text-xs">
                  {t('trackOrder')} <ArrowRight className="h-3.5 w-3.5" />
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
