import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  Calendar,
  CalendarDays,
  ChevronDown,
  Compass,
  HeartHandshake,
  Home,
  Landmark,
  Library,
  Menu,
  MessageSquareQuote,
  PhoneCall,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { PublicSection } from '../types';
import { useChurchStore } from '../store';
import { MinistryLogo } from './MinistryLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { RefreshButton } from './RefreshButton';
import { ThemeSwitcher } from './ThemeSwitcher';
import { getLocalizedField } from '../lib/autoTranslate';
import { cn } from '../lib/utils';

interface NavbarProps {
  activeSection: PublicSection;
  onNavigate: (section: PublicSection) => void;
}

const NAV_ICONS: Record<string, React.ReactNode> = {
  home: <Home size={16} />,
  about: <Compass size={16} />,
  services: <Calendar size={16} />,
  sermons: <BookOpen size={16} />,
  library: <Library size={16} />,
  events: <CalendarDays size={16} />,
  testimonies: <MessageSquareQuote size={16} />,
  prayer: <HeartHandshake size={16} />,
  transparency: <Landmark size={16} />,
  member: <UserCheck size={16} />,
  contact: <PhoneCall size={16} />,
};

export const Navbar: React.FC<NavbarProps> = ({ activeSection, onNavigate }) => {
  const { t, i18n } = useTranslation();
  const {
    siteContent,
    isAdmin,
    adminAuthenticated,
    hasFinanceAccess,
    publicFinanceSummary,
    isRefreshing,
    refreshAdminData,
    refreshPublicData,
  } = useChurchStore();
  const handleGlobalRefresh = () => {
    if (adminAuthenticated) {
      return refreshAdminData();
    }
    return refreshPublicData();
  };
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
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const primaryLinks: { id: PublicSection; label: string }[] = [
    { id: 'home', label: t('nav.home') },
    { id: 'about', label: t('nav.about') },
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
    secondaryLinks.some((item) => item.id === activeSection) ||
    activeSection === 'admin' ||
    activeSection === 'admin-login';

  const handleSelect = (section: PublicSection) => {
    onNavigate(section);
    setMobileOpen(false);
    setMoreOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0B1713]/95 backdrop-blur-md border-b border-[#D6E5DC] dark:border-[#294638] shadow-xs transition-colors">
      <div
        className="h-[3px] w-full bg-gradient-to-r from-[#075B46] via-[#C9A227] to-[#0B7659]"
        aria-hidden="true"
      />
      <div className="max-w-7xl mx-auto px-2.5 sm:px-5 lg:px-6 h-[48px] sm:h-[54px] flex items-center justify-between gap-1.5 sm:gap-4">
        {/* Zone 1: Official Crest + Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="flex items-center gap-1.5 sm:gap-2.5 text-left group min-w-0"
        >
          <MinistryLogo
            logoImageUrl={siteContent.logoImageUrl}
            size="sm"
            variant="medallion"
          />
          <span className="font-display text-[13.5px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5] truncate max-w-[110px] sm:max-w-none whitespace-nowrap group-hover:text-[#075B46] dark:group-hover:text-[#D6B34A] transition-colors">
            {t('brand.shortName')}
          </span>
        </button>

        {/* Zone 2: Primary Typographic Navigation */}
        <nav className="hidden lg:flex items-center gap-4" aria-label="Primary Navigation">
          {primaryLinks.map((link) => {
            const active = activeSection === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleSelect(link.id)}
                className={cn(
                  'py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors',
                  active
                    ? 'text-[#075B46] dark:text-[#D6B34A] border-[#C9A227] font-semibold'
                    : 'text-[#243B32] dark:text-[#B6C9BE] border-transparent hover:text-[#0B7659] dark:hover:text-[#F4F8F5] hover:border-[#0B7659]/40'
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
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              className={cn(
                'flex items-center gap-1 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors',
                isSecondaryActive
                  ? 'text-[#075B46] dark:text-[#D6B34A] border-[#C9A227] font-semibold'
                  : 'text-[#243B32] dark:text-[#B6C9BE] border-transparent hover:text-[#0B7659] dark:hover:text-[#F4F8F5] hover:border-[#0B7659]/40'
              )}
            >
              <span>{t('nav.more')}</span>
              <ChevronDown
                size={15}
                className={cn('transition-transform duration-200', moreOpen && 'rotate-180')}
              />
            </button>

            {moreOpen && (
              <div
                role="menu"
                className="absolute left-0 mt-1.5 w-52 bg-white dark:bg-[#193328] rounded-xl border border-[#D6E5DC] dark:border-[#294638] shadow-xl py-1 z-50"
              >
                {secondaryLinks.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={cn(
                      'w-full flex items-center gap-2 text-left px-3 py-1.5 text-xs transition-colors',
                      activeSection === item.id
                        ? 'bg-[#DCECE5] dark:bg-[#16805E]/25 text-[#075B46] dark:text-[#E2C879] font-semibold'
                        : 'text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]'
                    )}
                  >
                    <span
                      className={
                        activeSection === item.id
                          ? 'text-[#075B46] dark:text-[#D6B34A]'
                          : 'text-[#64766D] dark:text-[#B6C9BE]'
                      }
                    >
                      {NAV_ICONS[item.id]}
                    </span>
                    <span>{item.label}</span>
                  </button>
                ))}
                <div className="my-1 border-t border-[#D6E5DC] dark:border-[#294638]" />
                <button
                  type="button"
                  onClick={() => handleSelect(isAdmin || hasFinanceAccess ? 'admin' : 'admin-login')}
                  className={cn(
                    'w-full flex items-center gap-2 text-left px-3 py-1.5 text-xs transition-colors',
                    activeSection === 'admin' || activeSection === 'admin-login'
                      ? 'bg-[#DCECE5] dark:bg-[#16805E]/25 text-[#075B46] dark:text-[#E2C879] font-semibold'
                      : 'text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]'
                  )}
                >
                  <ShieldCheck size={15} className="text-[#C9A227] dark:text-[#D6B34A]" />
                  <span>{t('nav.admin')}</span>
                  {(isAdmin || hasFinanceAccess) && (
                    <span className="ml-auto text-[11px] font-semibold text-[#16805E] dark:text-[#E2C879]">
                      {t('common.active')}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>
        </nav>

        {/* Zone 3: Refresh + Theme Switcher + Language + Primary CTA / Mobile Trigger */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <RefreshButton
            onRefresh={handleGlobalRefresh}
            isRefreshing={isRefreshing}
            iconOnly
            tone="light"
          />
          <ThemeSwitcher iconOnly tone="light" className="hidden sm:inline-block" />
          <LanguageSwitcher compact />

          <button
            type="button"
            onClick={() => handleSelect('prayer')}
            className="hidden sm:inline-flex items-center justify-center px-3.5 py-1.5 min-h-[34px] rounded-lg brand-gradient-primary text-white text-xs font-semibold whitespace-nowrap shrink-0 shadow-sm transition-all"
          >
            {t('nav.ctaPrayer')}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t('nav.close') : t('nav.menu')}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#D6E5DC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] transition-colors"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#D6E5DC] dark:border-[#294638] bg-white dark:bg-[#0B1713] max-h-[82dvh] overflow-y-auto custom-scrollbar pb-safe shadow-lg">
          <div className="px-3 py-2.5 space-y-1">
            <div className="pb-2 mb-1.5 border-b border-[#D6E5DC] dark:border-[#294638] flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#075B46] dark:text-[#D6B34A]">
                {slogan}
              </span>
            </div>

            {[...primaryLinks, ...secondaryLinks].map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleSelect(link.id)}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[13px] font-medium transition-colors min-h-[38px]',
                  activeSection === link.id
                    ? 'bg-[#DCECE5] dark:bg-[#193328] text-[#075B46] dark:text-[#E2C879] font-semibold'
                    : 'text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]'
                )}
              >
                <span
                  className={
                    activeSection === link.id
                      ? 'text-[#075B46] dark:text-[#D6B34A]'
                      : 'text-[#64766D] dark:text-[#B6C9BE]'
                  }
                >
                  {NAV_ICONS[link.id]}
                </span>
                <span>{link.label}</span>
              </button>
            ))}

            <div className="pt-2 mt-1.5 border-t border-[#D6E5DC] dark:border-[#294638] space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE] px-1">
                {t('theme.label')}
              </p>
              <ThemeSwitcher variant="segmented" fullWidth />
            </div>

            <div className="pt-2 mt-1.5 border-t border-[#D6E5DC] dark:border-[#294638] space-y-1.5">
              <button
                type="button"
                onClick={() => handleSelect(isAdmin || hasFinanceAccess ? 'admin' : 'admin-login')}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[13px] font-medium min-h-[38px]',
                  activeSection === 'admin' || activeSection === 'admin-login'
                    ? 'bg-[#DCECE5] dark:bg-[#193328] text-[#075B46] dark:text-[#E2C879] font-semibold'
                    : 'text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]'
                )}
              >
                <ShieldCheck size={15} className="text-[#C9A227] dark:text-[#D6B34A]" />
                <span>{t('nav.admin')}</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelect('prayer')}
                className="w-full py-2 px-3 rounded-lg brand-gradient-primary text-white font-semibold text-center text-[13px] transition-all min-h-[38px] shadow-sm"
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
