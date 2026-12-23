import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Compass, Eye, Heart, Landmark, Target, Users } from 'lucide-react';
import { useChurchStore } from '../store';
import { BUNDLED_IMAGES } from '../data/defaults';
import { resolveMediaUrl } from '../lib/imageUtils';
import { getLocalizedField } from '../lib/autoTranslate';
import { MinistryLogo } from '../components/MinistryLogo';
import { SmartImage } from '../components/SmartImage';
import { ImagePreviewModal, PreviewImagePayload } from '../components/ImagePreviewModal';

export const AboutPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { siteContent } = useChurchStore();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';
  const [previewImage, setPreviewImage] = useState<PreviewImagePayload | null>(null);

  const history = getLocalizedField(lang, siteContent.aboutHistoryPt, siteContent.aboutHistoryEn);
  const mission = getLocalizedField(lang, siteContent.aboutMissionPt, siteContent.aboutMissionEn);
  const vision = getLocalizedField(lang, siteContent.aboutVisionPt, siteContent.aboutVisionEn);
  const values = getLocalizedField(lang, siteContent.aboutValuesPt, siteContent.aboutValuesEn);
  const objectives = getLocalizedField(
    lang,
    siteContent.aboutObjectivesPt,
    siteContent.aboutObjectivesEn
  );
  const leadershipTeam = getLocalizedField(
    lang,
    siteContent.leadershipTeamPt,
    siteContent.leadershipTeamEn
  );

  const leadershipImage = resolveMediaUrl(
    siteContent.leadershipImageUrl,
    BUNDLED_IMAGES.pastoralLeadership
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-3.5 lg:px-4 py-4 sm:py-5 space-y-3.5 sm:space-y-4">
      <header className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-8 space-y-3">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#075B46] dark:text-[#57C99E]">
            {t('about.eyebrow')}
          </p>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5] leading-tight">
            {t('about.title')}
          </h1>
          <p className="text-[13px] sm:text-[14px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed max-w-2xl">
            {t('about.subtitle')}
          </p>
        </div>
        <div className="lg:col-span-4 flex justify-start lg:justify-end">
          <MinistryLogo
            logoImageUrl={siteContent.logoImageUrl}
            variant="full-seal"
            className="max-w-[240px]"
          />
        </div>
      </header>

      <section className="sacred-surface rounded-xl p-3.5 sm:p-4 space-y-4 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#075B46] via-[#C9A227] to-[#0B7659]" />
        <div
          className="pointer-events-none select-none absolute -right-8 -bottom-8 flex items-center justify-center"
          aria-hidden="true"
        >
          <MinistryLogo
            logoImageUrl={siteContent.logoImageUrl}
            variant="watermark"
            tone="light-bg"
            className="w-40 h-40 sm:w-48 sm:h-48 opacity-[0.045]"
          />
        </div>
        <div className="relative z-10 flex items-center gap-3 text-[#075B46] dark:text-[#57C99E]">
          <div className="w-10 h-10 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center shrink-0">
            <Landmark size={20} />
          </div>
          <h2 className="font-display text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
            {t('about.historyTitle')}
          </h2>
        </div>
        <p className="relative z-10 text-[13px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line max-w-3xl">
          {history}
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="sacred-surface rounded-xl p-3.5 space-y-4 border-t-4 border-t-[#075B46]">
          <div className="w-11 h-11 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center">
            <Compass size={22} />
          </div>
          <h2 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
            {t('about.missionTitle')}
          </h2>
          <p className="text-[13px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
            {mission}
          </p>
        </div>

        <div className="sacred-surface rounded-xl p-3.5 space-y-4 border-t-4 border-t-[#0B7659]">
          <div className="w-11 h-11 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9] flex items-center justify-center">
            <Eye size={22} />
          </div>
          <h2 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
            {t('about.visionTitle')}
          </h2>
          <p className="text-[13px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
            {vision}
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="sacred-surface rounded-xl p-3.5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FBF5E3] dark:bg-[#2A2210] text-[#8B6C12] dark:text-[#E2C879] flex items-center justify-center shrink-0">
              <Heart size={20} />
            </div>
            <h2 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('about.valuesTitle')}
            </h2>
          </div>
          <p className="text-[13px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
            {values}
          </p>
        </div>

        <div className="sacred-surface rounded-xl p-3.5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9] flex items-center justify-center shrink-0">
              <Target size={20} />
            </div>
            <h2 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('about.objectivesTitle')}
            </h2>
          </div>
          <p className="text-[13px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
            {objectives}
          </p>
        </div>
      </section>

      <section className="sacred-surface rounded-xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-5 bg-[#EAF3EF] dark:bg-[#11241C] p-3 sm:p-4 lg:p-3 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-[#D6E5DC] dark:border-[#294638]">
            <SmartImage
              src={leadershipImage}
              fallbackSrc={BUNDLED_IMAGES.pastoralLeadership}
              alt={t('about.leadershipTitle')}
              className="rounded-xl"
              imgClassName="max-h-[300px]"
              onOpenFull={() =>
                setPreviewImage({
                  url: leadershipImage,
                  title: t('about.leadershipTitle'),
                  sectionLabel: t('about.eyebrow'),
                })
              }
            />
          </div>
          <div className="lg:col-span-7 p-3.5 sm:p-4 space-y-4 flex flex-col justify-center">
            <div className="flex items-center gap-3 text-[#075B46] dark:text-[#57C99E]">
              <Users size={22} />
              <h2 className="font-display text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
                {t('about.leadershipTitle')}
              </h2>
            </div>
            <p className="text-[13px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
              {leadershipTeam}
            </p>
            <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] pt-2">
              {t('common.placeholderNotice')}
            </p>
          </div>
        </div>
      </section>

      <ImagePreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
        showPublishCheck={false}
      />
    </div>
  );
};
