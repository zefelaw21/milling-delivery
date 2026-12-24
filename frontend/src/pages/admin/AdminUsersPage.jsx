import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { KeyRound, UserPlus, Power, X } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useRealtimeRefresh } from '../../context/SocketContext';
import CompactSelect from '../../components/CompactSelect';

const USERS_REALTIME_EVENTS = ['user:updated', 'delivery:updated', 'order:created'];

export default function AdminUsersPage() {
  const { t, tGroup } = useLanguage();
  const [searchParams] = useSearchParams();
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState(() => {
    const r = searchParams.get('role');
    return r && r !== 'admin' ? r : 'all';
  });

  useEffect(() => {
    const paramRole = searchParams.get('role');
    if (paramRole && paramRole !== 'admin') setRoleFilter(paramRole);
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
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    const query = roleFilter !== 'all' ? `?role=${roleFilter}` : '';
    const res = await api.get(`/users${query}`);
    setUsers((res.data.data || []).filter((u) => u.role !== 'admin'));
  }, [roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useRealtimeRefresh(USERS_REALTIME_EVENTS, loadUsers);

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

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    setError('');
    setMessage('');
    setResetting(true);
    try {
      await api.patch(`/users/${resetTarget._id}/reset-password`, { newPassword });
      setMessage(t('passwordResetSuccessMsg', { name: resetTarget.fullName }));
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      setError(err.details ? err.details.map((d) => d.message).join(' • ') : err.message);
    } finally {
      setResetting(false);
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
          className={`surface-card min-w-0 p-4 sm:p-5 lg:col-span-8 ${
            mobileTab === 'accounts' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-espresso">{t('registeredAccountsHeading')}</h2>
            <CompactSelect
              value={roleFilter}
              onChange={setRoleFilter}
              className="w-40 sm:w-48"
              align="right"
              options={[
                { value: 'all', label: t('allRoles') },
                { value: 'customer', label: t('customersOption') },
                { value: 'delivery', label: t('deliveryPersonnelOption') },
              ]}
            />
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
                <div className="mt-2.5 flex justify-end gap-2 border-t border-stone-200/60 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setResetTarget(u);
                      setNewPassword('');
                    }}
                    title={t('resetPasswordBtn')}
                    aria-label={t('resetPasswordBtn')}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-wheat-700 transition hover:bg-wheat-50"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleStatus(u)}
                    title={u.isActive ? t('deactivateBtn') : t('activateBtn')}
                    aria-label={u.isActive ? t('deactivateBtn') : t('activateBtn')}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition ${
                      u.isActive
                        ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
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
                  <th className="py-2 text-right">{t('colActions')}</th>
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
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(u);
                            setNewPassword('');
                          }}
                          title={t('resetPasswordBtn')}
                          aria-label={t('resetPasswordBtn')}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-wheat-700 transition hover:bg-wheat-50"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleStatus(u)}
                          title={u.isActive ? t('deactivateBtn') : t('activateBtn')}
                          aria-label={u.isActive ? t('deactivateBtn') : t('activateBtn')}
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition ${
                            u.isActive
                              ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Reset User Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/50 p-4 backdrop-blur-sm"
          onClick={() => setResetTarget(null)}
        >
          <form
            onSubmit={handleResetPassword}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-elevated"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-espresso">
                  {t('resetPasswordTitle', { name: resetTarget.fullName })}
                </h3>
                <p className="text-[11px] text-stone-500">{resetTarget.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-espresso"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('newPasswordLabel')}
              </label>
              <input
                type="password"
                required
                minLength={6}
                autoFocus
                placeholder={t('passwordPlaceholderMin6')}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input-field"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="btn-secondary text-xs"
              >
                {t('cancelBtn')}
              </button>
              <button type="submit" disabled={resetting} className="btn-amber text-xs">
                <KeyRound className="h-3.5 w-3.5" /> {t('resetPasswordBtn')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
