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
  const { siteContent, publicFinanceSummary, hasFinanceAccess } = useChurchStore();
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
    { id: 'ministries', label: t('nav.ministries') },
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
    <footer className="bg-espresso-900 text-ivory-100 border-t border-champagne-500/35">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <MinistryLogo
                logoImageUrl={siteContent.logoImageUrl}
                size="md"
                variant="medallion"
              />
              <div>
                <h2 className="font-display text-2xl font-bold text-ivory-50 leading-tight">
                  {t('brand.name')}
                </h2>
                <p className="text-xs tracking-[0.2em] uppercase text-champagne-300 font-semibold mt-0.5">
                  {slogan}
                </p>
              </div>
            </div>
            <p className="text-sm text-ivory-200/85 leading-relaxed max-w-md">{subtitle}</p>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-xs uppercase tracking-[0.18em] text-champagne-300 font-semibold mb-4">
              {t('footer.navigation')}
            </h3>
            <ul className="grid grid-cols-2 gap-y-1.5 gap-x-4 text-sm">
              {links.map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.id)}
                    className="min-h-[40px] flex items-center text-ivory-200/85 hover:text-champagne-300 transition-colors text-left"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 space-y-4">
            <h3 className="text-xs uppercase tracking-[0.18em] text-champagne-300 font-semibold">
              {t('footer.connect')}
            </h3>
            <div className="space-y-2.5 text-sm text-ivory-200/85">
              <div className="flex items-start gap-2.5">
                <MapPin size={16} className="text-champagne-400 shrink-0 mt-0.5" />
                <span>{address || `[${t('contact.notConfigured')}]`}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone size={16} className="text-champagne-400 shrink-0 mt-0.5" />
                <span>{siteContent.contactPhone || `[${t('contact.notConfigured')}]`}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Mail size={16} className="text-champagne-400 shrink-0 mt-0.5" />
                <span className="break-all">{siteContent.contactEmail || `[${t('contact.notConfigured')}]`}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-lg border border-champagne-400/40 text-champagne-200 hover:bg-champagne-500/10 text-xs font-semibold transition-colors"
            >
              <ShieldCheck size={14} />
              <span>{t('footer.adminLink')}</span>
            </button>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-ivory-200/15 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ivory-200/70">
          <p>
            © {new Date().getFullYear()} {t('brand.name')}. {t('footer.rights')}
          </p>
          <p className="tracking-widest uppercase text-champagne-300/90">{slogan}</p>
        </div>
      </div>
    </footer>
  );
};
