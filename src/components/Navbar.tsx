import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Menu, ShieldCheck, X } from 'lucide-react';
import { PublicSection } from '../types';
import { useChurchStore } from '../store';
import { MinistryLogo } from './MinistryLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { getLocalizedField } from '../lib/autoTranslate';
import { cn } from '../lib/utils';

interface NavbarProps {
  activeSection: PublicSection;
  onNavigate: (section: PublicSection) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeSection, onNavigate }) => {
  const { t, i18n } = useTranslation();
  const { siteContent, isAdmin, hasFinanceAccess, publicFinanceSummary } = useChurchStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';
  const slogan = getLocalizedField(lang, siteContent.sloganPt, siteContent.sloganEn);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const primaryLinks: { id: PublicSection; label: string }[] = [
    { id: 'home', label: t('nav.home') },
    { id: 'about', label: t('nav.about') },
    { id: 'ministries', label: t('nav.ministries') },
    { id: 'services', label: t('nav.services') },
    { id: 'sermons', label: t('nav.sermons') },
  ];

  const secondaryLinks: { id: PublicSection; label: string }[] = [
    { id: 'library', label: t('nav.library') },
    { id: 'events', label: t('nav.events') },
    { id: 'testimonies', label: t('nav.testimonies') },
    { id: 'prayer', label: t('nav.prayer') },
    ...(publicFinanceSummary?.isPublished || hasFinanceAccess
      ? [{ id: 'transparency' as PublicSection, label: t('nav.transparency') }]
      : []),
    { id: 'member', label: t('nav.member') },
    { id: 'contact', label: t('nav.contact') },
  ];

  const isSecondaryActive =
    secondaryLinks.some((item) => item.id === activeSection) || activeSection === 'admin';

  const handleSelect = (section: PublicSection) => {
    onNavigate(section);
    setMobileOpen(false);
    setMoreOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-ivory-50/95 backdrop-blur-md border-b border-ivory-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-8">
        {/* Zone 1: Official Crest + Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="flex items-center gap-3 text-left group shrink-0"
        >
          <MinistryLogo
            logoImageUrl={siteContent.logoImageUrl}
            size="sm"
            variant="medallion"
          />
          <span className="font-display text-lg sm:text-xl font-bold text-espresso-900 whitespace-nowrap group-hover:text-champagne-700 transition-colors">
            {t('brand.shortName')}
          </span>
        </button>

        {/* Zone 2: Clean Typographic Links + Dropdown */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Primary Navigation">
          {primaryLinks.map((link) => {
            const active = activeSection === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleSelect(link.id)}
                className={cn(
                  'py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors',
                  active
                    ? 'text-espresso-900 border-champagne-600 font-semibold'
                    : 'text-espresso-700 border-transparent hover:text-espresso-900 hover:border-champagne-300'
                )}
              >
                {link.label}
              </button>
            );
          })}

          <div className="relative" ref={moreRef}>
            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              className={cn(
                'flex items-center gap-1 py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors',
                isSecondaryActive
                  ? 'text-espresso-900 border-champagne-600 font-semibold'
                  : 'text-espresso-700 border-transparent hover:text-espresso-900 hover:border-champagne-300'
              )}
            >
              <span>{t('nav.more')}</span>
              <ChevronDown
                size={15}
                className={cn('transition-transform duration-200', moreOpen && 'rotate-180')}
              />
            </button>

            {moreOpen && (
              <div className="absolute left-0 mt-2 w-56 bg-white rounded-xl border border-ivory-200 shadow-xl py-1.5 z-50">
                {secondaryLinks.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={cn(
                      'w-full text-left px-4 py-2.5 text-sm transition-colors',
                      activeSection === item.id
                        ? 'bg-champagne-100 text-espresso-900 font-semibold'
                        : 'text-espresso-700 hover:bg-ivory-100'
                    )}
                  >
                    {item.label}
                  </button>
                ))}
                <div className="my-1 border-t border-ivory-200" />
                <button
                  type="button"
                  onClick={() => handleSelect('admin')}
                  className={cn(
                    'w-full flex items-center gap-2 text-left px-4 py-2.5 text-sm transition-colors',
                    activeSection === 'admin'
                      ? 'bg-champagne-100 text-espresso-900 font-semibold'
                      : 'text-espresso-600 hover:bg-ivory-100'
                  )}
                >
                  <ShieldCheck size={15} className="text-champagne-600" />
                  <span>{t('nav.admin')}</span>
                  {(isAdmin || hasFinanceAccess) && (
                    <span className="ml-auto text-xs font-semibold text-champagne-700">
                      {t('common.active')}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>
        </nav>

        {/* Zone 3: Language Switcher + Primary Action / Mobile Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <LanguageSwitcher compact className="hidden sm:inline-block" />

          <button
            type="button"
            onClick={() => handleSelect('prayer')}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-espresso-900 text-ivory-50 hover:bg-espresso-800 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            {t('nav.ctaPrayer')}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? t('nav.close') : t('nav.menu')}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-ivory-200 bg-white text-espresso-900 hover:bg-ivory-100 transition-colors"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-ivory-200 bg-ivory-50 max-h-[82dvh] overflow-y-auto custom-scrollbar pb-safe">
          <div className="px-4 py-4 space-y-1.5">
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-ivory-200">
              <span className="text-xs font-semibold uppercase tracking-wider text-espresso-600">
                {slogan}
              </span>
              <LanguageSwitcher compact />
            </div>

            {[...primaryLinks, ...secondaryLinks].map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleSelect(link.id)}
                className={cn(
                  'w-full flex items-center justify-between px-4 py-3 rounded-xl text-left text-base font-medium transition-colors min-h-[44px]',
                  activeSection === link.id
                    ? 'bg-champagne-200 text-espresso-900 font-semibold'
                    : 'text-espresso-800 hover:bg-ivory-100'
                )}
              >
                <span>{link.label}</span>
              </button>
            ))}

            <div className="pt-2 mt-2 border-t border-ivory-200 space-y-2">
              <button
                type="button"
                onClick={() => handleSelect('admin')}
                className={cn(
                  'w-full flex items-center gap-2.5 px-4 py-3 rounded-xl text-left text-sm font-medium min-h-[44px]',
                  activeSection === 'admin'
                    ? 'bg-champagne-200 text-espresso-900 font-semibold'
                    : 'text-espresso-700 hover:bg-ivory-100'
                )}
              >
                <ShieldCheck size={17} className="text-champagne-600" />
                <span>{t('nav.admin')}</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelect('prayer')}
                className="w-full py-3 px-4 rounded-xl bg-espresso-900 text-ivory-50 font-semibold text-center text-base hover:bg-espresso-800 transition-colors min-h-[48px]"
              >
                {t('nav.ctaPrayer')}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
