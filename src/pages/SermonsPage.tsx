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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-champagne-700">
            {t('sermons.eyebrow')}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-espresso-900">
            {t('sermons.title')}
          </h1>
          <p className="text-base sm:text-lg text-espresso-700 leading-relaxed">
            {t('sermons.subtitle')}
          </p>
        </div>
        <div className="lg:col-span-5">
          <div className="rounded-2xl overflow-hidden border border-ivory-200 shadow-md">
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
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-espresso-500"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('sermons.searchPlaceholder')}
              className="w-full pl-10 pr-4 py-2.5 min-h-[44px] rounded-xl border border-ivory-200 bg-ivory-50 text-base sm:text-sm text-espresso-900 focus:outline-none focus:border-champagne-500"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | SermonCategory)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-ivory-200 bg-ivory-50 text-base sm:text-sm text-espresso-900 focus:outline-none focus:border-champagne-500"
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
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-ivory-200 bg-ivory-50 text-base sm:text-sm text-espresso-900 focus:outline-none focus:border-champagne-500"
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
        <div className="sacred-surface rounded-3xl p-12 text-center text-sm text-espresso-600">
          {t('sermons.noResults')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((sermon) => (
            <article
              key={sermon.id}
              className={cn(
                'sacred-surface rounded-3xl p-7 flex flex-col justify-between space-y-5',
                sermon.featured && 'border-champagne-400'
              )}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-champagne-700">
                  <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
                    <MediaIcon type={sermon.mediaType} />
                    <span>{categoryLabels[sermon.category]}</span>
                  </span>
                  {sermon.featured && (
                    <span className="text-flame-600">{t('common.featured')}</span>
                  )}
                </div>

                <h2 className="font-display text-2xl font-bold text-espresso-900 leading-snug">
                  {getLocalizedField(lang, sermon.titlePt, sermon.titleEn)}
                </h2>

                <div className="text-xs text-espresso-600 space-y-1">
                  <p>
                    <strong className="text-espresso-800">{t('sermons.speaker')}:</strong>{' '}
                    {sermon.speaker}
                  </p>
                  {sermon.scriptureRef && (
                    <p className="flex items-center gap-1.5 text-champagne-700 font-medium">
                      <BookOpen size={13} />
                      <span>{sermon.scriptureRef}</span>
                    </p>
                  )}
                </div>

                <p className="text-sm text-espresso-700 leading-relaxed line-clamp-4">
                  {getLocalizedField(lang, sermon.summaryPt, sermon.summaryEn)}
                </p>
              </div>

              <div className="pt-4 border-t border-ivory-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-espresso-500">{sermon.date}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveSermon(sermon)}
                    className="px-3.5 py-2 min-h-[44px] rounded-lg bg-ivory-100 hover:bg-champagne-200 text-espresso-900 text-xs font-semibold transition-colors"
                  >
                    {t('sermons.readStudy')}
                  </button>
                  {sermon.mediaUrl && isSafeUrl(sermon.mediaUrl) && (
                    <a
                      href={sermon.mediaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[44px] rounded-lg bg-espresso-900 text-ivory-50 hover:bg-espresso-800 text-xs font-semibold transition-colors"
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
          className="fixed inset-0 z-50 bg-espresso-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-ivory-200 max-w-2xl w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-9 pb-safe space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
                  {categoryLabels[activeSermon.category]}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900 mt-1">
                  {getLocalizedField(lang, activeSermon.titlePt, activeSermon.titleEn)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveSermon(null)}
                aria-label={t('sermons.closeReader')}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-ivory-100 text-espresso-700 shrink-0"
              >
                <X size={20} />
              </button>
            </div>

            <div className="text-sm text-espresso-600 flex flex-wrap gap-x-4 gap-y-1 pb-4 border-b border-ivory-200">
              <span>
                <strong className="text-espresso-900">{t('sermons.speaker')}:</strong>{' '}
                {activeSermon.speaker}
              </span>
              {activeSermon.scriptureRef && (
                <span>
                  <strong className="text-espresso-900">{t('sermons.scripture')}:</strong>{' '}
                  {activeSermon.scriptureRef}
                </span>
              )}
              {activeSermon.date && <span>{activeSermon.date}</span>}
            </div>

            <p className="text-base text-espresso-800 leading-relaxed whitespace-pre-line">
              {getLocalizedField(lang, activeSermon.summaryPt, activeSermon.summaryEn)}
            </p>

            <div className="pt-4 flex flex-wrap justify-end gap-3">
              {activeSermon.mediaUrl && isSafeUrl(activeSermon.mediaUrl) && (
                <a
                  href={activeSermon.mediaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-champagne-500 text-espresso-900 font-semibold text-sm hover:bg-champagne-400 transition-colors"
                >
                  <span>{t('sermons.watchOrListen')}</span>
                  <ExternalLink size={15} />
                </a>
              )}
              <button
                type="button"
                onClick={() => setActiveSermon(null)}
                className="px-5 py-2.5 min-h-[44px] rounded-xl bg-espresso-900 text-ivory-50 text-sm font-semibold hover:bg-espresso-800"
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
