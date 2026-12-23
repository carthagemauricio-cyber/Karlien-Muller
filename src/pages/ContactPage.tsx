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
    <div className="max-w-7xl mx-auto px-4 sm:px-3.5 lg:px-4 py-4 sm:py-5 space-y-3.5">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#075B46] dark:text-[#57C99E]">
          {t('contact.eyebrow')}
        </p>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5] leading-tight">
          {t('contact.title')}
        </h1>
        <p className="text-[13px] sm:text-[14px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
          {t('contact.subtitle')}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Contact Details */}
        <div className="lg:col-span-5 space-y-2">
          <div className="sacred-surface rounded-xl p-3.5 space-y-2.5 border-t-4 border-t-[#075B46]">
            {/* WhatsApp */}
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center shrink-0">
                <MessageCircle size={20} />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                  {t('contact.whatsapp')}
                </p>
                {siteContent.contactWhatsApp ? (
                  <>
                    <p className="text-[13px] font-semibold text-[#243B32] dark:text-[#F4F8F5] font-mono-tabular">
                      {siteContent.contactWhatsApp}
                    </p>
                    {whatsappHref && (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-2 -ml-3 rounded-xl text-xs font-bold text-[#075B46] dark:text-[#57C99E] hover:bg-[#DCECE5] hover:text-[#0B7659] transition-colors"
                      >
                        <span>{t('contact.whatsappAction')}</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-[#64766D] dark:text-[#B6C9BE]">
                    [{t('contact.notConfigured')}]
                  </p>
                )}
              </div>
            </div>

            {/* Phone */}
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9] flex items-center justify-center shrink-0">
                <Phone size={20} />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                  {t('contact.phone')}
                </p>
                {siteContent.contactPhone ? (
                  <a
                    href={`tel:${siteContent.contactPhone.replace(/[^0-9+]/g, '')}`}
                    className="inline-flex items-center min-h-[36px] text-[13px] font-semibold text-[#243B32] dark:text-[#F4F8F5] hover:text-[#0B7659] font-mono-tabular"
                  >
                    {siteContent.contactPhone}
                  </a>
                ) : (
                  <p className="text-sm text-[#64766D] dark:text-[#B6C9BE]">
                    [{t('contact.notConfigured')}]
                  </p>
                )}
              </div>
            </div>

            {/* Email */}
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9] flex items-center justify-center shrink-0">
                <Mail size={20} />
              </div>
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                  {t('contact.email')}
                </p>
                {siteContent.contactEmail ? (
                  <a
                    href={`mailto:${siteContent.contactEmail}`}
                    className="text-[13px] font-semibold text-[#243B32] dark:text-[#F4F8F5] hover:text-[#0B7659] break-all"
                  >
                    {siteContent.contactEmail}
                  </a>
                ) : (
                  <p className="text-sm text-[#64766D] dark:text-[#B6C9BE]">
                    [{t('contact.notConfigured')}]
                  </p>
                )}
              </div>
            </div>

            {/* Physical Address */}
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#FBF5E3] dark:bg-[#2A2210] text-[#8B6C12] dark:text-[#E2C879] flex items-center justify-center shrink-0">
                <MapPin size={20} />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                  {t('contact.address')}
                </p>
                <p className="text-[13px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
                  {address || `[${t('contact.notConfigured')}]`}
                </p>
              </div>
            </div>

            {/* Social Media */}
            <div className="pt-4 border-t border-[#D6E5DC] dark:border-[#294638] space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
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
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[36px] rounded-xl bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#dceafb] text-sm font-semibold text-[#0B7659] dark:text-[#6CD0A9] transition-colors"
                    >
                      <span>{s.label}</span>
                      <ExternalLink size={13} />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#64766D] dark:text-[#B6C9BE]">
                  [{t('contact.notConfigured')}]
                </p>
              )}
            </div>
          </div>

          <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] px-1">
            {t('common.placeholderNotice')}
          </p>
        </div>

        {/* Google Maps Platform Integration */}
        <div className="lg:col-span-7 sacred-surface rounded-xl p-3.5 space-y-4">
          <div>
            <h2 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('contact.mapTitle')}
            </h2>
            <p className="text-sm text-[#64766D] dark:text-[#B6C9BE] mt-1">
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
