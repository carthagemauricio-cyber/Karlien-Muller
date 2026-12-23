import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getLocalizedField,
  getTranslationCacheVersion,
  isDynamicTranslating,
  resetTranslationBackoff,
  subscribeTranslationUpdates,
  SupportedLanguage,
  translateDynamicContent,
} from './autoTranslate';

interface TranslationContextValue {
  lang: SupportedLanguage;
  version: number;
  isTranslating: boolean;
}

const TranslationContext = createContext<TranslationContextValue>({
  lang: 'pt',
  version: 0,
  isTranslating: false,
});

export const TranslationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { i18n } = useTranslation();
  const lang: SupportedLanguage = i18n.language?.startsWith('en') ? 'en' : 'pt';
  const [version, setVersion] = useState<number>(() => getTranslationCacheVersion());

  useEffect(() => {
    return subscribeTranslationUpdates((nextVersion) => {
      setVersion(nextVersion);
    });
  }, []);

  useEffect(() => {
    // Immediately clear transient retry backoffs when the user toggles language
    resetTranslationBackoff();
    setVersion((prev) => prev + 1);
  }, [lang]);

  const value = useMemo<TranslationContextValue>(
    () => ({
      lang,
      version,
      isTranslating: isDynamicTranslating(),
    }),
    [lang, version]
  );

  return <TranslationContext.Provider value={value}>{children}</TranslationContext.Provider>;
};

export function useTranslationEngine(): TranslationContextValue {
  return useContext(TranslationContext);
}

/**
 * Returns the live-translated value for a single-language dynamic database string.
 * Falls back immediately to the original text while translating or on error.
 */
export function useDynamicText(text?: string, context?: string): string {
  const { lang } = useTranslationEngine();
  return translateDynamicContent(text, 'auto', lang, context);
}

/**
 * Returns the live-translated value for a bilingual (*Pt / *En) database pair.
 */
export function useLocalizedField(
  ptValue?: string,
  enValue?: string,
  context?: string
): string {
  const { lang } = useTranslationEngine();
  return getLocalizedField(lang, ptValue, enValue, { context });
}

interface TranslatedTextProps {
  text?: string;
  pt?: string;
  en?: string;
  originalLanguage?: SupportedLanguage | 'auto';
  context?: string;
  fallback?: string;
  className?: string;
}

/**
 * Renders dynamic user- or admin-created database text translated automatically
 * into the active interface language while preserving original text as fallback.
 */
export const TranslatedText: React.FC<TranslatedTextProps> = ({
  text,
  pt,
  en,
  originalLanguage = 'auto',
  context,
  fallback = '',
  className,
}) => {
  const { lang } = useTranslationEngine();
  const resolved =
    pt !== undefined || en !== undefined
      ? getLocalizedField(lang, pt, en, { context })
      : translateDynamicContent(text, originalLanguage, lang, context);
  const display = resolved || fallback;
  if (className) {
    return <span className={className}>{display}</span>;
  }
  return <>{display}</>;
};
