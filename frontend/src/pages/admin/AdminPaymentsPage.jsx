import { useEffect, useState, useCallback } from 'react';
import { FileText, RotateCcw, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useRealtimeRefresh, useAutoReadNotifications } from '../../context/SocketContext';
import ReceiptModal from '../../components/ReceiptModal';
import CompactSelect from '../../components/CompactSelect';

const PAYMENT_REALTIME_EVENTS = [
  'payment:updated',
  'order:created',
  'order:updated',
  'order:status_updated',
  'notification:new',
];

export default function AdminPaymentsPage() {
  const { t, tGroup, formatMoney } = useLanguage();
  const [payments, setPayments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [receiptData, setReceiptData] = useState(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [clearingBusy, setClearingBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadPayments = useCallback(async () => {
    try {
      const q = statusFilter !== 'all' ? `?status=${statusFilter}` : '';
      const res = await api.get(`/payments${q}`);
      setPayments(res.data.data || []);
    } catch (err) {
      setError(err.message);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  useRealtimeRefresh(PAYMENT_REALTIME_EVENTS, loadPayments);
  useAutoReadNotifications({ types: ['payment_success', 'refund_update'] });

  const handleRefund = async (orderId) => {
    setError('');
    setMessage('');
    const reason = window.prompt(t('refundPromptMessage'), t('refundDefaultReason'));
    if (!reason) return;
    try {
      await api.post(`/payments/order/${orderId}/refund`, { reason });
      setMessage(t('refundProcessedMsg'));
      loadPayments();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeletePayment = async (paymentId) => {
    setError('');
    setMessage('');
    setClearingBusy(true);
    try {
      await api.delete(`/payments/${paymentId}`);
      setPayments((prev) => prev.filter((p) => p._id !== paymentId));
      setConfirmDeleteId(null);
      setMessage(t('paymentsClearedMsg'));
    } catch (err) {
      setError(err.message);
    } finally {
      setClearingBusy(false);
    }
  };

  const handleClearAllPayments = async () => {
    setError('');
    setMessage('');
    setClearingBusy(true);
    try {
      await api.delete('/payments/clear-all');
      setPayments([]);
      setConfirmClearAll(false);
      setMessage(t('paymentsClearedMsg'));
    } catch (err) {
      setError(err.message);
    } finally {
      setClearingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-espresso">{t('paymentTransactionsTitle')}</h1>
          <p className="text-xs text-stone-500">{t('paymentTransactionsSubtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CompactSelect
            value={statusFilter}
            onChange={setStatusFilter}
            className="w-36 sm:w-44"
            align="right"
            options={[
              { value: 'all', label: t('allStatuses') },
              { value: 'success', label: tGroup('paymentStatusLabels', 'success') },
              { value: 'pending', label: tGroup('paymentStatusLabels', 'pending') },
              { value: 'failed', label: tGroup('paymentStatusLabels', 'failed') },
              { value: 'refunded', label: tGroup('paymentStatusLabels', 'refunded') },
            ]}
          />
          {payments.length > 0 && (
            <button
              type="button"
              disabled={clearingBusy}
              onClick={() => setConfirmClearAll((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" /> {t('clearOrdersBtn')}
            </button>
          )}
        </div>
      </div>

      {confirmClearAll && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs">
          <span className="font-bold text-red-800">{t('confirmClearDbPaymentsTitle')}</span>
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
              disabled={clearingBusy}
              onClick={handleClearAllPayments}
              className="rounded-full bg-red-600 px-3.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
            >
              {t('confirmDeleteBtn')}
            </button>
          </div>
        </div>
      )}

      {message && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">{message}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</div>}

      {/* Mobile Payment Cards */}
      <div className="space-y-3 md:hidden">
        {payments.map((p) => (
          <div key={p._id} className="surface-card space-y-2.5 p-4 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-bold text-espresso tabular-nums">{p.txRef}</p>
                <p className="text-[11px] text-stone-500">
                  {p.order?.orderNumber || '-'} • {p.customer?.fullName || '-'}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                  p.status === 'success'
                    ? 'bg-emerald-50 text-emerald-700'
                    : p.status === 'refunded'
                    ? 'bg-stone-100 text-stone-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                {tGroup('paymentStatusLabels', p.status)}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2">
              <span className="font-extrabold text-espresso tabular-nums">
                {formatMoney(p.amount)} ({p.provider?.toUpperCase()})
              </span>
              <div className="inline-flex items-center gap-1.5">
                {['success', 'refunded'].includes(p.status) && p.order?._id && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.get(`/payments/order/${p.order._id}/receipt`);
                      setReceiptData(res.data.data);
                    }}
                    className="btn-secondary px-2.5 py-1 text-[11px]"
                  >
                    <FileText className="h-3 w-3" /> {t('receiptBtn')}
                  </button>
                )}
                {p.status === 'success' && p.order?._id && (
                  <button
                    type="button"
                    onClick={() => handleRefund(p.order._id)}
                    className="btn-secondary px-2.5 py-1 text-[11px] text-red-700"
                  >
                    <RotateCcw className="h-3 w-3" /> {t('refundBtn')}
                  </button>
                )}
                {confirmDeleteId === p._id ? (
                  <button
                    type="button"
                    disabled={clearingBusy}
                    onClick={() => handleDeletePayment(p._id)}
                    className="rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                  >
                    {t('deleteConfirmShort')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(p._id)}
                    aria-label={t('removeOrderAria')}
                    className="rounded-full border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="surface-card hidden overflow-x-auto md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-stone-100 bg-stone-50 text-stone-500">
            <tr>
              <th className="px-4 py-3">{t('colTransactionRef')}</th>
              <th className="px-4 py-3">{t('colOrder')}</th>
              <th className="px-4 py-3">{t('colCustomer')}</th>
              <th className="px-4 py-3">{t('colProvider')}</th>
              <th className="px-4 py-3">{t('colAmount')}</th>
              <th className="px-4 py-3">{t('colStatus')}</th>
              <th className="px-4 py-3 text-right">{t('colActions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {payments.map((p) => (
              <tr key={p._id} className="hover:bg-stone-50/70">
                <td className="px-4 py-3 font-bold tabular-nums">{p.txRef}</td>
                <td className="px-4 py-3 tabular-nums">{p.order?.orderNumber || '-'}</td>
                <td className="px-4 py-3">{p.customer?.fullName || '-'}</td>
                <td className="px-4 py-3 uppercase font-semibold">{p.provider}</td>
                <td className="px-4 py-3 font-bold tabular-nums">{formatMoney(p.amount)}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      p.status === 'success'
                        ? 'bg-emerald-50 text-emerald-700'
                        : p.status === 'refunded'
                        ? 'bg-stone-100 text-stone-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {tGroup('paymentStatusLabels', p.status)}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    {['success', 'refunded'].includes(p.status) && p.order?._id && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await api.get(`/payments/order/${p.order._id}/receipt`);
                          setReceiptData(res.data.data);
                        }}
                        className="btn-secondary px-2.5 py-1 text-[11px]"
                      >
                        <FileText className="h-3 w-3" /> {t('receiptBtn')}
                      </button>
                    )}
                    {p.status === 'success' && p.order?._id && (
                      <button
                        type="button"
                        onClick={() => handleRefund(p.order._id)}
                        className="btn-secondary px-2.5 py-1 text-[11px] text-red-700"
                      >
                        <RotateCcw className="h-3 w-3" /> {t('refundBtn')}
                      </button>
                    )}
                    {confirmDeleteId === p._id ? (
                      <button
                        type="button"
                        disabled={clearingBusy}
                        onClick={() => handleDeletePayment(p._id)}
                        className="rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                      >
                        {t('deleteConfirmShort')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(p._id)}
                        aria-label={t('removeOrderAria')}
                        className="rounded-full border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ReceiptModal receiptData={receiptData} onClose={() => setReceiptData(null)} />
    </div>
  );
}
