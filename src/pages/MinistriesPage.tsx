import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, CheckCircle2, UserCheck } from 'lucide-react';
import { useChurchStore } from '../store';
import { getDefaultMinistryImage } from '../data/defaults';
import { resolveMediaUrl } from '../lib/imageUtils';
import { getLocalizedField } from '../lib/autoTranslate';
import { SmartImage } from '../components/SmartImage';
import { ImagePreviewModal, PreviewImagePayload } from '../components/ImagePreviewModal';

export const MinistriesPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { ministries } = useChurchStore();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';
  const [previewImage, setPreviewImage] = useState<PreviewImagePayload | null>(null);

  const publishedMinistries = ministries.filter((m) => m.isPublished);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#087F5B]">
          {t('ministries.eyebrow')}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#102A43] leading-tight">
          {t('ministries.title')}
        </h1>
        <p className="text-base sm:text-lg text-[#334E68] leading-relaxed">
          {t('ministries.subtitle')}
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
        {publishedMinistries.map((m, idx) => {
          const name = getLocalizedField(lang, m.namePt, m.nameEn);
          const desc = getLocalizedField(lang, m.descriptionPt, m.descriptionEn);
          const activities = getLocalizedField(lang, m.activitiesPt, m.activitiesEn);
          const leader = getLocalizedField(
            lang,
            m.leaderPlaceholderPt,
            m.leaderPlaceholderEn
          );
          const schedule = getLocalizedField(
            lang,
            m.schedulePlaceholderPt,
            m.schedulePlaceholderEn
          );
          const imgUrl = resolveMediaUrl(m.imageUrl, getDefaultMinistryImage(m.slug));

          return (
            <article
              key={m.id}
              className="sacred-surface rounded-3xl overflow-hidden flex flex-col hover:border-[#0756B8]/40 transition-colors"
            >
              <div className="bg-slate-50 border-b border-slate-200 overflow-hidden">
                <SmartImage
                  src={imgUrl}
                  fallbackSrc={getDefaultMinistryImage(m.slug)}
                  alt={name}
                  imgClassName="max-h-[380px]"
                  onOpenFull={() =>
                    setPreviewImage({
                      url: imgUrl,
                      title: name,
                      description: desc,
                      sectionLabel: t('ministries.eyebrow'),
                    })
                  }
                />
              </div>

              <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <span className="inline-block text-xs font-mono-tabular uppercase tracking-widest text-[#0756B8] font-bold">
                    0{idx + 1}. {t('nav.ministries')}
                  </span>
                  <h2 className="font-display text-2xl font-bold text-[#102A43]">
                    {name}
                  </h2>
                  <p className="text-sm text-[#334E68] leading-relaxed">{desc}</p>

                  {activities && (
                    <div className="pt-2 space-y-1.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#087F5B] flex items-center gap-1.5">
                        <CheckCircle2 size={14} />
                        <span>{t('ministries.activitiesLabel')}</span>
                      </p>
                      <p className="text-sm text-[#486581] leading-relaxed">
                        {activities}
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-200 space-y-2 text-xs text-[#486581]">
                  <div className="flex items-start gap-2">
                    <UserCheck size={14} className="text-[#087F5B] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#102A43]">{t('ministries.leaderLabel')}:</strong>{' '}
                      {leader || `[${t('contact.notConfigured')}]`}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Calendar size={14} className="text-[#0756B8] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#102A43]">{t('ministries.scheduleLabel')}:</strong>{' '}
                      {schedule || `[${t('contact.notConfigured')}]`}
                    </span>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <ImagePreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
        showPublishCheck={false}
      />
    </div>
  );
};
