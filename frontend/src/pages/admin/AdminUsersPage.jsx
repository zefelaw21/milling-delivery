import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { UserPlus, Power } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

export default function AdminUsersPage() {
  const { t, tGroup } = useLanguage();
  const [searchParams] = useSearchParams();
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState(() => searchParams.get('role') || 'all');

  useEffect(() => {
    const paramRole = searchParams.get('role');
    if (paramRole) setRoleFilter(paramRole);
  }, [searchParams]);
  const [mobileTab, setMobileTab] = useState('accounts');
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    vehicleType: 'motorcycle',
    plateNumber: '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    const query = roleFilter !== 'all' ? `?role=${roleFilter}` : '';
    const res = await api.get(`/users${query}`);
    setUsers(res.data.data || []);
  }, [roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateDriver = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await api.post('/users/delivery', form);
      setMessage(t('driverCreatedMsg'));
      setForm({
        fullName: '',
        email: '',
        phone: '',
        password: '',
        vehicleType: 'motorcycle',
        plateNumber: '',
      });
      loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleStatus = async (u) => {
    setError('');
    try {
      await api.patch(`/users/${u._id}/status`, { isActive: !u.isActive });
      loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-espresso">{t('usersFleetTitle')}</h1>
        <p className="text-xs text-stone-500">{t('usersFleetSubtitle')}</p>
      </div>

      {message && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">{message}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</div>}

      {/* Mobile-only Tab Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-card lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('accounts')}
          className={`rounded-xl px-3 py-2 text-xs font-extrabold transition ${
            mobileTab === 'accounts'
              ? 'bg-espresso text-white shadow-sm'
              : 'text-stone-600 hover:bg-stone-50'
          }`}
        >
          {t('accountsTab', { count: users.length })}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('form')}
          className={`rounded-xl px-3 py-2 text-xs font-extrabold transition ${
            mobileTab === 'form'
              ? 'bg-espresso text-white shadow-sm'
              : 'text-stone-600 hover:bg-stone-50'
          }`}
        >
          {t('addCourierTab')}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          autoComplete="off"
          onSubmit={handleCreateDriver}
          className={`surface-card space-y-3 p-5 lg:col-span-4 ${
            mobileTab === 'form' ? 'block' : 'hidden lg:block'
          }`}
        >
          <h2 className="text-sm font-extrabold text-espresso">{t('addDeliveryPersonnelHeading')}</h2>
          <input
            type="text"
            required
            placeholder={t('fullName')}
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="input-field"
          />
          <input
            type="email"
            required
            autoComplete="off"
            placeholder={t('email')}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="input-field"
          />
          <input
            type="tel"
            required
            placeholder={t('phoneEthiopianPlaceholder')}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="input-field"
          />
          <input
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            placeholder={t('password')}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="input-field"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={form.vehicleType}
              onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
              className="input-field"
            >
              <option value="motorcycle">{tGroup('vehicleLabels', 'motorcycle')}</option>
              <option value="van">{tGroup('vehicleLabels', 'van')}</option>
              <option value="pickup">{tGroup('vehicleLabels', 'pickup')}</option>
              <option value="bajaj">{tGroup('vehicleLabels', 'bajaj')}</option>
            </select>
            <input
              type="text"
              placeholder={t('plateNumberPlaceholder')}
              value={form.plateNumber}
              onChange={(e) => setForm({ ...form, plateNumber: e.target.value })}
              className="input-field"
            />
          </div>
          <button type="submit" className="btn-primary w-full justify-center text-xs">
            <UserPlus className="h-3.5 w-3.5" /> {t('createCourierAccountBtn')}
          </button>
        </form>

        <div
          className={`surface-card min-w-0 overflow-hidden p-4 sm:p-5 lg:col-span-8 ${
            mobileTab === 'accounts' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-espresso">{t('registeredAccountsHeading')}</h2>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="input-field w-full py-1.5 text-xs sm:w-auto"
            >
              <option value="all">{t('allRoles')}</option>
              <option value="customer">{t('customersOption')}</option>
              <option value="delivery">{t('deliveryPersonnelOption')}</option>
              <option value="admin">{t('adminsOption')}</option>
            </select>
          </div>

          {/* Mobile User Cards */}
          <div className="space-y-2.5 md:hidden">
            {users.map((u) => (
              <div key={u._id} className="rounded-xl border border-stone-100 bg-stone-50/70 p-3.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-espresso">{u.fullName}</p>
                    <p className="truncate text-[11px] text-stone-500">{u.email}</p>
                    <p className="mt-0.5 text-[11px] text-stone-500 tabular-nums">
                      {tGroup('roleLabels', u.role)} • {u.phone}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {u.isActive ? t('activeLabel') : t('deactivatedLabel')}
                  </span>
                </div>
                <div className="mt-2.5 flex justify-end border-t border-stone-200/60 pt-2">
                  <button
                    type="button"
                    onClick={() => toggleStatus(u)}
                    className="btn-secondary px-3 py-1 text-[11px]"
                  >
                    <Power className="h-3 w-3" />{' '}
                    {u.isActive ? t('deactivateBtn') : t('activateBtn')}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-100 text-stone-400">
                <tr>
                  <th className="py-2">{t('colUser')}</th>
                  <th className="py-2">{t('colRole')}</th>
                  <th className="py-2">{t('colPhone')}</th>
                  <th className="py-2">{t('colStatus')}</th>
                  <th className="py-2 text-right">{t('colToggle')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="py-3">
                      <p className="font-bold text-espresso">{u.fullName}</p>
                      <p className="text-[11px] text-stone-400">{u.email}</p>
                    </td>
                    <td className="py-3 uppercase font-semibold text-stone-600">
                      {tGroup('roleLabels', u.role)}
                    </td>
                    <td className="py-3 tabular-nums">{u.phone}</td>
                    <td className="py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {u.isActive ? t('activeLabel') : t('deactivatedLabel')}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleStatus(u)}
                        className="btn-secondary px-2.5 py-1 text-[11px]"
                      >
                        <Power className="h-3 w-3" />{' '}
                        {u.isActive ? t('deactivateBtn') : t('activateBtn')}
                      </button>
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
