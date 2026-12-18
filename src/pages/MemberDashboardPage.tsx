import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Image as ImageIcon,
  Landmark,
  LogOut,
  MessageSquareQuote,
  PlayCircle,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useChurchStore } from '../store';
import { signInAdminWithGoogle, signOutAdmin } from '../lib/firebase';
import { getLocalizedField } from '../lib/autoTranslate';
import { MediaAsset, PublicSection } from '../types';
import { SmartImage } from '../components/SmartImage';
import { MinistryLogo } from '../components/MinistryLogo';
import { ImagePreviewModal, PreviewImagePayload } from '../components/ImagePreviewModal';
import { cn } from '../lib/utils';

type MemberTab = 'overview' | 'prayers' | 'testimonies' | 'community' | 'resources';

interface MemberDashboardPageProps {
  onNavigate: (section: PublicSection) => void;
}

export const MemberDashboardPage: React.FC<MemberDashboardPageProps> = ({ onNavigate }) => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';

  const {
    authReady,
    currentUser,
    isAdmin,
    hasFinanceAccess,
    siteContent,
    myPrayerRequests,
    myTestimonies,
    announcements,
    events,
    schedules,
    mediaAssets,
    books,
    sermons,
    publicFinanceSummary,
    submitPrayerRequest,
    submitTestimony,
    syncOwnMemberProfile,
  } = useChurchStore();

  const syncedUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (authReady && currentUser?.uid && syncedUidRef.current !== currentUser.uid) {
      syncedUidRef.current = currentUser.uid;
      void syncOwnMemberProfile(currentUser);
    }
  }, [authReady, currentUser, syncOwnMemberProfile]);

  const [activeTab, setActiveTab] = useState<MemberTab>('overview');
  const [previewImage, setPreviewImage] = useState<PreviewImagePayload | null>(null);

  // Quick inline prayer submission inside Member Area
  const [prayerName, setPrayerName] = useState('');
  const [prayerPhone, setPrayerPhone] = useState('');
  const [prayerText, setPrayerText] = useState('');
  const [prayerConsent, setPrayerConsent] = useState(true);
  const [submittingPrayer, setSubmittingPrayer] = useState(false);
  const prayerLockRef = useRef(false);

  // Quick inline testimony submission inside Member Area
  const [testimonyLocation, setTestimonyLocation] = useState('');
  const [testimonyTitle, setTestimonyTitle] = useState('');
  const [testimonyStory, setTestimonyStory] = useState('');
  const [submittingTestimony, setSubmittingTestimony] = useState(false);
  const testimonyLockRef = useRef(false);

  const publishedGallery = useMemo(
    () =>
      mediaAssets.filter(
        (asset) => asset.status === 'published' || asset.isPublished
      ),
    [mediaAssets]
  );

  const pastoralRepliesCount = useMemo(
    () => myPrayerRequests.filter((req) => Boolean(req.adminResponse?.trim())).length,
    [myPrayerRequests]
  );

  const openMediaPreview = (
    asset: MediaAsset,
    resolvedUrl?: string,
    width?: number,
    height?: number
  ) => {
    setPreviewImage({
      url: resolvedUrl || asset.url,
      title: getLocalizedField(lang, asset.titlePt, asset.titleEn),
      description: getLocalizedField(lang, asset.descriptionPt, asset.descriptionEn),
      fileName: asset.fileName,
      contentType: asset.contentType,
      fileSizeBytes: asset.fileSizeBytes,
      width: width || asset.width,
      height: height || asset.height,
      sectionLabel: t('member.galleryBadge'),
    });
  };

  if (!authReady) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center text-sm text-[#486581]">
        {t('common.loading')}
      </div>
    );
  }

  if (!currentUser) {
    const quickResources: {
      id: PublicSection;
      title: string;
      desc: string;
      icon: React.ReactNode;
    }[] = [
      {
        id: 'sermons',
        title: t('nav.sermons'),
        desc: t('member.quickSermonsDesc'),
        icon: <PlayCircle size={20} className="text-[#087F5B]" />,
      },
      {
        id: 'library',
        title: t('nav.library'),
        desc: t('member.quickLibraryDesc'),
        icon: <BookOpen size={20} className="text-[#0756B8]" />,
      },
      {
        id: 'services',
        title: t('nav.services'),
        desc: t('member.quickServicesDesc'),
        icon: <Clock size={20} className="text-[#93691C]" />,
      },
      {
        id: 'prayer',
        title: t('nav.prayer'),
        desc: t('member.quickPrayerDesc'),
        icon: <HeartHandshake size={20} className="text-[#087F5B]" />,
      },
    ];

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
        <div className="sacred-surface rounded-3xl p-6 sm:p-10 max-w-2xl mx-auto text-center space-y-6 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#087F5B] via-[#13B981] to-[#0756B8]" />
          <div
            className="pointer-events-none select-none absolute -right-10 -bottom-10 flex items-center justify-center"
            aria-hidden="true"
          >
            <MinistryLogo
              logoImageUrl={siteContent.logoImageUrl}
              variant="watermark"
              tone="light-bg"
              className="w-52 h-52 opacity-[0.045]"
            />
          </div>
          <div className="relative z-10 w-16 h-16 rounded-2xl bg-[#E6F5F0] text-[#087F5B] flex items-center justify-center mx-auto">
            <UserCheck size={30} />
          </div>
          <div className="relative z-10 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#087F5B]">
              {t('member.eyebrow')}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#102A43]">
              {t('member.signInTitle')}
            </h1>
            <p className="text-sm sm:text-base text-[#334E68] leading-relaxed">
              {t('member.signInDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signInAdminWithGoogle()}
            className="relative z-10 w-full sm:w-auto px-8 min-h-[48px] py-3 rounded-xl brand-gradient-primary text-white font-semibold text-sm transition-all shadow-sm"
          >
            {t('member.signInBtn')}
          </button>
        </div>

        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#102A43] text-center">
            {t('member.publicQuickAccess')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {quickResources.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="sacred-surface rounded-2xl p-5 text-left hover:border-[#0756B8]/40 transition-colors space-y-2.5 min-h-[120px]"
              >
                <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center">
                  {item.icon}
                </div>
                <h3 className="font-display text-lg font-bold text-[#102A43]">{item.title}</h3>
                <p className="text-xs text-[#486581] leading-relaxed">{item.desc}</p>
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  const displayName =
    currentUser.displayName?.trim() || currentUser.email?.split('@')[0] || t('member.memberBadge');
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const memberTabs: { id: MemberTab; label: string; badge?: number; icon: React.ReactNode }[] = [
    { id: 'overview', label: t('member.tabOverview'), icon: <Sparkles size={15} /> },
    {
      id: 'prayers',
      label: t('member.tabPrayers'),
      badge: myPrayerRequests.length,
      icon: <HeartHandshake size={15} />,
    },
    {
      id: 'testimonies',
      label: t('member.tabTestimonies'),
      badge: myTestimonies.length,
      icon: <MessageSquareQuote size={15} />,
    },
    {
      id: 'community',
      label: t('member.tabCommunity'),
      badge: announcements.length + events.length,
      icon: <Bell size={15} />,
    },
    { id: 'resources', label: t('member.tabResources'), icon: <BookOpen size={15} /> },
  ];

  const handleMemberPrayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (prayerLockRef.current) return;
    const effectiveName = (prayerName.trim() || displayName).trim();
    if (effectiveName.length < 2) {
      toast.error(t('prayer.validationName'));
      return;
    }
    if (prayerText.trim().length < 5) {
      toast.error(t('prayer.validationRequest'));
      return;
    }
    if (!prayerConsent) {
      toast.error(t('prayer.validationConsent'));
      return;
    }

    prayerLockRef.current = true;
    setSubmittingPrayer(true);
    try {
      await submitPrayerRequest({
        fullName: effectiveName,
        phone: prayerPhone,
        requestText: prayerText,
        consentAccepted: true,
      });
      setPrayerText('');
      toast.success(t('prayer.successTitle'));
    } catch {
      toast.error(t('prayer.submitErrorRetry'));
    } finally {
      prayerLockRef.current = false;
      setSubmittingPrayer(false);
    }
  };

  const handleMemberTestimonySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (testimonyLockRef.current) return;
    if (testimonyTitle.trim().length < 2) {
      toast.error(t('testimonies.validationTitle'));
      return;
    }
    if (testimonyStory.trim().length < 10) {
      toast.error(t('testimonies.validationStory'));
      return;
    }

    testimonyLockRef.current = true;
    setSubmittingTestimony(true);
    try {
      await submitTestimony({
        authorName: displayName,
        location: testimonyLocation,
        titlePt: testimonyTitle,
        storyPt: testimonyStory,
      });
      setTestimonyTitle('');
      setTestimonyStory('');
      toast.success(t('testimonies.successTitle'));
    } catch {
      toast.error(t('prayer.submitErrorRetry'));
    } finally {
      testimonyLockRef.current = false;
      setSubmittingTestimony(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 text-base sm:text-sm text-[#102A43] focus:outline-none focus:bg-white focus:border-[#0756B8]';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Member Profile Header */}
      <header className="sacred-surface rounded-3xl p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#087F5B] via-[#13B981] to-[#0756B8]" />
        <div
          className="pointer-events-none select-none absolute -right-8 -bottom-10 flex items-center justify-center"
          aria-hidden="true"
        >
          <MinistryLogo
            logoImageUrl={siteContent.logoImageUrl}
            variant="watermark"
            tone="light-bg"
            className="w-48 h-48 opacity-[0.04]"
          />
        </div>

        <div className="relative z-10 flex items-center gap-4 min-w-0">
          {currentUser.photoURL ? (
            <img
              src={currentUser.photoURL}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-[#D6A84F] shrink-0"
            />
          ) : (
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl brand-gradient-primary text-white font-display text-xl font-bold flex items-center justify-center shrink-0">
              {initials || 'MR'}
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-lg bg-[#EBF3FD] text-[#0756B8] text-[11px] font-bold uppercase tracking-wider">
                {isAdmin || hasFinanceAccess
                  ? t('member.adminRoleBadge')
                  : t('member.memberBadge')}
              </span>
              <span className="text-xs text-[#087F5B] font-semibold">
                {t('member.liveSyncLabel')}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43] truncate">
              {t('member.welcomeHeading', { name: displayName })}
            </h1>
            <p className="text-xs sm:text-sm text-[#486581] truncate">
              {currentUser.email}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {(isAdmin || hasFinanceAccess) && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl brand-gradient-primary text-white text-xs sm:text-sm font-semibold transition-all shadow-sm"
            >
              <ShieldCheck size={16} />
              <span>{t('nav.admin')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOutAdmin()}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-[#102A43] hover:bg-slate-50 transition-colors"
          >
            <LogOut size={16} />
            <span>{t('admin.signOutBtn')}</span>
          </button>
        </div>
      </header>

      {/* Scrollable Tabs Strip */}
      <div className="flex overflow-x-auto sm:flex-wrap gap-2 pb-1">
        {memberTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'inline-flex items-center gap-2 px-4 min-h-[44px] shrink-0 rounded-xl text-sm font-semibold transition-all',
              activeTab === tab.id
                ? 'brand-gradient-primary text-white shadow-sm'
                : 'bg-white border border-slate-200 text-[#334E68] hover:border-[#0756B8]/40 hover:text-[#102A43]'
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {typeof tab.badge === 'number' && tab.badge > 0 && (
              <span
                className={cn(
                  'px-1.5 py-0.5 rounded-md text-[11px] font-bold font-mono-tabular',
                  activeTab === tab.id
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-[#102A43]'
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: t('member.kpiMyPrayers'),
                value: myPrayerRequests.length,
                accent: 'border-t-[#087F5B]',
                onClick: () => setActiveTab('prayers'),
              },
              {
                label: t('member.kpiPastoralReplies'),
                value: pastoralRepliesCount,
                accent: 'border-t-[#D6A84F]',
                onClick: () => setActiveTab('prayers'),
              },
              {
                label: t('member.kpiMyTestimonies'),
                value: myTestimonies.length,
                accent: 'border-t-[#0756B8]',
                onClick: () => setActiveTab('testimonies'),
              },
              {
                label: t('member.kpiEventsNotices'),
                value: announcements.length + events.length,
                accent: 'border-t-[#13B981]',
                onClick: () => setActiveTab('community'),
              },
            ].map((stat) => (
              <button
                key={stat.label}
                type="button"
                onClick={stat.onClick}
                className={cn(
                  'sacred-surface rounded-2xl p-5 text-left hover:border-[#0756B8]/40 transition-colors space-y-1.5 border-t-4',
                  stat.accent
                )}
              >
                <p className="text-xs font-bold uppercase tracking-wider text-[#486581]">
                  {stat.label}
                </p>
                <p className="font-mono-tabular text-3xl font-bold text-[#102A43]">
                  {stat.value}
                </p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Latest Pastoral Responses */}
            <section className="sacred-surface rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-bold text-[#102A43]">
                  {t('member.recentPrayersTitle')}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('prayers')}
                  className="text-xs font-bold text-[#0756B8] hover:underline min-h-[44px] px-2"
                >
                  {t('member.viewAll')}
                </button>
              </div>
              {myPrayerRequests.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 text-sm text-[#486581] space-y-3">
                  <p>{t('member.emptyPrayers')}</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('prayers')}
                    className="px-4 min-h-[44px] rounded-xl brand-gradient-primary text-white text-xs font-semibold shadow-sm"
                  >
                    {t('member.submitPrayerBtn')}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {myPrayerRequests.slice(0, 3).map((req) => (
                    <div
                      key={req.id}
                      className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#087F5B] uppercase tracking-wider">
                          {req.status === 'pending'
                            ? t('admin.statusPending')
                            : req.status === 'prayed'
                              ? t('admin.statusPrayed')
                              : t('admin.statusArchived')}
                        </span>
                        <span className="font-mono-tabular text-[#627D98]">
                          {req.createdAt?.slice(0, 10)}
                        </span>
                      </div>
                      <p className="text-sm text-[#102A43] line-clamp-2">{req.requestText}</p>
                      {req.adminResponse && (
                        <div className="rounded-xl bg-[#FBF6EA] border border-[#D6A84F]/40 px-3 py-2 text-xs text-[#102A43]">
                          <span className="font-bold text-[#93691C]">
                            {t('member.pastoralReplyBadge')}:{' '}
                          </span>
                          <span>{req.adminResponse}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Live Announcements */}
            <section className="sacred-surface rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-bold text-[#102A43]">
                  {t('member.liveNoticesTitle')}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('community')}
                  className="text-xs font-bold text-[#0756B8] hover:underline min-h-[44px] px-2"
                >
                  {t('member.viewAll')}
                </button>
              </div>
              {announcements.length === 0 ? (
                <p className="text-sm text-[#486581]">{t('member.noAnnouncements')}</p>
              ) : (
                <div className="space-y-3">
                  {announcements.slice(0, 3).map((ann) => (
                    <div
                      key={ann.id}
                      className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-sm text-[#102A43]">
                          {getLocalizedField(lang, ann.titlePt, ann.titleEn)}
                        </h3>
                        {ann.priority === 'important' && (
                          <span className="px-2 py-0.5 rounded bg-[#0756B8] text-white text-[10px] font-bold uppercase">
                            {t('home.importantNotice')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-[#334E68] leading-relaxed">
                        {getLocalizedField(lang, ann.contentPt, ann.contentEn)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB: MY PRAYER REQUESTS & PASTORAL REPLIES */}
      {activeTab === 'prayers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
              {t('member.tabPrayers')}
            </h2>
            {myPrayerRequests.length === 0 ? (
              <div className="sacred-surface rounded-3xl p-8 text-center text-sm text-[#486581]">
                {t('member.emptyPrayers')}
              </div>
            ) : (
              myPrayerRequests.map((req) => (
                <article key={req.id} className="sacred-surface rounded-3xl p-5 sm:p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E6F5F0] text-xs font-bold uppercase tracking-wider text-[#087F5B]">
                      <CheckCircle2 size={13} />
                      {req.status === 'pending'
                        ? t('admin.statusPending')
                        : req.status === 'prayed'
                          ? t('admin.statusPrayed')
                          : t('admin.statusArchived')}
                    </span>
                    <span className="text-xs font-mono-tabular text-[#627D98]">
                      {req.createdAt?.slice(0, 10)}
                    </span>
                  </div>

                  <p className="text-sm sm:text-base text-[#102A43] leading-relaxed whitespace-pre-line">
                    {req.requestText}
                  </p>

                  {req.adminResponse && (
                    <div className="rounded-2xl bg-[#FBF6EA] border border-[#D6A84F]/40 p-4 space-y-1.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#93691C]">
                        {t('member.pastoralReplyBadge')}
                        {req.respondedAt ? ` · ${req.respondedAt.slice(0, 10)}` : ''}
                      </p>
                      <p className="text-sm text-[#102A43] leading-relaxed whitespace-pre-line">
                        {req.adminResponse}
                      </p>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>

          <form
            onSubmit={handleMemberPrayerSubmit}
            className="lg:col-span-5 sacred-surface rounded-3xl p-6 space-y-4 border-t-4 border-t-[#087F5B]"
          >
            <h3 className="font-display text-2xl font-bold text-[#102A43]">
              {t('member.submitPrayerBtn')}
            </h3>
            <p className="text-xs text-[#486581] leading-relaxed">
              {t('member.prayerLinkedNote')}
            </p>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334E68] mb-1">
                {t('prayer.fullName')}
              </label>
              <input
                type="text"
                maxLength={160}
                value={prayerName || displayName}
                onChange={(e) => setPrayerName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334E68] mb-1">
                {t('prayer.phone')}
              </label>
              <input
                type="tel"
                maxLength={60}
                value={prayerPhone}
                onChange={(e) => setPrayerPhone(e.target.value)}
                placeholder={t('prayer.phonePlaceholder')}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334E68] mb-1">
                {t('prayer.requestText')} *
              </label>
              <textarea
                required
                rows={4}
                maxLength={3000}
                value={prayerText}
                onChange={(e) => setPrayerText(e.target.value)}
                placeholder={t('prayer.requestPlaceholder')}
                className={inputClass}
              />
            </div>
            <label className="flex items-start gap-2.5 text-xs text-[#334E68] cursor-pointer">
              <input
                type="checkbox"
                checked={prayerConsent}
                onChange={(e) => setPrayerConsent(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#087F5B] shrink-0"
              />
              <span>{t('prayer.consentLabel')}</span>
            </label>
            <button
              type="submit"
              disabled={submittingPrayer}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl brand-gradient-primary text-white text-sm font-semibold disabled:opacity-60 shadow-sm"
            >
              <Send size={15} />
              <span>{submittingPrayer ? t('prayer.submitting') : t('prayer.submit')}</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB: MY TESTIMONIES */}
      {activeTab === 'testimonies' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
              {t('member.tabTestimonies')}
            </h2>
            {myTestimonies.length === 0 ? (
              <div className="sacred-surface rounded-3xl p-8 text-center text-sm text-[#486581]">
                {t('member.emptyTestimonies')}
              </div>
            ) : (
              myTestimonies.map((item) => (
                <article key={item.id} className="sacred-surface rounded-3xl p-5 sm:p-6 space-y-3 border-t-2 border-t-[#0756B8]/70">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-[#102A43]">
                      {getLocalizedField(lang, item.titlePt, item.titleEn)}
                    </h3>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#087F5B]">
                      {item.status === 'pending'
                        ? t('admin.statusPending')
                        : item.status === 'approved'
                          ? t('admin.statusApproved')
                          : t('admin.statusRejected')}
                    </span>
                  </div>
                  <p className="text-sm text-[#334E68] leading-relaxed whitespace-pre-line">
                    {getLocalizedField(lang, item.storyPt, item.storyEn)}
                  </p>
                  <p className="text-xs text-[#627D98] font-mono-tabular">
                    {item.authorName}
                    {item.location ? ` · ${item.location}` : ''}
                    {item.createdAt ? ` · ${item.createdAt.slice(0, 10)}` : ''}
                  </p>
                </article>
              ))
            )}
          </div>

          <form
            onSubmit={handleMemberTestimonySubmit}
            className="lg:col-span-5 sacred-surface rounded-3xl p-6 space-y-4 border-t-4 border-t-[#0756B8]"
          >
            <h3 className="font-display text-2xl font-bold text-[#102A43]">
              {t('testimonies.formTitle')}
            </h3>
            <p className="text-xs text-[#486581]">{t('testimonies.formSubtitle')}</p>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334E68] mb-1">
                {t('testimonies.location')}
              </label>
              <input
                type="text"
                maxLength={160}
                value={testimonyLocation}
                onChange={(e) => setTestimonyLocation(e.target.value)}
                placeholder={t('testimonies.locationPlaceholder')}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334E68] mb-1">
                {t('testimonies.titleLabel')} *
              </label>
              <input
                type="text"
                required
                maxLength={200}
                value={testimonyTitle}
                onChange={(e) => setTestimonyTitle(e.target.value)}
                placeholder={t('testimonies.titlePlaceholder')}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334E68] mb-1">
                {t('testimonies.storyLabel')} *
              </label>
              <textarea
                required
                rows={4}
                maxLength={3500}
                value={testimonyStory}
                onChange={(e) => setTestimonyStory(e.target.value)}
                placeholder={t('testimonies.storyPlaceholder')}
                className={inputClass}
              />
            </div>
            <button
              type="submit"
              disabled={submittingTestimony}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl brand-gradient-primary text-white text-sm font-semibold disabled:opacity-60 shadow-sm"
            >
              {submittingTestimony ? t('testimonies.submitting') : t('testimonies.submit')}
            </button>
          </form>
        </div>
      )}

      {/* TAB: COMMUNITY (ANNOUNCEMENTS, EVENTS, SCHEDULES) */}
      {activeTab === 'community' && (
        <div className="space-y-8">
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-[#102A43]">
                {t('member.liveNoticesTitle')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('events')}
                className="text-xs font-bold text-[#0756B8] hover:underline min-h-[44px] px-2"
              >
                {t('nav.events')}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="sacred-surface rounded-2xl p-5 space-y-2 border-t-4 border-t-[#0756B8]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-[#102A43]">
                      {getLocalizedField(lang, ann.titlePt, ann.titleEn)}
                    </h3>
                    {ann.priority === 'important' && (
                      <span className="px-2 py-0.5 rounded bg-[#0756B8] text-white text-[10px] font-bold uppercase">
                        {t('home.importantNotice')}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#334E68] leading-relaxed whitespace-pre-line">
                    {getLocalizedField(lang, ann.contentPt, ann.contentEn)}
                  </p>
                  <p className="text-xs font-mono-tabular text-[#627D98]">{ann.publishedDate}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#102A43]">
              {t('nav.events')} & {t('nav.services')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="sacred-surface rounded-3xl overflow-hidden flex flex-col"
                >
                  {ev.imageUrl && (
                    <div className="bg-slate-50 border-b border-slate-200">
                      <SmartImage
                        src={ev.imageUrl}
                        alt={getLocalizedField(lang, ev.titlePt, ev.titleEn)}
                        mode="contain"
                        imgClassName="max-h-64 w-full"
                        onOpenFull={(info) =>
                          setPreviewImage({
                            url: info.resolvedUrl,
                            title: getLocalizedField(lang, ev.titlePt, ev.titleEn),
                            description: getLocalizedField(
                              lang,
                              ev.descriptionPt,
                              ev.descriptionEn
                            ),
                            width: info.width,
                            height: info.height,
                            sectionLabel: t('nav.events'),
                          })
                        }
                      />
                    </div>
                  )}
                  <div className="p-5 space-y-2 flex-1">
                    <p className="text-xs font-bold text-[#087F5B] flex items-center gap-1.5">
                      <Calendar size={13} />
                      <span>
                        {ev.dateLabel}
                        {ev.timeLabel ? ` · ${ev.timeLabel}` : ''}
                      </span>
                    </p>
                    <h3 className="font-display text-xl font-bold text-[#102A43]">
                      {getLocalizedField(lang, ev.titlePt, ev.titleEn)}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#334E68] leading-relaxed">
                      {getLocalizedField(lang, ev.descriptionPt, ev.descriptionEn)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              {schedules.map((sch) => (
                <div
                  key={sch.id}
                  className="sacred-surface rounded-2xl p-5 space-y-1.5 border-t-2 border-t-[#087F5B]/70"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-[#087F5B]">
                    {getLocalizedField(lang, sch.dayPt, sch.dayEn)} · {sch.timeLabel}
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#102A43]">
                    {getLocalizedField(lang, sch.titlePt, sch.titleEn)}
                  </h3>
                  <p className="text-xs text-[#486581]">
                    {getLocalizedField(lang, sch.locationPt, sch.locationEn)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB: SPIRITUAL RESOURCES & GALLERY */}
      {activeTab === 'resources' && (
        <div className="space-y-8">
          <div
            className={cn(
              'grid grid-cols-1 sm:grid-cols-2 gap-4',
              (publicFinanceSummary?.isPublished || hasFinanceAccess) && 'lg:grid-cols-3'
            )}
          >
            <button
              type="button"
              onClick={() => onNavigate('sermons')}
              className="sacred-surface rounded-2xl p-5 text-left hover:border-[#0756B8]/40 transition-colors space-y-2"
            >
              <PlayCircle size={22} className="text-[#087F5B]" />
              <h3 className="font-display text-xl font-bold text-[#102A43]">
                {t('nav.sermons')}
              </h3>
              <p className="text-xs text-[#486581]">
                {sermons.length} {t('member.sermonsAvailable')}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="sacred-surface rounded-2xl p-5 text-left hover:border-[#0756B8]/40 transition-colors space-y-2"
            >
              <BookOpen size={22} className="text-[#0756B8]" />
              <h3 className="font-display text-xl font-bold text-[#102A43]">
                {t('nav.library')}
              </h3>
              <p className="text-xs text-[#486581]">
                {books.length} {t('member.booksAvailable')}
              </p>
            </button>

            {(publicFinanceSummary?.isPublished || hasFinanceAccess) && (
              <button
                type="button"
                onClick={() => onNavigate('transparency')}
                className="sacred-surface rounded-2xl p-5 text-left hover:border-[#0756B8]/40 transition-colors space-y-2"
              >
                <Landmark size={22} className="text-[#087F5B]" />
                <h3 className="font-display text-xl font-bold text-[#102A43]">
                  {t('nav.transparency')}
                </h3>
                <p className="text-xs text-[#486581]">{t('member.transparencyDesc')}</p>
              </button>
            )}
          </div>

          {publishedGallery.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2.5">
                <ImageIcon size={20} className="text-[#0756B8]" />
                <h2 className="font-display text-2xl font-bold text-[#102A43]">
                  {t('member.galleryHeading')}
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {publishedGallery.map((asset) => (
                  <div
                    key={asset.id}
                    className="sacred-surface rounded-3xl overflow-hidden flex flex-col"
                  >
                    <div className="bg-slate-50 border-b border-slate-200">
                      <SmartImage
                        src={asset.url}
                        alt={getLocalizedField(lang, asset.titlePt, asset.titleEn)}
                        mode="contain"
                        imgClassName="max-h-72 w-full"
                        onOpenFull={(info) =>
                          openMediaPreview(asset, info.resolvedUrl, info.width, info.height)
                        }
                      />
                    </div>
                    <div className="p-4 space-y-1">
                      <h3 className="font-display text-lg font-bold text-[#102A43]">
                        {getLocalizedField(lang, asset.titlePt, asset.titleEn)}
                      </h3>
                      {(asset.descriptionPt || asset.descriptionEn) && (
                        <p className="text-xs text-[#486581] leading-relaxed">
                          {getLocalizedField(lang, asset.descriptionPt, asset.descriptionEn)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <ImagePreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
        showPublishCheck={false}
      />
    </div>
  );
};
