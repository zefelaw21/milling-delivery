import { useEffect, useState } from 'react';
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

  useEffect(() => {
    Promise.all([api.get('/products'), api.get('/ingredients')])
      .then(([prodRes, ingRes]) => {
        setProducts(prodRes.data.data || []);
        setIngredients(ingRes.data.data || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-10 sm:space-y-14 lg:space-y-16">
      {/* 6-Stage Photorealistic Mill-to-Table Hero */}
      <HeroStoryAnimation />

      {/* Product Selection Showcase */}
      <section id="products" className="space-y-5 sm:space-y-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-wheat-700">
              {t('freshlyPreparedProducts')}
            </span>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight text-espresso sm:text-2xl lg:text-3xl">
              {t('chooseWhatToMill')}
            </h2>
          </div>
          <Link to="/builder" className="text-xs font-bold text-wheat-700 hover:underline sm:text-sm">
            {t('openFullCustomMixer')}
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-72 animate-pulse rounded-2xl bg-stone-200/70" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="surface-card p-8 text-center sm:p-10">
            <Wheat className="mx-auto h-10 w-10 text-wheat-600" />
            <p className="mt-3 text-sm font-bold text-espresso">{t('noProductsSeededYet')}</p>
            <p className="mt-1 text-xs text-stone-500">{t('seedProductsHint')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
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
                    className={`relative flex h-44 items-center justify-center overflow-hidden bg-gradient-to-br ${theme.bg} p-4`}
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
                    <div className="relative z-10 flex flex-col items-center justify-center rounded-2xl bg-white/85 px-4 py-2.5 text-center shadow-sm backdrop-blur-sm">
                      <span className="text-2xl font-extrabold tracking-tight text-espresso">
                        {product.nameAm || product.name}
                      </span>
                      <span className={`mt-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${theme.badge}`}>
                        {t('compatibleGrainsCount', { count: product.compatibleIngredientCount || 0 })}
                      </span>
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-extrabold text-espresso">{displayName}</h3>
                        <p className="text-xs font-medium text-stone-400">
                          {product.nameAm && product.name !== product.nameAm && displayName !== product.nameAm
                            ? product.nameAm
                            : localizedText(theme.subtitle, theme.subtitleAm)}
                        </p>
                      </div>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-espresso transition group-hover:bg-espresso group-hover:text-white">
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-stone-600">
                      {localizedText(product.description, product.descriptionAm)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* All Ethiopian Grains, Legumes & Spices Showcase */}
      {ingredients.length > 0 && (
        <section id="ingredients" className="space-y-5 sm:space-y-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-wheat-700">
                {t('liveMillInventory')}
              </span>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-espresso sm:text-2xl lg:text-3xl">
                {t('allGrainsLegumesSpices')}
              </h2>
            </div>
            <Link to="/builder" className="text-xs font-bold text-wheat-700 hover:underline sm:text-sm">
              {t('mixIngredientsInCustomMill')}
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            {ingredients.map((ing) => {
              const outOfStock = (ing.availableKg || 0) <= 0;
              const displayName = localizedText(ing.name, ing.nameAm);
              return (
                <div
                  key={ing._id}
                  onClick={() => navigate('/builder')}
                  className="group cursor-pointer overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-card transition-all duration-200 hover:-translate-y-1 hover:shadow-elevated"
                >
                  <div className="relative h-36 w-full overflow-hidden bg-parchment">
                    <img
                      src={getIngredientImageSrc(ing)}
                      alt={displayName}
                      onError={(e) => {
                        e.currentTarget.src = '/images/hero-grains.jpg';
                      }}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <span
                      className={`absolute right-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold shadow-sm backdrop-blur-sm ${
                        outOfStock
                          ? 'bg-red-600/90 text-white'
                          : 'bg-white/90 text-emerald-800'
                      }`}
                    >
                      {outOfStock ? t('outOfStock') : `${ing.availableKg} ${t('kg')}`}
                    </span>
                  </div>

                  <div className="p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                      {ing.origin || ing.category}
                    </p>
                    <h3 className="mt-0.5 truncate text-sm font-extrabold text-espresso">
                      {displayName}
                    </h3>
                    {ing.nameAm && ing.name !== ing.nameAm && displayName !== ing.nameAm && (
                      <p className="text-xs font-medium text-stone-500">{ing.nameAm}</p>
                    )}

                    <div className="mt-3 flex items-center justify-between border-t border-stone-100 pt-2.5 text-xs">
                      <span className="font-extrabold text-espresso tabular-nums">
                        {ing.pricePerKg} {t('etb')}/{t('kg')}
                      </span>
                      <span className="rounded-full bg-wheat-50 px-2 py-0.5 text-[11px] font-bold text-wheat-800 tabular-nums">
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

      {/* Numbered 4-Step Process Grid */}
      <section className="space-y-5 sm:space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-wheat-700">
            {t('howSmartMillingWorks')}
          </span>
          <h2 className="mt-1 text-xl font-extrabold text-espresso sm:text-2xl">
            {t('fromCustomGrainToDoorstep')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
