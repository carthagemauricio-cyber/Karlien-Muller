import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  ExternalLink,
  FileText,
  Headphones,
  Search,
  Video,
  X,
} from 'lucide-react';
import { Sermon, SermonCategory, SermonMediaType } from '../types';
import { useChurchStore } from '../store';
import { isSafeUrl } from '../lib/imageUtils';
import { BUNDLED_IMAGES } from '../data/defaults';
import { getLocalizedField } from '../lib/autoTranslate';
import { SmartImage } from '../components/SmartImage';
import { cn } from '../lib/utils';

export const SermonsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { sermons } = useChurchStore();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | SermonCategory>('all');
  const [mediaFilter, setMediaFilter] = useState<'all' | SermonMediaType>('all');
  const [activeSermon, setActiveSermon] = useState<Sermon | null>(null);

  const categoryLabels: Record<SermonCategory, string> = {
    revival: t('sermons.catRevival'),
    healing: t('sermons.catHealing'),
    deliverance: t('sermons.catDeliverance'),
    bible_teaching: t('sermons.catBibleTeaching'),
    faith: t('sermons.catFaith'),
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sermons.filter((s) => {
      if (!s.isPublished) return false;
      if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
      if (mediaFilter !== 'all' && s.mediaType !== mediaFilter) return false;
      if (!q) return true;
      const title = getLocalizedField(lang, s.titlePt, s.titleEn).toLowerCase();
      const summary = getLocalizedField(lang, s.summaryPt, s.summaryEn).toLowerCase();
      return (
        title.includes(q) ||
        summary.includes(q) ||
        s.titlePt.toLowerCase().includes(q) ||
        s.speaker.toLowerCase().includes(q) ||
        s.scriptureRef.toLowerCase().includes(q)
      );
    });
  }, [sermons, categoryFilter, mediaFilter, searchQuery, lang]);

  const MediaIcon = ({ type }: { type: SermonMediaType }) => {
    if (type === 'video') return <Video size={15} />;
    if (type === 'audio') return <Headphones size={15} />;
    return <FileText size={15} />;
  };

  const fieldClass =
    'w-full px-3.5 py-2.5 min-h-[36px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[13px] sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A]';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-3.5 lg:px-4 py-4 sm:py-5 space-y-3.5">
      <header className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-7 space-y-3">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#075B46] dark:text-[#57C99E]">
            {t('sermons.eyebrow')}
          </p>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5] leading-tight">
            {t('sermons.title')}
          </h1>
          <p className="text-[13px] sm:text-[14px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
            {t('sermons.subtitle')}
          </p>
        </div>
        <div className="lg:col-span-5">
          <div className="rounded-xl overflow-hidden border border-[#D6E5DC] dark:border-[#294638] shadow-md bg-[#EAF3EF] dark:bg-[#11241C]">
            <SmartImage
              src={BUNDLED_IMAGES.bibleTeaching}
              alt={t('sermons.title')}
              imgClassName="max-h-[340px]"
            />
          </div>
        </div>
      </header>

      <div className="sacred-surface rounded-xl p-3 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6 relative">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('sermons.searchPlaceholder')}
              className={`${fieldClass} pl-10`}
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | SermonCategory)}
              className={fieldClass}
            >
              <option value="all">{t('sermons.allCategories')}</option>
              {(Object.keys(categoryLabels) as SermonCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {categoryLabels[cat]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={mediaFilter}
              onChange={(e) => setMediaFilter(e.target.value as 'all' | SermonMediaType)}
              className={fieldClass}
            >
              <option value="all">{t('sermons.mediaAll')}</option>
              <option value="video">{t('sermons.mediaVideo')}</option>
              <option value="audio">{t('sermons.mediaAudio')}</option>
              <option value="article">{t('sermons.mediaArticle')}</option>
            </select>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="sacred-surface rounded-xl p-4 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
          {t('sermons.noResults')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filtered.map((sermon) => (
            <article
              key={sermon.id}
              className={cn(
                'sacred-surface rounded-xl p-3.5 flex flex-col justify-between space-y-2 hover:border-[#0B7659]/40 transition-colors',
                sermon.featured && 'border-t-4 border-t-[#C9A227]'
              )}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#075B46] dark:text-[#57C99E]">
                  <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
                    <MediaIcon type={sermon.mediaType} />
                    <span>{categoryLabels[sermon.category]}</span>
                  </span>
                  {sermon.featured && (
                    <span className="text-[#8B6C12] dark:text-[#E2C879]">{t('common.featured')}</span>
                  )}
                </div>

                <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5] leading-snug">
                  {getLocalizedField(lang, sermon.titlePt, sermon.titleEn)}
                </h2>

                <div className="text-xs text-[#64766D] dark:text-[#B6C9BE] space-y-1">
                  <p>
                    <strong className="text-[#243B32] dark:text-[#F4F8F5]">{t('sermons.speaker')}:</strong>{' '}
                    {sermon.speaker}
                  </p>
                  {sermon.scriptureRef && (
                    <p className="flex items-center gap-1.5 text-[#0B7659] dark:text-[#6CD0A9] font-semibold">
                      <BookOpen size={13} />
                      <span>{sermon.scriptureRef}</span>
                    </p>
                  )}
                </div>

                <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed line-clamp-4">
                  {getLocalizedField(lang, sermon.summaryPt, sermon.summaryEn)}
                </p>
              </div>

              <div className="pt-4 border-t border-[#D6E5DC] dark:border-[#294638] flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-mono-tabular text-[#64766D] dark:text-[#B6C9BE]">{sermon.date}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveSermon(sermon)}
                    className="px-3.5 py-2 min-h-[36px] rounded-xl bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#dceafb] text-[#0B7659] dark:text-[#6CD0A9] text-xs font-bold transition-colors"
                  >
                    {t('sermons.readStudy')}
                  </button>
                  {sermon.mediaUrl && isSafeUrl(sermon.mediaUrl) && (
                    <a
                      href={sermon.mediaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[36px] rounded-xl brand-gradient-primary text-white text-xs font-semibold transition-all shadow-sm"
                    >
                      <span>{t('sermons.watchOrListen')}</span>
                      <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {activeSermon && (
        <div
          className="fixed inset-0 z-50 bg-[#064536]/70 dark:bg-[#0B1713]/80 backdrop-blur-sm flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#193328] rounded-xl border border-[#D6E5DC] dark:border-[#294638] max-w-2xl w-full max-h-[90dvh] overflow-y-auto p-3 sm:p-4 pb-safe space-y-2 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#075B46] dark:text-[#57C99E]">
                  {categoryLabels[activeSermon.category]}
                </p>
                <h2 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5] mt-1">
                  {getLocalizedField(lang, activeSermon.titlePt, activeSermon.titleEn)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveSermon(null)}
                aria-label={t('sermons.closeReader')}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] shrink-0"
              >
                <X size={20} />
              </button>
            </div>

            <div className="text-sm text-[#64766D] dark:text-[#B6C9BE] flex flex-wrap gap-x-4 gap-y-1 pb-4 border-b border-[#D6E5DC] dark:border-[#294638]">
              <span>
                <strong className="text-[#243B32] dark:text-[#F4F8F5]">{t('sermons.speaker')}:</strong>{' '}
                {activeSermon.speaker}
              </span>
              {activeSermon.scriptureRef && (
                <span>
                  <strong className="text-[#243B32] dark:text-[#F4F8F5]">{t('sermons.scripture')}:</strong>{' '}
                  {activeSermon.scriptureRef}
                </span>
              )}
              {activeSermon.date && (
                <span className="font-mono-tabular">{activeSermon.date}</span>
              )}
            </div>

            <p className="text-[13px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
              {getLocalizedField(lang, activeSermon.summaryPt, activeSermon.summaryEn)}
            </p>

            <div className="pt-4 flex flex-wrap justify-end gap-3">
              {activeSermon.mediaUrl && isSafeUrl(activeSermon.mediaUrl) && (
                <a
                  href={activeSermon.mediaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-3 py-2.5 min-h-[36px] rounded-xl bg-[#C9A227] dark:bg-[#D6B34A] text-[#091B14] font-bold text-sm hover:bg-[#8B6C12] transition-colors"
                >
                  <span>{t('sermons.watchOrListen')}</span>
                  <ExternalLink size={15} />
                </a>
              )}
              <button
                type="button"
                onClick={() => setActiveSermon(null)}
                className="px-3 py-2.5 min-h-[36px] rounded-xl bg-[#075B46] dark:bg-[#16805E] text-white text-sm font-semibold hover:bg-[#064536] dark:hover:bg-[#0B7659] transition-colors"
              >
                {t('sermons.closeReader')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
