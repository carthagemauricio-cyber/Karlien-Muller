import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Flame,
  HeartHandshake,
  Megaphone,
  PhoneCall,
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
  const { siteContent, ministries, announcements, schedules, sermons, events } =
    useChurchStore();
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

  return (
    <div className="space-y-20 pb-20">
      {/* BESPOKE SANCTUARY HERO WITH OFFICIAL SEAL */}
      <section className="relative overflow-hidden bg-espresso-900 text-ivory-50 border-b border-champagne-500/40">
        <SmartImage
          src={heroImage}
          fallbackSrc={BUNDLED_IMAGES.hero}
          alt={heroTitle}
          mode="decorative-bg"
          className="absolute inset-0 w-full h-full opacity-25"
        />
        <div
          className="absolute inset-0 bg-gradient-to-br from-espresso-900/95 via-espresso-900/90 to-espresso-800/80"
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-center gap-3 text-champagne-300">
                <span className="h-px w-8 bg-champagne-400" aria-hidden="true" />
                <p className="text-xs sm:text-sm font-semibold tracking-[0.22em] uppercase">
                  {slogan}
                </p>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold text-ivory-50 leading-[1.06] tracking-tight text-balance">
                {heroTitle}
              </h1>

              <p className="text-base sm:text-lg text-ivory-100/90 leading-relaxed max-w-2xl">
                {heroSubtitle}
              </p>

              <p className="text-sm sm:text-base text-champagne-200/85 leading-relaxed max-w-2xl">
                {welcomeMessage}
              </p>

              {/* 3 Required CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('prayer')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[44px] rounded-xl bg-champagne-500 text-espresso-900 hover:bg-champagne-400 text-sm font-bold whitespace-nowrap transition-colors shadow-md"
                >
                  <HeartHandshake size={17} />
                  <span>{t('home.ctaPrayer')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[44px] rounded-xl bg-ivory-50 text-espresso-900 hover:bg-ivory-200 text-sm font-semibold whitespace-nowrap transition-colors"
                >
                  <span>{t('home.ctaExplore')}</span>
                  <ArrowRight size={16} />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[44px] rounded-xl border border-champagne-400/50 text-ivory-100 hover:bg-champagne-500/15 text-sm font-semibold whitespace-nowrap transition-colors"
                >
                  <PhoneCall size={15} className="text-champagne-300" />
                  <span>{t('home.ctaContact')}</span>
                </button>
              </div>
            </div>

            {/* Official Crest Showcase */}
            <div className="lg:col-span-5 flex flex-col items-center lg:items-end">
              <div className="p-3 sm:p-4 rounded-3xl bg-gradient-to-b from-champagne-400/25 to-champagne-600/15 border border-champagne-400/40 shadow-2xl">
                <MinistryLogo
                  logoImageUrl={siteContent.logoImageUrl}
                  variant="full-seal"
                />
                <p className="text-center text-xs tracking-[0.2em] uppercase text-champagne-200 font-semibold mt-3">
                  {welcomeTitle}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Three Spiritual Callings Triad Strip */}
        <div className="relative bg-ivory-50 text-espresso-900 border-t border-champagne-400/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-0 md:divide-x divide-ivory-200">
              <div className="md:pr-8 space-y-1.5">
                <h2 className="font-display text-2xl font-bold text-espresso-900">
                  {t('home.triadRevivalTitle')}
                </h2>
                <p className="text-sm text-espresso-600 leading-relaxed">
                  {t('home.triadRevivalDesc')}
                </p>
              </div>
              <div className="md:px-8 space-y-1.5">
                <h2 className="font-display text-2xl font-bold text-espresso-900">
                  {t('home.triadHealingTitle')}
                </h2>
                <p className="text-sm text-espresso-600 leading-relaxed">
                  {t('home.triadHealingDesc')}
                </p>
              </div>
              <div className="md:pl-8 space-y-1.5">
                <h2 className="font-display text-2xl font-bold text-espresso-900">
                  {t('home.triadDeliveranceTitle')}
                </h2>
                <p className="text-sm text-espresso-600 leading-relaxed">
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
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne-700 mb-1.5">
              {t('home.announcementsEyebrow')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-espresso-900">
              {t('home.announcementsTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-champagne-700 hover:text-espresso-900 transition-colors"
          >
            <span>{t('common.viewAll')}</span>
            <ArrowRight size={15} />
          </button>
        </div>

        {activeAnnouncements.length === 0 ? (
          <div className="sacred-surface rounded-2xl p-8 text-center text-sm text-espresso-600">
            {t('home.noAnnouncements')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {activeAnnouncements.map((ann) => (
              <article
                key={ann.id}
                className="sacred-surface rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-champagne-400 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-flame-600">
                    <Megaphone size={14} />
                    <span>
                      {ann.priority === 'important'
                        ? t('home.importantNotice')
                        : t('home.announcementsEyebrow')}
                    </span>
                    {ann.publishedDate && (
                      <span className="text-espresso-500 font-normal">
                        · {ann.publishedDate}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-xl font-bold text-espresso-900 leading-snug">
                    {getLocalizedField(lang, ann.titlePt, ann.titleEn)}
                  </h3>
                  <p className="text-sm text-espresso-700 leading-relaxed">
                    {getLocalizedField(lang, ann.contentPt, ann.contentEn)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <BurningTreeAccent />
      </div>

      {/* LEADERSHIP WELCOME MESSAGE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="sacred-surface rounded-3xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            <div className="lg:col-span-5 bg-ivory-100 p-3 sm:p-4 lg:p-6 flex items-center justify-center">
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
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne-700">
                {t('home.leadershipEyebrow')}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-espresso-900 leading-tight">
                {leadershipTitle}
              </h2>
              <p className="text-base text-espresso-700 leading-relaxed whitespace-pre-line">
                {leadershipMessage}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-espresso-900 hover:text-champagne-700 transition-colors"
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
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne-700 mb-1.5">
              {t('home.featuredMinistriesEyebrow')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-espresso-900">
              {t('home.featuredMinistriesTitle')}
            </h2>
            <p className="text-sm sm:text-base text-espresso-600 mt-2">
              {t('home.featuredMinistriesSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ministries')}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-ivory-300 bg-white text-sm font-semibold text-espresso-900 hover:border-champagne-500 transition-colors shrink-0"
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
              className="group sacred-surface rounded-2xl overflow-hidden cursor-pointer hover:border-champagne-400 transition-all flex flex-col"
            >
              <div className="bg-ivory-100 border-b border-ivory-200 overflow-hidden">
                <SmartImage
                  src={m.imageUrl}
                  fallbackSrc={getDefaultMinistryImage(m.slug)}
                  alt={getLocalizedField(lang, m.namePt, m.nameEn)}
                  imgClassName="max-h-[340px] group-hover:scale-[1.02] transition-transform duration-500"
                />
              </div>
              <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-xl font-bold text-espresso-900">
                    {getLocalizedField(lang, m.namePt, m.nameEn)}
                  </h3>
                  <p className="text-sm text-espresso-600 mt-1.5 line-clamp-3">
                    {getLocalizedField(lang, m.descriptionPt, m.descriptionEn)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-champagne-700 pt-2">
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
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne-700">
                  {t('home.upcomingEyebrow')}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900 mt-1">
                  {t('home.upcomingTitle')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('services')}
                className="text-sm font-semibold text-champagne-700 hover:text-espresso-900"
              >
                {t('common.viewAll')}
              </button>
            </div>

            <div className="divide-y divide-ivory-200">
              {publishedSchedules.slice(0, 3).map((item) => (
                <div key={item.id} className="py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-semibold text-espresso-900 text-base">
                      {getLocalizedField(lang, item.titlePt, item.titleEn)}
                    </h3>
                    <p className="text-xs text-espresso-600">
                      {getLocalizedField(lang, item.dayPt, item.dayEn)} · {item.timeLabel}
                    </p>
                  </div>
                  <Calendar size={18} className="text-champagne-600 shrink-0 mt-1" />
                </div>
              ))}
              {nextEvents.slice(0, 1).map((ev) => (
                <div key={ev.id} className="pt-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-flame-600">
                      {t('nav.events')}
                    </p>
                    <h3 className="font-semibold text-espresso-900 text-base">
                      {getLocalizedField(lang, ev.titlePt, ev.titleEn)}
                    </h3>
                    <p className="text-xs text-espresso-600">
                      {ev.dateLabel} · {getLocalizedField(lang, ev.locationPt, ev.locationEn)}
                    </p>
                  </div>
                  <Flame size={18} className="text-flame-500 shrink-0 mt-1" />
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 sacred-surface rounded-3xl p-7 sm:p-9 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne-700">
                  {t('sermons.eyebrow')}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900 mt-1">
                  {t('home.featuredSermonsTitle')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('sermons')}
                className="text-sm font-semibold text-champagne-700 hover:text-espresso-900"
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
                  className="p-5 rounded-2xl bg-ivory-50 border border-ivory-200 hover:border-champagne-400 transition-colors cursor-pointer space-y-2"
                >
                  <div className="flex items-center gap-2 text-xs text-champagne-700 font-semibold">
                    <BookOpen size={14} />
                    <span>{sermon.scriptureRef}</span>
                    {sermon.date && <span className="text-espresso-500 font-normal">· {sermon.date}</span>}
                  </div>
                  <h3 className="font-display text-xl font-bold text-espresso-900">
                    {getLocalizedField(lang, sermon.titlePt, sermon.titleEn)}
                  </h3>
                  <p className="text-sm text-espresso-600 line-clamp-2">
                    {getLocalizedField(lang, sermon.summaryPt, sermon.summaryEn)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* PRAYER CTA BAND */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-espresso-900 text-ivory-50 p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8 border border-champagne-500/35 shadow-xl">
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne-300">
              {slogan}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight">
              {t('home.prayerBannerTitle')}
            </h2>
            <p className="text-sm sm:text-base text-ivory-200/85 leading-relaxed">
              {t('home.prayerBannerSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('prayer')}
            className="inline-flex items-center justify-center gap-2.5 px-7 py-4 min-h-[48px] rounded-xl bg-champagne-500 text-espresso-900 hover:bg-champagne-400 text-sm sm:text-base font-bold transition-colors shrink-0 shadow-md"
          >
            <HeartHandshake size={18} />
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
