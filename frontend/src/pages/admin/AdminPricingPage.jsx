import { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

export default function AdminPricingPage() {
  const { t, tGroup, localizedText } = useLanguage();
  const [pricing, setPricing] = useState(null);
  const [services, setServices] = useState([]);
  const [products, setProducts] = useState([]);
  const [mobileTab, setMobileTab] = useState('global');
  const [newTier, setNewTier] = useState({
    name: '',
    nameAm: '',
    finenessLevel: 'fine',
    pricePerKg: 5,
    productId: '',
    description: '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadAll = async () => {
    const [prRes, prodRes] = await Promise.all([
      api.get('/pricing'),
      api.get('/products?includeInactive=true'),
    ]);
    setPricing(prRes.data.data.pricing);
    setServices(prRes.data.data.grindingServices || []);
    setProducts(prodRes.data.data || []);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSavePricing = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await api.put('/pricing', pricing);
      setPricing(res.data.data);
      setMessage(t('pricingUpdatedMsg'));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateTier = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/pricing/grinding-services', {
        ...newTier,
        pricePerKg: Number(newTier.pricePerKg),
        productId: newTier.productId || null,
      });
      setNewTier({
        name: '',
        nameAm: '',
        finenessLevel: 'fine',
        pricePerKg: 5,
        productId: '',
        description: '',
      });
      setMessage(t('tierCreatedMsg'));
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!pricing) return <div className="h-48 animate-pulse rounded-2xl bg-stone-200/70" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-espresso">{t('grindingDeliveryPricingTitle')}</h1>
        <p className="text-xs text-stone-500">{t('grindingDeliveryPricingSubtitle')}</p>
      </div>

      {message && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">{message}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</div>}

      {/* Mobile-only Tab Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-card lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('global')}
          className={`rounded-xl px-3 py-2 text-xs font-extrabold transition ${
            mobileTab === 'global'
              ? 'bg-espresso text-white shadow-sm'
              : 'text-stone-600 hover:bg-stone-50'
          }`}
        >
          {t('globalRatesGpsTab')}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('tiers')}
          className={`rounded-xl px-3 py-2 text-xs font-extrabold transition ${
            mobileTab === 'tiers'
              ? 'bg-espresso text-white shadow-sm'
              : 'text-stone-600 hover:bg-stone-50'
          }`}
        >
          {t('serviceTiersTab', { count: services.length })}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSavePricing}
          className={`surface-card min-w-0 space-y-4 p-4 sm:p-6 lg:col-span-6 ${
            mobileTab === 'global' ? 'block' : 'hidden lg:block'
          }`}
        >
          <h2 className="text-base font-extrabold text-espresso">{t('globalRatesMillLocationHeading')}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('defaultGrindingLabel')}
              </label>
              <input
                type="number"
                step="0.5"
                value={pricing.defaultGrindingPricePerKg}
                onChange={(e) =>
                  setPricing({ ...pricing, defaultGrindingPricePerKg: Number(e.target.value) })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('deliveryRateLabel')}
              </label>
              <input
                type="number"
                step="0.5"
                value={pricing.deliveryPricePerKm}
                onChange={(e) =>
                  setPricing({ ...pricing, deliveryPricePerKm: Number(e.target.value) })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('minimumDeliveryFeeLabel')}
              </label>
              <input
                type="number"
                value={pricing.minimumDeliveryFee}
                onChange={(e) =>
                  setPricing({ ...pricing, minimumDeliveryFee: Number(e.target.value) })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('maxDeliveryRadiusLabel')}
              </label>
              <input
                type="number"
                value={pricing.maxDeliveryDistanceKm}
                onChange={(e) =>
                  setPricing({ ...pricing, maxDeliveryDistanceKm: Number(e.target.value) })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('millLatitudeLabel')}
              </label>
              <input
                type="number"
                step="0.0001"
                value={pricing.millLocation?.latitude || 9.032}
                onChange={(e) =>
                  setPricing({
                    ...pricing,
                    millLocation: {
                      ...pricing.millLocation,
                      latitude: Number(e.target.value),
                    },
                  })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('millLongitudeLabel')}
              </label>
              <input
                type="number"
                step="0.0001"
                value={pricing.millLocation?.longitude || 38.7469}
                onChange={(e) =>
                  setPricing({
                    ...pricing,
                    millLocation: {
                      ...pricing.millLocation,
                      longitude: Number(e.target.value),
                    },
                  })
                }
                className="input-field"
              />
            </div>
          </div>

          <button type="submit" className="btn-primary text-xs">
            <Save className="h-4 w-4" /> {t('savePricingRulesBtn')}
          </button>
        </form>

        <div
          className={`surface-card min-w-0 space-y-4 p-4 sm:p-6 lg:col-span-6 ${
            mobileTab === 'tiers' ? 'block' : 'hidden lg:block'
          }`}
        >
          <h2 className="text-base font-extrabold text-espresso">{t('grindingServiceTiersHeading')}</h2>
          <form onSubmit={handleCreateTier} className="grid gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder={t('serviceNameEnPlaceholder')}
              value={newTier.name}
              onChange={(e) => setNewTier({ ...newTier, name: e.target.value })}
              className="input-field"
            />
            <input
              type="text"
              placeholder={t('nameAmPlaceholder')}
              value={newTier.nameAm}
              onChange={(e) => setNewTier({ ...newTier, nameAm: e.target.value })}
              className="input-field"
            />
            <select
              value={newTier.finenessLevel}
              onChange={(e) => setNewTier({ ...newTier, finenessLevel: e.target.value })}
              className="input-field"
            >
              <option value="extra_fine">{tGroup('finenessLabels', 'extra_fine')}</option>
              <option value="fine">{tGroup('finenessLabels', 'fine')}</option>
              <option value="medium">{tGroup('finenessLabels', 'medium')}</option>
              <option value="coarse">{tGroup('finenessLabels', 'coarse')}</option>
              <option value="custom">{tGroup('finenessLabels', 'custom')}</option>
            </select>
            <input
              type="number"
              required
              min={0}
              step="0.5"
              placeholder={t('priceEtbPerKgPlaceholder')}
              value={newTier.pricePerKg}
              onChange={(e) => setNewTier({ ...newTier, pricePerKg: e.target.value })}
              className="input-field"
            />
            <select
              value={newTier.productId}
              onChange={(e) => setNewTier({ ...newTier, productId: e.target.value })}
              className="input-field sm:col-span-2"
            >
              <option value="">{t('allProductsGlobalTier')}</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {t('specificToProduct', { name: localizedText(p.name, p.nameAm) })}
                </option>
              ))}
            </select>
            <button type="submit" className="btn-amber sm:col-span-2 justify-center text-xs">
              <Plus className="h-3.5 w-3.5" /> {t('addGrindingTierBtn')}
            </button>
          </form>

          <div className="divide-y divide-stone-100 rounded-2xl border border-stone-100">
            {services.map((s) => (
              <div key={s._id} className="flex items-center justify-between px-4 py-3 text-xs">
                <div>
                  <p className="font-bold text-espresso">{localizedText(s.name, s.nameAm)}</p>
                  <p className="text-stone-400">
                    {tGroup('finenessLabels', s.finenessLevel)} •{' '}
                    {s.product
                      ? localizedText(s.product.name, s.product.nameAm)
                      : t('allProductsLabel')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-extrabold text-wheat-700 tabular-nums">
                    {s.pricePerKg} {t('etb')}/{t('kg')}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.delete(`/pricing/grinding-services/${s._id}`);
                      loadAll();
                    }}
                    className="text-red-600 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
