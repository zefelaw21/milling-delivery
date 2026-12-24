import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function InstallPwaButton() {
  const { t } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(display-mode: standalone)').matches
  );

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (isInstalled || !deferredPrompt) return null;

  const handleInstall = async () => {
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  return (
    <button
      type="button"
      onClick={handleInstall}
      title={t('installApp')}
      aria-label={t('installApp')}
      className="inline-flex items-center gap-1.5 rounded-full border border-wheat-400 bg-wheat-50 px-2.5 py-1.5 text-xs font-bold text-espresso transition hover:bg-wheat-100 sm:px-3"
    >
      <Download className="h-3.5 w-3.5 text-wheat-700" />
      <span className="hidden sm:inline">{t('installApp')}</span>
    </button>
  );
}
