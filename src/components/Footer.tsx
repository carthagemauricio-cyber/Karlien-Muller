import React from 'react';
import { useTranslation } from 'react-i18next';
import { Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { PublicSection } from '../types';
import { useChurchStore } from '../store';
import { MinistryLogo } from './MinistryLogo';
import { getLocalizedField } from '../lib/autoTranslate';

interface FooterProps {
  onNavigate: (section: PublicSection) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { t, i18n } = useTranslation();
  const { siteContent, publicFinanceSummary, isAdmin, hasFinanceAccess } = useChurchStore();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';

  const slogan = getLocalizedField(lang, siteContent.sloganPt, siteContent.sloganEn);
  const address = getLocalizedField(
    lang,
    siteContent.contactAddressPt,
    siteContent.contactAddressEn
  );
  const subtitle = getLocalizedField(
    lang,
    siteContent.heroSubtitlePt,
    siteContent.heroSubtitleEn
  );

  const links: { id: PublicSection; label: string }[] = [
    { id: 'home', label: t('nav.home') },
    { id: 'about', label: t('nav.about') },
    { id: 'services', label: t('nav.services') },
    { id: 'sermons', label: t('nav.sermons') },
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

  return (
    <footer className="relative overflow-hidden bg-[#064536] dark:bg-[#091B14] text-[#F4F8F5] border-t border-[#C9A227]/45">
      <div
        className="h-1 w-full bg-gradient-to-r from-[#075B46] via-[#C9A227] to-[#0B7659]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-32 right-0 w-96 h-96 rounded-full bg-[#0B7659]/25 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-32 left-0 w-96 h-96 rounded-full bg-[#C9A227]/12 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none select-none absolute -right-12 bottom-0 flex items-center justify-center overflow-hidden"
        aria-hidden="true"
      >
        <MinistryLogo
          logoImageUrl={siteContent.logoImageUrl}
          variant="watermark"
          tone="dark-bg"
          className="w-64 h-64 sm:w-80 sm:h-80 opacity-[0.06]"
        />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <MinistryLogo
                logoImageUrl={siteContent.logoImageUrl}
                size="md"
                variant="medallion"
              />
              <div>
                <h2 className="font-display text-2xl font-bold text-white leading-tight">
                  {t('brand.name')}
                </h2>
                <p className="text-xs tracking-[0.2em] uppercase text-[#E2C879] font-semibold mt-0.5">
                  {slogan}
                </p>
              </div>
            </div>
            <p className="text-sm text-[#DCECE5] leading-relaxed max-w-md">{subtitle}</p>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-xs uppercase tracking-[0.18em] text-[#E2C879] font-semibold mb-4">
              {t('footer.navigation')}
            </h3>
            <ul className="grid grid-cols-2 gap-y-1 gap-x-4 text-sm">
              {links.map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.id)}
                    className="min-h-[44px] flex items-center text-[#DCECE5] hover:text-[#E2C879] transition-colors text-left"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 space-y-4">
            <h3 className="text-xs uppercase tracking-[0.18em] text-[#E2C879] font-semibold">
              {t('footer.connect')}
            </h3>
            <div className="space-y-2.5 text-sm text-[#DCECE5]">
              <div className="flex items-start gap-2.5">
                <MapPin size={16} className="text-[#E2C879] shrink-0 mt-0.5" />
                <span>{address || `[${t('contact.notConfigured')}]`}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone size={16} className="text-[#E2C879] shrink-0 mt-0.5" />
                <span>{siteContent.contactPhone || `[${t('contact.notConfigured')}]`}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Mail size={16} className="text-[#E2C879] shrink-0 mt-0.5" />
                <span className="break-all">{siteContent.contactEmail || `[${t('contact.notConfigured')}]`}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate(isAdmin || hasFinanceAccess ? 'admin' : 'admin-login')}
              className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl border border-[#C9A227]/50 bg-white/5 text-[#FBF5E3] hover:bg-white/10 text-xs font-semibold transition-colors"
            >
              <ShieldCheck size={14} className="text-[#E2C879]" />
              <span>{t('footer.adminLink')}</span>
            </button>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#B6C9BE]">
          <p>
            © {new Date().getFullYear()} {t('brand.name')}. {t('footer.rights')}
          </p>
          <p className="tracking-widest uppercase text-[#E2C879] font-semibold">{slogan}</p>
        </div>
      </div>
    </footer>
  );
};
