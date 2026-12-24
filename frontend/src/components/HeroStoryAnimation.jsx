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

export const STORY_SCENES = [
  {
    id: 'grow',
    step: '01',
    image: '/images/stage-1-harvest.jpg',
    badge: 'Stage 1 • Ethiopian Highlands Farm',
    badgeAm: 'ደረጃ 1 • የኢትዮጵያ እርሻ',
    title: 'Golden Grains Grown & Harvested by Local Farmers.',
  },
  {
    id: 'unpack',
    step: '02',
    image: '/images/hero-mill.jpg',
    badge: 'Stage 2 • Farmer to Wefcho Bet (ወፍጮ ቤት)',
    badgeAm: 'ደረጃ 2 • ከገበሬው ወደ ወፍጮ ቤት',
    title: 'Arriving at Wefcho Bet & Unpacked for Milling.',
  },
  {
    id: 'clean',
    step: '03',
    image: '/images/stage-3-cleaning.jpg',
    badge: 'Stage 3 • Unwanted Chaff & Stone Removal',
    badgeAm: 'ደረጃ 3 • ቆሻሻ እና ድንጋይ ማስወገድ',
    title: 'Precision Sieving Removes Unwanted Stones & Chaff.',
  },
  {
    id: 'grind',
    step: '04',
    image: '/images/hero-grains.jpg',
    badge: 'Stage 4 • Custom Stone & Fine Milling',
    badgeAm: 'ደረጃ 4 • ጥራት ያለው ወፍጮ',
    title: 'Custom-Blended & Stone-Milled to Your Exact KG.',
  },
  {
    id: 'deliver',
    step: '05',
    image: '/images/stage-5-delivery.jpg',
    badge: 'Stage 5 • GPS-Tracked Doorstep Dispatch',
    badgeAm: 'ደረጃ 5 • ቀጥታ አቅርቦት',
    title: 'Delivered Fresh Directly to Your Pinned Home.',
  },
  {
    id: 'cook',
    step: '06',
    image: '/images/stage-6-kitchen.jpg',
    badge: 'Stage 6 • Unpacked & Kitchen Ready',
    badgeAm: 'ደረጃ 6 • ለማብሰል ዝግጁ',
    title: 'Unpacked at Home & Ready for Food Preparation.',
  },
];

export default function HeroStoryAnimation() {
  const { t, localizedText } = useLanguage();
  const videoRef = useRef(null);
  const [hasRealVideo, setHasRealVideo] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  const currentIdx = Math.min(5, Math.floor(elapsed / SCENE_DURATION));
  const currentScene = STORY_SCENES[currentIdx];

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

      {/* Photorealistic 6-Stage Documentary Sequence */}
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

      {/* Minimal Bottom-Only Scrim */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />

      {/* Foreground Controls & Actions */}
      <div className="relative z-10 flex min-h-[365px] flex-col justify-between p-4 sm:min-h-[460px] sm:p-10 md:min-h-[520px] lg:min-h-[560px] lg:px-14 lg:py-10">
        {/* Top Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-wheat-400/40 bg-black/50 px-2.5 py-1 text-[10px] font-semibold text-wheat-200 backdrop-blur-md sm:gap-2 sm:px-3 sm:py-1.5 sm:text-xs">
            <Sparkles className="h-3 w-3 shrink-0 text-wheat-300 sm:h-3.5 sm:w-3.5" />
            <span className="truncate">
              {localizedText(currentScene.badge, currentScene.badgeAm)}
            </span>
          </span>

          {hasRealVideo && (
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? t('unmuteVideo') : t('muteVideo')}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md hover:bg-black/75 sm:h-8 sm:w-8"
            >
              {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        {/* Bottom Actions & Single-Row Trust Badges */}
        <div className="mt-auto space-y-2.5 pt-24 sm:space-y-4 sm:pt-44">
          <div className="flex flex-row flex-nowrap items-center gap-2 sm:flex-wrap sm:gap-3">
            <Link
              to="/builder"
              className="btn-amber inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[10px] font-bold shadow-md sm:gap-2 sm:px-6 sm:py-3 sm:text-sm"
            >
              {t('startCustomOrder')}{' '}
              <ArrowRight className="h-3 w-3 sm:h-4 sm:w-4" />
            </Link>
            <a
              href="#products"
              className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full border border-white/25 bg-black/45 px-3 py-1.5 text-[10px] font-semibold text-white backdrop-blur-md transition hover:bg-black/65 sm:gap-2 sm:bg-black/40 sm:px-5 sm:py-3 sm:text-sm sm:hover:bg-black/60"
            >
              {t('browseProducts')}
            </a>
          </div>

          <div className="flex flex-nowrap items-center gap-2.5 overflow-hidden text-[9.5px] font-medium text-stone-100 sm:gap-5 sm:text-xs">
            <span className="flex shrink-0 items-center gap-1 whitespace-nowrap">
              <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400 sm:h-3.5 sm:w-3.5" />
              <span className="sm:hidden">{localizedText('Pure', 'ንጹህ')}</span>
              <span className="hidden sm:inline">{localizedText('Cleaned & Pure', 'የጸዳ እና ንጹህ')}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 whitespace-nowrap">
              <MapPin className="h-3 w-3 shrink-0 text-wheat-300 sm:h-3.5 sm:w-3.5" />
              <span className="sm:hidden">{localizedText('Maps Delivery', 'ካርታ አቅርቦት')}</span>
              <span className="hidden sm:inline">{localizedText('Google Maps Delivery', 'በGoogle Maps አቅርቦት')}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 whitespace-nowrap">
              <ShieldCheck className="h-3 w-3 shrink-0 text-sky-300 sm:h-3.5 sm:w-3.5" />
              <span className="sm:hidden">{localizedText('Chapa & Telebirr', 'Chapa እና Telebirr')}</span>
              <span className="hidden sm:inline">{localizedText('Chapa & Telebirr Verified', 'በChapa እና Telebirr የተረጋገጠ')}</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
