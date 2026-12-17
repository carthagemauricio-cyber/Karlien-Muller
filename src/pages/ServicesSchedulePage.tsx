import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Clock, MapPin, Sparkles } from 'lucide-react';
import { PublicSection, ScheduleCategory } from '../types';
import { useChurchStore } from '../store';
import { getLocalizedField } from '../lib/autoTranslate';
import { cn } from '../lib/utils';

interface ServicesSchedulePageProps {
  onNavigate: (section: PublicSection) => void;
}

export const ServicesSchedulePage: React.FC<ServicesSchedulePageProps> = ({
  onNavigate,
}) => {
  const { t, i18n } = useTranslation();
  const { schedules } = useChurchStore();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';

  const [filter, setFilter] = useState<'all' | ScheduleCategory>('all');

  const publishedSchedules = schedules.filter((s) => s.isPublished);
  const filtered =
    filter === 'all'
      ? publishedSchedules
      : publishedSchedules.filter((s) => s.category === filter);

  const getCategoryLabel = (cat: ScheduleCategory) => {
    if (cat === 'weekly') return t('services.categoryWeekly');
    if (cat === 'prayer') return t('services.categoryPrayer');
    return t('services.categorySpecial');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-champagne-700">
          {t('services.eyebrow')}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-espresso-900">
          {t('services.title')}
        </h1>
        <p className="text-base sm:text-lg text-espresso-700 leading-relaxed">
          {t('services.subtitle')}
        </p>
      </header>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: t('services.filterAll') },
            { id: 'weekly', label: t('services.categoryWeekly') },
            { id: 'prayer', label: t('services.categoryPrayer') },
            { id: 'special', label: t('services.categorySpecial') },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cn(
              'px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold transition-colors',
              filter === tab.id
                ? 'bg-espresso-900 text-ivory-50'
                : 'bg-white border border-ivory-200 text-espresso-700 hover:border-champagne-400'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="sacred-surface rounded-3xl p-10 text-center text-sm text-espresso-600">
          {t('services.emptyState')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="sacred-surface rounded-3xl p-7 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-champagne-700 uppercase tracking-wider">
                  <span>{getCategoryLabel(item.category)}</span>
                  {item.isFeatured && <Sparkles size={15} className="text-flame-500" />}
                </div>
                <h2 className="font-display text-2xl font-bold text-espresso-900">
                  {getLocalizedField(lang, item.titlePt, item.titleEn)}
                </h2>
                <p className="text-sm text-espresso-700 leading-relaxed">
                  {getLocalizedField(lang, item.descriptionPt, item.descriptionEn)}
                </p>
              </div>

              <div className="pt-4 border-t border-ivory-200 space-y-2.5 text-sm text-espresso-800">
                <div className="flex items-center gap-2.5">
                  <CalendarDays size={16} className="text-champagne-700 shrink-0" />
                  <span className="font-medium">
                    {getLocalizedField(lang, item.dayPt, item.dayEn)}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock size={16} className="text-champagne-700 shrink-0" />
                  <span className="font-mono-tabular font-medium">{item.timeLabel}</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin size={16} className="text-champagne-700 shrink-0 mt-0.5" />
                  <span className="text-espresso-600">
                    {getLocalizedField(lang, item.locationPt, item.locationEn) ||
                      `[${t('contact.notConfigured')}]`}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Link to Church Events */}
      <div className="sacred-surface rounded-3xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 bg-ivory-100/70">
        <div className="space-y-1">
          <h3 className="font-display text-2xl font-bold text-espresso-900">
            {t('services.eventsLinkTitle')}
          </h3>
          <p className="text-sm text-espresso-600">{t('services.eventsLinkDesc')}</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('events')}
          className="px-5 py-3 min-h-[44px] rounded-xl bg-espresso-900 text-ivory-50 text-sm font-semibold hover:bg-espresso-800 transition-colors shrink-0"
        >
          {t('services.eventsLinkBtn')}
        </button>
      </div>
    </div>
  );
};
