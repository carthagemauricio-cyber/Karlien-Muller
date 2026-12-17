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
import { BUNDLED_IMAGES, getDefaultMinistryImage } from '../data/defaults';
import { resolveMediaUrl } from '../lib/imageUtils';
import { getLocalizedField } from '../lib/autoTranslate';

interface HomePageProps {
  onNavigate: (section: PublicSection) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const { t, i18n } = useTranslation();
  const {
    siteContent,
    ministries,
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
  const publishedMinistries = ministries.filter((m) => m.isPublished);
  const publishedSchedules = schedules.filter((s) => s.isPublished);
  const publishedSermons = sermons.filter((s) => s.isPublished);
  const publishedEvents = events.filter((e) => e.isPublished);

  const featuredMinistries = publishedMinistries.slice(0, 4);
  const featuredSermons = publishedSermons.filter((s) => s.featured).slice(0, 2);
  const nextEvents = publishedEvents.slice(0, 2);
  const homeTestimonies = approvedTestimonies.slice(0, 2);

  return (
    <div className="space-y-20 pb-20">
      {/* ATMOSPHERIC EMERALD & ROYAL BLUE HERO WITH INSTITUTIONAL LOGO WATERMARK */}
      <section className="relative overflow-hidden bg-[#102A43] text-white border-b border-slate-200">
        {/* Background Sanctuary Imagery */}
        <SmartImage
          src={heroImage}
          fallbackSrc={BUNDLED_IMAGES.hero}
          alt={heroTitle}
          mode="decorative-bg"
          className="absolute inset-0 w-full h-full opacity-20"
        />

        {/* Emerald Green (#087F5B) -> Royal Blue (#0756B8) -> Deep Navy (#102A43) Layered Gradient */}
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#065F46]/92 via-[#087F5B]/82 via-45% to-[#0756B8]/90"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#102A43]/85 via-[#102A43]/25 to-[#102A43]/40"
          aria-hidden="true"
        />

        {/* Official Church Logo Background Watermark (Preserved asset, 9% opacity, unstretched object-contain) */}
        <div
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center lg:justify-end lg:pr-14 overflow-hidden"
          aria-hidden="true"
        >
          <MinistryLogo
            logoImageUrl={siteContent.logoImageUrl}
            variant="watermark"
            className="w-[270px] h-[270px] sm:w-[370px] sm:h-[370px] lg:w-[490px] lg:h-[490px] opacity-[0.09] drop-shadow-2xl"
          />
        </div>

        {/* Hero Foreground Content */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 lg:py-24">
          <div className="max-w-3xl space-y-6">
            <div className="flex items-center gap-3 text-[#D6A84F]">
              <span className="h-px w-9 bg-[#D6A84F]" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-semibold tracking-[0.22em] uppercase">
                {slogan}
              </p>
            </div>

            <div className="space-y-3">
              <p className="text-sm sm:text-base font-medium text-[#E6F5F0]/95 tracking-wide">
                {welcomeTitle}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-bold text-white leading-[1.06] tracking-tight text-balance">
                {heroTitle}
              </h1>
            </div>

            <p className="text-base sm:text-lg text-slate-100 leading-relaxed max-w-2xl">
              {heroSubtitle}
            </p>

            <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-2xl">
              {welcomeMessage}
            </p>

            {/* Primary Call-To-Action Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 pt-3">
              <button
                type="button"
                onClick={() => onNavigate('prayer')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl bg-[#D6A84F] text-[#102A43] hover:bg-[#E5C886] text-sm font-bold whitespace-nowrap transition-colors shadow-lg"
              >
                <HeartHandshake size={17} />
                <span>{t('home.ctaPrayer')}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl bg-white text-[#102A43] hover:bg-slate-100 text-sm font-semibold whitespace-nowrap transition-colors shadow-md"
              >
                <span>{t('home.ctaExplore')}</span>
                <ArrowRight size={16} className="text-[#087F5B]" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] rounded-xl border border-white/40 bg-white/10 backdrop-blur-xs text-white hover:bg-white/20 text-sm font-semibold whitespace-nowrap transition-colors"
              >
                <PhoneCall size={15} className="text-[#D6A84F]" />
                <span>{t('home.ctaContact')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Three Spiritual Callings Triad Strip */}
        <div className="relative z-10 bg-white text-[#102A43] border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-0 md:divide-x divide-slate-200">
              <div className="md:pr-8 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#087F5B]" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-bold text-[#102A43]">
                    {t('home.triadRevivalTitle')}
                  </h2>
                </div>
                <p className="text-sm text-[#334E68] leading-relaxed">
                  {t('home.triadRevivalDesc')}
                </p>
              </div>
              <div className="md:px-8 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#13B981]" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-bold text-[#102A43]">
                    {t('home.triadHealingTitle')}
                  </h2>
                </div>
                <p className="text-sm text-[#334E68] leading-relaxed">
                  {t('home.triadHealingDesc')}
                </p>
              </div>
              <div className="md:pl-8 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#0756B8]" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-bold text-[#102A43]">
                    {t('home.triadDeliveranceTitle')}
                  </h2>
                </div>
                <p className="text-sm text-[#334E68] leading-relaxed">
                  {t('home.triadDeliveranceDesc')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* LATEST ANNOUNCEMENTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#087F5B] mb-1.5">
              {t('home.announcementsEyebrow')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#102A43]">
              {t('home.announcementsTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0756B8] hover:text-[#102A43] transition-colors min-h-[40px]"
          >
            <span>{t('common.viewAll')}</span>
            <ArrowRight size={15} />
          </button>
        </div>

        {activeAnnouncements.length === 0 ? (
          <div className="sacred-surface rounded-2xl p-8 text-center text-sm text-[#486581]">
            {t('home.noAnnouncements')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {activeAnnouncements.map((ann) => (
              <article
                key={ann.id}
                className="sacred-surface rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-[#0756B8]/40 transition-all hover:shadow-md"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0756B8]">
                    <Megaphone size={14} className="text-[#087F5B]" />
                    <span>
                      {ann.priority === 'important'
                        ? t('home.importantNotice')
                        : t('home.announcementsEyebrow')}
                    </span>
                    {ann.publishedDate && (
                      <span className="text-[#486581] font-normal">
                        · {ann.publishedDate}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#102A43] leading-snug">
                    {getLocalizedField(lang, ann.titlePt, ann.titleEn)}
                  </h3>
                  <p className="text-sm text-[#334E68] leading-relaxed">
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
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0756B8] mb-1.5">
              {t('about.eyebrow')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#102A43]">
              {t('about.title')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#087F5B] hover:text-[#102A43] transition-colors min-h-[40px]"
          >
            <span>{t('common.learnMore')}</span>
            <ArrowRight size={15} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="sacred-surface rounded-3xl p-7 sm:p-8 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#E6F5F0] text-[#087F5B] flex items-center justify-center">
              <Compass size={22} />
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
              {t('about.missionTitle')}
            </h3>
            <p className="text-sm sm:text-base text-[#334E68] leading-relaxed whitespace-pre-line">
              {mission}
            </p>
          </div>

          <div className="sacred-surface rounded-3xl p-7 sm:p-8 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#EBF3FD] text-[#0756B8] flex items-center justify-center">
              <Eye size={22} />
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
              {t('about.visionTitle')}
            </h3>
            <p className="text-sm sm:text-base text-[#334E68] leading-relaxed whitespace-pre-line">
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
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            <div className="lg:col-span-5 bg-slate-100 p-3 sm:p-4 lg:p-6 flex items-center justify-center">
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
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#087F5B]">
                {t('home.leadershipEyebrow')}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#102A43] leading-tight">
                {leadershipTitle}
              </h2>
              <p className="text-base text-[#334E68] leading-relaxed whitespace-pre-line">
                {leadershipMessage}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#0756B8] hover:text-[#102A43] transition-colors min-h-[40px]"
                >
                  <span>{t('home.leadershipReadAbout')}</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED MINISTRY ACTIVITIES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0756B8] mb-1.5">
              {t('home.featuredMinistriesEyebrow')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#102A43]">
              {t('home.featuredMinistriesTitle')}
            </h2>
            <p className="text-sm sm:text-base text-[#334E68] mt-2">
              {t('home.featuredMinistriesSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ministries')}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#102A43] hover:border-[#087F5B] hover:text-[#087F5B] transition-colors shrink-0"
          >
            <span>{t('home.viewAllMinistries')}</span>
            <ArrowRight size={15} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredMinistries.map((m) => (
            <div
              key={m.id}
              onClick={() => onNavigate('ministries')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onNavigate('ministries')}
              className="group sacred-surface rounded-2xl overflow-hidden cursor-pointer hover:border-[#087F5B]/50 hover:shadow-md transition-all flex flex-col"
            >
              <div className="bg-slate-100 border-b border-slate-200 overflow-hidden">
                <SmartImage
                  src={m.imageUrl}
                  fallbackSrc={getDefaultMinistryImage(m.slug)}
                  alt={getLocalizedField(lang, m.namePt, m.nameEn)}
                  imgClassName="max-h-[340px] group-hover:scale-[1.02] transition-transform duration-500"
                />
              </div>
              <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#102A43]">
                    {getLocalizedField(lang, m.namePt, m.nameEn)}
                  </h3>
                  <p className="text-sm text-[#334E68] mt-1.5 line-clamp-3">
                    {getLocalizedField(lang, m.descriptionPt, m.descriptionEn)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B] pt-2">
                  {t('common.learnMore')} <ArrowRight size={13} />
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SERVICES, EVENTS & FEATURED SERMONS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 sacred-surface rounded-3xl p-7 sm:p-9 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#087F5B]">
                  {t('home.upcomingEyebrow')}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43] mt-1">
                  {t('home.upcomingTitle')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('services')}
                className="text-sm font-semibold text-[#0756B8] hover:text-[#102A43] min-h-[40px]"
              >
                {t('common.viewAll')}
              </button>
            </div>

            <div className="divide-y divide-slate-200">
              {publishedSchedules.slice(0, 3).map((item) => (
                <div key={item.id} className="py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-semibold text-[#102A43] text-base">
                      {getLocalizedField(lang, item.titlePt, item.titleEn)}
                    </h3>
                    <p className="text-xs text-[#486581]">
                      {getLocalizedField(lang, item.dayPt, item.dayEn)} · {item.timeLabel}
                    </p>
                  </div>
                  <Calendar size={18} className="text-[#087F5B] shrink-0 mt-1" />
                </div>
              ))}
              {nextEvents.slice(0, 1).map((ev) => (
                <div key={ev.id} className="pt-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#0756B8]">
                      {t('nav.events')}
                    </p>
                    <h3 className="font-semibold text-[#102A43] text-base">
                      {getLocalizedField(lang, ev.titlePt, ev.titleEn)}
                    </h3>
                    <p className="text-xs text-[#486581]">
                      {ev.dateLabel} · {getLocalizedField(lang, ev.locationPt, ev.locationEn)}
                    </p>
                  </div>
                  <Flame size={18} className="text-[#D6A84F] shrink-0 mt-1" />
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 sacred-surface rounded-3xl p-7 sm:p-9 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0756B8]">
                  {t('sermons.eyebrow')}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43] mt-1">
                  {t('home.featuredSermonsTitle')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('sermons')}
                className="text-sm font-semibold text-[#087F5B] hover:text-[#102A43] min-h-[40px]"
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
                  className="p-5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-[#0756B8]/40 transition-colors cursor-pointer space-y-2"
                >
                  <div className="flex items-center gap-2 text-xs text-[#087F5B] font-semibold">
                    <BookOpen size={14} />
                    <span>{sermon.scriptureRef}</span>
                    {sermon.date && <span className="text-[#486581] font-normal">· {sermon.date}</span>}
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#102A43]">
                    {getLocalizedField(lang, sermon.titlePt, sermon.titleEn)}
                  </h3>
                  <p className="text-sm text-[#334E68] line-clamp-2">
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
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#087F5B] mb-1.5">
              {t('testimonies.eyebrow')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#102A43]">
              {t('testimonies.title')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('testimonies')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0756B8] hover:text-[#102A43] transition-colors min-h-[40px]"
          >
            <span>{t('common.viewAll')}</span>
            <ArrowRight size={15} />
          </button>
        </div>

        {homeTestimonies.length === 0 ? (
          <div className="sacred-surface rounded-3xl p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E6F5F0] text-[#087F5B] flex items-center justify-center shrink-0">
                <Quote size={22} />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-2xl font-bold text-[#102A43]">
                  {t('testimonies.formTitle')}
                </h3>
                <p className="text-sm text-[#334E68] max-w-2xl">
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
                  <Quote size={22} className="text-[#D6A84F]" />
                  <h3 className="font-display text-2xl font-bold text-[#102A43]">
                    {getLocalizedField(lang, item.titlePt, item.titleEn)}
                  </h3>
                  <p className="text-sm sm:text-base text-[#334E68] leading-relaxed line-clamp-4 whitespace-pre-line">
                    {getLocalizedField(lang, item.storyPt, item.storyEn)}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-[#486581]">
                  <span className="font-semibold text-[#102A43]">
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
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#087F5B] via-[#07688D] to-[#0756B8] text-white p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8 border border-[#D6A84F]/45 shadow-xl">
          <div className="space-y-3 max-w-2xl relative z-10">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D6A84F]">
              {slogan}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight">
              {t('home.prayerBannerTitle')}
            </h2>
            <p className="text-sm sm:text-base text-slate-100 leading-relaxed">
              {t('home.prayerBannerSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('prayer')}
            className="relative z-10 inline-flex items-center justify-center gap-2.5 px-7 py-4 min-h-[48px] rounded-xl bg-white text-[#102A43] hover:bg-slate-100 text-sm sm:text-base font-bold transition-colors shrink-0 shadow-lg"
          >
            <HeartHandshake size={18} className="text-[#087F5B]" />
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
