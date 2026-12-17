import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { cn } from '../lib/utils';

export const LanguageSwitcher: React.FC<{
  className?: string;
  compact?: boolean;
}> = ({ className, compact = false }) => {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentLang = i18n.language?.startsWith('en') ? 'en' : 'pt';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const changeLanguage = (lang: 'pt' | 'en') => {
    i18n.changeLanguage(lang);
    document.documentElement.lang = lang;
    setIsOpen(false);
  };

  return (
    <div className={cn('relative inline-block text-left', className)} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={currentLang === 'pt' ? 'Idioma: Português (Moçambique)' : 'Language: English'}
        className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-ivory-200 bg-white text-espresso-900 hover:border-champagne-400 hover:bg-champagne-100/50 transition-colors text-xs sm:text-sm font-semibold whitespace-nowrap min-h-[44px]"
      >
        <Globe size={15} className="text-champagne-600 shrink-0" />
        <span>{currentLang === 'pt' ? '🇲🇿 PT' : '🇺🇸 EN'}</span>
        {!compact && (
          <span className="hidden xl:inline text-espresso-600 font-medium">
            {currentLang === 'pt' ? '· Moçambique' : '· English'}
          </span>
        )}
        <ChevronDown
          size={14}
          className={cn('text-espresso-500 transition-transform duration-200', isOpen && 'rotate-180')}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-52 origin-top-right bg-white rounded-xl border border-ivory-200 shadow-xl z-50 p-1.5">
          <button
            type="button"
            onClick={() => changeLanguage('pt')}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2.5 min-h-[44px] text-sm rounded-lg transition-colors text-left',
              currentLang === 'pt'
                ? 'bg-champagne-100 text-espresso-900 font-semibold'
                : 'text-espresso-700 hover:bg-ivory-100'
            )}
          >
            <span className="flex items-center gap-2.5">
              <span>🇲🇿</span>
              <span>Português (MZ)</span>
            </span>
            {currentLang === 'pt' && <Check size={16} className="text-champagne-700" />}
          </button>
          <button
            type="button"
            onClick={() => changeLanguage('en')}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2.5 min-h-[44px] text-sm rounded-lg transition-colors text-left',
              currentLang === 'en'
                ? 'bg-champagne-100 text-espresso-900 font-semibold'
                : 'text-espresso-700 hover:bg-ivory-100'
            )}
          >
            <span className="flex items-center gap-2.5">
              <span>🇺🇸</span>
              <span>English</span>
            </span>
            {currentLang === 'en' && <Check size={16} className="text-champagne-700" />}
          </button>
        </div>
      )}
    </div>
  );
};
