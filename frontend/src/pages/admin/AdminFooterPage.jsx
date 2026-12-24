import { useEffect, useState } from 'react';
import { Plus, Save, Trash2, Share2, Phone, MapPin } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

const PLATFORM_OPTIONS = [
  { value: 'telegram', label: 'Telegram' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'twitter', label: 'X / Twitter' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'website', label: 'Website' },
];

export default function AdminFooterPage() {
  const { t } = useLanguage();
  const [form, setForm] = useState(null);
  const [mobileTab, setMobileTab] = useState('contact');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/site-settings')
      .then((res) => {
        const d = res.data.data || {};
        setForm({
          aboutText: d.aboutText || '',
          aboutTextAm: d.aboutTextAm || '',
          address: d.address || '',
          addressAm: d.addressAm || '',
          phone: d.phone || '',
          secondaryPhone: d.secondaryPhone || '',
          email: d.email || '',
          workingHours: d.workingHours || '',
          workingHoursAm: d.workingHoursAm || '',
          copyrightText: d.copyrightText || '',
          copyrightTextAm: d.copyrightTextAm || '',
          socialLinks: Array.isArray(d.socialLinks) ? d.socialLinks : [],
        });
      })
      .catch((err) => setError(err.message));
  }, []);

  const handleLinkChange = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const handleAddLink = () => {
    setForm((prev) => ({
      ...prev,
      socialLinks: [
        ...prev.socialLinks,
        { platform: 'telegram', label: 'Telegram', url: '', isActive: true },
      ],
    }));
  };

  const handleRemoveLink = (idx) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const res = await api.put('/site-settings', form);
      const d = res.data.data;
      setForm({
        aboutText: d.aboutText || '',
        aboutTextAm: d.aboutTextAm || '',
        address: d.address || '',
        addressAm: d.addressAm || '',
        phone: d.phone || '',
        secondaryPhone: d.secondaryPhone || '',
        email: d.email || '',
        workingHours: d.workingHours || '',
        workingHoursAm: d.workingHoursAm || '',
        copyrightText: d.copyrightText || '',
        copyrightTextAm: d.copyrightTextAm || '',
        socialLinks: Array.isArray(d.socialLinks) ? d.socialLinks : [],
      });
      window.dispatchEvent(new CustomEvent('site-settings-updated', { detail: d }));
      setMessage(t('footerUpdatedMsg'));
    } catch (err) {
      setError(err.details ? err.details.map((d) => d.message).join(' • ') : err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!form) {
    return <div className="h-56 animate-pulse rounded-2xl bg-stone-200/70" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-espresso">{t('footerSettingsTitle')}</h1>
        <p className="text-xs text-stone-500">{t('footerSettingsSubtitle')}</p>
      </div>

      {message && (
        <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Mobile-only 3-Tab Switcher */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-card lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab('contact')}
            className={`rounded-xl px-2 py-2 text-[11px] font-extrabold leading-tight transition sm:text-xs ${
              mobileTab === 'contact'
                ? 'bg-espresso text-white shadow-sm'
                : 'text-stone-600 hover:bg-stone-50'
            }`}
          >
            {t('footerTabContact')}
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('about')}
            className={`rounded-xl px-2 py-2 text-[11px] font-extrabold leading-tight transition sm:text-xs ${
              mobileTab === 'about'
                ? 'bg-espresso text-white shadow-sm'
                : 'text-stone-600 hover:bg-stone-50'
            }`}
          >
            {t('footerTabAbout')}
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('social')}
            className={`rounded-xl px-2 py-2 text-[11px] font-extrabold leading-tight transition sm:text-xs ${
              mobileTab === 'social'
                ? 'bg-espresso text-white shadow-sm'
                : 'text-stone-600 hover:bg-stone-50'
            }`}
          >
            {t('footerTabSocial')} ({form.socialLinks.length})
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Contact & Address */}
          <div
            className={`surface-card space-y-4 p-5 lg:col-span-6 ${
              mobileTab === 'contact' ? 'block' : 'hidden lg:block'
            }`}
          >
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-espresso">
              <MapPin className="h-4 w-4 text-wheat-600" /> {t('contactAddressSection')}
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  {t('primaryPhoneLabel')}
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-stone-400" />
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+251 911 000 001"
                    className="input-field pl-9"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  {t('secondaryPhoneLabel')}
                </label>
                <input
                  type="text"
                  value={form.secondaryPhone}
                  onChange={(e) => setForm({ ...form, secondaryPhone: e.target.value })}
                  placeholder="+251 911 000 002"
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('contactEmailLabel')}
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="info@alemmill.et"
                className="input-field"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  {t('addressEnLabel')}
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  {t('addressAmLabel')}
                </label>
                <input
                  type="text"
                  value={form.addressAm}
                  onChange={(e) => setForm({ ...form, addressAm: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  {t('workingHoursEnLabel')}
                </label>
                <input
                  type="text"
                  value={form.workingHours}
                  onChange={(e) => setForm({ ...form, workingHours: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  {t('workingHoursAmLabel')}
                </label>
                <input
                  type="text"
                  value={form.workingHoursAm}
                  onChange={(e) => setForm({ ...form, workingHoursAm: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>
          </div>

          {/* About & Footer Copy */}
          <div
            className={`surface-card space-y-4 p-5 lg:col-span-6 ${
              mobileTab === 'about' ? 'block' : 'hidden lg:block'
            }`}
          >
            <h2 className="text-sm font-extrabold text-espresso">{t('aboutFooterCopySection')}</h2>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('aboutTextEnLabel')}
              </label>
              <textarea
                rows={3}
                value={form.aboutText}
                onChange={(e) => setForm({ ...form, aboutText: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('aboutTextAmLabel')}
              </label>
              <textarea
                rows={3}
                value={form.aboutTextAm}
                onChange={(e) => setForm({ ...form, aboutTextAm: e.target.value })}
                className="input-field"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  {t('footerNoteEnLabel')}
                </label>
                <input
                  type="text"
                  value={form.copyrightText}
                  onChange={(e) => setForm({ ...form, copyrightText: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  {t('footerNoteAmLabel')}
                </label>
                <input
                  type="text"
                  value={form.copyrightTextAm}
                  onChange={(e) => setForm({ ...form, copyrightTextAm: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Social & Media Links */}
        <div
          className={`surface-card space-y-4 p-5 ${
            mobileTab === 'social' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-espresso">
              <Share2 className="h-4 w-4 text-wheat-600" /> {t('socialMediaLinksSection')}
            </h2>
            <button
              type="button"
              onClick={handleAddLink}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> {t('addMediaLinkBtn')}
            </button>
          </div>

          {form.socialLinks.length === 0 ? (
            <p className="rounded-xl bg-stone-50 p-4 text-center text-xs text-stone-500">
              {t('noMediaLinksHint')}
            </p>
          ) : (
            <div className="space-y-3">
              {form.socialLinks.map((link, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 items-center gap-2.5 rounded-2xl border border-stone-200 bg-stone-50/70 p-3 sm:grid-cols-12"
                >
                  <select
                    value={link.platform}
                    onChange={(e) => {
                      const opt = PLATFORM_OPTIONS.find((o) => o.value === e.target.value);
                      handleLinkChange(idx, {
                        platform: e.target.value,
                        label: link.label || opt?.label || e.target.value,
                      });
                    }}
                    aria-label={t('platformLabel')}
                    className="input-field py-2 text-xs sm:col-span-2"
                  >
                    {PLATFORM_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={link.label}
                    onChange={(e) => handleLinkChange(idx, { label: e.target.value })}
                    placeholder={t('linkLabelPlaceholder')}
                    className="input-field py-2 text-xs sm:col-span-3"
                  />

                  <input
                    type="text"
                    value={link.url}
                    onChange={(e) => handleLinkChange(idx, { url: e.target.value })}
                    placeholder={t('linkUrlPlaceholder')}
                    className="input-field py-2 text-xs sm:col-span-4"
                  />

                  <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={Boolean(link.isActive)}
                      onChange={(e) => handleLinkChange(idx, { isActive: e.target.checked })}
                    />
                    {t('showInFooterLabel')}
                  </label>

                  <div className="flex justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() => handleRemoveLink(idx)}
                      className="rounded-full p-2 text-red-600 hover:bg-red-50"
                      title={t('removeIngredient')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary text-xs">
            <Save className="h-4 w-4" /> {t('saveFooterSettingsBtn')}
          </button>
        </div>
      </form>
    </div>
  );
}
