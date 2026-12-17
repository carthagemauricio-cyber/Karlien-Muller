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
    'w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 text-base sm:text-sm text-[#102A43] focus:outline-none focus:bg-white focus:border-[#0756B8]';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-3">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#087F5B]">
            {t('sermons.eyebrow')}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#102A43] leading-tight">
            {t('sermons.title')}
          </h1>
          <p className="text-base sm:text-lg text-[#334E68] leading-relaxed">
            {t('sermons.subtitle')}
          </p>
        </div>
        <div className="lg:col-span-5">
          <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-md bg-slate-50">
            <SmartImage
              src={BUNDLED_IMAGES.bibleTeaching}
              alt={t('sermons.title')}
              imgClassName="max-h-[340px]"
            />
          </div>
        </div>
      </header>

      <div className="sacred-surface rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6 relative">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#486581]"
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
        <div className="sacred-surface rounded-3xl p-12 text-center text-sm text-[#486581]">
          {t('sermons.noResults')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((sermon) => (
            <article
              key={sermon.id}
              className={cn(
                'sacred-surface rounded-3xl p-7 flex flex-col justify-between space-y-5 hover:border-[#0756B8]/40 transition-colors',
                sermon.featured && 'border-t-4 border-t-[#D6A84F]'
              )}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#087F5B]">
                  <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
                    <MediaIcon type={sermon.mediaType} />
                    <span>{categoryLabels[sermon.category]}</span>
                  </span>
                  {sermon.featured && (
                    <span className="text-[#93691C]">{t('common.featured')}</span>
                  )}
                </div>

                <h2 className="font-display text-2xl font-bold text-[#102A43] leading-snug">
                  {getLocalizedField(lang, sermon.titlePt, sermon.titleEn)}
                </h2>

                <div className="text-xs text-[#486581] space-y-1">
                  <p>
                    <strong className="text-[#102A43]">{t('sermons.speaker')}:</strong>{' '}
                    {sermon.speaker}
                  </p>
                  {sermon.scriptureRef && (
                    <p className="flex items-center gap-1.5 text-[#0756B8] font-semibold">
                      <BookOpen size={13} />
                      <span>{sermon.scriptureRef}</span>
                    </p>
                  )}
                </div>

                <p className="text-sm text-[#334E68] leading-relaxed line-clamp-4">
                  {getLocalizedField(lang, sermon.summaryPt, sermon.summaryEn)}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-mono-tabular text-[#627D98]">{sermon.date}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveSermon(sermon)}
                    className="px-3.5 py-2 min-h-[44px] rounded-xl bg-[#EBF3FD] hover:bg-[#dceafb] text-[#0756B8] text-xs font-bold transition-colors"
                  >
                    {t('sermons.readStudy')}
                  </button>
                  {sermon.mediaUrl && isSafeUrl(sermon.mediaUrl) && (
                    <a
                      href={sermon.mediaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[44px] rounded-xl brand-gradient-primary text-white text-xs font-semibold transition-all shadow-sm"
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
          className="fixed inset-0 z-50 bg-[#102A43]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-9 pb-safe space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#087F5B]">
                  {categoryLabels[activeSermon.category]}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43] mt-1">
                  {getLocalizedField(lang, activeSermon.titlePt, activeSermon.titleEn)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveSermon(null)}
                aria-label={t('sermons.closeReader')}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-slate-100 text-[#334E68] shrink-0"
              >
                <X size={20} />
              </button>
            </div>

            <div className="text-sm text-[#486581] flex flex-wrap gap-x-4 gap-y-1 pb-4 border-b border-slate-200">
              <span>
                <strong className="text-[#102A43]">{t('sermons.speaker')}:</strong>{' '}
                {activeSermon.speaker}
              </span>
              {activeSermon.scriptureRef && (
                <span>
                  <strong className="text-[#102A43]">{t('sermons.scripture')}:</strong>{' '}
                  {activeSermon.scriptureRef}
                </span>
              )}
              {activeSermon.date && (
                <span className="font-mono-tabular">{activeSermon.date}</span>
              )}
            </div>

            <p className="text-base text-[#102A43] leading-relaxed whitespace-pre-line">
              {getLocalizedField(lang, activeSermon.summaryPt, activeSermon.summaryEn)}
            </p>

            <div className="pt-4 flex flex-wrap justify-end gap-3">
              {activeSermon.mediaUrl && isSafeUrl(activeSermon.mediaUrl) && (
                <a
                  href={activeSermon.mediaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#D6A84F] text-[#102A43] font-bold text-sm hover:bg-[#C29238] transition-colors"
                >
                  <span>{t('sermons.watchOrListen')}</span>
                  <ExternalLink size={15} />
                </a>
              )}
              <button
                type="button"
                onClick={() => setActiveSermon(null)}
                className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#102A43] text-white text-sm font-semibold hover:bg-[#1B3B5A] transition-colors"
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
