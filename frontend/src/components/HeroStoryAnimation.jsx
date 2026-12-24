import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const SCENE_DURATION = 5.0; // seconds per chapter
const TOTAL_DURATION = SCENE_DURATION * 6; // 30s loop
const CIRCULAR_OFFSETS = [-2, -1, 0, 1, 2, 3];
const CENTER_SLOT = 2;

export const STORY_SCENES = [
  {
    id: 'grow',
    step: '01',
    image: '/images/stage-1-harvest.jpg',
    motion: 'scale-110 translate-x-2',
    short: 'Grow & Harvest',
    shortAm: 'እርሻ እና ምርት',
    badge: 'Stage 1 • Ethiopian Highlands Farm',
    badgeAm: 'ደረጃ 1 • የኢትዮጵያ እርሻ',
    title: 'Golden Grains Grown & Harvested by Local Farmers.',
    titleAm: 'ጥራት ያላቸው እህሎች በኢትዮጵያ ማሳዎች ተመርተው ይሰበሰባሉ።',
    caption:
      'Teff, chickpeas, barley, wheat, and chilies mature under highland sun and are packed into woven farm sacks.',
    captionAm:
      'ጤፍ፣ ሽምብራ፣ ገብስ፣ ስንዴ እና በርበሬ በገበሬዎች በንጹህ ከረጢት ይሰበሰባሉ።',
  },
  {
    id: 'unpack',
    step: '02',
    image: '/images/hero-mill.jpg',
    motion: 'scale-110 -translate-x-2',
    short: 'Wefcho Bet',
    shortAm: 'ወፍጮ ቤት መቀበል',
    badge: 'Stage 2 • Farmer to Wefcho Bet (ወፍጮ ቤት)',
    badgeAm: 'ደረጃ 2 • ከገበሬው ወደ ወፍጮ ቤት',
    title: 'Arriving at Wefcho Bet & Unpacked for Milling.',
    titleAm: 'ከገበሬዎች ወደ ወፍጮ ቤታችን ገብተው ይራገፋሉ።',
    caption:
      'Harvest sacks arrive directly at our mill, where batches are weighed, inspected, and unpacked into clean hoppers.',
    captionAm:
      'የእህል ከረጢቶች በቀጥታ ወደ ወፍጮ ቤታችን መጥተው ተመዝነው ወደ ማጠራቀሚያ ይገባሉ።',
  },
  {
    id: 'clean',
    step: '03',
    image: '/images/stage-3-cleaning.jpg',
    motion: 'scale-112 translate-y-1',
    short: 'Clean Grains',
    shortAm: 'ማጽዳት እና መለየት',
    badge: 'Stage 3 • Unwanted Chaff & Stone Removal',
    badgeAm: 'ደረጃ 3 • ቆሻሻ እና ድንጋይ ማስወገድ',
    title: 'Precision Sieving Removes Unwanted Stones & Chaff.',
    titleAm: 'አላስፈላጊ ድንጋይ እና ገለባ ተለይቶ ይጸዳል።',
    caption:
      'Vibrating stainless sieves and air classifiers shake out pebbles, dust, and husks—leaving only pure golden grain.',
    captionAm:
      'ዘመናዊ ወንፊት እና የአየር ማጣሪያ አቧራን፣ ጠጠርን እና ገለባን ለይቶ ንጹህ እህል ብቻ ያስቀራል።',
  },
  {
    id: 'grind',
    step: '04',
    image: '/images/hero-grains.jpg',
    motion: 'scale-110 -translate-y-1',
    short: 'Grinding',
    shortAm: 'መፍጨት',
    badge: 'Stage 4 • Custom Stone & Fine Milling',
    badgeAm: 'ደረጃ 4 • ጥራት ያለው ወፍጮ',
    title: 'Custom-Blended & Stone-Milled to Your Exact KG.',
    titleAm: 'በመረጡት መጠን እና ልስላሴ ይፈጫል።',
    caption:
      'Cleaned ingredients are mixed to your chosen KG proportions and finely milled fresh for rich aroma and texture.',
    captionAm:
      'የጸዱ እህሎች በመረጡት ኪ.ግ መጠን ተቀላቅለው በዘመናዊ ወፍጮ ይፈጫሉ።',
  },
  {
    id: 'deliver',
    step: '05',
    image: '/images/stage-5-delivery.jpg',
    motion: 'scale-110 translate-x-2',
    short: 'Delivery',
    shortAm: 'ማድረስ',
    badge: 'Stage 5 • GPS-Tracked Doorstep Dispatch',
    badgeAm: 'ደረጃ 5 • ቀጥታ አቅርቦት',
    title: 'Delivered Fresh Directly to Your Pinned Home.',
    titleAm: 'በGoogle Maps ወዳሳዩት አድራሻ በፍጥነት ይደርሳል።',
    caption:
      'Sealed kraft flour bags travel along the fastest Addis Ababa route straight to your doorstep.',
    captionAm:
      'በንጹህ ከረጢት የታሸገው ዱቄትዎ በቀጥታ ወደ ቤትዎ ይደርሳል።',
  },
  {
    id: 'cook',
    step: '06',
    image: '/images/stage-6-kitchen.jpg',
    motion: 'scale-110 -translate-x-1',
    short: 'Ready to Cook',
    shortAm: 'ለምግብ ዝግጁ',
    badge: 'Stage 6 • Unpacked & Kitchen Ready',
    badgeAm: 'ደረጃ 6 • ለማብሰል ዝግጁ',
    title: 'Unpacked at Home & Ready for Food Preparation.',
    titleAm: 'ተከፍቶ ለጣፋጭ የኢትዮጵያ ምግብ ዝግጁ።',
    caption:
      'Open your freshly milled Shiro, Beso, Kolo, or Berbere bag and cook authentic traditional meals immediately.',
    captionAm:
      'ትኩስ የተፈጨውን ሽሮ፣ በሶ፣ ቆሎ ወይም በርበሬ ከፍተው ለቤተሰብዎ ጣፋጭ ምግብ ያዘጋጁ።',
  },
];

