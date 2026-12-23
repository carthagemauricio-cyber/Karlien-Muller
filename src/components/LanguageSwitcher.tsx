import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { cn } from '../lib/utils';
import { resetTranslationBackoff } from '../lib/autoTranslate';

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
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const changeLanguage = (lang: 'pt' | 'en') => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('reavivamento_lang', lang);
      }
    } catch {
      // Ignore storage quota/privacy mode errors
    }
    resetTranslationBackoff();
    void i18n.changeLanguage(lang);
    document.documentElement.lang = lang;
    setIsOpen(false);
  };

  return (
    <div className={cn('relative inline-block text-left', className)} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={currentLang === 'pt' ? 'Idioma: Português (Moçambique)' : 'Language: English'}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#D6E5DC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] hover:border-[#C9A227]/60 hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] transition-colors text-xs font-semibold whitespace-nowrap min-h-[34px]"
      >
        <Globe size={15} className="text-[#075B46] dark:text-[#D6B34A] shrink-0 hidden sm:inline" />
        <span>{currentLang === 'pt' ? '🇲🇿 PT' : '🇺🇸 EN'}</span>
        {!compact && (
          <span className="hidden xl:inline text-[#64766D] dark:text-[#B6C9BE] font-medium">
            {currentLang === 'pt' ? '· Moçambique' : '· English'}
          </span>
        )}
        <ChevronDown
          size={14}
          className={cn(
            'hidden sm:inline text-[#64766D] dark:text-[#B6C9BE] transition-transform duration-200',
            isOpen && 'rotate-180'
          )}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-52 origin-top-right bg-white dark:bg-[#193328] rounded-xl border border-[#D6E5DC] dark:border-[#294638] shadow-xl z-50 p-1.5"
        >
          <button
            type="button"
            onClick={() => changeLanguage('pt')}
            className={cn(
              'w-full flex items-center justify-between px-2.5 py-1.5 min-h-[36px] text-xs rounded-md transition-colors text-left',
              currentLang === 'pt'
                ? 'bg-[#DCECE5] dark:bg-[#16805E]/25 text-[#075B46] dark:text-[#E2C879] font-semibold'
                : 'text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]'
            )}
          >
            <span className="flex items-center gap-2.5">
              <span>🇲🇿</span>
              <span>Português (MZ)</span>
            </span>
            {currentLang === 'pt' && <Check size={16} className="text-[#C9A227] dark:text-[#D6B34A]" />}
          </button>
          <button
            type="button"
            onClick={() => changeLanguage('en')}
            className={cn(
              'w-full flex items-center justify-between px-2.5 py-1.5 min-h-[36px] text-xs rounded-md transition-colors text-left',
              currentLang === 'en'
                ? 'bg-[#DCECE5] dark:bg-[#16805E]/25 text-[#075B46] dark:text-[#E2C879] font-semibold'
                : 'text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]'
            )}
          >
            <span className="flex items-center gap-2.5">
              <span>🇺🇸</span>
              <span>English</span>
            </span>
            {currentLang === 'en' && <Check size={16} className="text-[#C9A227] dark:text-[#D6B34A]" />}
          </button>
        </div>
      )}
    </div>
  );
};
