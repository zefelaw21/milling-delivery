import { useEffect, useState, useCallback } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useRealtimeRefresh } from '../../context/SocketContext';

const REPORT_REALTIME_EVENTS = [
  'order:updated',
  'order:status_updated',
  'payment:updated',
  'delivery:updated',
];

export default function AdminReportsPage() {
  const { t, tGroup, tStatus, formatMoney } = useLanguage();
  const [period, setPeriod] = useState('daily');
  const [data, setData] = useState(null);

  const loadReports = useCallback(async () => {
    try {
      const res = await api.get(`/analytics/reports?period=${period}`);
      setData(res.data.data);
    } catch {
      // Ignore silent background refresh failure
    }
  }, [period]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  useRealtimeRefresh(REPORT_REALTIME_EVENTS, loadReports);

  if (!data) return <div className="h-64 animate-pulse rounded-2xl bg-stone-200/70" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-espresso">{t('reportsAnalyticsTitle')}</h1>
          <p className="text-xs text-stone-500">{t('reportsAnalyticsSubtitle')}</p>
        </div>

        <div className="flex gap-1.5 rounded-full border border-stone-200 bg-white p-1">
          {['daily', 'weekly', 'monthly'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold capitalize transition ${
                period === p ? 'bg-espresso text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              {tGroup('periodLabels', p)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="surface-card min-w-0 p-4 sm:p-5">
          <h2 className="text-sm font-extrabold text-espresso capitalize">
            {t('revenueReportTitle', { period: tGroup('periodLabels', period) })}
          </h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.revenueSeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="revenue" stroke="#C87D1A" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card min-w-0 p-4 sm:p-5">
          <h2 className="text-sm font-extrabold text-espresso">{t('grainSalesVolumeTitle')}</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.grainSales || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" />
                <XAxis dataKey="_id" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="totalKg" fill="#1E6F5C" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Product & Delivery & Payment Summaries */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="surface-card p-5">
          <h3 className="mb-3 text-sm font-extrabold text-espresso">{t('productSalesReportTitle')}</h3>
          <div className="space-y-2 text-xs">
            {(data.productSales || []).map((ps) => (
              <div key={ps._id} className="flex justify-between rounded-xl bg-stone-50 p-3">
                <span className="font-bold">
                  {ps._id} ({ps.totalKg} {t('kg')})
                </span>
                <span className="font-extrabold tabular-nums">{formatMoney(ps.revenue)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card p-5">
          <h3 className="mb-3 text-sm font-extrabold text-espresso">{t('deliveryPerformanceTitle')}</h3>
          <div className="space-y-2 text-xs">
            {(data.deliverySummary || []).map((d) => (
              <div key={d._id} className="flex justify-between rounded-xl bg-stone-50 p-3">
                <span className="font-bold">{tStatus(d._id)}</span>
                <span className="tabular-nums">
                  {d.count} {t('tripsWord')} • {Number(d.totalDistanceKm || 0).toFixed(1)} {t('km')}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card p-5">
          <h3 className="mb-3 text-sm font-extrabold text-espresso">{t('paymentGatewayReportTitle')}</h3>
          <div className="space-y-2 text-xs">
            {(data.paymentReport || []).map((pr, idx) => (
              <div key={idx} className="flex justify-between rounded-xl bg-stone-50 p-3">
                <span className="font-bold uppercase">
                  {pr._id?.provider} • {tGroup('paymentStatusLabels', pr._id?.status)} ({pr.count})
                </span>
                <span className="font-extrabold tabular-nums">{formatMoney(pr.totalAmount)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