export default function HeroStoryAnimation() {
  const { t, localizedText } = useLanguage();
  const videoRef = useRef(null);
  const stripRef = useRef(null);
  const chapterRefs = useRef([]);
  const [hasRealVideo, setHasRealVideo] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  const currentIdx = Math.min(5, Math.floor(elapsed / SCENE_DURATION));
  const currentScene = STORY_SCENES[currentIdx];

  // Center the active circular stage pill horizontally on both mobile and desktop view
  useEffect(() => {
    const centerActivePill = (behavior = 'smooth') => {
      const container = stripRef.current;
      const activeBtn = chapterRefs.current[CENTER_SLOT];
      if (!container || !activeBtn) return;
      const targetLeft =
        activeBtn.offsetLeft - container.clientWidth / 2 + activeBtn.clientWidth / 2;
      container.scrollTo({
        left: Math.max(0, targetLeft),
        behavior,
      });
    };

    const rafId = requestAnimationFrame(() => centerActivePill('smooth'));
    const onResize = () => centerActivePill('auto');
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [currentIdx]);

  // Sync photorealistic storyboard timer when no external .mp4 file is present
  useEffect(() => {
    if (hasRealVideo) return undefined;
    const interval = setInterval(() => {
      setElapsed((prev) => (prev + 0.1) % TOTAL_DURATION);
    }, 100);
    return () => clearInterval(interval);
  }, [hasRealVideo]);

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
    }
    setIsMuted((m) => !m);
  };

  const jumpToScene = (idx) => {
    const targetSec = idx * SCENE_DURATION + 0.05;
    if (hasRealVideo && videoRef.current && videoRef.current.duration) {
      videoRef.current.currentTime = (idx / STORY_SCENES.length) * videoRef.current.duration;
      return;
    }
    setElapsed(targetSec);
  };

  return (
    <section className="relative overflow-hidden rounded-2xl border border-stone-200/80 bg-espresso text-white shadow-elevated sm:rounded-3xl">
      {/* Native HTML5 <video> Player (activates automatically when /videos/mill-story.mp4 exists) */}
      <video
        ref={videoRef}
        src="/videos/mill-story.mp4"
        autoPlay
        muted={isMuted}
        loop
        playsInline
        onLoadedData={() => setHasRealVideo(true)}
        onError={() => setHasRealVideo(false)}
        onTimeUpdate={(e) => {
          if (hasRealVideo && e.currentTarget.duration) {
            setElapsed(
              (e.currentTarget.currentTime / e.currentTarget.duration) * TOTAL_DURATION
            );
          }
        }}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
          hasRealVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Photorealistic 6-Stage Documentary Sequence at Full Native Quality */}
      {!hasRealVideo && (
        <div className="absolute inset-0 overflow-hidden">
          {STORY_SCENES.map((scene, idx) => {
            const active = idx === currentIdx;
            return (
              <img
                key={scene.id}
                src={scene.image}
                alt={scene.title}
                loading="eager"
                decoding="async"
                className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ease-in-out ${
                  active ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
              />
            );
          })}
        </div>
      )}

      {/* Minimal Bottom-Only Scrim so Main Hero Photo Displays at Full Brightness & Quality */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

      {/* Foreground Controls & Actions */}
      <div className="relative z-10 flex min-h-[400px] flex-col justify-between p-5 sm:min-h-[500px] sm:p-10 md:min-h-[540px] lg:min-h-[580px] lg:px-14 lg:py-10">
        {/* Top Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-wheat-400/40 bg-black/50 px-3 py-1.5 text-[11px] font-semibold text-wheat-200 backdrop-blur-md sm:text-xs">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-wheat-300" />
            <span className="truncate">
              {localizedText(currentScene.badge, currentScene.badgeAm)}
            </span>
          </span>

          {hasRealVideo && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute' : 'Mute'}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md hover:bg-black/75"
              >
                {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}
        </div>

        {/* Bottom Actions & Trust Badges */}
        <div className="mt-auto space-y-3 pt-36 sm:space-y-4 sm:pt-44">
          <div className="flex flex-row flex-nowrap items-center gap-1.5 sm:flex-wrap sm:gap-3">
            <Link
              to="/builder"
              className="btn-amber inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold shadow-md sm:gap-2 sm:px-6 sm:py-3 sm:text-sm"
            >
              {t('startCustomOrder')}{' '}
              <ArrowRight className="h-2.5 w-2.5 sm:h-4 sm:w-4" />
            </Link>
            <a
              href="#products"
              className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full border border-white/25 bg-black/45 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-md transition hover:bg-black/65 sm:gap-2 sm:bg-black/40 sm:px-5 sm:py-3 sm:text-sm sm:hover:bg-black/60"
            >
              {t('browseProducts')}
            </a>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[11px] text-stone-100 sm:text-xs">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />{' '}
              {localizedText('Cleaned & Pure', 'የጸዳ እና ንጹህ')}
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-wheat-300" />{' '}
              {localizedText('Google Maps Delivery', 'በGoogle Maps አቅርቦት')}
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-sky-300" />{' '}
              {localizedText('Chapa & Telebirr Verified', 'በChapa እና Telebirr የተረጋገጠ')}
            </span>
          </div>
        </div>

        {/* Bottom 6-Chapter Circular Strip (Current Stage Centered on Mobile & Desktop) */}
        <div className="mt-5">
          <div
            ref={stripRef}
            className="relative flex flex-nowrap items-center gap-2 overflow-x-auto px-[35%] pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:pb-0"
          >
            {CIRCULAR_OFFSETS.map((offset, slotPos) => {
              const sceneIdx =
                (currentIdx + offset + STORY_SCENES.length) % STORY_SCENES.length;
              const scene = STORY_SCENES[sceneIdx];
              const active = offset === 0;
              return (
                <button
                  key={scene.id}
                  ref={(el) => {
                    chapterRefs.current[slotPos] = el;
                  }}
                  type="button"
                  onClick={() => jumpToScene(sceneIdx)}
                  className={`flex shrink-0 items-center gap-2 rounded-full border p-1 pr-3 text-[11px] font-bold transition-all duration-300 sm:text-xs ${
                    active
                      ? 'scale-105 border-wheat-300 bg-white text-espresso shadow-md'
                      : 'border-white/20 bg-black/45 text-stone-200 opacity-85 hover:bg-black/65 hover:opacity-100'
                  }`}
                >
                  <img
                    src={scene.image}
                    alt={scene.short}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                  <span className="whitespace-nowrap">
                    {scene.step}. {localizedText(scene.short, scene.shortAm)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
