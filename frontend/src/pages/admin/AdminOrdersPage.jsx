import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, MessageSquare, RotateCcw, Search, Trash2, Truck, X } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useRealtimeRefresh, useAutoReadNotifications } from '../../context/SocketContext';
import StatusBadge from '../../components/StatusBadge';
import GoogleMapPicker from '../../components/GoogleMapPicker';
import CompactSelect from '../../components/CompactSelect';

const ADMIN_ORDERS_REALTIME_EVENTS = [
  'order:created',
  'order:updated',
  'order:status_updated',
  'payment:updated',
  'delivery:assigned',
  'delivery:updated',
  'admin:alert',
  'notification:new',
];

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
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (search.trim()) params.set('search', search.trim());
    const res = await api.get(`/orders?${params.toString()}`);
    const list = res.data.data || [];
    setOrders(list);
    return list;
  }, [statusFilter, search]);

  useEffect(() => {
    loadOrders();
    api
      .get('/users?role=delivery&isActive=true')
      .then((res) => setDrivers(res.data.data || []))
      .catch(() => {});
  }, [loadOrders]);

  const refreshAll = useCallback(async () => {
    const list = await loadOrders();
    if (selectedOrder) {
      const fresh = list.find((o) => o._id === selectedOrder._id);
      setSelectedOrder(fresh || null);
    }
    api
      .get('/users?role=delivery&isActive=true')
      .then((res) => setDrivers(res.data.data || []))
      .catch(() => {});
  }, [loadOrders, selectedOrder]);

  useRealtimeRefresh(ADMIN_ORDERS_REALTIME_EVENTS, refreshAll);
  useAutoReadNotifications({
    types: [
      'order_confirmed',
      'order_appeal',
      'order_placed',
      'order_cancelled',
      'delivered',
      'payment_success',
      'refund_update',
    ],
  });

  const openOrderModal = (o) => {
    setSelectedOrder(o);
    setAssignDriverId(o.assignedDeliveryPerson?._id || '');
    setShowCancelForm(false);
    setCancelReason('');
    setError('');
    setFeedback('');
  };

  const handleStatusChange = async (orderId, nextStatus, note = '') => {
    if (nextStatus === 'Cancelled' && !note.trim()) {
      setShowCancelForm(true);
      setCancelReason('');
      setError('');
      return;
    }
    setError('');
    setFeedback('');
    setSubmittingAction(true);
    try {
      const res = await api.patch(`/orders/${orderId}/status`, { status: nextStatus, note });
      setFeedback(t('orderStatusUpdatedMsg', { status: tStatus(nextStatus) }));
      setSelectedOrder(res.data.data);
      setShowCancelForm(false);
      setCancelReason('');
      loadOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleReactivateOrder = async (orderId) => {
    setError('');
    setFeedback('');
    setSubmittingAction(true);
    try {
      const res = await api.post(`/orders/${orderId}/reactivate`);
      setSelectedOrder(res.data.data);
      setFeedback(t('orderReactivatedMsg'));
      loadOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingAction(false);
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

  const handleDeleteOrder = async (orderId) => {
    setError('');
    setFeedback('');
    setSubmittingAction(true);
    try {
      await api.delete(`/orders/${orderId}`);
      setOrders((prev) => prev.filter((o) => o._id !== orderId));
      if (selectedOrder?._id === orderId) setSelectedOrder(null);
      setConfirmDeleteId(null);
      setFeedback(t('ordersClearedMsg'));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleClearAllOrders = async () => {
    setError('');
    setFeedback('');
    setSubmittingAction(true);
    try {
      await api.delete('/orders/clear-all');
      setOrders([]);
      setSelectedOrder(null);
      setConfirmClearAll(false);
      setFeedback(t('ordersClearedMsg'));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-espresso">{t('orderManagementTitle')}</h1>
          <p className="text-xs text-stone-500">{t('orderManagementSubtitle')}</p>
        </div>
        {orders.length > 0 && (
          <button
            type="button"
            disabled={submittingAction}
            onClick={() => setConfirmClearAll((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" /> {t('clearOrdersBtn')}
          </button>
        )}
      </div>

      {confirmClearAll && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs">
          <span className="font-bold text-red-800">{t('confirmClearDbOrdersTitle')}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmClearAll(false)}
              className="rounded-full border border-stone-200 bg-white px-3 py-1 text-[11px] font-semibold text-stone-600"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              disabled={submittingAction}
              onClick={handleClearAllOrders}
              className="rounded-full bg-red-600 px-3.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
            >
              {t('confirmDeleteBtn')}
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</div>
      )}

      {/* Filters */}
      <div className="surface-card flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-4">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-stone-400 sm:top-3 sm:h-4 sm:w-4" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchOrdersPlaceholder')}
            className="input-field py-1.5 pl-8 text-xs sm:py-2.5 sm:pl-9 sm:text-sm"
          />
        </div>
        <CompactSelect
          value={statusFilter}
          onChange={setStatusFilter}
          className="w-full sm:w-48"
          align="right"
          options={[
            { value: 'all', label: t('allStatuses') },
            ...FILTER_STATUSES.map((st) => ({ value: st, label: tStatus(st) })),
          ]}
        />
      </div>

      {/* Mobile Orders Cards */}
      <div className="space-y-3 md:hidden">
        {orders.map((o) => (
          <div key={o._id} className="surface-card space-y-2.5 p-4 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="whitespace-nowrap text-[11px] font-extrabold text-espresso tabular-nums">{o.orderNumber}</p>
                <p className="text-[11px] text-stone-500">
                  {o.customer?.fullName} • {o.deliveryAddress?.contactPhone}
                </p>
              </div>
              <StatusBadge status={o.status} />
            </div>
            {o.status === 'Cancelled' && o.customerAppealMessage && (
              <div className="flex items-center gap-1.5 rounded-lg bg-sky-50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-800">
                <MessageSquare className="h-3 w-3 shrink-0" />
                <span className="truncate">{o.customerAppealMessage}</span>
              </div>
            )}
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
                <div className="mt-1.5 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => openOrderModal(o)}
                    className="btn-secondary px-2.5 py-1 text-[11px]"
                  >
                    <Eye className="h-3 w-3" />{' '}
                    {['Delivered', 'Cancelled'].includes(o.status) ? t('seeBtn') : t('manageBtn')}
                  </button>
                  {confirmDeleteId === o._id ? (
                    <button
                      type="button"
                      disabled={submittingAction}
                      onClick={() => handleDeleteOrder(o._id)}
                      className="rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                    >
                      {t('deleteConfirmShort')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(o._id)}
                      aria-label={t('removeOrderAria')}
                      className="rounded-full border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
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
                <td className="px-4 py-3 font-bold tabular-nums">
                  {o.orderNumber}
                  {o.status === 'Cancelled' && o.customerAppealMessage && (
                    <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">
                      <MessageSquare className="h-2.5 w-2.5" />
                    </span>
                  )}
                </td>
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
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openOrderModal(o)}
                      className="btn-secondary px-2.5 py-1 text-xs"
                    >
                      <Eye className="h-3.5 w-3.5" />{' '}
                      {['Delivered', 'Cancelled'].includes(o.status) ? t('seeBtn') : t('manageBtn')}
                    </button>
                    {confirmDeleteId === o._id ? (
                      <button
                        type="button"
                        disabled={submittingAction}
                        onClick={() => handleDeleteOrder(o._id)}
                        className="rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                      >
                        {t('deleteConfirmShort')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(o._id)}
                        aria-label={t('removeOrderAria')}
                        className="rounded-full border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Order Detail & Control Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/50 p-3 backdrop-blur-sm sm:p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="max-h-[92vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl bg-white p-4 shadow-elevated sm:space-y-5 sm:rounded-3xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-stone-100 pb-3 sm:pb-4">
              <div>
                <h2 className="whitespace-nowrap text-xs font-extrabold text-espresso tabular-nums sm:text-lg">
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

            {feedback && (
              <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
                {feedback}
              </div>
            )}
            {error && (
              <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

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

              {selectedOrder.status === 'Delivered' ? (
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
              ) : selectedOrder.status === 'Cancelled' ? (
                <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50/40 p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-espresso">{t('orderRecordViewOnly')}</p>
                    <StatusBadge status={selectedOrder.status} />
                  </div>

                  <div className="rounded-xl border border-red-200 bg-white p-3">
                    <p className="text-[11px] font-bold text-red-700">
                      {t('cancellationReasonLabel')}:
                    </p>
                    <p className="mt-0.5 text-espresso">
                      {selectedOrder.cancellationReason || '-'}
                    </p>
                  </div>

                  {selectedOrder.customerAppealMessage ? (
                    <div className="rounded-xl border border-sky-200 bg-sky-50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="flex items-center gap-1 text-[11px] font-bold text-sky-800">
                          <MessageSquare className="h-3.5 w-3.5" /> {t('customerReplyLabel')}
                        </p>
                        {selectedOrder.customerAppealAt && (
                          <span className="text-[10px] text-sky-700">
                            {new Date(selectedOrder.customerAppealAt).toLocaleString()}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-espresso">{selectedOrder.customerAppealMessage}</p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-stone-500">{t('noCustomerReplyYet')}</p>
                  )}

                  {selectedOrder.paymentStatus === 'refunded' ? (
                    <p className="text-[11px] font-semibold text-stone-500">
                      {t('refundedCannotReactivateNote')}
                    </p>
                  ) : (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] text-stone-500">{t('cancelledAppealHint')}</p>
                      <button
                        type="button"
                        disabled={submittingAction}
                        onClick={() => handleReactivateOrder(selectedOrder._id)}
                        className="btn-amber w-full justify-center text-xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> {t('reactivateOrderBtn')}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl border border-stone-200 p-4 text-xs">
                  <p className="font-bold text-espresso">{t('updateMillingStage')}</p>

                  {showCancelForm ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleStatusChange(selectedOrder._id, 'Cancelled', cancelReason);
                      }}
                      className="space-y-2.5 rounded-xl border border-red-200 bg-red-50/70 p-3"
                    >
                      <label className="block text-[11px] font-bold text-red-800">
                        {t('enterCancelReasonTitle')}
                      </label>
                      <textarea
                        rows={3}
                        required
                        autoFocus
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder={t('cancelReasonPlaceholder')}
                        className="input-field bg-white text-xs"
                      />
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <button
                          type="button"
                          onClick={() => setShowCancelForm(false)}
                          className="btn-secondary flex-1 justify-center text-xs"
                        >
                          {t('cancelBtn')}
                        </button>
                        <button
                          type="submit"
                          disabled={submittingAction || !cancelReason.trim()}
                          className="btn-primary flex-1 justify-center bg-red-700 text-xs hover:bg-red-800"
                        >
                          {t('confirmCancelOrderBtn')}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {ADMIN_UPDATABLE_STATUSES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={submittingAction}
                          onClick={() => handleStatusChange(selectedOrder._id, st)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                            selectedOrder.status === st
                              ? 'border-espresso bg-espresso text-white'
                              : st === 'Cancelled'
                              ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                              : 'border-stone-200 bg-white hover:bg-stone-50'
                          }`}
                        >
                          {tStatus(st)}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="border-t border-stone-100 pt-3">
                    <p className="mb-1.5 font-bold text-espresso">{t('assignDeliveryPersonnel')}</p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <CompactSelect
                        value={assignDriverId}
                        onChange={setAssignDriverId}
                        className="flex-1"
                        options={[
                          { value: '', label: t('selectCourierPlaceholder') },
                          ...drivers.map((d) => ({
                            value: d._id,
                            label: `${d.fullName} (${d.phone})`,
                          })),
                        ]}
                      />
                      <button
                        type="button"
                        disabled={!assignDriverId}
                        onClick={handleAssignDelivery}
                        className="btn-amber shrink-0 justify-center px-3 py-1.5 text-xs"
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
