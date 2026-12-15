import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  LanguageCode,
  persistAndApplyLanguage,
  pickLocalized,
  pickLocalizedList,
  readInitialLanguage,
  translate,
  TranslationKey,
} from './translations';

interface LanguageContextValue {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  toggleLanguage: () => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  pick: (neValue?: string | null, enValue?: string | null) => string;
  pickList: (neList?: string[] | null, enList?: string[] | null) => string[];
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [language, setLanguageState] = useState<LanguageCode>(() =>
    readInitialLanguage()
  );

  useEffect(() => {
    persistAndApplyLanguage(language);
  }, [language]);

  const setLanguage = useCallback((lang: LanguageCode) => {
    setLanguageState(lang);
    persistAndApplyLanguage(lang);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => {
      const next: LanguageCode = prev === 'ne' ? 'en' : 'ne';
      persistAndApplyLanguage(next);
      return next;
    });
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(language, key, params),
    [language]
  );

  const pick = useCallback(
    (neValue?: string | null, enValue?: string | null) =>
      pickLocalized(language, neValue, enValue),
    [language]
  );

  const pickList = useCallback(
    (neList?: string[] | null, enList?: string[] | null) =>
      pickLocalizedList(language, neList, enList),
    [language]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      t,
      pick,
      pickList,
    }),
    [language, setLanguage, toggleLanguage, t, pick, pickList]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useTranslation(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useTranslation must be used within a LanguageProvider');
  }
  return ctx;
}
