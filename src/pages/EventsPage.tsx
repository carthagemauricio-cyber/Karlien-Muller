import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, Clock, Image as ImageIcon, MapPin, Megaphone } from 'lucide-react';
import { useChurchStore } from '../store';
import { BUNDLED_IMAGES } from '../data/defaults';
import { resolveMediaUrl } from '../lib/imageUtils';
import { getLocalizedField } from '../lib/autoTranslate';
import { SmartImage } from '../components/SmartImage';
import { ImagePreviewModal, PreviewImagePayload } from '../components/ImagePreviewModal';

function formatGalleryDate(iso: string | undefined, lang: 'pt' | 'en'): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'pt-MZ', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export const EventsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { events, announcements, mediaAssets } = useChurchStore();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';
  const [previewImage, setPreviewImage] = useState<PreviewImagePayload | null>(null);

  const activeAnnouncements = announcements.filter((a) => a.isActive);
  const publishedEvents = events.filter((e) => e.isPublished);
  const publishedGallery = mediaAssets.filter(
    (m) => m.status === 'published' && m.isPublished && m.section === 'gallery'
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-3.5 lg:px-4 py-4 sm:py-5 space-y-4">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#075B46] dark:text-[#57C99E]">
          {t('events.eyebrow')}
        </p>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5] leading-tight">
          {t('events.title')}
        </h1>
        <p className="text-[13px] sm:text-[14px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
          {t('events.subtitle')}
        </p>
      </header>

      <section className="space-y-2.5">
        <h2 className="font-display text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
          {t('events.upcomingEvents')}
        </h2>

        {publishedEvents.length === 0 ? (
          <div className="sacred-surface rounded-xl p-4 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
            {t('events.noEvents')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
            {publishedEvents.map((ev) => {
              const title = getLocalizedField(lang, ev.titlePt, ev.titleEn);
              const desc = getLocalizedField(lang, ev.descriptionPt, ev.descriptionEn);
              const eventImg = resolveMediaUrl(ev.imageUrl, BUNDLED_IMAGES.eventConference);

              return (
                <article
                  key={ev.id}
                  className="sacred-surface rounded-xl overflow-hidden flex flex-col hover:border-[#0B7659]/40 transition-colors"
                >
                  <div className="w-full bg-[#EAF3EF] dark:bg-[#11241C] border-b border-[#D6E5DC] dark:border-[#294638] overflow-hidden">
                    <SmartImage
                      src={eventImg}
                      fallbackSrc={BUNDLED_IMAGES.eventConference}
                      alt={title}
                      imgClassName="max-h-[300px]"
                      onOpenFull={() =>
                        setPreviewImage({
                          url: eventImg,
                          title,
                          description: desc,
                          sectionLabel: t('events.upcomingEvents'),
                        })
                      }
                    />
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                    <div className="space-y-2.5">
                      {ev.isFeatured && (
                        <p className="text-xs font-bold uppercase tracking-wider text-[#8B6C12] dark:text-[#E2C879]">
                          {t('common.featured')}
                        </p>
                      )}
                      <h3 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
                        {title}
                      </h3>
                      <p className="text-[13px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
                        {desc}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#D6E5DC] dark:border-[#294638] space-y-2 text-sm text-[#243B32] dark:text-[#F4F8F5]">
                      <div className="flex items-center gap-2.5">
                        <Calendar size={16} className="text-[#075B46] dark:text-[#57C99E] shrink-0" />
                        <span className="font-semibold">{ev.dateLabel}</span>
                      </div>
                      {ev.timeLabel && (
                        <div className="flex items-center gap-2.5">
                          <Clock size={16} className="text-[#0B7659] dark:text-[#6CD0A9] shrink-0" />
                          <span className="font-mono-tabular">{ev.timeLabel}</span>
                        </div>
                      )}
                      <div className="flex items-start gap-2.5">
                        <MapPin size={16} className="text-[#8B6C12] dark:text-[#E2C879] shrink-0 mt-0.5" />
                        <span className="text-[#64766D] dark:text-[#B6C9BE]">
                          {getLocalizedField(lang, ev.locationPt, ev.locationEn)}
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-2.5">
        <div className="flex items-center gap-2.5">
          <ImageIcon size={22} className="text-[#0B7659] dark:text-[#6CD0A9]" />
          <h2 className="font-display text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
            {t('events.galleryTitle')}
          </h2>
        </div>

        {publishedGallery.length === 0 ? (
          <div className="sacred-surface rounded-xl p-3.5 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
            {t('events.noGalleryImages')}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 items-start">
            {publishedGallery.map((item) => {
              const title = getLocalizedField(lang, item.titlePt, item.titleEn);
              const description = getLocalizedField(
                lang,
                item.descriptionPt || '',
                item.descriptionEn
              );
              const publishedDateLabel = formatGalleryDate(
                item.publishedAt || item.createdAt,
                lang
              );
              return (
                <article
                  key={item.id}
                  className="sacred-surface rounded-xl overflow-hidden flex flex-col hover:border-[#075B46]/40 transition-colors"
                >
                  <div className="w-full bg-[#EAF3EF] dark:bg-[#11241C] border-b border-[#D6E5DC] dark:border-[#294638] overflow-hidden">
                    <SmartImage
                      src={item.url}
                      alt={title}
                      disableFallback
                      cacheVersion={item.updatedAt}
                      imgClassName="max-h-[240px]"
                      onOpenFull={() =>
                        setPreviewImage({
                          url: item.url,
                          title,
                          description,
                          fileName: item.fileName,
                          contentType: item.contentType,
                          fileSizeBytes: item.fileSizeBytes,
                          width: item.width,
                          height: item.height,
                          sectionLabel: t('events.galleryTitle'),
                        })
                      }
                    />
                  </div>
                  <div className="p-3 space-y-1.5">
                    {publishedDateLabel && (
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#075B46] dark:text-[#57C99E]">
                        {publishedDateLabel}
                      </p>
                    )}
                    <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                      {title}
                    </h3>
                    {description && (
                      <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
                        {description}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-2.5">
        <h2 className="font-display text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
          {t('events.announcementsTitle')}
        </h2>

        {activeAnnouncements.length === 0 ? (
          <div className="sacred-surface rounded-xl p-3.5 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
            {t('events.noAnnouncements')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {activeAnnouncements.map((ann) => (
              <article
                key={ann.id}
                className="sacred-surface rounded-xl p-3 space-y-3 border-t-4 border-t-[#0B7659]"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-[#0B7659] dark:text-[#6CD0A9]">
                  <Megaphone size={14} />
                  <span>
                    {ann.priority === 'important'
                      ? t('home.importantNotice')
                      : t('home.announcementsEyebrow')}
                  </span>
                  {ann.publishedDate && (
                    <span className="text-[#64766D] dark:text-[#B6C9BE] font-normal font-mono-tabular">
                      · {ann.publishedDate}
                    </span>
                  )}
                </div>
                <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {getLocalizedField(lang, ann.titlePt, ann.titleEn)}
                </h3>
                <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
                  {getLocalizedField(lang, ann.contentPt, ann.contentEn)}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <ImagePreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
        showPublishCheck={false}
      />
    </div>
  );
};
