import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Clock, MapPin, Sparkles } from 'lucide-react';
import { PublicSection, ScheduleCategory } from '../types';
import { useChurchStore } from '../store';
import { getLocalizedField } from '../lib/autoTranslate';
import { MinistryLogo } from '../components/MinistryLogo';
import { cn } from '../lib/utils';

interface ServicesSchedulePageProps {
  onNavigate: (section: PublicSection) => void;
}

export const ServicesSchedulePage: React.FC<ServicesSchedulePageProps> = ({
  onNavigate,
}) => {
  const { t, i18n } = useTranslation();
  const { schedules, siteContent } = useChurchStore();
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#075B46] dark:text-[#57C99E]">
          {t('services.eyebrow')}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#243B32] dark:text-[#F4F8F5] leading-tight">
          {t('services.title')}
        </h1>
        <p className="text-base sm:text-lg text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
          {t('services.subtitle')}
        </p>
      </header>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2.5">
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
              'px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold transition-all',
              filter === tab.id
                ? 'brand-gradient-primary text-white shadow-sm'
                : 'bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] text-[#243B32] dark:text-[#F4F8F5] hover:border-[#0B7659]/40 hover:text-[#243B32]'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="sacred-surface rounded-3xl p-10 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
          {t('services.emptyState')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => (
            <article
              key={item.id}
              className={cn(
                'sacred-surface rounded-3xl p-7 flex flex-col justify-between space-y-5 hover:border-[#0B7659]/40 transition-colors',
                item.isFeatured && 'border-t-4 border-t-[#C9A227]'
              )}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#075B46] dark:text-[#57C99E] uppercase tracking-wider">
                  <span>{getCategoryLabel(item.category)}</span>
                  {item.isFeatured && <Sparkles size={15} className="text-[#C9A227] dark:text-[#D6B34A]" />}
                </div>
                <h2 className="font-display text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {getLocalizedField(lang, item.titlePt, item.titleEn)}
                </h2>
                <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
                  {getLocalizedField(lang, item.descriptionPt, item.descriptionEn)}
                </p>
              </div>

              <div className="pt-4 border-t border-[#D6E5DC] dark:border-[#294638] space-y-2.5 text-sm text-[#243B32] dark:text-[#F4F8F5]">
                <div className="flex items-center gap-2.5">
                  <CalendarDays size={16} className="text-[#075B46] dark:text-[#57C99E] shrink-0" />
                  <span className="font-medium">
                    {getLocalizedField(lang, item.dayPt, item.dayEn)}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock size={16} className="text-[#0B7659] dark:text-[#6CD0A9] shrink-0" />
                  <span className="font-mono-tabular font-semibold">{item.timeLabel}</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin size={16} className="text-[#8B6C12] dark:text-[#E2C879] shrink-0 mt-0.5" />
                  <span className="text-[#64766D] dark:text-[#B6C9BE]">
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
      <div className="relative overflow-hidden rounded-3xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 brand-gradient-hero text-white shadow-lg">
        <div
          className="pointer-events-none select-none absolute -right-6 top-1/2 -translate-y-1/2 flex items-center justify-center"
          aria-hidden="true"
        >
          <MinistryLogo
            logoImageUrl={siteContent.logoImageUrl}
            variant="watermark"
            tone="dark-bg"
            className="w-48 h-48 sm:w-56 sm:h-56 opacity-[0.09]"
          />
        </div>
        <div className="relative z-10 space-y-1.5">
          <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {t('services.eventsLinkTitle')}
          </h3>
          <p className="text-sm text-white/85">{t('services.eventsLinkDesc')}</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('events')}
          className="relative z-10 px-6 py-3 min-h-[44px] rounded-xl bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] text-sm font-bold hover:bg-[#FBF5E3] transition-colors shrink-0 shadow-sm"
        >
          {t('services.eventsLinkBtn')}
        </button>
      </div>
    </div>
  );
};
