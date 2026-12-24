import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Wheat } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import {
  getIngredientImageSrc,
  getProductImageSrc,
  getProductTheme,
} from '../../utils/productArt';
import HeroStoryAnimation from '../../components/HeroStoryAnimation';

const PROCESS_STEPS = [
  {
    num: '01',
    title: 'Select Final Product',
    titleAm: 'የመጨረሻውን ምርት ይምረጡ',
    desc: 'Pick Shiro, Beso, Kolo, Berbere, or other mill specialties first.',
    descAm: 'መጀመሪያ ሽሮ፣ በሶ፣ ቆሎ፣ በርበሬ ወይም ሌሎች የወፍጮ ምርቶችን ይምረጡ።',
  },
  {
    num: '02',
    title: 'Mix Compatible Grains',
    titleAm: 'ተስማሚ እህሎችን ይቀላቅሉ',
    desc: 'Choose exact KG ratios from live-stocked Ethiopian legumes, grains & spices.',
    descAm: 'ከቀጥታ ክምችት ውስጥ የሚፈልጉትን የኢትዮጵያ ጥራጥሬ፣ እህል እና ቅመማ ቅመም በኪ.ግ ይቀላቅሉ።',
  },
  {
    num: '03',
    title: 'Pin GPS & Verify Payment',
    titleAm: 'አድራሻ እና ክፍያ ያረጋግጡ',
    desc: 'See actual Google Maps driving KM, transparent ETB breakdown, and pay securely.',
    descAm: 'ትክክለኛ የGoogle Maps ርቀት፣ ግልጽ የብር ዋጋ ዝርዝር ይመልከቱ እና በአስተማማኝ ሁኔታ ይክፈሉ።',
  },
  {
    num: '04',
    title: 'Live Milling & Delivery',
    titleAm: 'የወፍጮ እና አቅርቦት ክትትል',
    desc: 'Follow roasting, stone-milling, and courier dispatch in real time.',
    descAm: 'ማቆላትን፣ መፍጨትን እና የአድራሹን እንቅስቃሴ በቀጥታ ይከታተሉ።',
  },
];

