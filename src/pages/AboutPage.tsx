import React from 'react';
import { useTranslation } from 'react-i18next';
import { Compass, Eye, Heart, Landmark, Target, Users } from 'lucide-react';
import { useChurchStore } from '../store';
import { BUNDLED_IMAGES } from '../data/defaults';
import { resolveMediaUrl } from '../lib/imageUtils';
import { getLocalizedField } from '../lib/autoTranslate';
import { MinistryLogo } from '../components/MinistryLogo';

export const AboutPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { siteContent } = useChurchStore();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-8 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-champagne-700">
            {t('about.eyebrow')}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-espresso-900">
            {t('about.title')}
          </h1>
          <p className="text-base sm:text-lg text-espresso-700 leading-relaxed max-w-2xl">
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

      <section className="sacred-surface rounded-3xl p-8 sm:p-10 space-y-4">
        <div className="flex items-center gap-3 text-champagne-700">
          <Landmark size={22} />
          <h2 className="font-display text-3xl font-bold text-espresso-900">
            {t('about.historyTitle')}
          </h2>
        </div>
        <p className="text-base text-espresso-700 leading-relaxed whitespace-pre-line max-w-3xl">
          {history}
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="sacred-surface rounded-3xl p-8 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-champagne-100 text-champagne-700 flex items-center justify-center">
            <Compass size={22} />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900">
            {t('about.missionTitle')}
          </h2>
          <p className="text-base text-espresso-700 leading-relaxed whitespace-pre-line">
            {mission}
          </p>
        </div>

        <div className="sacred-surface rounded-3xl p-8 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-champagne-100 text-champagne-700 flex items-center justify-center">
            <Eye size={22} />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900">
            {t('about.visionTitle')}
          </h2>
          <p className="text-base text-espresso-700 leading-relaxed whitespace-pre-line">
            {vision}
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="sacred-surface rounded-3xl p-8 space-y-4">
          <div className="flex items-center gap-3 text-flame-600">
            <Heart size={20} />
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900">
              {t('about.valuesTitle')}
            </h2>
          </div>
          <p className="text-base text-espresso-700 leading-relaxed whitespace-pre-line">
            {values}
          </p>
        </div>

        <div className="sacred-surface rounded-3xl p-8 space-y-4">
          <div className="flex items-center gap-3 text-champagne-700">
            <Target size={20} />
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900">
              {t('about.objectivesTitle')}
            </h2>
          </div>
          <p className="text-base text-espresso-700 leading-relaxed whitespace-pre-line">
            {objectives}
          </p>
        </div>
      </section>

      <section className="sacred-surface rounded-3xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 h-72 sm:h-80 lg:h-full bg-ivory-100">
            <img
              src={leadershipImage}
              alt={t('about.leadershipTitle')}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-left"
            />
          </div>
          <div className="lg:col-span-7 p-8 sm:p-10 space-y-4 flex flex-col justify-center">
            <div className="flex items-center gap-3 text-champagne-700">
              <Users size={22} />
              <h2 className="font-display text-3xl font-bold text-espresso-900">
                {t('about.leadershipTitle')}
              </h2>
            </div>
            <p className="text-base text-espresso-700 leading-relaxed whitespace-pre-line">
              {leadershipTeam}
            </p>
            <p className="text-xs text-espresso-500 pt-2">
              {t('common.placeholderNotice')}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
