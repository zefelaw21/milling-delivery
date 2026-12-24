import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, Search, Truck, X } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import StatusBadge from '../../components/StatusBadge';
import GoogleMapPicker from '../../components/GoogleMapPicker';

const ADMIN_UPDATABLE_STATUSES = [
  'Order Confirmed',
  'Preparing Ingredients',
  'Grinding in Progress',
  'Grinding Completed',
  'Cancelled',
];

const FILTER_STATUSES = [
  'Awaiting Payment',
  'Order Confirmed',
  'Preparing Ingredients',
  'Grinding in Progress',
  'Grinding Completed',
  'Assigned for Delivery',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

export default function AdminOrdersPage() {
  const { t, tStatus, tGroup, localizedText, formatMoney } = useLanguage();
  const [searchParams] = useSearchParams();
  const [orders, setOrders] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || 'all');

  useEffect(() => {
    const paramStatus = searchParams.get('status');
    if (paramStatus) setStatusFilter(paramStatus);
  }, [searchParams]);
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [assignDriverId, setAssignDriverId] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (search.trim()) params.set('search', search.trim());
    const res = await api.get(`/orders?${params.toString()}`);
    setOrders(res.data.data || []);
  }, [statusFilter, search]);

  useEffect(() => {
    loadOrders();
    api
      .get('/users?role=delivery&isActive=true')
      .then((res) => setDrivers(res.data.data || []))
      .catch(() => {});
  }, [loadOrders]);

  const handleStatusChange = async (orderId, nextStatus) => {
    setError('');
    setFeedback('');
    try {
      const res = await api.patch(`/orders/${orderId}/status`, { status: nextStatus });
      setFeedback(t('orderStatusUpdatedMsg', { status: tStatus(nextStatus) }));
      setSelectedOrder(res.data.data);
      loadOrders();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAssignDelivery = async () => {
    if (!selectedOrder || !assignDriverId) return;
    setError('');
    setFeedback('');
    try {
      const res = await api.post('/deliveries/assign', {
        orderId: selectedOrder._id,
        deliveryPersonId: assignDriverId,
      });
      setFeedback(t('deliveryAssignedMsg'));
      setSelectedOrder(res.data.data.order);
      loadOrders();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-espresso">{t('orderManagementTitle')}</h1>
          <p className="text-xs text-stone-500">{t('orderManagementSubtitle')}</p>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</div>
      )}

      {/* Filters */}
      <div className="surface-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchOrdersPlaceholder')}
            className="input-field pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field w-full sm:w-auto"
        >
          <option value="all">{t('allStatuses')}</option>
          {FILTER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {tStatus(st)}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile Orders Cards */}
      <div className="space-y-3 md:hidden">
        {orders.map((o) => (
          <div key={o._id} className="surface-card space-y-2.5 p-4 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-extrabold text-espresso tabular-nums">{o.orderNumber}</p>
                <p className="text-[11px] text-stone-500">
                  {o.customer?.fullName} • {o.deliveryAddress?.contactPhone}
                </p>
              </div>
              <StatusBadge status={o.status} />
            </div>
            <div className="flex items-center justify-between border-t border-stone-100 pt-2">
              <div>
                <p className="font-semibold">
                  {localizedText(o.productSnapshot?.name, o.productSnapshot?.nameAm)} (
                  {o.totalQuantityKg} {t('kg')})
                </p>
                <p className="text-[11px] text-stone-400 tabular-nums">
                  {o.deliveryAddress?.distanceKm} {t('km')} •{' '}
                  {tGroup('paymentStatusLabels', o.paymentStatus)}
                </p>
              </div>
              <div className="text-right">
                <p className="font-extrabold text-espresso tabular-nums">
                  {formatMoney(o.pricingSnapshot?.totalAmount)}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrder(o);
                    setAssignDriverId(o.assignedDeliveryPerson?._id || '');
                  }}
                  className="btn-secondary mt-1.5 px-3 py-1 text-xs"
                >
                  <Eye className="h-3.5 w-3.5" />{' '}
                  {['Delivered', 'Cancelled'].includes(o.status) ? t('seeBtn') : t('manageBtn')}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Orders Table */}
      <div className="surface-card hidden overflow-x-auto md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-stone-100 bg-stone-50/70 text-stone-500">
            <tr>
              <th className="px-4 py-3">{t('colOrderHash')}</th>
              <th className="px-4 py-3">{t('colCustomer')}</th>
              <th className="px-4 py-3">{t('colProductAndMix')}</th>
              <th className="px-4 py-3">{t('colPayment')}</th>
              <th className="px-4 py-3">{t('colDistance')}</th>
              <th className="px-4 py-3">{t('colTotal')}</th>
              <th className="px-4 py-3">{t('colStatus')}</th>
              <th className="px-4 py-3 text-right">{t('colAction')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {orders.map((o) => (
              <tr key={o._id} className="hover:bg-stone-50/70">
                <td className="px-4 py-3 font-bold tabular-nums">{o.orderNumber}</td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-espresso">{o.customer?.fullName}</p>
                  <p className="text-[11px] text-stone-400">{o.deliveryAddress?.contactPhone}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="font-semibold">
                    {localizedText(o.productSnapshot?.name, o.productSnapshot?.nameAm)}
                  </p>
                  <p className="text-[11px] text-stone-400 tabular-nums">
                    {o.totalQuantityKg} {t('kg')}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${
                      o.paymentStatus === 'paid'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {tGroup('paymentStatusLabels', o.paymentStatus)}
                  </span>
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {o.deliveryAddress?.distanceKm} {t('km')}
                </td>
                <td className="px-4 py-3 font-bold tabular-nums">
                  {formatMoney(o.pricingSnapshot?.totalAmount)}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={o.status} />
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOrder(o);
                      setAssignDriverId(o.assignedDeliveryPerson?._id || '');
                    }}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />{' '}
                    {['Delivered', 'Cancelled'].includes(o.status) ? t('seeBtn') : t('manageBtn')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Order Detail & Control Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/50 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-elevated space-y-5">
            <div className="flex items-start justify-between border-b border-stone-100 pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-espresso tabular-nums">
                  {selectedOrder.orderNumber}
                </h2>
                <p className="text-xs text-stone-500">
                  {selectedOrder.customer?.fullName} • {selectedOrder.deliveryAddress?.contactPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-full p-1.5 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-2xl bg-stone-50 p-4 text-xs">
                <p className="font-bold text-espresso">
                  {localizedText(
                    selectedOrder.productSnapshot?.name,
                    selectedOrder.productSnapshot?.nameAm
                  )}{' '}
                  ({selectedOrder.totalQuantityKg} {t('kg')})
                </p>
                {(selectedOrder.items || []).map((it) => (
                  <div key={it._id} className="flex justify-between">
                    <span>
                      {localizedText(it.ingredientSnapshot?.name, it.ingredientSnapshot?.nameAm)} (
                      {it.quantityKg} {t('kg')})
                    </span>
                    <span className="font-semibold tabular-nums">{formatMoney(it.subtotal)}</span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-stone-200 pt-2 font-extrabold text-espresso">
                  <span>
                    {t('totalLabel')} ({tGroup('paymentStatusLabels', selectedOrder.paymentStatus)})
                  </span>
                  <span className="tabular-nums">
                    {formatMoney(selectedOrder.pricingSnapshot?.totalAmount)}
                  </span>
                </div>
              </div>

              {['Delivered', 'Cancelled'].includes(selectedOrder.status) ? (
                <div className="space-y-2 rounded-2xl border border-stone-200 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-espresso">{t('orderRecordViewOnly')}</p>
                    <StatusBadge status={selectedOrder.status} />
                  </div>
                  <p className="text-stone-600">
                    <strong className="text-espresso">{t('addressLabel')}:</strong>{' '}
                    {selectedOrder.deliveryAddress?.addressText} (
                    <span className="tabular-nums">
                      {selectedOrder.deliveryAddress?.distanceKm} {t('km')}
                    </span>
                    )
                  </p>
                  {selectedOrder.assignedDeliveryPerson && (
                    <p className="text-stone-600">
                      <strong className="text-espresso">{t('courierLabel')}:</strong>{' '}
                      {selectedOrder.assignedDeliveryPerson.fullName} (
                      {selectedOrder.assignedDeliveryPerson.phone})
                    </p>
                  )}
                  {selectedOrder.deliveredAt && (
                    <p className="text-stone-600">
                      <strong className="text-espresso">{t('deliveredAtLabel')}:</strong>{' '}
                      {new Date(selectedOrder.deliveredAt).toLocaleString()}
                    </p>
                  )}
                  <p className="pt-1 text-[11px] text-stone-400">{t('lockedOrderNote')}</p>
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl border border-stone-200 p-4 text-xs">
                  <p className="font-bold text-espresso">{t('updateMillingStage')}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ADMIN_UPDATABLE_STATUSES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleStatusChange(selectedOrder._id, st)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                          selectedOrder.status === st
                            ? 'border-espresso bg-espresso text-white'
                            : 'border-stone-200 bg-white hover:bg-stone-50'
                        }`}
                      >
                        {tStatus(st)}
                      </button>
                    ))}
                  </div>

                  <div className="border-t border-stone-100 pt-3">
                    <p className="mb-1.5 font-bold text-espresso">{t('assignDeliveryPersonnel')}</p>
                    <div className="flex gap-2">
                      <select
                        value={assignDriverId}
                        onChange={(e) => setAssignDriverId(e.target.value)}
                        className="input-field py-1.5 text-xs"
                      >
                        <option value="">{t('selectCourierPlaceholder')}</option>
                        {drivers.map((d) => (
                          <option key={d._id} value={d._id}>
                            {d.fullName} ({d.phone})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!assignDriverId}
                        onClick={handleAssignDelivery}
                        className="btn-amber shrink-0 px-3 py-1.5 text-xs"
                      >
                        <Truck className="h-3.5 w-3.5" /> {t('assignBtn')}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {!['Delivered', 'Cancelled'].includes(selectedOrder.status) && (
              <div>
                <p className="mb-2 text-xs font-bold text-stone-600">
                  {t('customerDeliveryMap')} ({selectedOrder.deliveryAddress?.distanceKm} {t('km')})
                </p>
                <GoogleMapPicker
                  readOnly
                  latitude={selectedOrder.deliveryAddress?.latitude}
                  longitude={selectedOrder.deliveryAddress?.longitude}
                  routePolyline={selectedOrder.deliveryAddress?.routePolyline}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
