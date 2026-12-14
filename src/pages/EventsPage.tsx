import React from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, Clock, MapPin, Megaphone } from 'lucide-react';
import { useChurchStore } from '../store';
import { BUNDLED_IMAGES } from '../data/defaults';
import { resolveMediaUrl } from '../lib/imageUtils';
import { getLocalizedField } from '../lib/autoTranslate';

export const EventsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { events, announcements } = useChurchStore();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';

  const activeAnnouncements = announcements.filter((a) => a.isActive);
  const publishedEvents = events.filter((e) => e.isPublished);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-champagne-700">
          {t('events.eyebrow')}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-espresso-900">
          {t('events.title')}
        </h1>
        <p className="text-base sm:text-lg text-espresso-700 leading-relaxed">
          {t('events.subtitle')}
        </p>
      </header>

      <section className="space-y-6">
        <h2 className="font-display text-3xl font-bold text-espresso-900">
          {t('events.upcomingEvents')}
        </h2>

        {publishedEvents.length === 0 ? (
          <div className="sacred-surface rounded-3xl p-10 text-center text-sm text-espresso-600">
            {t('events.noEvents')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {publishedEvents.map((ev) => (
              <article
                key={ev.id}
                className="sacred-surface rounded-3xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] bg-ivory-100 overflow-hidden">
                  <img
                    src={resolveMediaUrl(ev.imageUrl, BUNDLED_IMAGES.eventConference)}
                    alt={getLocalizedField(lang, ev.titlePt, ev.titleEn)}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-7 flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-2.5">
                    {ev.isFeatured && (
                      <p className="text-xs font-semibold uppercase tracking-wider text-flame-600">
                        {t('common.featured')}
                      </p>
                    )}
                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900">
                      {getLocalizedField(lang, ev.titlePt, ev.titleEn)}
                    </h3>
                    <p className="text-sm sm:text-base text-espresso-700 leading-relaxed whitespace-pre-line">
                      {getLocalizedField(lang, ev.descriptionPt, ev.descriptionEn)}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-ivory-200 space-y-2 text-sm text-espresso-700">
                    <div className="flex items-center gap-2.5">
                      <Calendar size={16} className="text-champagne-700 shrink-0" />
                      <span className="font-medium">{ev.dateLabel}</span>
                    </div>
                    {ev.timeLabel && (
                      <div className="flex items-center gap-2.5">
                        <Clock size={16} className="text-champagne-700 shrink-0" />
                        <span className="font-mono-tabular">{ev.timeLabel}</span>
                      </div>
                    )}
                    <div className="flex items-start gap-2.5">
                      <MapPin size={16} className="text-champagne-700 shrink-0 mt-0.5" />
                      <span>{getLocalizedField(lang, ev.locationPt, ev.locationEn)}</span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-6">
        <h2 className="font-display text-3xl font-bold text-espresso-900">
          {t('events.announcementsTitle')}
        </h2>

        {activeAnnouncements.length === 0 ? (
          <div className="sacred-surface rounded-3xl p-8 text-center text-sm text-espresso-600">
            {t('events.noAnnouncements')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {activeAnnouncements.map((ann) => (
              <article key={ann.id} className="sacred-surface rounded-2xl p-6 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-flame-600">
                  <Megaphone size={14} />
                  <span>
                    {ann.priority === 'important'
                      ? t('home.importantNotice')
                      : t('home.announcementsEyebrow')}
                  </span>
                  {ann.publishedDate && (
                    <span className="text-espresso-500 font-normal">
                      · {ann.publishedDate}
                    </span>
                  )}
                </div>
                <h3 className="font-display text-xl font-bold text-espresso-900">
                  {getLocalizedField(lang, ann.titlePt, ann.titleEn)}
                </h3>
                <p className="text-sm text-espresso-700 leading-relaxed whitespace-pre-line">
                  {getLocalizedField(lang, ann.contentPt, ann.contentEn)}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
