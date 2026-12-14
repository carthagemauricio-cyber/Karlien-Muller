import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
} from 'lucide-react';
import { useChurchStore } from '../store';
import { ChurchMap } from '../components/ChurchMap';
import { isSafeUrl } from '../lib/imageUtils';
import { getLocalizedField } from '../lib/autoTranslate';

export const ContactPage: React.FC<{ quotaExceeded?: boolean }> = ({
  quotaExceeded = false,
}) => {
  const { t, i18n } = useTranslation();
  const { siteContent } = useChurchStore();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';

  const address = getLocalizedField(
    lang,
    siteContent.contactAddressPt,
    siteContent.contactAddressEn
  );

  const cleanWhatsApp = siteContent.contactWhatsApp.replace(/[^0-9+]/g, '');
  const whatsappHref = cleanWhatsApp
    ? `https://wa.me/${cleanWhatsApp.replace(/^\+/, '')}`
    : '';

  const socialLinks = [
    { label: 'Facebook', url: siteContent.socialFacebook },
    { label: 'Instagram', url: siteContent.socialInstagram },
    { label: 'YouTube', url: siteContent.socialYoutube },
  ].filter((s) => s.url && isSafeUrl(s.url));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-champagne-700">
          {t('contact.eyebrow')}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-espresso-900">
          {t('contact.title')}
        </h1>
        <p className="text-base sm:text-lg text-espresso-700 leading-relaxed">
          {t('contact.subtitle')}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Contact Details */}
        <div className="lg:col-span-5 space-y-5">
          <div className="sacred-surface rounded-3xl p-7 space-y-6">
            {/* WhatsApp */}
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-champagne-100 text-champagne-700 flex items-center justify-center shrink-0">
                <MessageCircle size={20} />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-espresso-500">
                  {t('contact.whatsapp')}
                </p>
                {siteContent.contactWhatsApp ? (
                  <>
                    <p className="text-base font-semibold text-espresso-900 font-mono-tabular">
                      {siteContent.contactWhatsApp}
                    </p>
                    {whatsappHref && (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-champagne-700 hover:text-espresso-900"
                      >
                        <span>{t('contact.whatsappAction')}</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-espresso-600">
                    [{t('contact.notConfigured')}]
                  </p>
                )}
              </div>
            </div>

            {/* Phone */}
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-champagne-100 text-champagne-700 flex items-center justify-center shrink-0">
                <Phone size={20} />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-espresso-500">
                  {t('contact.phone')}
                </p>
                {siteContent.contactPhone ? (
                  <a
                    href={`tel:${siteContent.contactPhone.replace(/[^0-9+]/g, '')}`}
                    className="text-base font-semibold text-espresso-900 hover:text-champagne-700 font-mono-tabular"
                  >
                    {siteContent.contactPhone}
                  </a>
                ) : (
                  <p className="text-sm text-espresso-600">
                    [{t('contact.notConfigured')}]
                  </p>
                )}
              </div>
            </div>

            {/* Email */}
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-champagne-100 text-champagne-700 flex items-center justify-center shrink-0">
                <Mail size={20} />
              </div>
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-espresso-500">
                  {t('contact.email')}
                </p>
                {siteContent.contactEmail ? (
                  <a
                    href={`mailto:${siteContent.contactEmail}`}
                    className="text-base font-semibold text-espresso-900 hover:text-champagne-700 break-all"
                  >
                    {siteContent.contactEmail}
                  </a>
                ) : (
                  <p className="text-sm text-espresso-600">
                    [{t('contact.notConfigured')}]
                  </p>
                )}
              </div>
            </div>

            {/* Physical Address */}
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-champagne-100 text-champagne-700 flex items-center justify-center shrink-0">
                <MapPin size={20} />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-espresso-500">
                  {t('contact.address')}
                </p>
                <p className="text-sm sm:text-base text-espresso-800 leading-relaxed">
                  {address || `[${t('contact.notConfigured')}]`}
                </p>
              </div>
            </div>

            {/* Social Media */}
            <div className="pt-4 border-t border-ivory-200 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-espresso-500">
                <Share2 size={14} />
                <span>{t('contact.socialTitle')}</span>
              </div>
              {socialLinks.length > 0 ? (
                <div className="flex flex-wrap gap-2.5">
                  {socialLinks.map((s) => (
                    <a
                      key={s.label}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-ivory-100 hover:bg-champagne-200 text-sm font-semibold text-espresso-900 transition-colors"
                    >
                      <span>{s.label}</span>
                      <ExternalLink size={13} />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-espresso-600">
                  [{t('contact.notConfigured')}]
                </p>
              )}
            </div>
          </div>

          <p className="text-xs text-espresso-500 px-1">
            {t('common.placeholderNotice')}
          </p>
        </div>

        {/* Google Maps Platform Integration */}
        <div className="lg:col-span-7 sacred-surface rounded-3xl p-6 sm:p-8 space-y-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900">
              {t('contact.mapTitle')}
            </h2>
            <p className="text-sm text-espresso-600 mt-1">
              {t('contact.mapSubtitle')}
            </p>
          </div>

          <ChurchMap
            lat={siteContent.mapLat}
            lng={siteContent.mapLng}
            title={t('brand.name')}
            address={address}
            quotaExceeded={quotaExceeded}
          />
        </div>
      </div>
    </div>
  );
};
