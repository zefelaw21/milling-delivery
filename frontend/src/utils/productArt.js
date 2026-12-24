import { resolveAssetUrl } from './i18n';

const CATEGORY_THEMES = {
  shiro: {
    bg: 'from-amber-100 via-orange-50 to-amber-50',
    badge: 'bg-amber-900/10 text-amber-900',
    accent: '#B45309',
    subtitle: 'Chickpea & Pea Spiced Flour',
    subtitleAm: 'የሽምብራ እና አተር የተቀመመ ዱቄት',
  },
  beso: {
    bg: 'from-yellow-100 via-amber-50 to-stone-50',
    badge: 'bg-yellow-900/10 text-yellow-900',
    accent: '#A16207',
    subtitle: 'Roasted Barley & Grain Blend',
    subtitleAm: 'የተቆላ ገብስ እና እህል ድብልቅ',
  },
  kolo: {
    bg: 'from-stone-200 via-amber-100/70 to-stone-50',
    badge: 'bg-stone-800/10 text-stone-800',
    accent: '#78350F',
    subtitle: 'Roasted Highland Grains',
    subtitleAm: 'የተቆሉ የደጋ እህሎች',
  },
  berbere: {
    bg: 'from-red-100 via-orange-100/70 to-amber-50',
    badge: 'bg-red-900/10 text-red-800',
    accent: '#B91C1C',
    subtitle: 'Sun-Dried Chili & Spice Mix',
    subtitleAm: 'በፀሐይ የደረቀ በርበሬ እና ቅመም ድብልቅ',
  },
  other: {
    bg: 'from-emerald-50 via-stone-50 to-amber-50',
    badge: 'bg-emerald-900/10 text-emerald-900',
    accent: '#1E6F5C',
    subtitle: 'Custom Stone-Milled Blend',
    subtitleAm: 'ብጁ በድንጋይ የተፈጨ ድብልቅ',
  },
};

export const getProductTheme = (category = 'other') =>
  CATEGORY_THEMES[String(category).toLowerCase()] || CATEGORY_THEMES.other;

export const getProductImageSrc = (product) => {
  if (product?.imageUrl) return resolveAssetUrl(product.imageUrl);
  const slug = String(product?.slug || product?.category || product?.name || '').toLowerCase();
  if (slug.includes('shiro') || product?.nameAm?.includes('ሽሮ')) return '/images/shiro.jpg';
  if (slug.includes('beso') || product?.nameAm?.includes('በሶ')) return '/images/beso.jpg';
  if (slug.includes('kolo') || product?.nameAm?.includes('ቆሎ')) return '/images/kolo.jpg';
  if (slug.includes('berbere') || product?.nameAm?.includes('በርበሬ')) return '/images/berbere.jpg';
  if (slug.includes('teff') || product?.nameAm?.includes('ጤፍ')) return '/images/ingredients/teff.jpg';
  if (slug.includes('maize') || slug.includes('corn') || product?.nameAm?.includes('በቆሎ')) {
    return '/images/ingredients/maize.svg';
  }
  return '/images/hero-grains.jpg';
};

export const getIngredientImageSrc = (ingredient) => {
  if (ingredient?.imageUrl) return resolveAssetUrl(ingredient.imageUrl);
  const key = `${ingredient?.sku || ''} ${ingredient?.name || ''} ${ingredient?.nameAm || ''}`.toLowerCase();

  if (key.includes('chickpea') || key.includes('shim') || key.includes('ሽምብራ')) {
    return '/images/ingredients/chickpeas.jpg';
  }
  if (key.includes('pea') || key.includes('ater') || key.includes('አተር')) {
    return '/images/ingredients/peas.svg';
  }
  if (key.includes('bean') || key.includes('bake') || key.includes('ባቄላ')) {
    return '/images/ingredients/beans.svg';
  }
  if (key.includes('barley') || key.includes('gebs') || key.includes('ገብስ')) {
    return '/images/ingredients/barley.svg';
  }
  if (key.includes('wheat') || key.includes('sind') || key.includes('ስንዴ')) {
    return '/images/ingredients/wheat.svg';
  }
  if (key.includes('teff') || key.includes('ጤፍ')) {
    return '/images/ingredients/teff.jpg';
  }
  if (key.includes('maize') || key.includes('corn') || key.includes('bekolo') || key.includes('በቆሎ')) {
    return '/images/ingredients/maize.svg';
  }
  if (key.includes('seed') || key.includes('flax') || key.includes('sunflower') || key.includes('ተልባ')) {
    return '/images/ingredients/seeds.svg';
  }
  if (key.includes('chili') || key.includes('pepper') || key.includes('ሚጥሚጣ')) {
    return '/images/ingredients/chili.svg';
  }
  if (key.includes('spice') || key.includes('ቅመም')) {
    return '/images/ingredients/spices.svg';
  }
  return '/images/hero-grains.jpg';
};