export default function HomePage() {
  const { localizedText, t } = useLanguage();
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const processTrackRef = useRef(null);
  const [pauseMarquee, setPauseMarquee] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/products'), api.get('/ingredients')])
      .then(([prodRes, ingRes]) => {
        setProducts(prodRes.data.data || []);
        setIngredients(ingRes.data.data || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Circular horizontal auto-scroll for mobile process steps (01 -> 04 -> 01...)
  useEffect(() => {
    const el = processTrackRef.current;
    if (!el || pauseMarquee) return undefined;

    let rafId;
    let lastTime = performance.now();
    let acc = el.scrollLeft;

    const step = (now) => {
      const dt = Math.min(64, now - lastTime);
      lastTime = now;
      if (el && el.scrollWidth > el.clientWidth) {
        const half = el.scrollWidth / 2;
        acc += dt * 0.04;
        if (acc >= half) {
          acc -= half;
        }
        el.scrollLeft = acc;
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [pauseMarquee]);

  return (
    <div className="space-y-8 sm:space-y-14 lg:space-y-16">
      {/* 6-Stage Photorealistic Mill-to-Table Hero */}
      <HeroStoryAnimation />

      {/* Product Selection Showcase */}
      <section id="products" className="space-y-4 sm:space-y-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <span className="hidden text-xs font-bold uppercase tracking-widest text-wheat-700 sm:inline">
              {t('freshlyPreparedProducts')}
            </span>
            <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-espresso sm:mt-1 sm:text-2xl lg:text-3xl">
              {t('chooseWhatToMill')}
            </h2>
          </div>
          <Link to="/builder" className="hidden text-xs font-bold text-wheat-700 hover:underline sm:inline sm:text-sm">
            {t('openFullCustomMixer')}
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-44 animate-pulse rounded-2xl bg-stone-200/70 sm:h-72" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="surface-card p-8 text-center sm:p-10">
            <Wheat className="mx-auto h-10 w-10 text-wheat-600" />
            <p className="mt-3 text-sm font-bold text-espresso">{t('noProductsSeededYet')}</p>
            <p className="mt-1 text-xs text-stone-500">{t('seedProductsHint')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
            {products.map((product) => {
              const theme = getProductTheme(product.category);
              const imgSrc = getProductImageSrc(product);
              const displayName = localizedText(product.name, product.nameAm);
              return (
                <div
                  key={product._id}
                  onClick={() => navigate(`/builder?productId=${product._id}`)}
                  className="group cursor-pointer overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-card transition-all duration-200 hover:-translate-y-1 hover:shadow-elevated"
                >
                  <div
                    className={`relative flex h-28 items-center justify-center overflow-hidden bg-gradient-to-br ${theme.bg} p-2.5 sm:h-44 sm:p-4`}
                  >
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={displayName}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : null}
                    <div className="relative z-10 flex flex-col items-center justify-center rounded-xl bg-white/85 px-2.5 py-1.5 text-center shadow-sm backdrop-blur-sm sm:rounded-2xl sm:px-4 sm:py-2.5">
                      <span className="text-sm font-extrabold tracking-tight text-espresso sm:text-2xl">
                        {product.nameAm || product.name}
                      </span>
                      <span
                        className={`mt-1 hidden rounded-full px-2.5 py-0.5 text-[11px] font-bold sm:inline-block ${theme.badge}`}
                      >
                        {t('compatibleGrainsCount', { count: product.compatibleIngredientCount || 0 })}
                      </span>
                    </div>
                  </div>

                  <div className="p-2.5 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-extrabold text-espresso sm:text-lg">
                          {displayName}
                        </h3>
                        <p className="hidden text-xs font-medium text-stone-400 sm:block">
                          {product.nameAm && product.name !== product.nameAm && displayName !== product.nameAm
                            ? product.nameAm
                            : localizedText(theme.subtitle, theme.subtitleAm)}
                        </p>
                      </div>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stone-100 text-espresso transition group-hover:bg-espresso group-hover:text-white sm:h-9 sm:w-9">
                        <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* All Ethiopian Grains, Legumes & Spices Showcase */}
      {ingredients.length > 0 && (
        <section id="ingredients" className="space-y-4 sm:space-y-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <span className="hidden text-[10px] font-bold uppercase tracking-widest text-wheat-700 sm:inline sm:text-xs">
                {t('liveMillInventory')}
              </span>
              <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-espresso sm:mt-1 sm:text-2xl lg:text-3xl">
                {t('allGrainsLegumesSpices')}
              </h2>
            </div>
            <Link to="/builder" className="hidden text-xs font-bold text-wheat-700 hover:underline sm:inline sm:text-sm">
              {t('mixIngredientsInCustomMill')}
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
            {ingredients.map((ing) => {
              const outOfStock = (ing.availableKg || 0) <= 0;
              const displayName = localizedText(ing.name, ing.nameAm);
              return (
                <div
                  key={ing._id}
                  onClick={() => navigate('/builder')}
                  className="group cursor-pointer overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-card transition-all duration-200 hover:-translate-y-1 hover:shadow-elevated"
                >
                  <div className="relative h-24 w-full overflow-hidden bg-parchment sm:h-36">
                    <img
                      src={getIngredientImageSrc(ing)}
                      alt={displayName}
                      onError={(e) => {
                        e.currentTarget.src = '/images/hero-grains.jpg';
                      }}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <span
                      className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-[9px] font-bold shadow-sm backdrop-blur-sm sm:right-2.5 sm:top-2.5 sm:px-2.5 sm:text-[10px] ${
                        outOfStock
                          ? 'bg-red-600/90 text-white'
                          : 'bg-white/90 text-emerald-800'
                      }`}
                    >
                      {outOfStock ? t('outOfStock') : `${ing.availableKg} ${t('kg')}`}
                    </span>
                  </div>

                  <div className="p-2.5 sm:p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 sm:text-[11px]">
                      {ing.origin || ing.category}
                    </p>
                    <h3 className="mt-0.5 truncate text-xs font-extrabold text-espresso sm:text-sm">
                      {displayName}
                    </h3>
                    {ing.nameAm && ing.name !== ing.nameAm && displayName !== ing.nameAm && (
                      <p className="hidden text-xs font-medium text-stone-500 sm:block">{ing.nameAm}</p>
                    )}

                    <div className="mt-2 flex items-center justify-between border-t border-stone-100 pt-2 text-[10px] sm:mt-3 sm:pt-2.5 sm:text-xs">
                      <span className="font-extrabold text-espresso tabular-nums">
                        {ing.pricePerKg} {t('etb')}/{t('kg')}
                      </span>
                      <span className="hidden rounded-full bg-wheat-50 px-2 py-0.5 text-[11px] font-bold text-wheat-800 tabular-nums sm:inline-block">
                        {t('grindLabel')}: {ing.grindingPricePerKg ?? 10} {t('etb')}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Numbered 4-Step Process Section */}
      <section className="space-y-3 sm:space-y-6">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-wheat-700 sm:text-xs">
            {t('howSmartMillingWorks')}
          </span>
          <h2 className="mt-0.5 text-base font-extrabold text-espresso sm:mt-1 sm:text-2xl">
            {t('fromCustomGrainToDoorstep')}
          </h2>
        </div>

        {/* Mobile: Compact circular horizontally moving steps (01 -> 04 -> 01...) */}
        <div
          ref={processTrackRef}
          onTouchStart={() => setPauseMarquee(true)}
          onTouchEnd={() => setPauseMarquee(false)}
          onMouseEnter={() => setPauseMarquee(true)}
          onMouseLeave={() => setPauseMarquee(false)}
          className="flex flex-nowrap gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:hidden"
        >
          {[...PROCESS_STEPS, ...PROCESS_STEPS].map((s, idx) => (
            <button
              key={`${s.num}-${idx}`}
              type="button"
              onClick={() => navigate('/builder')}
              className="surface-card w-36 shrink-0 rounded-xl p-2.5 text-left active:scale-95"
            >
              <div className="flex items-center gap-1.5">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-wheat-100 text-[9px] font-extrabold text-wheat-800">
                  {s.num}
                </span>
                <h3 className="truncate text-[11px] font-extrabold text-espresso">
                  {localizedText(s.title, s.titleAm)}
                </h3>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[9.5px] leading-snug text-stone-500">
                {localizedText(s.desc, s.descAm)}
              </p>
            </button>
          ))}
        </div>

        {/* Desktop & Tablet: 4-Column Grid */}
        <div className="hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-4">
          {PROCESS_STEPS.map((s) => (
            <div key={s.num} className="surface-card p-5 sm:p-6">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-wheat-100 text-xs font-extrabold text-wheat-800">
                {s.num}
              </span>
              <h3 className="mt-4 text-base font-extrabold text-espresso">
                {localizedText(s.title, s.titleAm)}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                {localizedText(s.desc, s.descAm)}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
