import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import CompactSelect from '../../components/CompactSelect';

export default function ProfilePage() {
  const { user, updateUserLocal } = useAuth();
  const { setLanguage, t } = useLanguage();

  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    preferredLanguage: user?.preferredLanguage || 'en',
    streetDetails: user?.defaultAddress?.streetDetails || '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setForm({
      fullName: user?.fullName || '',
      phone: user?.phone || '',
      preferredLanguage: user?.preferredLanguage || 'en',
      streetDetails: user?.defaultAddress?.streetDetails || '',
    });
    setMessage('');
    setError('');
  }, [
    user?._id,
    user?.fullName,
    user?.phone,
    user?.preferredLanguage,
    user?.defaultAddress?.streetDetails,
  ]);

  const handleSave = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await api.patch('/auth/profile', {
        fullName: form.fullName,
        phone: form.phone,
        preferredLanguage: form.preferredLanguage,
        defaultAddress: {
          ...user?.defaultAddress,
          streetDetails: form.streetDetails,
        },
      });
      updateUserLocal(res.data.data.user);
      setLanguage(form.preferredLanguage);
      setMessage(t('profileUpdatedSuccess'));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-xl surface-card p-6 sm:p-8">
      <h1 className="text-xl font-extrabold text-espresso">{t('accountProfile')}</h1>
      <p className="text-xs text-stone-500">{user?.email}</p>

      {message && (
        <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
          {message}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="mt-5 space-y-4">
        <div>
          <label className="mb-1 block text-xs font-bold text-stone-600">{t('fullName')}</label>
          <input
            type="text"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="input-field"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-stone-600">{t('phoneNumber')}</label>
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="input-field"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-stone-600">{t('defaultAddressNotes')}</label>
          <input
            type="text"
            value={form.streetDetails}
            onChange={(e) => setForm({ ...form, streetDetails: e.target.value })}
            className="input-field"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-stone-600">{t('languageLabel')}</label>
          <CompactSelect
            value={form.preferredLanguage}
            onChange={(val) => setForm({ ...form, preferredLanguage: val })}
            options={[
              { value: 'en', label: t('englishOption') },
              { value: 'am', label: t('amharicOption') },
            ]}
          />
        </div>

        <button type="submit" className="btn-primary">
          <Save className="h-4 w-4" /> {t('saveChanges')}
        </button>
      </form>
    </div>
  );
}
