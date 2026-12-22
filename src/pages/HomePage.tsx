import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  Eye,
  Flame,
  HeartHandshake,
  Megaphone,
  PhoneCall,
  Quote,
} from 'lucide-react';
import { PublicSection } from '../types';
import { useChurchStore } from '../store';
import { MinistryLogo } from '../components/MinistryLogo';
import { BurningTreeAccent } from '../components/BurningTreeAccent';
import { SmartImage } from '../components/SmartImage';
import { ImagePreviewModal, PreviewImagePayload } from '../components/ImagePreviewModal';
import { ThemeShowcaseSection } from '../components/ThemeShowcaseSection';
import { BUNDLED_IMAGES } from '../data/defaults';
import { resolveMediaUrl } from '../lib/imageUtils';
import { getLocalizedField } from '../lib/autoTranslate';

interface HomePageProps {
  onNavigate: (section: PublicSection) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const { t, i18n } = useTranslation();
  const {
    siteContent,
    announcements,
    schedules,
    sermons,
    events,
    approvedTestimonies,
  } = useChurchStore();
  const [previewImage, setPreviewImage] = useState<PreviewImagePayload | null>(null);
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';

  const slogan = getLocalizedField(lang, siteContent.sloganPt, siteContent.sloganEn);
  const heroTitle = getLocalizedField(lang, siteContent.heroTitlePt, siteContent.heroTitleEn);
  const heroSubtitle = getLocalizedField(
    lang,
    siteContent.heroSubtitlePt,
    siteContent.heroSubtitleEn
  );
  const welcomeTitle = getLocalizedField(
    lang,
    siteContent.welcomeTitlePt,
    siteContent.welcomeTitleEn
  );
  const welcomeMessage = getLocalizedField(
    lang,
    siteContent.welcomeMessagePt,
    siteContent.welcomeMessageEn
  );
  const leadershipTitle = getLocalizedField(
    lang,
    siteContent.leadershipTitlePt,
    siteContent.leadershipTitleEn
  );
  const leadershipMessage = getLocalizedField(
    lang,
    siteContent.leadershipMessagePt,
    siteContent.leadershipMessageEn
  );
  const mission = getLocalizedField(lang, siteContent.aboutMissionPt, siteContent.aboutMissionEn);
  const vision = getLocalizedField(lang, siteContent.aboutVisionPt, siteContent.aboutVisionEn);

  const heroImage = resolveMediaUrl(siteContent.heroImageUrl, BUNDLED_IMAGES.hero);
  const leadershipImage = resolveMediaUrl(
    siteContent.leadershipImageUrl,
    BUNDLED_IMAGES.pastoralLeadership
  );

  const activeAnnouncements = announcements.filter((a) => a.isActive).slice(0, 3);
  const publishedSchedules = schedules.filter((s) => s.isPublished);
  const publishedSermons = sermons.filter((s) => s.isPublished);
  const publishedEvents = events.filter((e) => e.isPublished);

  const featuredSermons = publishedSermons.filter((s) => s.featured).slice(0, 2);
  const nextEvents = publishedEvents.slice(0, 2);
  const homeTestimonies = approvedTestimonies.slice(0, 2);

