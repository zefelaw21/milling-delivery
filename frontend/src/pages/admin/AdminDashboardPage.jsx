import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cog,
  CreditCard,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useRealtimeRefresh } from '../../context/SocketContext';
import StatusBadge from '../../components/StatusBadge';

const DASHBOARD_EVENTS = [
  'order:created',
  'order:updated',
  'order:status_updated',
  'payment:updated',
  'delivery:assigned',
  'delivery:updated',
  'inventory:updated',
  'user:updated',
  'admin:alert',
  'notification:new',
];

export default function AdminDashboardPage() {
  const { t, localizedText, formatMoney } = useLanguage();
  const [dashboard, setDashboard] = useState(null);
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [dashRes, repRes] = await Promise.all([
        api.get('/analytics/dashboard'),
        api.get('/analytics/reports?period=daily'),
      ]);
      setDashboard(dashRes.data.data);
      setReports(repRes.data.data);
    } catch {
      // Ignore silent background refresh errors
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const silentRefresh = useCallback(() => loadDashboard({ silent: true }), [loadDashboard]);
  useRealtimeRefresh(DASHBOARD_EVENTS, silentRefresh);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-stone-200/70" />
        ))}
      </div>
    );
  }

  const kpis = dashboard?.kpis || {};
  const cards = [
    { key: 'totalRevenue', to: '/admin/reports', label: t('kpiTotalRevenue'), value: formatMoney(kpis.totalRevenue), icon: TrendingUp, tone: 'text-emerald-700 bg-emerald-50' },
    { key: 'totalOrders', to: '/admin/orders', label: t('kpiTotalOrders'), value: kpis.totalOrders ?? 0, icon: ClipboardList, tone: 'text-espresso bg-stone-100' },
    { key: 'paidOrders', to: '/admin/payments', label: t('kpiPaidOrders'), value: kpis.paidOrders ?? 0, icon: CreditCard, tone: 'text-emerald-700 bg-emerald-50' },
    { key: 'pendingPayment', to: '/admin/orders?status=Awaiting%20Payment', label: t('kpiPendingPayment'), value: kpis.pendingOrders ?? 0, icon: Clock, tone: 'text-amber-700 bg-amber-50' },
    { key: 'ordersInProgress', to: '/admin/orders?status=Grinding%20in%20Progress', label: t('kpiOrdersInProgress'), value: kpis.ordersInProgress ?? 0, icon: Cog, tone: 'text-wheat-700 bg-wheat-50' },
    { key: 'grindingCompleted', to: '/admin/orders?status=Grinding%20Completed', label: t('kpiGrindingCompleted'), value: kpis.completedGrindingOrders ?? 0, icon: CheckCircle2, tone: 'text-teal-700 bg-teal-50' },
    { key: 'outForDelivery', to: '/admin/orders?status=Out%20for%20Delivery', label: t('kpiOutForDelivery'), value: kpis.outForDelivery ?? 0, icon: Truck, tone: 'text-blue-700 bg-blue-50' },
    { key: 'deliveredOrders', to: '/admin/orders?status=Delivered', label: t('kpiDeliveredOrders'), value: kpis.deliveredOrders ?? 0, icon: CheckCircle2, tone: 'text-green-700 bg-green-50' },
    { key: 'totalCustomers', to: '/admin/users?role=customer', label: t('kpiTotalCustomers'), value: kpis.totalCustomers ?? 0, icon: Users, tone: 'text-espresso bg-stone-100' },
    { key: 'availableInventory', to: '/admin/ingredients', label: t('kpiAvailableInventory'), value: `${kpis.totalInventoryKg ?? 0} ${t('kg')}`, icon: Boxes, tone: 'text-wheat-800 bg-wheat-100' },
    { key: 'lowStockAlerts', to: '/admin/ingredients', label: t('kpiLowStockAlerts'), value: kpis.lowStockAlertsCount ?? 0, icon: AlertTriangle, tone: 'text-red-700 bg-red-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-espresso">{t('adminDashboardTitle')}</h1>
          <p className="text-xs text-stone-500">{t('adminDashboardSubtitle')}</p>
        </div>
        <Link to="/admin/orders" className="btn-primary text-xs">
          {t('manageOrdersBtn')}
        </Link>
      </div>

      {/* 11 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.key}
              to={c.to}
              className="surface-card flex items-center justify-between gap-2 p-3.5 transition hover:-translate-y-0.5 hover:border-wheat-400 hover:shadow-elevated sm:p-4"
            >
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-stone-500 sm:text-xs">{c.label}</p>
                <p className="mt-1 truncate text-base font-extrabold text-espresso tabular-nums sm:text-xl">
                  {c.value}
                </p>
              </div>
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${c.tone}`}>
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Charts + Low Stock Alerts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="surface-card min-w-0 p-4 sm:p-5 lg:col-span-8">
          <h2 className="text-sm font-extrabold text-espresso">{t('dailyRevenueTrend')}</h2>
          <div className="mt-4 h-56 sm:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={reports?.revenueSeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#C87D1A"
                  fill="#FDE68A"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card min-w-0 p-4 sm:p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-espresso">{t('lowStockAlertsTitle')}</h2>
            <Link to="/admin/ingredients" className="text-xs font-bold text-wheat-700 hover:underline">
              {t('restockLink')}
            </Link>
          </div>
          <div className="mt-3 space-y-2.5">
            {(dashboard?.lowStockItems || []).length === 0 ? (
              <p className="rounded-xl bg-emerald-50 p-4 text-xs font-semibold text-emerald-700">
                {t('allGrainsAboveMin')}
              </p>
            ) : (
              dashboard.lowStockItems.map((ing) => (
                <div
                  key={ing._id}
                  className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-red-900">{localizedText(ing.name, ing.nameAm)}</p>
                    <p className="text-[11px] text-red-700">
                      {t('minThreshold')}: {ing.minStockLevelKg} {t('kg')}
                    </p>
                  </div>
                  <span className="font-extrabold text-red-800 tabular-nums">
                    {ing.availableKg} {t('kg')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Product Sales BarChart + Recent Orders */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="surface-card min-w-0 p-4 sm:p-5 lg:col-span-5">
          <h2 className="text-sm font-extrabold text-espresso">{t('revenueByProduct')}</h2>
          <div className="mt-4 h-56 sm:h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reports?.productSales || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" />
                <XAxis dataKey="_id" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#1C1917" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card min-w-0 overflow-hidden p-4 sm:p-5 lg:col-span-7">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-sm font-extrabold text-espresso">{t('recentOrders')}</h2>
            <Link to="/admin/orders" className="text-xs font-bold text-wheat-700 hover:underline">
              {t('viewAllLink')}
            </Link>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-2.5 md:hidden">
            {(dashboard?.recentOrders || []).map((o) => (
              <div key={o._id} className="rounded-xl border border-stone-100 bg-stone-50/70 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="whitespace-nowrap text-[11px] font-bold tabular-nums">{o.orderNumber}</span>
                  <StatusBadge status={o.status} />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-stone-600">
                  <span>
                    {o.customer?.fullName || '-'} •{' '}
                    {localizedText(o.productSnapshot?.name, o.productSnapshot?.nameAm)} (
                    {o.totalQuantityKg} {t('kg')})
                  </span>
                  <span className="font-extrabold text-espresso tabular-nums">
                    {formatMoney(o.pricingSnapshot?.totalAmount)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-100 text-stone-400">
                <tr>
                  <th className="py-2">{t('colOrder')}</th>
                  <th className="py-2">{t('colCustomer')}</th>
                  <th className="py-2">{t('colProduct')}</th>
                  <th className="py-2">{t('colTotal')}</th>
                  <th className="py-2">{t('colStatus')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {(dashboard?.recentOrders || []).map((o) => (
                  <tr key={o._id} className="hover:bg-stone-50">
                    <td className="py-2.5 font-bold tabular-nums">{o.orderNumber}</td>
                    <td className="py-2.5">{o.customer?.fullName || '-'}</td>
                    <td className="py-2.5">
                      {localizedText(o.productSnapshot?.name, o.productSnapshot?.nameAm)} (
                      {o.totalQuantityKg} {t('kg')})
                    </td>
                    <td className="py-2.5 font-bold tabular-nums">
                      {formatMoney(o.pricingSnapshot?.totalAmount)}
                    </td>
                    <td className="py-2.5">
                      <StatusBadge status={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
