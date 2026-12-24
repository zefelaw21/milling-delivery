import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { formatEtb, translations } from '../utils/i18n';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('mill_lang') || 'en');

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const syncLanguageWithAccount = (next) => {
    localStorage.setItem('mill_lang', next);
    try {
      const savedUser = localStorage.getItem('mill_user');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        parsed.preferredLanguage = next;
        localStorage.setItem('mill_user', JSON.stringify(parsed));
      }
      if (localStorage.getItem('mill_token')) {
        api.patch('/auth/profile', { preferredLanguage: next }).catch(() => {});
      }
      window.dispatchEvent(
        new CustomEvent('mill:language_changed', { detail: { preferredLanguage: next } })
      );
    } catch {
      // Ignore storage/network sync error cleanly
    }
  };

  const toggleLanguage = () => {
    const next = lang === 'en' ? 'am' : 'en';
    setLang(next);
    syncLanguageWithAccount(next);
  };

  const setLanguage = (next) => {
    setLang(next);
    syncLanguageWithAccount(next);
  };

  const t = (key, vars) => {
    let val = translations[lang]?.[key] ?? translations.en[key] ?? key;
    if (vars && typeof val === 'string') {
      Object.entries(vars).forEach(([k, v]) => {
        val = val.replaceAll(`{${k}}`, v ?? '');
      });
    }
    return val;
  };

  const tGroup = (group, key) =>
    translations[lang]?.[group]?.[key] ?? translations.en?.[group]?.[key] ?? key;

  const tStatus = (status) => tGroup('statusLabels', status);

  const localizedText = (enText, amText) =>
    lang === 'am' && amText ? amText : enText || '';

  const formatMoney = (amount) => formatEtb(amount, lang);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLanguage,
        toggleLanguage,
        t,
        tGroup,
        tStatus,
        localizedText,
        formatMoney,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => useContext(LanguageContext);
