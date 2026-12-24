import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Edit3,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
  AlertCircle,
  Loader2,
  X,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useOrderBuilder } from '../../context/OrderBuilderContext';
import { getIngredientImageSrc, getProductImageSrc, getProductTheme } from '../../utils/productArt';
import GoogleMapPicker from '../../components/GoogleMapPicker';

const MOBILE_STEPS = [
  { id: 1, label: '1. Product', labelAm: '1. ምርት' },
  { id: 2, label: '2. Mix', labelAm: '2. ቅልቅል' },
  { id: 3, label: '3. Location', labelAm: '3. አድራሻ' },
  { id: 4, label: '4. Pay', labelAm: '4. ክፍያ' },
];

export default function MillBuilderPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, openLoginModal } = useAuth();
  const { t, tGroup, localizedText, formatMoney } = useLanguage();
  const {
    selectedProduct,
    selectedItems,
    customerNotes,
    setCustomerNotes,
    deliveryLocation,
    setDeliveryLocation,
    chooseProduct,
    addOrUpdateIngredient,
    removeIngredient,
    totalQuantityKg,
    ingredientCost,
  } = useOrderBuilder();

  const [products, setProducts] = useState([]);
  const [pricing, setPricing] = useState(null);
  const [compatibleIngredients, setCompatibleIngredients] = useState([]);
  const [routeEstimate, setRouteEstimate] = useState(null);
  const [provider, setProvider] = useState('chapa');
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [mobileStep, setMobileStep] = useState(1);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/products'), api.get('/pricing')])
      .then(([prodRes, priceRes]) => {
        const list = prodRes.data.data || [];
        setProducts(list);
        setPricing(priceRes.data.data?.pricing || null);

        const paramId = searchParams.get('productId');
        const target = paramId ? list.find((p) => p._id === paramId) : list[0];
        if (target && (!selectedProduct || (paramId && selectedProduct._id !== paramId))) {
          handleSelectProduct(target._id, { advanceStep: Boolean(paramId) });
        } else if (paramId && selectedProduct?._id === paramId) {
          setMobileStep(2);
        }
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!user) {
      setDeliveryLocation((prev) => ({ ...prev, contactPhone: '' }));
      return;
    }
    setDeliveryLocation((prev) => ({
      ...prev,
      contactPhone: user.phone || prev.contactPhone || '',
      addressText: user.defaultAddress?.streetDetails || prev.addressText,
      latitude: user.defaultAddress?.latitude || prev.latitude,
      longitude: user.defaultAddress?.longitude || prev.longitude,
    }));
  }, [user?._id]);

  const handleSelectProduct = async (productId, { advanceStep = false } = {}) => {
    setError('');
    setLoadingProduct(true);
    try {
      const res = await api.get(`/products/${productId}`);
      const { product, compatibleIngredients: mappings } = res.data.data;
      setCompatibleIngredients(mappings || []);
      chooseProduct(product, mappings || [], '');
      if (advanceStep) {
        goToMobileStep(2);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingProduct(false);
    }
  };

  const refreshRoadDistance = useCallback(
    async (lat, lng) => {
      if (!isAuthenticated) {
        const millLat = pricing?.millLocation?.latitude || 9.032;
        const millLng = pricing?.millLocation?.longitude || 38.7469;
        const dLat = ((lat - millLat) * Math.PI) / 180;
        const dLon = ((lng - millLng) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos((millLat * Math.PI) / 180) *
            Math.cos((lat * Math.PI) / 180) *
            Math.sin(dLon / 2) ** 2;
        const km = Number(
          Math.max(1, 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.32).toFixed(2)
        );
        const rate = pricing?.deliveryPricePerKm || 10;
        const minFee = pricing?.minimumDeliveryFee || 30;
        setRouteEstimate({
          distanceKm: km,
          deliveryPricePerKm: rate,
          deliveryCost: Math.max(minFee, Number((km * rate).toFixed(2))),
          isEstimated: true,
        });
        return;
      }

      setCalculatingRoute(true);
      try {
        const res = await api.post('/maps/route', { latitude: lat, longitude: lng });
        setRouteEstimate(res.data.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setCalculatingRoute(false);
      }
    },
    [isAuthenticated, pricing]
  );

  useEffect(() => {
    if (deliveryLocation.latitude && deliveryLocation.longitude) {
      refreshRoadDistance(deliveryLocation.latitude, deliveryLocation.longitude);
    }
  }, [deliveryLocation.latitude, deliveryLocation.longitude, refreshRoadDistance]);

  const grindingCost = Number(
    selectedItems
      .reduce((sum, it) => {
        const rate =
          it.ingredient.grindingPricePerKg ?? pricing?.defaultGrindingPricePerKg ?? 10;
        return sum + Number(it.quantityKg || 0) * Number(rate);
      }, 0)
      .toFixed(2)
  );

  const deliveryCost = routeEstimate?.deliveryCost ?? pricing?.minimumDeliveryFee ?? 30;
  const totalAmount = Number((ingredientCost + grindingCost + deliveryCost).toFixed(2));

  const goToMobileStep = (step) => {
    setError('');
    setMobileStep(step);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRequestPaymentConfirm = () => {
    setError('');
    if (!isAuthenticated) {
      openLoginModal();
      return;
    }
    if (!selectedProduct) {
      setError(t('errSelectProductFirst'));
      return;
    }
    if (selectedItems.length === 0) {
      setError(t('errSelectIngredientFirst'));
      return;
    }
    if (!deliveryLocation.contactPhone) {
      setError(t('errEnterValidPhone'));
      return;
    }
    setShowConfirmModal(true);
  };

  const executeOrderAndPayment = async () => {
    setError('');
    setSubmitting(true);
    try {
      const orderRes = await api.post('/orders', {
        productId: selectedProduct._id,
        items: selectedItems.map((it) => ({
          ingredientId: it.ingredient._id,
          quantityKg: Number(it.quantityKg),
        })),
        grindingServiceId: null,
        preparationCodes: [],
        customerNotes,
        deliveryAddress: deliveryLocation,
      });

      const createdOrder = orderRes.data.data.order;
      const payRes = await api.post('/payments/initiate', {
        orderId: createdOrder._id,
        provider,
      });

      const { checkoutUrl, isSandbox, txRef } = payRes.data.data;
      setShowConfirmModal(false);
      if (isSandbox) {
        navigate(
          `/payment/callback?txRef=${txRef}&orderId=${createdOrder._id}&sandbox=true&provider=${provider}`
        );
      } else if (checkoutUrl) {
        window.location.href = checkoutUrl;
      }
    } catch (err) {
      setShowConfirmModal(false);
      setError(err.details ? err.details.map((d) => d.message).join(' • ') : err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const summaryContent = (isMobileReview = false) => (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-stone-100 pb-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-wheat-700">
            {t('orderSummary')}
          </p>
          <h3 className="mt-0.5 text-lg font-extrabold text-espresso">
            {selectedProduct
              ? localizedText(selectedProduct.name, selectedProduct.nameAm)
              : t('selectAProduct')}
          </h3>
        </div>
        {isMobileReview && (
          <button
            type="button"
            onClick={() => goToMobileStep(1)}
            className="inline-flex items-center gap-1 rounded-full border border-stone-200 px-2.5 py-1 text-[10px] font-bold text-stone-600 hover:bg-stone-50"
          >
            <Edit3 className="h-3 w-3" /> {t('editProduct')}
          </button>
        )}
      </div>

      {selectedItems.length === 0 ? (
        <p className="rounded-xl bg-stone-50 p-3.5 text-center text-xs text-stone-500">
          {t('addIngredientsHint')}
        </p>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              {t('ingredientsMix')}
            </span>
            {isMobileReview && (
              <button
                type="button"
                onClick={() => goToMobileStep(2)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-wheat-700 hover:underline"
              >
                <Edit3 className="h-3 w-3" /> {t('editMix')}
              </button>
            )}
          </div>
          <div className="divide-y divide-stone-100 rounded-xl border border-stone-100 bg-stone-50/50 px-3 py-1">
            {selectedItems.map((it) => {
              const sub = Number((it.quantityKg * it.ingredient.pricePerKg).toFixed(2));
              const gRate =
                it.ingredient.grindingPricePerKg ?? pricing?.defaultGrindingPricePerKg ?? 10;
              return (
                <div key={it.ingredient._id} className="flex items-center justify-between py-2 text-xs">
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-bold text-espresso">
                      {localizedText(it.ingredient.name, it.ingredient.nameAm)}
                    </p>
                    <p className="text-[10px] text-stone-400 tabular-nums">
                      {it.quantityKg} {t('kg')} × {it.ingredient.pricePerKg} {t('etb')} (+{gRate}{' '}
                      {t('etb')}/{t('kg')})
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-espresso tabular-nums">{formatMoney(sub)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isMobileReview && (
        <div className="rounded-xl border border-stone-200/80 bg-stone-50/60 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-espresso">{t('deliveryLocationLabel')}</span>
            <button
              type="button"
              onClick={() => goToMobileStep(3)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-wheat-700 hover:underline"
            >
              <Edit3 className="h-3 w-3" /> {t('editLocation')}
            </button>
          </div>
          <p className="mt-1 text-[11px] text-stone-600">
            {deliveryLocation.addressText || t('pinnedGpsFallback')}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500 tabular-nums">
            {t('phoneLabel')}: {deliveryLocation.contactPhone || '-'} • {routeEstimate?.distanceKm ?? 0}{' '}
            {t('km')}
          </p>
        </div>
      )}

      <div className="space-y-1.5 border-t border-stone-100 pt-3 text-xs">
        <div className="flex justify-between text-stone-600">
          <span>{t('totalWeight')}</span>
          <span className="font-bold text-espresso tabular-nums">
            {totalQuantityKg} {t('kg')}
          </span>
        </div>
        <div className="flex justify-between text-stone-600">
          <span>{t('ingredientCost')}</span>
          <span className="font-semibold tabular-nums">{formatMoney(ingredientCost)}</span>
        </div>
        <div className="flex justify-between text-stone-600">
          <span>{t('grindingCost')}</span>
          <span className="font-semibold tabular-nums">{formatMoney(grindingCost)}</span>
        </div>
        <div className="flex justify-between text-stone-600">
          <span>
            {t('deliveryCost')} ({routeEstimate?.distanceKm ?? 0} {t('km')})
          </span>
          <span className="font-semibold tabular-nums">{formatMoney(deliveryCost)}</span>
        </div>

        <div className="mt-2 flex items-center justify-between rounded-xl border border-amber-200/80 bg-amber-50/60 px-3 py-2.5 text-sm font-extrabold text-espresso">
          <span>{t('totalAmount')}</span>
          <span className="text-base text-wheat-700 tabular-nums">{formatMoney(totalAmount)}</span>
        </div>
      </div>

      {/* No Cash Back Warning */}
      <div className="flex items-center gap-1.5 rounded-xl border border-amber-300/80 bg-amber-50/70 px-3 py-2 text-[11px] font-bold text-amber-950">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
        <span>{t('noCashbackTitle')}</span>
      </div>

      {/* Payment Gateway Selection */}
      <div className="space-y-1.5 border-t border-stone-100 pt-3">
        <label className="block text-[11px] font-bold text-stone-600">
          {t('selectPaymentGateway')}
        </label>
        <div className="grid grid-cols-2 gap-2">
          {[
            { id: 'chapa', label: 'Chapa Pay' },
            { id: 'telebirr', label: 'Telebirr' },
          ].map((gw) => (
            <button
              key={gw.id}
              type="button"
              onClick={() => setProvider(gw.id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition ${
                provider === gw.id
                  ? 'border-espresso bg-espresso text-white shadow-sm'
                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              {provider === gw.id && <Check className="h-3 w-3 text-wheat-400" />}
              {gw.label}
            </button>
          ))}
        </div>
        {provider === 'chapa' && (
          <p className="text-center text-[10px] text-stone-400">
            {t('chapaChannelsHint')}
          </p>
        )}
      </div>

      <button
        type="button"
        disabled={submitting || selectedItems.length === 0}
        onClick={handleRequestPaymentConfirm}
        className="btn-amber w-full justify-center py-2.5 text-xs font-extrabold shadow-sm"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> {t('processing')}
          </>
        ) : isAuthenticated ? (
          t('orderNow')
        ) : (
          t('loginToOrderPay')
        )}
      </button>

      <p className="flex items-center justify-center gap-1.5 text-center text-[10px] text-stone-500">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
        {t('paymentFirstNote')}
      </p>
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-end">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-wheat-700">
            {t('interactiveCustomMill')}
          </span>
          <h1 className="text-xl font-extrabold text-espresso sm:text-3xl">
            {t('buildCustomFlourMix')}
          </h1>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Left Column */}
        <div className="space-y-4 lg:col-span-8">
          {/* Guided Step Progress Bar */}
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-stone-200 bg-white p-1 shadow-sm lg:grid-cols-3">
            {MOBILE_STEPS.map((s) => {
              const isCurrentMobile = mobileStep === s.id;
              const isCompleted = mobileStep > s.id;
              const keepStep3ActiveOnDesktop = s.id === 3 && mobileStep === 4;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (
                      s.id <= mobileStep ||
                      (s.id === 2 && selectedProduct) ||
                      (s.id === 3 && selectedItems.length > 0)
                    ) {
                      goToMobileStep(s.id);
                    }
                  }}
                  className={`rounded-lg px-1.5 py-1.5 text-center text-[10px] font-extrabold transition sm:px-2 sm:text-[11px] ${
                    s.id === 4 ? 'lg:hidden' : ''
                  } ${
                    isCurrentMobile
                      ? 'bg-espresso text-white shadow-sm'
                      : keepStep3ActiveOnDesktop
                      ? 'bg-emerald-50 text-emerald-800 lg:bg-espresso lg:text-white'
                      : isCompleted
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'text-stone-400'
                  }`}
                >
                  {isCompleted ? `✓ ${localizedText(s.label, s.labelAm)}` : localizedText(s.label, s.labelAm)}
                </button>
              );
            })}
          </div>

          {/* STEP 1: Product Selection */}
          <section className={`surface-card p-4 sm:p-6 ${mobileStep === 1 ? 'block' : 'hidden'}`}>
            <h2 className="text-lg font-extrabold text-espresso">{t('step1Title')}</h2>
            <p className="mt-0.5 text-xs text-stone-500">{t('selectProductPrompt')}</p>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-4">
              {products.map((p) => {
                const isSelected = selectedProduct?._id === p._id;
                const theme = getProductTheme(p.category);
                const imgSrc = getProductImageSrc(p);
                const displayName = localizedText(p.name, p.nameAm);
                return (
                  <button
                    key={p._id}
                    type="button"
                    onClick={() => handleSelectProduct(p._id, { advanceStep: true })}
                    className={`relative overflow-hidden rounded-2xl border p-2.5 text-left transition-all sm:p-3.5 ${
                      isSelected
                        ? 'border-espresso bg-espresso text-white shadow-md'
                        : 'border-stone-200 bg-white text-espresso hover:border-wheat-500'
                    }`}
                  >
                    <div className="relative mb-2 h-20 w-full overflow-hidden rounded-xl bg-stone-100 sm:mb-3 sm:h-24">
                      <img src={imgSrc} alt={displayName} className="h-full w-full object-cover" />
                      {isSelected && (
                        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-wheat-500 text-white shadow">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-bold uppercase sm:text-[10px] ${
                        isSelected ? 'bg-white/15 text-wheat-200' : theme.badge
                      }`}
                    >
                      {tGroup('productCategories', p.category)}
                    </span>
                    <p className="mt-1 text-sm font-extrabold sm:mt-1.5 sm:text-base">{displayName}</p>
                    <p className={`text-[11px] sm:text-xs ${isSelected ? 'text-stone-200' : 'text-stone-500'}`}>
                      {p.nameAm && p.name !== p.nameAm && displayName !== p.nameAm
                        ? p.nameAm
                        : `${p.minTotalKg}–${p.maxTotalKg} ${t('kg')}`}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* STEP 2: Dynamic Compatible Ingredient Mixing */}
          <section className={`surface-card p-4 sm:p-6 ${mobileStep === 2 ? 'block' : 'hidden'}`}>
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => goToMobileStep(1)}
                className="btn-secondary px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs"
              >
                <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> {t('back')}
              </button>
              {totalQuantityKg > 0 && (
                <span className="rounded-full bg-wheat-100 px-2.5 py-0.5 text-[11px] font-extrabold text-wheat-800 tabular-nums sm:px-3 sm:py-1 sm:text-xs">
                  {t('mixTotal')}: {totalQuantityKg} {t('kg')}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-espresso sm:text-lg">{t('step2Title')}</h2>
                <p className="text-xs text-stone-500">
                  {t('showingApprovedFor')}{' '}
                  <strong className="text-espresso">
                    {selectedProduct
                      ? localizedText(selectedProduct.name, selectedProduct.nameAm)
                      : '...'}
                  </strong>
                </p>
              </div>
            </div>

            {loadingProduct ? (
              <div className="flex items-center justify-center py-12 text-sm text-stone-500">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-wheat-600" />{' '}
                {t('loadingCompatibleIngredients')}
              </div>
            ) : compatibleIngredients.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-stone-200 bg-stone-50 p-6 text-center text-xs text-stone-500">
                {t('noCompatibleAssigned')}
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {compatibleIngredients.map((entry) => {
                  const ing = entry.ingredient;
                  const picked = selectedItems.find((it) => it.ingredient._id === ing._id);
                  const currentQty = picked ? picked.quantityKg : 0;
                  const maxAllowed = Math.min(entry.maxQuantityKg || 200, ing.availableKg || 0);
                  const outOfStock = (ing.availableKg || 0) < (entry.minQuantityKg || 0.5);
                  const ingName = localizedText(ing.name, ing.nameAm);

                  return (
                    <div
                      key={entry.mappingId}
                      className={`rounded-2xl border p-4 transition ${
                        picked
                          ? 'border-wheat-500 bg-wheat-50/40 ring-1 ring-wheat-200'
                          : 'border-stone-200 bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={getIngredientImageSrc(ing)}
                          alt={ingName}
                          onError={(e) => {
                            e.currentTarget.src = '/images/hero-grains.jpg';
                          }}
                          className="h-14 w-14 shrink-0 rounded-xl border border-stone-200/80 object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="truncate text-sm font-extrabold text-espresso">{ingName}</h3>
                            <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-1 text-xs font-extrabold text-espresso tabular-nums">
                              {ing.pricePerKg} {t('etb')}/{t('kg')}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-stone-500">
                            {ing.nameAm && ing.name !== ing.nameAm && ingName !== ing.nameAm
                              ? `${ing.nameAm} • `
                              : ''}
                            {ing.origin ? `${ing.origin} • ` : ''}
                            {t('minLabel')} {entry.minQuantityKg} – {t('maxLabel')} {maxAllowed} {t('kg')}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span
                          className={`font-semibold ${
                            outOfStock ? 'text-red-600' : 'text-emerald-700'
                          }`}
                        >
                          {outOfStock
                            ? t('outOfStock')
                            : `${t('availableStock')}: ${ing.availableKg} ${t('kg')}`}
                        </span>
                        <span className="rounded-full bg-wheat-50 px-2 py-0.5 font-bold text-wheat-800 tabular-nums">
                          {t('grindLabel')}:{' '}
                          {ing.grindingPricePerKg ?? pricing?.defaultGrindingPricePerKg ?? 10}{' '}
                          {t('etb')}/{t('kg')}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        {picked ? (
                          <div className="flex flex-1 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const next = Number((currentQty - 0.5).toFixed(2));
                                if (next < (entry.minQuantityKg || 0.5)) {
                                  removeIngredient(ing._id);
                                } else {
                                  addOrUpdateIngredient(entry, next);
                                }
                              }}
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-300 bg-white hover:bg-stone-100"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="number"
                              step="0.5"
                              min={entry.minQuantityKg}
                              max={maxAllowed}
                              value={currentQty}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (val > 0 && val <= maxAllowed) {
                                  addOrUpdateIngredient(entry, val);
                                }
                              }}
                              className="w-20 rounded-xl border border-stone-200 bg-white py-1 text-center text-sm font-bold tabular-nums"
                            />
                            <button
                              type="button"
                              disabled={currentQty + 0.5 > maxAllowed}
                              onClick={() =>
                                addOrUpdateIngredient(entry, Number((currentQty + 0.5).toFixed(2)))
                              }
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-300 bg-white hover:bg-stone-100 disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeIngredient(ing._id)}
                              className="ml-auto rounded-full p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                              title={t('removeIngredient')}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={outOfStock}
                            onClick={() =>
                              addOrUpdateIngredient(entry, Math.max(entry.minQuantityKg || 1, 1))
                            }
                            className="btn-secondary w-full justify-center py-2 text-xs"
                          >
                            <Plus className="h-3.5 w-3.5" /> {t('addIngredient')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => goToMobileStep(1)}
                className="btn-secondary shrink-0 px-3 py-2 text-[11px] sm:px-4 sm:py-2.5 sm:text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> {t('back')}
              </button>
              <button
                type="button"
                disabled={selectedItems.length === 0}
                onClick={() => goToMobileStep(3)}
                className="btn-amber flex-1 justify-center py-2 text-xs sm:py-2.5 sm:text-sm"
              >
                {t('proceedToLocation')} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>

          {/* STEP 3: Google Maps Location & Contact Details */}
          <section className={`surface-card space-y-4 p-4 sm:p-6 ${mobileStep >= 3 ? 'block' : 'hidden'} ${mobileStep === 4 ? 'hidden lg:block' : ''}`}>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => goToMobileStep(2)}
                className="btn-secondary px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs"
              >
                <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> {t('back')}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-espresso">{t('step3Title')}</h2>
              {calculatingRoute ? (
                <span className="text-xs font-semibold text-wheat-700">{t('calculatingRoadKm')}</span>
              ) : routeEstimate ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 tabular-nums">
                  <MapPin className="h-3.5 w-3.5" /> {routeEstimate.distanceKm} {t('km')}{' '}
                  {routeEstimate.isEstimated ? t('estimatedSuffix') : t('googleDirectionsSuffix')}
                </span>
              ) : null}
            </div>

            <GoogleMapPicker
              latitude={deliveryLocation.latitude}
              longitude={deliveryLocation.longitude}
              millLocation={pricing?.millLocation}
              routePolyline={routeEstimate?.routePolyline}
              onLocationChange={(patch) =>
                setDeliveryLocation((prev) => ({ ...prev, ...patch }))
              }
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  {t('deliveryContactPhoneLabel')}
                </label>
                <input
                  type="tel"
                  required
                  value={deliveryLocation.contactPhone}
                  onChange={(e) =>
                    setDeliveryLocation((prev) => ({ ...prev, contactPhone: e.target.value }))
                  }
                  placeholder="+251911223344"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center justify-between gap-2 text-xs font-bold text-stone-600">
                  <span>{t('streetSubCityLabel')}</span>
                  <span className="text-[10px] font-medium text-stone-400">
                    {t('autoFilledGpsHint')}
                  </span>
                </label>
                <input
                  type="text"
                  required
                  value={deliveryLocation.addressText}
                  onChange={(e) =>
                    setDeliveryLocation((prev) => ({ ...prev, addressText: e.target.value }))
                  }
                  placeholder={t('streetPlaceholder')}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('buildingDetailsLabel')}
              </label>
              <input
                type="text"
                value={deliveryLocation.additionalDetails}
                onChange={(e) =>
                  setDeliveryLocation((prev) => ({ ...prev, additionalDetails: e.target.value }))
                }
                placeholder={t('buildingDetailsPlaceholder')}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('specialNotesLabel')}
              </label>
              <input
                type="text"
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                placeholder={t('specialNotesPlaceholder')}
                className="input-field"
              />
            </div>

            <div className="pt-2 lg:hidden">
              <button
                type="button"
                onClick={() => {
                  if (!deliveryLocation.contactPhone?.trim()) {
                    setError(t('errEnterPhoneFirst'));
                    return;
                  }
                  goToMobileStep(4);
                }}
                className="btn-amber w-full justify-center py-2.5 text-xs font-extrabold"
              >
                {t('proceedToTotalPayment')} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>

          {/* MOBILE STEP 4: Full Total Review (with Edit buttons) & Payment */}
          {mobileStep === 4 && (
            <section className="surface-card space-y-3 p-3.5 sm:p-5 lg:hidden">
              <button
                type="button"
                onClick={() => goToMobileStep(3)}
                className="btn-secondary px-2.5 py-1 text-[11px]"
              >
                <ArrowLeft className="h-3 w-3" /> {t('back')}
              </button>
              {summaryContent(true)}
            </section>
          )}
        </div>

        {/* Desktop Sticky Order & Price Breakdown Sidebar */}
        <aside className="hidden lg:block lg:col-span-4">
          <div className="surface-card sticky top-20 p-5">{summaryContent(false)}</div>
        </aside>
      </div>

      {/* Explicit Location & No-Cashback Confirmation Modal Before Payment */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md space-y-4 rounded-3xl bg-white p-5 shadow-2xl sm:p-6">
            <button
              type="button"
              onClick={() => setShowConfirmModal(false)}
              aria-label={t('close')}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 text-stone-500 transition hover:bg-stone-100 hover:text-espresso"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-start gap-3 pr-8">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-espresso sm:text-lg">
                  {t('confirmLocationPolicyTitle')}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-600">
                  {t('confirmLocationPolicyDesc')}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-xs">
              <p className="font-bold text-espresso">
                {t('addressLabel')}: {deliveryLocation.addressText || t('pinnedGpsFallback')}
              </p>
              {deliveryLocation.additionalDetails && (
                <p className="text-stone-600">
                  {t('detailsLabel')}: {deliveryLocation.additionalDetails}
                </p>
              )}
              <p className="text-stone-600 tabular-nums">
                {t('phoneLabel')}: {deliveryLocation.contactPhone} • {t('gpsLabel')}:{' '}
                {Number(deliveryLocation.latitude).toFixed(4)},{' '}
                {Number(deliveryLocation.longitude).toFixed(4)}
              </p>
              <p className="pt-1 text-sm font-extrabold text-wheat-700 tabular-nums">
                {t('totalAmount')}: {formatMoney(totalAmount)} ({provider.toUpperCase()})
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setShowConfirmModal(false);
                  goToMobileStep(3);
                }}
                className="btn-secondary flex-1 justify-center py-2 text-xs"
              >
                {t('editLocation')}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={executeOrderAndPayment}
                className="btn-amber flex-1 justify-center py-2 text-xs font-extrabold"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> {t('redirecting')}
                  </>
                ) : (
                  t('confirmLocationAndPay')
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