  return (
    <div className="space-y-14 sm:space-y-20 pb-16 sm:pb-20 overflow-x-clip">
      {/* ATMOSPHERIC EMERALD & GOLD HERO WITH INSTITUTIONAL LOGO WATERMARK */}
      <section className="relative overflow-hidden bg-[#064536] dark:bg-[#091B14] text-white border-b border-[#C9A227]/30">
        {/* Background Sanctuary Imagery */}
        <SmartImage
          src={heroImage}
          fallbackSrc={BUNDLED_IMAGES.hero}
          alt={heroTitle}
          mode="decorative-bg"
          className="absolute inset-0 w-full h-full opacity-20"
        />

        {/* Emerald Green (#064536 -> #075B46 -> #0B7659) Layered Gradient */}
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#064536]/94 via-[#075B46]/85 via-50% to-[#0B7659]/88 dark:from-[#091B14]/95 dark:via-[#0B1713]/85 dark:to-[#075B46]/85"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#064536]/85 via-transparent to-[#064536]/40 dark:from-[#091B14]/90 dark:to-[#091B14]/45"
          aria-hidden="true"
        />

        {/* Official Church Logo Background Watermark (feathered circular blend) */}
        <div
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center lg:justify-end lg:pr-14 overflow-hidden"
          aria-hidden="true"
        >
          <MinistryLogo
            logoImageUrl={siteContent.logoImageUrl}
            variant="watermark"
            tone="dark-bg"
            className="w-[270px] h-[270px] sm:w-[370px] sm:h-[370px] lg:w-[490px] lg:h-[490px] opacity-[0.11] drop-shadow-2xl"
          />
        </div>

        {/* Hero Foreground Content */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 lg:py-24">
          <div className="max-w-3xl space-y-6">
            <div className="flex items-center gap-3 text-[#E2C879]">
              <span className="h-px w-9 bg-[#C9A227]" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-semibold tracking-[0.22em] uppercase">
                {slogan}
              </p>
            </div>

            <div className="space-y-3">
              <p className="text-sm sm:text-base font-medium text-[#DCECE5] tracking-wide">
                {welcomeTitle}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-bold text-white leading-[1.06] tracking-tight text-balance">
                {heroTitle}
              </h1>
            </div>

            <p className="text-base sm:text-lg text-[#EAF3EF] leading-relaxed max-w-2xl">
              {heroSubtitle}
            </p>

            <p className="text-sm sm:text-base text-[#DCECE5]/90 leading-relaxed max-w-2xl">
              {welcomeMessage}
            </p>

            {/* Primary Call-To-Action Buttons */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-3">
              <button
                type="button"
                onClick={() => onNavigate('prayer')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3.5 min-h-[48px] rounded-xl bg-[#C9A227] dark:bg-[#D6B34A] text-[#091B14] hover:bg-[#E2C879] text-sm font-bold text-center transition-colors shadow-lg"
              >
                <HeartHandshake size={17} className="shrink-0" />
                <span>{t('home.ctaPrayer')}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3.5 min-h-[48px] rounded-xl bg-white text-[#243B32] hover:bg-[#EAF3EF] text-sm font-semibold text-center transition-colors shadow-md"
              >
                <span>{t('home.ctaExplore')}</span>
                <ArrowRight size={16} className="text-[#075B46] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] rounded-xl border border-white/40 bg-white/10 backdrop-blur-xs text-white hover:bg-white/20 text-sm font-semibold text-center transition-colors"
              >
                <PhoneCall size={15} className="text-[#E2C879] shrink-0" />
                <span>{t('home.ctaContact')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Three Spiritual Callings Triad Strip */}
        <div className="relative z-10 bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] border-t border-[#D6E5DC] dark:border-[#294638]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-0 md:divide-x divide-[#D6E5DC] dark:divide-[#294638]">
              <div className="md:pr-8 space-y-2">
                <div className="flex items-center gap-2.5">
                  <span className="h-[2px] w-5 bg-[#075B46]" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
                    {t('home.triadRevivalTitle')}
                  </h2>
                </div>
                <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
                  {t('home.triadRevivalDesc')}
                </p>
              </div>
              <div className="md:px-8 space-y-2">
                <div className="flex items-center gap-2.5">
                  <span className="h-[2px] w-5 bg-[#16805E]" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
                    {t('home.triadHealingTitle')}
                  </h2>
                </div>
                <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
                  {t('home.triadHealingDesc')}
                </p>
              </div>
              <div className="md:pl-8 space-y-2">
                <div className="flex items-center gap-2.5">
                  <span className="h-[2px] w-5 bg-[#0B7659]" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
                    {t('home.triadDeliveranceTitle')}
                  </h2>
                </div>
                <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
                  {t('home.triadDeliveranceDesc')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PERSONALIZAR APARÊNCIA — ALL THEMES ON HOME PAGE */}
      <ThemeShowcaseSection />

      {/* LATEST ANNOUNCEMENTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#075B46] dark:text-[#57C99E] mb-1.5">
              {t('home.announcementsEyebrow')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('home.announcementsTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B7659] dark:text-[#6CD0A9] hover:text-[#243B32] transition-colors min-h-[44px]"
          >
            <span>{t('common.viewAll')}</span>
            <ArrowRight size={15} />
          </button>
        </div>

        {activeAnnouncements.length === 0 ? (
          <div className="sacred-surface rounded-2xl p-8 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
            {t('home.noAnnouncements')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {activeAnnouncements.map((ann) => (
              <article
                key={ann.id}
                className="sacred-surface rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-[#0B7659]/40 transition-all hover:shadow-md"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0B7659] dark:text-[#6CD0A9]">
                    <Megaphone size={14} className="text-[#075B46] dark:text-[#57C99E]" />
                    <span>
                      {ann.priority === 'important'
                        ? t('home.importantNotice')
                        : t('home.announcementsEyebrow')}
                    </span>
                    {ann.publishedDate && (
                      <span className="text-[#64766D] dark:text-[#B6C9BE] font-normal">
                        · {ann.publishedDate}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#243B32] dark:text-[#F4F8F5] leading-snug">
                    {getLocalizedField(lang, ann.titlePt, ann.titleEn)}
                  </h3>
                  <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
                    {getLocalizedField(lang, ann.contentPt, ann.contentEn)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* MISSION & VISION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0B7659] dark:text-[#6CD0A9] mb-1.5">
              {t('about.eyebrow')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('about.title')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#075B46] dark:text-[#57C99E] hover:text-[#243B32] transition-colors min-h-[44px]"
          >
            <span>{t('common.learnMore')}</span>
            <ArrowRight size={15} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="sacred-surface rounded-3xl p-7 sm:p-8 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center">
              <Compass size={22} />
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('about.missionTitle')}
            </h3>
            <p className="text-sm sm:text-base text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
              {mission}
            </p>
          </div>

          <div className="sacred-surface rounded-3xl p-7 sm:p-8 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9] flex items-center justify-center">
              <Eye size={22} />
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('about.visionTitle')}
            </h3>
            <p className="text-sm sm:text-base text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
              {vision}
            </p>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <BurningTreeAccent />
      </div>

      {/* LEADERSHIP WELCOME MESSAGE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="sacred-surface rounded-3xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-5 bg-[#DCECE5] dark:bg-[#11241C] p-3 sm:p-4 lg:p-6 flex items-center justify-center">
              <SmartImage
                src={leadershipImage}
                fallbackSrc={BUNDLED_IMAGES.pastoralLeadership}
                alt={leadershipTitle}
                className="rounded-2xl"
                imgClassName="max-h-[520px]"
                onOpenFull={() =>
                  setPreviewImage({
                    url: leadershipImage,
                    title: leadershipTitle,
                    sectionLabel: t('home.leadershipEyebrow'),
                  })
                }
              />
            </div>
            <div className="lg:col-span-7 p-8 sm:p-10 lg:p-14 space-y-5 flex flex-col justify-center">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#075B46] dark:text-[#57C99E]">
                {t('home.leadershipEyebrow')}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#243B32] dark:text-[#F4F8F5] leading-tight">
                {leadershipTitle}
              </h2>
              <p className="text-base text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
                {leadershipMessage}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B7659] dark:text-[#6CD0A9] hover:text-[#243B32] transition-colors min-h-[44px]"
                >
                  <span>{t('home.leadershipReadAbout')}</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SERVICES, EVENTS & FEATURED SERMONS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 sacred-surface rounded-3xl p-7 sm:p-9 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#075B46] dark:text-[#57C99E]">
                  {t('home.upcomingEyebrow')}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#243B32] dark:text-[#F4F8F5] mt-1">
                  {t('home.upcomingTitle')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('services')}
                className="text-sm font-semibold text-[#0B7659] dark:text-[#6CD0A9] hover:text-[#243B32] min-h-[44px]"
              >
                {t('common.viewAll')}
              </button>
            </div>

            <div className="divide-y divide-[#D6E5DC] dark:divide-[#294638]">
              {publishedSchedules.slice(0, 3).map((item) => (
                <div key={item.id} className="py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-semibold text-[#243B32] dark:text-[#F4F8F5] text-base">
                      {getLocalizedField(lang, item.titlePt, item.titleEn)}
                    </h3>
                    <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                      {getLocalizedField(lang, item.dayPt, item.dayEn)} · {item.timeLabel}
                    </p>
                  </div>
                  <Calendar size={18} className="text-[#075B46] dark:text-[#57C99E] shrink-0 mt-1" />
                </div>
              ))}
              {nextEvents.slice(0, 1).map((ev) => (
                <div key={ev.id} className="pt-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#0B7659] dark:text-[#6CD0A9]">
                      {t('nav.events')}
                    </p>
                    <h3 className="font-semibold text-[#243B32] dark:text-[#F4F8F5] text-base">
                      {getLocalizedField(lang, ev.titlePt, ev.titleEn)}
                    </h3>
                    <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                      {ev.dateLabel} · {getLocalizedField(lang, ev.locationPt, ev.locationEn)}
                    </p>
                  </div>
                  <Flame size={18} className="text-[#C9A227] dark:text-[#D6B34A] shrink-0 mt-1" />
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 sacred-surface rounded-3xl p-7 sm:p-9 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0B7659] dark:text-[#6CD0A9]">
                  {t('sermons.eyebrow')}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#243B32] dark:text-[#F4F8F5] mt-1">
                  {t('home.featuredSermonsTitle')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('sermons')}
                className="text-sm font-semibold text-[#075B46] dark:text-[#57C99E] hover:text-[#243B32] min-h-[44px]"
              >
                {t('common.viewAll')}
              </button>
            </div>

            <div className="space-y-4">
              {featuredSermons.map((sermon) => (
                <div
                  key={sermon.id}
                  onClick={() => onNavigate('sermons')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && onNavigate('sermons')}
                  className="p-5 rounded-2xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] hover:border-[#0B7659]/40 transition-colors cursor-pointer space-y-2"
                >
                  <div className="flex items-center gap-2 text-xs text-[#075B46] dark:text-[#57C99E] font-semibold">
                    <BookOpen size={14} />
                    <span>{sermon.scriptureRef}</span>
                    {sermon.date && <span className="text-[#64766D] dark:text-[#B6C9BE] font-normal">· {sermon.date}</span>}
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
                    {getLocalizedField(lang, sermon.titlePt, sermon.titleEn)}
                  </h3>
                  <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] line-clamp-2">
                    {getLocalizedField(lang, sermon.summaryPt, sermon.summaryEn)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS & SPIRITUAL MESSAGES PREVIEW */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#075B46] dark:text-[#57C99E] mb-1.5">
              {t('testimonies.eyebrow')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('testimonies.title')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('testimonies')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B7659] dark:text-[#6CD0A9] hover:text-[#243B32] transition-colors min-h-[44px]"
          >
            <span>{t('common.viewAll')}</span>
            <ArrowRight size={15} />
          </button>
        </div>

        {homeTestimonies.length === 0 ? (
          <div className="sacred-surface rounded-3xl p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center shrink-0">
                <Quote size={22} />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('testimonies.formTitle')}
                </h3>
                <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] max-w-2xl">
                  {t('testimonies.subtitle')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('testimonies')}
              className="px-5 py-3 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shrink-0 shadow-sm"
            >
              {t('testimonies.submit')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {homeTestimonies.map((item) => (
              <article
                key={item.id}
                className="sacred-surface rounded-3xl p-6 sm:p-8 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <Quote size={22} className="text-[#C9A227] dark:text-[#D6B34A]" />
                  <h3 className="font-display text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
                    {getLocalizedField(lang, item.titlePt, item.titleEn)}
                  </h3>
                  <p className="text-sm sm:text-base text-[#243B32] dark:text-[#F4F8F5] leading-relaxed line-clamp-4 whitespace-pre-line">
                    {getLocalizedField(lang, item.storyPt, item.storyEn)}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#D6E5DC] dark:border-[#294638] flex items-center justify-between text-xs text-[#64766D] dark:text-[#B6C9BE]">
                  <span className="font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                    {item.authorName}
                    {item.location ? ` · ${item.location}` : ''}
                  </span>
                  {item.createdAt && (
                    <span className="font-mono-tabular">{item.createdAt.slice(0, 10)}</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* PRAYER CTA BAND */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#064536] via-[#075B46] to-[#0B7659] dark:from-[#091B14] dark:via-[#11241C] dark:to-[#075B46] text-white p-6 sm:p-10 lg:p-14 flex flex-col lg:flex-row lg:items-center justify-between gap-6 sm:gap-8 border border-[#C9A227]/45 shadow-xl">
          <div
            className="pointer-events-none select-none absolute -right-8 top-1/2 -translate-y-1/2 flex items-center justify-center"
            aria-hidden="true"
          >
            <MinistryLogo
              logoImageUrl={siteContent.logoImageUrl}
              variant="watermark"
              tone="dark-bg"
              className="w-56 h-56 sm:w-72 sm:h-72 opacity-[0.09]"
            />
          </div>
          <div className="space-y-3 max-w-2xl relative z-10 min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E2C879]">
              {slogan}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight">
              {t('home.prayerBannerTitle')}
            </h2>
            <p className="text-sm sm:text-base text-[#EAF3EF] leading-relaxed">
              {t('home.prayerBannerSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('prayer')}
            className="relative z-10 w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 sm:px-7 py-3.5 sm:py-4 min-h-[48px] rounded-xl bg-[#C9A227] dark:bg-[#D6B34A] text-[#091B14] hover:bg-[#E2C879] text-sm sm:text-base font-bold transition-colors shrink-0 shadow-lg"
          >
            <HeartHandshake size={18} className="shrink-0" />
            <span>{t('home.prayerBannerBtn')}</span>
          </button>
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
