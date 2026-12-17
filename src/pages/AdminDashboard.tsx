import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BookMarked,
  BookOpen,
  Calendar,
  Check,
  Database,
  Eye,
  EyeOff,
  FileEdit,
  FileText,
  HeartHandshake,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageSquareQuote,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useChurchStore } from '../store';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  getStorageErrorCode,
  isPermissionDeniedError,
  mapAdminAuthErrorMessage,
  sendAdminPasswordReset,
  signOutAdmin,
  uploadPdfBookFile,
} from '../lib/firebase';
import {
  AdminRole,
  AdminSectionPermission,
  AdminStatus,
  ALL_ADMIN_SECTION_PERMISSIONS,
  Announcement,
  BookCategory,
  ChurchEvent,
  ChurchSchedule,
  DigitalBook,
  MemberProfile,
  Ministry,
  PrayerRequestStatus,
  PublicSection,
  Sermon,
  SiteContent,
  Testimony,
} from '../types';
import { ImageField } from '../components/ImageField';
import { AdminMediaManager } from '../components/AdminMediaManager';
import { AdminFinanceManager } from '../components/AdminFinanceManager';
import { SmartImage } from '../components/SmartImage';
import { ImagePreviewModal, PreviewImagePayload } from '../components/ImagePreviewModal';
import { AdminLoginPage } from './AdminLoginPage';
import {
  isFirestoreMediaUrl,
  isSafePdfUrl,
  isSafeUrl,
  OFFICIAL_LOGO_PATH,
} from '../lib/imageUtils';
import { getLocalizedField } from '../lib/autoTranslate';
import { cn } from '../lib/utils';

function slugifyMinistry(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || `ministry-${Date.now()}`;
}

function formatBookSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type AdminTab =
  | 'overview'
  | 'content'
  | 'media'
  | 'ministries'
  | 'schedules'
  | 'sermons'
  | 'library'
  | 'events'
  | 'prayers'
  | 'testimonies'
  | 'members'
  | 'finance'
  | 'admins';

interface AdminDashboardProps {
  onNavigate?: (section: PublicSection) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigate }) => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';
  const {
    siteContent,
    ministries,
    schedules,
    announcements,
    sermons,
    events,
    allTestimonies,
    prayerRequests,
    adminUsers,
    members,
    books,
    mediaAssets,
    hasFirestoreSeed,
    authReady,
    currentUser,
    isAdmin,
    isSuperAdmin,
    hasFinanceAccess,
    adminRole,
    hasSectionAccess,
    saveSiteContent,
    saveMinistry,
    deleteMinistry,
    saveSchedule,
    deleteSchedule,
    saveAnnouncement,
    deleteAnnouncement,
    saveSermon,
    deleteSermon,
    saveEvent,
    deleteEvent,
    saveBook,
    toggleBookPublished,
    deleteBook,
    uploadMediaAsset,
    updatePrayerRequestStatus,
    replyToPrayerRequest,
    deletePrayerRequest,
    updateTestimony,
    deleteTestimony,
    addAdminUser,
    createAdminAccountWithPassword,
    updateAdminPermissions,
    removeAdminUser,
    saveMemberProfile,
    deleteMemberProfile,
    initializeMinistryDefaults,
  } = useChurchStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [contentDraft, setContentDraft] = useState<SiteContent>(siteContent);
  const [saving, setSaving] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Ministry editing
  const [editingMinistry, setEditingMinistry] = useState<Ministry | null>(null);
  // Schedule editing
  const [editingSchedule, setEditingSchedule] = useState<ChurchSchedule | null>(null);
  // Sermon editing
  const [editingSermon, setEditingSermon] = useState<Sermon | null>(null);
  // Event editing
  const [editingEvent, setEditingEvent] = useState<ChurchEvent | null>(null);
  // Announcement editing
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  // Library book editing & upload state
  const [editingBook, setEditingBook] = useState<(Omit<DigitalBook, 'id'> & { id?: string }) | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState(0);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverProgress, setCoverProgress] = useState(0);
  const [previewImage, setPreviewImage] = useState<PreviewImagePayload | null>(null);
  // Testimony editing
  const [editingTestimony, setEditingTestimony] = useState<Testimony | null>(null);
  // Prayer filter & pastoral replies
  const [prayerFilter, setPrayerFilter] = useState<'all' | PrayerRequestStatus>('all');
  const [prayerReplyDrafts, setPrayerReplyDrafts] = useState<Record<string, string>>({});
  // Members management
  const [memberSearch, setMemberSearch] = useState('');
  const [memberStatusFilter, setMemberStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [editingMember, setEditingMember] = useState<MemberProfile | null>(null);
  // Add admin / editor / treasurer form
  const [adminCreationMode, setAdminCreationMode] = useState<'email_password' | 'existing_uid'>(
    'email_password'
  );
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminShowPassword, setNewAdminShowPassword] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>('editor');
  const [newAdminStatus, setNewAdminStatus] = useState<AdminStatus>('active');
  const [newAdminPermissions, setNewAdminPermissions] = useState<AdminSectionPermission[]>([
    'content',
    'media',
    'events',
  ]);
  const [newAdminFinanceAccess, setNewAdminFinanceAccess] = useState(false);
  const [expandedAdminPermissionsUid, setExpandedAdminPermissionsUid] = useState<string | null>(
    null
  );

  useEffect(() => {
    setContentDraft(siteContent);
  }, [siteContent]);

  const pendingPrayersCount = prayerRequests.filter((p) => p.status === 'pending').length;
  const pendingTestimoniesCount = allTestimonies.filter((item) => item.status === 'pending').length;

  const tabs = useMemo(() => {
    const list: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [];
    if (isAdmin) {
      list.push({
        id: 'overview',
        label: t('admin.tabOverview'),
        icon: <LayoutDashboard size={16} />,
      });
    }
    if (hasSectionAccess('content')) {
      list.push({ id: 'content', label: t('admin.tabContent'), icon: <FileEdit size={16} /> });
    }
    if (
      hasSectionAccess('media') ||
      hasSectionAccess('content') ||
      hasSectionAccess('ministries') ||
      hasSectionAccess('events') ||
      hasSectionAccess('library')
    ) {
      list.push({ id: 'media', label: t('admin.tabMedia'), icon: <ImageIcon size={16} /> });
    }
    if (hasSectionAccess('ministries')) {
      list.push({ id: 'ministries', label: t('admin.tabMinistries'), icon: <Users size={16} /> });
    }
    if (hasSectionAccess('schedules')) {
      list.push({ id: 'schedules', label: t('admin.tabSchedules'), icon: <Calendar size={16} /> });
    }
    if (hasSectionAccess('sermons')) {
      list.push({ id: 'sermons', label: t('admin.tabSermons'), icon: <BookOpen size={16} /> });
    }
    if (hasSectionAccess('library')) {
      list.push({ id: 'library', label: t('admin.tabLibrary'), icon: <BookMarked size={16} /> });
    }
    if (hasSectionAccess('events')) {
      list.push({ id: 'events', label: t('admin.tabEvents'), icon: <Megaphone size={16} /> });
    }
    if (hasSectionAccess('prayers')) {
      list.push({
        id: 'prayers',
        label: t('admin.tabPrayers'),
        icon: <HeartHandshake size={16} />,
        badge: pendingPrayersCount,
      });
    }
    if (hasSectionAccess('testimonies')) {
      list.push({
        id: 'testimonies',
        label: t('admin.tabTestimonies'),
        icon: <MessageSquareQuote size={16} />,
        badge: pendingTestimoniesCount,
      });
    }
    if (hasSectionAccess('members')) {
      list.push({
        id: 'members',
        label: t('admin.tabMembers'),
        icon: <UserCheck size={16} />,
        badge: members.length,
      });
    }
    if (hasFinanceAccess) {
      list.push({ id: 'finance', label: t('admin.tabFinance'), icon: <Wallet size={16} /> });
    }
    if (isSuperAdmin) {
      list.push({ id: 'admins', label: t('admin.tabAdmins'), icon: <ShieldCheck size={16} /> });
    }
    return list;
  }, [
    isAdmin,
    isSuperAdmin,
    hasFinanceAccess,
    hasSectionAccess,
    pendingPrayersCount,
    pendingTestimoniesCount,
    members.length,
    t,
  ]);

  useEffect(() => {
    if (tabs.length > 0 && !tabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(tabs[0].id);
    }
  }, [tabs, activeTab]);

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-espresso-600">
        {t('common.loading')}
      </div>
    );
  }

  if (!currentUser || !currentUser.emailVerified || (!isAdmin && !hasFinanceAccess)) {
    return <AdminLoginPage onNavigate={onNavigate} />;
  }

  const sectionPermissionLabels: Record<AdminSectionPermission, string> = {
    content: t('admin.tabContent'),
    media: t('admin.tabMedia'),
    ministries: t('admin.tabMinistries'),
    schedules: t('admin.tabSchedules'),
    sermons: t('admin.tabSermons'),
    library: t('admin.tabLibrary'),
    events: t('admin.tabEvents'),
    prayers: t('admin.tabPrayers'),
    testimonies: t('admin.tabTestimonies'),
    members: t('admin.tabMembers'),
    finance: t('admin.tabFinance'),
  };

  const currentRoleLabel =
    adminRole === 'super_admin'
      ? t('admin.roleSuperAdmin')
      : adminRole === 'editor'
        ? t('admin.roleEditor')
        : adminRole === 'treasurer'
          ? t('admin.roleTreasurer')
          : t('admin.roleAdmin');

  const handleSaveSiteContent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const sanitizedContent: SiteContent = {
        ...contentDraft,
        mapLat:
          typeof contentDraft.mapLat === 'number' && Number.isFinite(contentDraft.mapLat)
            ? contentDraft.mapLat
            : undefined,
        mapLng:
          typeof contentDraft.mapLng === 'number' && Number.isFinite(contentDraft.mapLng)
            ? contentDraft.mapLng
            : undefined,
      };
      await saveSiteContent(sanitizedContent);
      toast.success(t('admin.savedSuccess'));
    } catch {
      // Toast already surfaced by handleFirestoreError
    } finally {
      setSaving(false);
    }
  };

  const handleInitDefaults = async () => {
    setSaving(true);
    try {
      await initializeMinistryDefaults();
      toast.success(t('admin.savedSuccess'));
    } catch {
      // Toast already surfaced by handleFirestoreError
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-base sm:text-sm text-[#102A43] focus:outline-none focus:bg-white focus:border-[#0756B8] min-h-[44px]';
  const labelClass = 'block text-xs font-bold uppercase tracking-wider text-[#334E68] mb-1';

  const overviewStats = [
    ...(hasSectionAccess('media') || hasSectionAccess('content')
      ? [{ label: t('admin.tabMedia'), count: mediaAssets.length, tab: 'media' as AdminTab }]
      : []),
    ...(hasSectionAccess('ministries')
      ? [{ label: t('admin.tabMinistries'), count: ministries.length, tab: 'ministries' as AdminTab }]
      : []),
    ...(hasSectionAccess('schedules')
      ? [{ label: t('admin.tabSchedules'), count: schedules.length, tab: 'schedules' as AdminTab }]
      : []),
    ...(hasSectionAccess('sermons')
      ? [{ label: t('admin.tabSermons'), count: sermons.length, tab: 'sermons' as AdminTab }]
      : []),
    ...(hasSectionAccess('library')
      ? [{ label: t('admin.tabLibrary'), count: books.length, tab: 'library' as AdminTab }]
      : []),
    ...(hasSectionAccess('events')
      ? [
          {
            label: t('admin.tabEvents'),
            count: events.length + announcements.length,
            tab: 'events' as AdminTab,
          },
        ]
      : []),
    ...(hasSectionAccess('prayers')
      ? [{ label: t('admin.tabPrayers'), count: prayerRequests.length, tab: 'prayers' as AdminTab }]
      : []),
    ...(hasSectionAccess('testimonies')
      ? [
          {
            label: t('admin.tabTestimonies'),
            count: allTestimonies.length,
            tab: 'testimonies' as AdminTab,
          },
        ]
      : []),
    ...(hasSectionAccess('members')
      ? [{ label: t('admin.tabMembers'), count: members.length, tab: 'members' as AdminTab }]
      : []),
  ];

  const filteredMembers = members.filter((m) => {
    const matchesStatus = memberStatusFilter === 'all' || m.status === memberStatusFilter;
    const q = memberSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      (m.fullName || '').toLowerCase().includes(q) ||
      (m.email || '').toLowerCase().includes(q) ||
      (m.city || '').toLowerCase().includes(q) ||
      (m.phone || '').toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const activeTabObj = tabs.find((tab) => tab.id === activeTab);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
        {/* Desktop SaaS Sidebar Navigation */}
        <aside className="hidden lg:flex lg:w-64 xl:w-72 shrink-0 flex-col bg-[#102A43] text-white rounded-3xl p-4 shadow-xl sticky top-24 max-h-[calc(100dvh-7rem)] border border-white/10">
          <div className="px-2.5 pt-1 pb-4 border-b border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 rounded-lg bg-[#D6A84F]/20 text-[#D6A84F] border border-[#D6A84F]/30 text-[11px] font-bold uppercase tracking-wider">
                {currentRoleLabel}
              </span>
              <span className="w-2 h-2 rounded-full bg-[#13B981]" aria-hidden="true" />
            </div>
            <p className="text-xs font-medium text-slate-300 truncate">{currentUser.email}</p>
            <h2 className="font-display text-lg font-bold text-white leading-tight">
              {t('admin.title')}
            </h2>
          </div>

          <nav
            aria-label={t('admin.title')}
            className="flex-1 overflow-y-auto custom-scrollbar space-y-1 my-4 pr-1"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'w-full min-h-[44px] flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all text-left',
                  activeTab === tab.id
                    ? 'brand-gradient-primary text-white shadow-md'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0">{tab.icon}</span>
                  <span className="truncate">{tab.label}</span>
                </span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={cn(
                      'px-1.5 py-0.5 rounded-md text-[11px] font-bold shrink-0',
                      activeTab === tab.id
                        ? 'bg-white/20 text-white'
                        : 'bg-[#D6A84F] text-[#102A43]'
                    )}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <div className="pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 text-sm font-semibold text-white transition-colors"
            >
              <LogOut size={16} />
              <span>{t('admin.signOutBtn')}</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace Canvas */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {/* Mobile & Tablet Header + Scrollable Tabs */}
          <div className="lg:hidden space-y-4">
            <div className="rounded-3xl bg-[#102A43] text-white p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#D6A84F]/20 text-[#D6A84F] border border-[#D6A84F]/30 text-[11px] font-bold uppercase tracking-wider">
                    {currentRoleLabel}
                  </span>
                  <p className="text-xs font-medium text-slate-300 truncate">
                    {currentUser.email}
                  </p>
                </div>
                <h1 className="font-display text-2xl font-bold text-white">
                  {t('admin.title')}
                </h1>
                <p className="text-xs text-slate-300">{t('admin.subtitle')}</p>
              </div>

              <button
                type="button"
                onClick={() => void signOutAdmin()}
                className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-sm font-semibold text-white self-start sm:self-auto"
              >
                <LogOut size={16} />
                <span>{t('admin.signOutBtn')}</span>
              </button>
            </div>

            <div className="flex overflow-x-auto gap-2 pb-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'inline-flex items-center gap-2 px-4 min-h-[44px] shrink-0 rounded-xl text-sm font-semibold transition-colors',
                    activeTab === tab.id
                      ? 'brand-gradient-primary text-white shadow-sm'
                      : 'bg-white border border-slate-200 text-[#102A43] hover:border-[#0756B8]/50'
                  )}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span
                      className={cn(
                        'ml-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold',
                        activeTab === tab.id
                          ? 'bg-white/20 text-white'
                          : 'bg-[#D6A84F] text-[#102A43]'
                      )}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Desktop Workspace Header Bar */}
          <div className="hidden lg:flex sacred-surface rounded-3xl p-6 items-center justify-between gap-4 border-l-4 border-l-[#087F5B]">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#087F5B]">
                {activeTabObj?.label || t('admin.title')}
              </p>
              <h1 className="font-display text-3xl font-bold text-[#102A43]">
                {activeTabObj?.label || t('admin.title')}
              </h1>
              <p className="text-sm text-[#486581]">{t('admin.subtitle')}</p>
            </div>
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#334E68] shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#13B981]" />
              <span>{currentRoleLabel}</span>
            </div>
          </div>

          {/* Init Firestore Banner */}
          {hasSectionAccess('content') && !hasFirestoreSeed && (
            <div className="rounded-2xl bg-[#EBF3FD] border border-[#0756B8]/30 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-[#102A43] flex items-center gap-2">
                  <Database size={18} className="text-[#0756B8]" />
                  <span>{t('admin.initBannerTitle')}</span>
                </h2>
                <p className="text-sm text-[#334E68]">{t('admin.initBannerDesc')}</p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleInitDefaults}
                className="px-5 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 shrink-0 disabled:opacity-60 shadow-sm"
              >
                {saving ? t('common.saving') : t('admin.initBtn')}
              </button>
            </div>
          )}

          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {overviewStats.map((stat, idx) => {
                const topBorders = [
                  'border-t-[#087F5B]',
                  'border-t-[#0756B8]',
                  'border-t-[#D6A84F]',
                  'border-t-[#102A43]',
                ];
                return (
                  <button
                    key={stat.tab}
                    type="button"
                    onClick={() => setActiveTab(stat.tab)}
                    className={cn(
                      'sacred-surface rounded-2xl p-6 text-left hover:border-[#0756B8]/50 hover:shadow-md transition-all space-y-2 min-h-[116px] border-t-4',
                      topBorders[idx % topBorders.length]
                    )}
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-[#486581]">
                      {stat.label}
                    </p>
                    <p className="font-display text-4xl font-bold text-[#102A43] font-mono-tabular">
                      {stat.count}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

      {/* MEDIA & IMAGE MANAGER */}
      {activeTab === 'media' && hasSectionAccess('media') && <AdminMediaManager />}

      {/* INSTITUTIONAL CONTENT & IMAGES */}
      {activeTab === 'content' && hasSectionAccess('content') && (
        <form onSubmit={handleSaveSiteContent} className="sacred-surface rounded-3xl p-6 sm:p-8 space-y-8">
          {/* Media */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-6 border-b border-slate-200">
            <div className="space-y-2">
              <ImageField
                label="Logo Oficial"
                value={contentDraft.logoImageUrl}
                onChange={(val) => setContentDraft({ ...contentDraft, logoImageUrl: val })}
                section="institutional"
                assetTitle="Logo Oficial do Ministério"
              />
              {contentDraft.logoImageUrl !== OFFICIAL_LOGO_PATH && (
                <button
                  type="button"
                  onClick={() =>
                    setContentDraft({ ...contentDraft, logoImageUrl: OFFICIAL_LOGO_PATH })
                  }
                  className="text-xs font-semibold text-[#0756B8] hover:text-[#102A43] underline"
                >
                  {t('admin.restoreOfficialLogo')}
                </button>
              )}
            </div>
            <ImageField
              label="Imagem Principal (Hero)"
              value={contentDraft.heroImageUrl}
              onChange={(val) => setContentDraft({ ...contentDraft, heroImageUrl: val })}
              section="institutional"
              assetTitle="Imagem Principal (Hero)"
            />
            <ImageField
              label="Imagem da Liderança"
              value={contentDraft.leadershipImageUrl}
              onChange={(val) => setContentDraft({ ...contentDraft, leadershipImageUrl: val })}
              section="institutional"
              assetTitle="Imagem da Liderança Pastoral"
            />
          </div>

          {/* Hero & Slogan */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className={labelClass}>Slogan Institucional *</label>
              <input
                type="text"
                required
                maxLength={160}
                value={contentDraft.sloganPt}
                onChange={(e) => setContentDraft({ ...contentDraft, sloganPt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Título Principal (Hero) *</label>
              <input
                type="text"
                required
                maxLength={200}
                value={contentDraft.heroTitlePt}
                onChange={(e) => setContentDraft({ ...contentDraft, heroTitlePt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Subtítulo Principal (Hero)</label>
              <textarea
                rows={3}
                maxLength={800}
                value={contentDraft.heroSubtitlePt}
                onChange={(e) => setContentDraft({ ...contentDraft, heroSubtitlePt: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          {/* Welcome & Leadership */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-ivory-200">
            <div>
              <label className={labelClass}>Mensagem de Boas-Vindas</label>
              <textarea
                rows={4}
                maxLength={2500}
                value={contentDraft.welcomeMessagePt}
                onChange={(e) => setContentDraft({ ...contentDraft, welcomeMessagePt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Mensagem da Liderança</label>
              <textarea
                rows={4}
                maxLength={2500}
                value={contentDraft.leadershipMessagePt}
                onChange={(e) => setContentDraft({ ...contentDraft, leadershipMessagePt: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          {/* About Us Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-ivory-200">
            <div className="md:col-span-2">
              <label className={labelClass}>História do Ministério</label>
              <textarea
                rows={4}
                maxLength={4000}
                value={contentDraft.aboutHistoryPt}
                onChange={(e) => setContentDraft({ ...contentDraft, aboutHistoryPt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Missão</label>
              <textarea
                rows={3}
                maxLength={1500}
                value={contentDraft.aboutMissionPt}
                onChange={(e) => setContentDraft({ ...contentDraft, aboutMissionPt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Visão</label>
              <textarea
                rows={3}
                maxLength={1500}
                value={contentDraft.aboutVisionPt}
                onChange={(e) => setContentDraft({ ...contentDraft, aboutVisionPt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Valores Cristãos</label>
              <textarea
                rows={3}
                maxLength={2500}
                value={contentDraft.aboutValuesPt}
                onChange={(e) => setContentDraft({ ...contentDraft, aboutValuesPt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Objectivos Ministeriais</label>
              <textarea
                rows={3}
                maxLength={2500}
                value={contentDraft.aboutObjectivesPt}
                onChange={(e) => setContentDraft({ ...contentDraft, aboutObjectivesPt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Equipa Pastoral</label>
              <textarea
                rows={3}
                maxLength={2500}
                value={contentDraft.leadershipTeamPt}
                onChange={(e) => setContentDraft({ ...contentDraft, leadershipTeamPt: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          {/* Contact & Map */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 border-t border-ivory-200">
            <div>
              <label className={labelClass}>Telefone</label>
              <input
                type="text"
                maxLength={80}
                value={contentDraft.contactPhone}
                onChange={(e) => setContentDraft({ ...contentDraft, contactPhone: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>WhatsApp</label>
              <input
                type="text"
                maxLength={80}
                value={contentDraft.contactWhatsApp}
                onChange={(e) => setContentDraft({ ...contentDraft, contactWhatsApp: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Correio Electrónico</label>
              <input
                type="email"
                maxLength={160}
                value={contentDraft.contactEmail}
                onChange={(e) => setContentDraft({ ...contentDraft, contactEmail: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Endereço Físico da Igreja</label>
              <input
                type="text"
                maxLength={300}
                value={contentDraft.contactAddressPt}
                onChange={(e) => setContentDraft({ ...contentDraft, contactAddressPt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Latitude (Mapa)</label>
                <input
                  type="number"
                  step="any"
                  value={contentDraft.mapLat ?? ''}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    setContentDraft({
                      ...contentDraft,
                      mapLat: e.target.value === '' || !Number.isFinite(parsed) ? undefined : parsed,
                    });
                  }}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Longitude (Mapa)</label>
                <input
                  type="number"
                  step="any"
                  value={contentDraft.mapLng ?? ''}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    setContentDraft({
                      ...contentDraft,
                      mapLng: e.target.value === '' || !Number.isFinite(parsed) ? undefined : parsed,
                    });
                  }}
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label className={labelClass}>Facebook (URL)</label>
              <input
                type="url"
                maxLength={300}
                value={contentDraft.socialFacebook}
                onChange={(e) => setContentDraft({ ...contentDraft, socialFacebook: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Instagram (URL)</label>
              <input
                type="url"
                maxLength={300}
                value={contentDraft.socialInstagram}
                onChange={(e) => setContentDraft({ ...contentDraft, socialInstagram: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>YouTube (URL)</label>
              <input
                type="url"
                maxLength={300}
                value={contentDraft.socialYoutube}
                onChange={(e) => setContentDraft({ ...contentDraft, socialYoutube: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-7 py-3 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 shadow-sm"
            >
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      )}

      {/* MINISTRIES MANAGER */}
      {activeTab === 'ministries' && hasSectionAccess('ministries') && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setEditingMinistry({
                  id: '',
                  slug: 'new-ministry',
                  order: ministries.length + 1,
                  namePt: '',
                  nameEn: '',
                  descriptionPt: '',
                  descriptionEn: '',
                  activitiesPt: '',
                  activitiesEn: '',
                  leaderPlaceholderPt: '',
                  leaderPlaceholderEn: '',
                  schedulePlaceholderPt: '',
                  schedulePlaceholderEn: '',
                  imageUrl: '',
                  isPublished: true,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 shadow-sm"
            >
              <Plus size={16} />
              <span>{t('common.add')}</span>
            </button>
          </div>

          {editingMinistry && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!editingMinistry.namePt.trim() || !editingMinistry.descriptionPt.trim()) {
                  return;
                }
                setSaving(true);
                try {
                  const ministryToSave: Ministry = {
                    ...editingMinistry,
                    slug:
                      !editingMinistry.id && editingMinistry.slug === 'new-ministry'
                        ? slugifyMinistry(editingMinistry.namePt)
                        : editingMinistry.slug,
                  };
                  await saveMinistry(ministryToSave);
                  setEditingMinistry(null);
                  toast.success(t('admin.savedSuccess'));
                } catch {
                  // Toast already surfaced by handleFirestoreError
                } finally {
                  setSaving(false);
                }
              }}
              className="sacred-surface rounded-3xl p-6 space-y-5"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className={labelClass}>Nome do Ministério *</label>
                  <input
                    required
                    maxLength={160}
                    value={editingMinistry.namePt}
                    onChange={(e) =>
                      setEditingMinistry({ ...editingMinistry, namePt: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>Descrição *</label>
                  <textarea
                    required
                    rows={3}
                    maxLength={2000}
                    value={editingMinistry.descriptionPt}
                    onChange={(e) =>
                      setEditingMinistry({ ...editingMinistry, descriptionPt: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>Actividades</label>
                  <textarea
                    rows={2}
                    maxLength={1500}
                    value={editingMinistry.activitiesPt}
                    onChange={(e) =>
                      setEditingMinistry({ ...editingMinistry, activitiesPt: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Coordenação</label>
                  <input
                    maxLength={200}
                    value={editingMinistry.leaderPlaceholderPt}
                    onChange={(e) =>
                      setEditingMinistry({
                        ...editingMinistry,
                        leaderPlaceholderPt: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Horário</label>
                  <input
                    maxLength={200}
                    value={editingMinistry.schedulePlaceholderPt}
                    onChange={(e) =>
                      setEditingMinistry({
                        ...editingMinistry,
                        schedulePlaceholderPt: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <ImageField
                label={t('admin.imageUrlLabel')}
                value={editingMinistry.imageUrl || ''}
                onChange={(val) => setEditingMinistry({ ...editingMinistry, imageUrl: val })}
                section="ministry"
                assetTitle={editingMinistry.namePt || 'Ministério'}
              />

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 text-sm text-espresso-800">
                  <input
                    type="checkbox"
                    checked={editingMinistry.isPublished}
                    onChange={(e) =>
                      setEditingMinistry({
                        ...editingMinistry,
                        isPublished: e.target.checked,
                      })
                    }
                  />
                  <span>{t('common.published')}</span>
                </label>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingMinistry(null)}
                    className="px-4 py-2 min-h-[44px] rounded-xl border border-slate-300 bg-white text-[#102A43] text-sm font-semibold"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
                  >
                    {t('common.save')}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ministries.map((m) => (
              <div
                key={m.id}
                className="sacred-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <h3 className="font-display text-xl font-bold text-[#102A43]">
                    {getLocalizedField(lang, m.namePt, m.nameEn)}
                  </h3>
                  <p className="text-xs text-[#486581] line-clamp-2">
                    {!m.isPublished ? `${t('common.draft')} · ` : ''}
                    {getLocalizedField(lang, m.descriptionPt, m.descriptionEn)}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0 self-end sm:self-start">
                  <button
                    type="button"
                    onClick={() => setEditingMinistry(m)}
                    className="px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-[#EBF3FD] text-[#102A43] text-xs font-semibold"
                  >
                    {t('common.edit')}
                  </button>
                  <button
                    type="button"
                    disabled={busyActionId === `del_min_${m.id}`}
                    onClick={async () => {
                      setBusyActionId(`del_min_${m.id}`);
                      try {
                        await deleteMinistry(m.id);
                        toast.success(t('admin.deletedSuccess'));
                      } catch {
                        // Handled via handleFirestoreError
                      } finally {
                        setBusyActionId(null);
                      }
                    }}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-red-700 hover:bg-red-50 disabled:opacity-50"
                    aria-label={t('common.delete')}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SCHEDULES MANAGER */}
      {activeTab === 'schedules' && hasSectionAccess('schedules') && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setEditingSchedule({
                  id: '',
                  category: 'weekly',
                  titlePt: '',
                  titleEn: '',
                  dayPt: '',
                  dayEn: '',
                  timeLabel: '',
                  locationPt: '',
                  locationEn: '',
                  descriptionPt: '',
                  descriptionEn: '',
                  isFeatured: true,
                  isPublished: true,
                  order: schedules.length + 1,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
            >
              <Plus size={16} />
              <span>{t('common.add')}</span>
            </button>
          </div>

          {editingSchedule && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  !editingSchedule.titlePt.trim() ||
                  !editingSchedule.dayPt.trim() ||
                  !editingSchedule.timeLabel.trim()
                ) {
                  return;
                }
                setSaving(true);
                try {
                  await saveSchedule(editingSchedule);
                  setEditingSchedule(null);
                  toast.success(t('admin.savedSuccess'));
                } catch {
                  // Handled via handleFirestoreError
                } finally {
                  setSaving(false);
                }
              }}
              className="sacred-surface rounded-3xl p-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Categoria</label>
                  <select
                    value={editingSchedule.category}
                    onChange={(e) =>
                      setEditingSchedule({
                        ...editingSchedule,
                        category: e.target.value as ChurchSchedule['category'],
                      })
                    }
                    className={inputClass}
                  >
                    <option value="weekly">{t('services.categoryWeekly')}</option>
                    <option value="prayer">{t('services.categoryPrayer')}</option>
                    <option value="special">{t('services.categorySpecial')}</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Título *</label>
                  <input
                    required
                    maxLength={160}
                    value={editingSchedule.titlePt}
                    onChange={(e) =>
                      setEditingSchedule({ ...editingSchedule, titlePt: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Ordem</label>
                  <input
                    type="number"
                    min={1}
                    value={editingSchedule.order}
                    onChange={(e) =>
                      setEditingSchedule({ ...editingSchedule, order: Number(e.target.value) })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Dia *</label>
                  <input
                    required
                    maxLength={120}
                    value={editingSchedule.dayPt}
                    onChange={(e) =>
                      setEditingSchedule({ ...editingSchedule, dayPt: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Horário *</label>
                  <input
                    required
                    maxLength={120}
                    value={editingSchedule.timeLabel}
                    onChange={(e) =>
                      setEditingSchedule({ ...editingSchedule, timeLabel: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Local</label>
                  <input
                    maxLength={200}
                    value={editingSchedule.locationPt}
                    onChange={(e) =>
                      setEditingSchedule({ ...editingSchedule, locationPt: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Descrição</label>
                <textarea
                  rows={2}
                  maxLength={1500}
                  value={editingSchedule.descriptionPt}
                  onChange={(e) =>
                    setEditingSchedule({ ...editingSchedule, descriptionPt: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <div className="flex flex-wrap gap-5">
                  <label className="flex items-center gap-2 text-sm text-espresso-800">
                    <input
                      type="checkbox"
                      checked={editingSchedule.isPublished}
                      onChange={(e) =>
                        setEditingSchedule({
                          ...editingSchedule,
                          isPublished: e.target.checked,
                        })
                      }
                    />
                    <span>{t('common.published')}</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm text-espresso-800">
                    <input
                      type="checkbox"
                      checked={editingSchedule.isFeatured}
                      onChange={(e) =>
                        setEditingSchedule({
                          ...editingSchedule,
                          isFeatured: e.target.checked,
                        })
                      }
                    />
                    <span>{t('common.featured')}</span>
                  </label>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSchedule(null)}
                    className="px-4 py-2 min-h-[44px] rounded-xl border border-slate-300 bg-white text-[#102A43] text-sm font-semibold"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
                  >
                    {t('common.save')}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {schedules.map((s) => (
              <div
                key={s.id}
                className="sacred-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="font-display text-xl font-bold text-[#102A43]">
                    {getLocalizedField(lang, s.titlePt, s.titleEn)}
                  </p>
                  <p className="text-xs text-[#486581] mt-1">
                    {!s.isPublished ? `${t('common.draft')} · ` : ''}
                    {getLocalizedField(lang, s.dayPt, s.dayEn)} · {s.timeLabel}
                  </p>
                </div>
                <div className="flex gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingSchedule(s)}
                    className="px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-[#EBF3FD] text-[#102A43] text-xs font-semibold"
                  >
                    {t('common.edit')}
                  </button>
                  <button
                    type="button"
                    disabled={busyActionId === `del_sched_${s.id}`}
                    onClick={async () => {
                      setBusyActionId(`del_sched_${s.id}`);
                      try {
                        await deleteSchedule(s.id);
                        toast.success(t('admin.deletedSuccess'));
                      } catch {
                        // Handled via handleFirestoreError
                      } finally {
                        setBusyActionId(null);
                      }
                    }}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-red-700 hover:bg-red-50 disabled:opacity-50"
                    aria-label={t('common.delete')}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SERMONS MANAGER */}
      {activeTab === 'sermons' && hasSectionAccess('sermons') && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setEditingSermon({
                  id: '',
                  titlePt: '',
                  titleEn: '',
                  speaker: '',
                  category: 'revival',
                  mediaType: 'video',
                  mediaUrl: '',
                  scriptureRef: '',
                  summaryPt: '',
                  summaryEn: '',
                  date: '',
                  featured: false,
                  isPublished: true,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
            >
              <Plus size={16} />
              <span>{t('common.add')}</span>
            </button>
          </div>

          {editingSermon && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  !editingSermon.titlePt.trim() ||
                  !editingSermon.speaker.trim() ||
                  !editingSermon.summaryPt.trim()
                ) {
                  return;
                }
                setSaving(true);
                try {
                  await saveSermon(editingSermon);
                  setEditingSermon(null);
                  toast.success(t('admin.savedSuccess'));
                } catch {
                  // Handled via handleFirestoreError
                } finally {
                  setSaving(false);
                }
              }}
              className="sacred-surface rounded-3xl p-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className={labelClass}>Título da Mensagem *</label>
                  <input
                    required
                    maxLength={200}
                    value={editingSermon.titlePt}
                    onChange={(e) =>
                      setEditingSermon({ ...editingSermon, titlePt: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Ministrante *</label>
                  <input
                    required
                    maxLength={160}
                    value={editingSermon.speaker}
                    onChange={(e) =>
                      setEditingSermon({ ...editingSermon, speaker: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Texto Bíblico</label>
                  <input
                    maxLength={160}
                    value={editingSermon.scriptureRef}
                    onChange={(e) =>
                      setEditingSermon({ ...editingSermon, scriptureRef: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Categoria</label>
                  <select
                    value={editingSermon.category}
                    onChange={(e) =>
                      setEditingSermon({
                        ...editingSermon,
                        category: e.target.value as Sermon['category'],
                      })
                    }
                    className={inputClass}
                  >
                    <option value="revival">{t('sermons.catRevival')}</option>
                    <option value="healing">{t('sermons.catHealing')}</option>
                    <option value="deliverance">{t('sermons.catDeliverance')}</option>
                    <option value="bible_teaching">{t('sermons.catBibleTeaching')}</option>
                    <option value="faith">{t('sermons.catFaith')}</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Formato</label>
                  <select
                    value={editingSermon.mediaType}
                    onChange={(e) =>
                      setEditingSermon({
                        ...editingSermon,
                        mediaType: e.target.value as Sermon['mediaType'],
                      })
                    }
                    className={inputClass}
                  >
                    <option value="video">{t('sermons.mediaVideo')}</option>
                    <option value="audio">{t('sermons.mediaAudio')}</option>
                    <option value="article">{t('sermons.mediaArticle')}</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Link de Vídeo ou Áudio (URL)</label>
                  <input
                    type="url"
                    maxLength={600}
                    value={editingSermon.mediaUrl}
                    onChange={(e) =>
                      setEditingSermon({ ...editingSermon, mediaUrl: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Data</label>
                  <input
                    maxLength={60}
                    value={editingSermon.date}
                    onChange={(e) =>
                      setEditingSermon({ ...editingSermon, date: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>Resumo / Estudo *</label>
                  <textarea
                    required
                    rows={3}
                    maxLength={3000}
                    value={editingSermon.summaryPt}
                    onChange={(e) =>
                      setEditingSermon({ ...editingSermon, summaryPt: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <div className="flex flex-wrap gap-5">
                  <label className="flex items-center gap-2 text-sm text-espresso-800">
                    <input
                      type="checkbox"
                      checked={editingSermon.isPublished}
                      onChange={(e) =>
                        setEditingSermon({ ...editingSermon, isPublished: e.target.checked })
                      }
                    />
                    <span>{t('common.published')}</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm text-espresso-800">
                    <input
                      type="checkbox"
                      checked={editingSermon.featured}
                      onChange={(e) =>
                        setEditingSermon({ ...editingSermon, featured: e.target.checked })
                      }
                    />
                    <span>{t('common.featured')}</span>
                  </label>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSermon(null)}
                    className="px-4 py-2 min-h-[44px] rounded-xl border border-slate-300 bg-white text-[#102A43] text-sm font-semibold"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
                  >
                    {t('common.save')}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {sermons.map((sr) => (
              <div
                key={sr.id}
                className="sacred-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="font-display text-xl font-bold text-[#102A43]">
                    {getLocalizedField(lang, sr.titlePt, sr.titleEn)}
                  </p>
                  <p className="text-xs text-[#486581] mt-1">
                    {!sr.isPublished ? `${t('common.draft')} · ` : ''}
                    {sr.speaker} · {sr.scriptureRef}
                  </p>
                </div>
                <div className="flex gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingSermon(sr)}
                    className="px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-[#EBF3FD] text-[#102A43] text-xs font-semibold"
                  >
                    {t('common.edit')}
                  </button>
                  <button
                    type="button"
                    disabled={busyActionId === `del_sermon_${sr.id}`}
                    onClick={async () => {
                      setBusyActionId(`del_sermon_${sr.id}`);
                      try {
                        await deleteSermon(sr.id);
                        toast.success(t('admin.deletedSuccess'));
                      } catch {
                        // Handled via handleFirestoreError
                      } finally {
                        setBusyActionId(null);
                      }
                    }}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-red-700 hover:bg-red-50 disabled:opacity-50"
                    aria-label={t('common.delete')}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EVENTS & ANNOUNCEMENTS MANAGER */}
      {activeTab === 'events' && hasSectionAccess('events') && (
        <div className="space-y-10">
          {/* Events */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#102A43]">
                {t('events.upcomingEvents')}
              </h2>
              <button
                type="button"
                onClick={() =>
                  setEditingEvent({
                    id: '',
                    titlePt: '',
                    titleEn: '',
                    descriptionPt: '',
                    descriptionEn: '',
                    dateLabel: '',
                    timeLabel: '',
                    locationPt: '',
                    locationEn: '',
                    imageUrl: '',
                    isFeatured: true,
                    isPublished: true,
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
              >
                <Plus size={15} />
                <span>{t('common.add')}</span>
              </button>
            </div>

            {editingEvent && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    !editingEvent.titlePt.trim() ||
                    !editingEvent.dateLabel.trim() ||
                    !editingEvent.locationPt.trim() ||
                    !editingEvent.descriptionPt.trim()
                  ) {
                    return;
                  }
                  setSaving(true);
                  try {
                    await saveEvent(editingEvent);
                    setEditingEvent(null);
                    toast.success(t('admin.savedSuccess'));
                  } catch {
                    // Handled via handleFirestoreError
                  } finally {
                    setSaving(false);
                  }
                }}
                className="sacred-surface rounded-3xl p-6 space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className={labelClass}>Título do Evento *</label>
                    <input
                      required
                      maxLength={200}
                      value={editingEvent.titlePt}
                      onChange={(e) =>
                        setEditingEvent({ ...editingEvent, titlePt: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Data *</label>
                    <input
                      required
                      maxLength={120}
                      value={editingEvent.dateLabel}
                      onChange={(e) =>
                        setEditingEvent({ ...editingEvent, dateLabel: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Horário</label>
                    <input
                      maxLength={120}
                      value={editingEvent.timeLabel}
                      onChange={(e) =>
                        setEditingEvent({ ...editingEvent, timeLabel: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>Local *</label>
                    <input
                      required
                      maxLength={240}
                      value={editingEvent.locationPt}
                      onChange={(e) =>
                        setEditingEvent({ ...editingEvent, locationPt: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>Descrição *</label>
                    <textarea
                      required
                      rows={3}
                      maxLength={3000}
                      value={editingEvent.descriptionPt}
                      onChange={(e) =>
                        setEditingEvent({ ...editingEvent, descriptionPt: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
                <ImageField
                  label={t('admin.imageUrlLabel')}
                  value={editingEvent.imageUrl}
                  onChange={(val) => setEditingEvent({ ...editingEvent, imageUrl: val })}
                  section="event"
                  assetTitle={editingEvent.titlePt || 'Evento'}
                />
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <div className="flex flex-wrap gap-5">
                    <label className="flex items-center gap-2 text-sm text-espresso-800">
                      <input
                        type="checkbox"
                        checked={editingEvent.isPublished}
                        onChange={(e) =>
                          setEditingEvent({ ...editingEvent, isPublished: e.target.checked })
                        }
                      />
                      <span>{t('common.published')}</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm text-espresso-800">
                      <input
                        type="checkbox"
                        checked={editingEvent.isFeatured}
                        onChange={(e) =>
                          setEditingEvent({ ...editingEvent, isFeatured: e.target.checked })
                        }
                      />
                      <span>{t('common.featured')}</span>
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingEvent(null)}
                      className="px-4 py-2 min-h-[44px] rounded-xl border border-slate-300 bg-white text-[#102A43] text-sm font-semibold"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
                    >
                      {t('common.save')}
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="sacred-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="font-display text-xl font-bold text-[#102A43]">
                      {getLocalizedField(lang, ev.titlePt, ev.titleEn)}
                    </p>
                    <p className="text-xs text-[#486581] mt-1">
                      {!ev.isPublished ? `${t('common.draft')} · ` : ''}
                      {ev.dateLabel} · {getLocalizedField(lang, ev.locationPt, ev.locationEn)}
                    </p>
                  </div>
                  <div className="flex gap-2 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingEvent(ev)}
                      className="px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-[#EBF3FD] text-[#102A43] text-xs font-semibold"
                    >
                      {t('common.edit')}
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === `del_ev_${ev.id}`}
                      onClick={async () => {
                        setBusyActionId(`del_ev_${ev.id}`);
                        try {
                          await deleteEvent(ev.id);
                          toast.success(t('admin.deletedSuccess'));
                        } catch {
                          // Handled via handleFirestoreError
                        } finally {
                          setBusyActionId(null);
                        }
                      }}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-red-700 hover:bg-red-50 disabled:opacity-50"
                      aria-label={t('common.delete')}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Announcements */}
          <div className="space-y-4 pt-6 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#102A43]">
                {t('events.announcementsTitle')}
              </h2>
              <button
                type="button"
                onClick={() =>
                  setEditingAnnouncement({
                    id: '',
                    titlePt: '',
                    titleEn: '',
                    contentPt: '',
                    contentEn: '',
                    priority: 'normal',
                    publishedDate: new Date().toISOString().slice(0, 10),
                    isActive: true,
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
              >
                <Plus size={15} />
                <span>{t('common.add')}</span>
              </button>
            </div>

            {editingAnnouncement && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    !editingAnnouncement.titlePt.trim() ||
                    !editingAnnouncement.contentPt.trim()
                  ) {
                    return;
                  }
                  setSaving(true);
                  try {
                    await saveAnnouncement(editingAnnouncement);
                    setEditingAnnouncement(null);
                    toast.success(t('admin.savedSuccess'));
                  } catch {
                    // Handled via handleFirestoreError
                  } finally {
                    setSaving(false);
                  }
                }}
                className="sacred-surface rounded-3xl p-6 space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className={labelClass}>Título do Comunicado *</label>
                    <input
                      required
                      maxLength={180}
                      value={editingAnnouncement.titlePt}
                      onChange={(e) =>
                        setEditingAnnouncement({ ...editingAnnouncement, titlePt: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>Conteúdo *</label>
                    <textarea
                      required
                      rows={3}
                      maxLength={2500}
                      value={editingAnnouncement.contentPt}
                      onChange={(e) =>
                        setEditingAnnouncement({ ...editingAnnouncement, contentPt: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Prioridade</label>
                    <select
                      value={editingAnnouncement.priority}
                      onChange={(e) =>
                        setEditingAnnouncement({
                          ...editingAnnouncement,
                          priority: e.target.value as Announcement['priority'],
                        })
                      }
                      className={inputClass}
                    >
                      <option value="normal">Normal</option>
                      <option value="important">{t('home.importantNotice')}</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Data</label>
                    <input
                      maxLength={60}
                      value={editingAnnouncement.publishedDate}
                      onChange={(e) =>
                        setEditingAnnouncement({
                          ...editingAnnouncement,
                          publishedDate: e.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-sm text-espresso-800">
                    <input
                      type="checkbox"
                      checked={editingAnnouncement.isActive}
                      onChange={(e) =>
                        setEditingAnnouncement({
                          ...editingAnnouncement,
                          isActive: e.target.checked,
                        })
                      }
                    />
                    <span>{t('common.active')}</span>
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingAnnouncement(null)}
                      className="px-4 py-2 min-h-[44px] rounded-xl border border-slate-300 bg-white text-[#102A43] text-sm font-semibold"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
                    >
                      {t('common.save')}
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="sacred-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="font-display text-xl font-bold text-[#102A43]">
                      {getLocalizedField(lang, ann.titlePt, ann.titleEn)}
                    </p>
                    <p className="text-xs text-[#486581] mt-1">
                      {ann.isActive ? t('common.active') : t('common.inactive')} ·{' '}
                      {ann.publishedDate}
                    </p>
                  </div>
                  <div className="flex gap-2 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingAnnouncement(ann)}
                      className="px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-[#EBF3FD] text-[#102A43] text-xs font-semibold"
                    >
                      {t('common.edit')}
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === `del_ann_${ann.id}`}
                      onClick={async () => {
                        setBusyActionId(`del_ann_${ann.id}`);
                        try {
                          await deleteAnnouncement(ann.id);
                          toast.success(t('admin.deletedSuccess'));
                        } catch {
                          // Handled via handleFirestoreError
                        } finally {
                          setBusyActionId(null);
                        }
                      }}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-red-700 hover:bg-red-50 disabled:opacity-50"
                      aria-label={t('common.delete')}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DIGITAL LIBRARY MANAGER */}
      {activeTab === 'library' && hasSectionAccess('library') && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#102A43]">
                {t('admin.tabLibrary')}
              </h2>
              <p className="text-xs text-[#486581] mt-1">{t('admin.librarySubtitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setPdfProgress(0);
                setCoverProgress(0);
                setEditingBook({
                  id: '',
                  titlePt: '',
                  titleEn: '',
                  author: '',
                  category: 'revival',
                  descriptionPt: '',
                  descriptionEn: '',
                  coverImageUrl: '',
                  coverStoragePath: '',
                  pdfUrl: '',
                  pdfStoragePath: '',
                  fileName: '',
                  fileSizeBytes: 0,
                  publishedYear: new Date().getFullYear().toString(),
                  isFeatured: false,
                  isPublished: true,
                });
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 self-start sm:self-auto shadow-sm"
            >
              <Plus size={16} />
              <span>{t('admin.libraryAddBook')}</span>
            </button>
          </div>

          {editingBook && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  !editingBook.titlePt.trim() ||
                  !editingBook.author.trim() ||
                  !editingBook.descriptionPt.trim()
                ) {
                  toast.error(t('admin.libraryPdfRequired'));
                  return;
                }
                const trimmedPdf = editingBook.pdfUrl.trim();
                if (!isSafePdfUrl(trimmedPdf)) {
                  toast.error(t('admin.libraryPdfRequired'));
                  return;
                }
                setSaving(true);
                try {
                  await saveBook({
                    ...editingBook,
                    pdfUrl: trimmedPdf,
                  });
                  setEditingBook(null);
                  toast.success(t('admin.savedSuccess'));
                } catch {
                  // Handled via handleFirestoreError
                } finally {
                  setSaving(false);
                }
              }}
              className="sacred-surface rounded-3xl p-6 sm:p-8 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-ivory-200 pb-3">
                <h3 className="font-display text-xl font-bold text-espresso-900">
                  {editingBook.id ? t('admin.libraryEditBook') : t('admin.libraryAddBook')}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingBook(null)}
                  className="p-2 rounded-lg hover:bg-ivory-100 text-espresso-700"
                  aria-label={t('common.cancel')}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className={labelClass}>Título do Livro *</label>
                  <input
                    required
                    maxLength={200}
                    value={editingBook.titlePt}
                    onChange={(e) =>
                      setEditingBook({ ...editingBook, titlePt: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Autor *</label>
                  <input
                    required
                    maxLength={160}
                    value={editingBook.author}
                    onChange={(e) =>
                      setEditingBook({ ...editingBook, author: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Categoria</label>
                    <select
                      value={editingBook.category}
                      onChange={(e) =>
                        setEditingBook({
                          ...editingBook,
                          category: e.target.value as BookCategory,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="revival">{t('library.catRevival')}</option>
                      <option value="healing">{t('library.catHealing')}</option>
                      <option value="deliverance">{t('library.catDeliverance')}</option>
                      <option value="bible_study">{t('library.catBibleStudy')}</option>
                      <option value="devotional">{t('library.catDevotional')}</option>
                      <option value="leadership">{t('library.catLeadership')}</option>
                      <option value="family">{t('library.catFamily')}</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Ano</label>
                    <input
                      maxLength={20}
                      value={editingBook.publishedYear || ''}
                      onChange={(e) =>
                        setEditingBook({ ...editingBook, publishedYear: e.target.value })
                      }
                      placeholder="2026"
                      className={inputClass}
                    />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>Descrição *</label>
                  <textarea
                    required
                    rows={3}
                    maxLength={3000}
                    value={editingBook.descriptionPt}
                    onChange={(e) =>
                      setEditingBook({ ...editingBook, descriptionPt: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              {/* PDF & Cover Uploads (Firebase Storage) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-ivory-200">
                {/* PDF Upload */}
                <div className="rounded-2xl border border-ivory-200 bg-ivory-50 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className={labelClass + ' mb-0'}>
                      {t('admin.libraryPdfLabel')}
                    </label>
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-espresso-900 text-ivory-50 hover:bg-espresso-800 text-xs font-semibold cursor-pointer transition-colors">
                      <Upload size={14} />
                      <span>
                        {uploadingPdf
                          ? `${t('admin.libraryPdfUploading')} ${pdfProgress}%`
                          : t('admin.libraryPdfUpload')}
                      </span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        disabled={uploadingPdf}
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          const isPdf =
                            file.type === 'application/pdf' ||
                            file.name.toLowerCase().endsWith('.pdf');
                          if (!isPdf) {
                            toast.error(t('admin.libraryPdfRequired'));
                            return;
                          }
                          setUploadingPdf(true);
                          setPdfProgress(0);
                          try {
                            const { url, storagePath } = await uploadPdfBookFile(
                              file,
                              Boolean(editingBook.isPublished),
                              setPdfProgress
                            );
                            setEditingBook((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    pdfUrl: url,
                                    pdfStoragePath: storagePath,
                                    fileName: file.name,
                                    fileSizeBytes: file.size,
                                  }
                                : null
                            );
                            toast.success(t('admin.savedSuccess'));
                          } catch (err) {
                            const code = getStorageErrorCode(err);
                            if (code === 'pdf/too-large') {
                              toast.error(t('admin.libraryPdfTooLarge'), { duration: 6000 });
                            } else if (isPermissionDeniedError(err)) {
                              toast.error(t('common.permission_error'), { duration: 6000 });
                            } else {
                              toast.error(
                                code
                                  ? `${t('admin.libraryStorageError')} (${code})`
                                  : t('admin.libraryStorageError'),
                                { duration: 6000 }
                              );
                            }
                          } finally {
                            setUploadingPdf(false);
                          }
                        }}
                      />
                    </label>
                  </div>

                  {uploadingPdf && (
                    <div className="w-full h-2 rounded-full bg-ivory-200 overflow-hidden">
                      <div
                        className="h-full bg-champagne-600 transition-all"
                        style={{ width: `${pdfProgress}%` }}
                      />
                    </div>
                  )}

                  {editingBook.fileName && (
                    <div className="flex items-center gap-2 text-xs text-espresso-700 bg-white px-3 py-2 rounded-xl border border-ivory-200">
                      <FileText size={14} className="text-champagne-700 shrink-0" />
                      <span className="truncate font-medium">{editingBook.fileName}</span>
                      {formatBookSize(editingBook.fileSizeBytes) && (
                        <span className="ml-auto font-mono-tabular text-espresso-500 shrink-0">
                          {formatBookSize(editingBook.fileSizeBytes)}
                        </span>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-espresso-600 mb-1">
                      {t('admin.libraryPdfUrlLabel')}
                    </label>
                    <input
                      type="text"
                      placeholder={
                        editingBook.pdfUrl.startsWith('firestore://book_files/')
                          ? t('admin.libraryPdfStoredHint')
                          : 'https://...'
                      }
                      value={
                        editingBook.pdfUrl.startsWith('firestore://book_files/')
                          ? ''
                          : editingBook.pdfUrl
                      }
                      onChange={(e) =>
                        setEditingBook({ ...editingBook, pdfUrl: e.target.value })
                      }
                      className={inputClass}
                    />
                    {editingBook.pdfUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingBook({
                            ...editingBook,
                            pdfUrl: '',
                            pdfStoragePath: '',
                            fileName: '',
                            fileSizeBytes: 0,
                          })
                        }
                        className="mt-1.5 text-xs font-semibold text-red-700 hover:underline"
                      >
                        {t('common.delete')}
                      </button>
                    )}
                  </div>
                </div>

                {/* Cover Upload */}
                <div className="rounded-2xl border border-ivory-200 bg-ivory-50 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className={labelClass + ' mb-0'}>
                      {t('admin.libraryCoverLabel')}
                    </label>
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-champagne-500 text-espresso-900 hover:bg-champagne-400 text-xs font-semibold cursor-pointer transition-colors">
                      <Upload size={14} />
                      <span>
                        {uploadingCover
                          ? `${t('admin.libraryCoverUploading')} ${coverProgress}%`
                          : t('admin.libraryCoverUpload')}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                        disabled={uploadingCover}
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          setUploadingCover(true);
                          setCoverProgress(0);
                          try {
                            const uploaded = await uploadMediaAsset({
                              file,
                              section: 'library',
                              titlePt: editingBook.titlePt || file.name,
                              isPublished: Boolean(editingBook.isPublished),
                              onProgress: setCoverProgress,
                            });
                            setEditingBook((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    coverImageUrl: uploaded.url,
                                    coverStoragePath: uploaded.storagePath || '',
                                  }
                                : null
                            );
                            toast.success(t('admin.savedSuccess'));
                          } catch (err) {
                            const code = getStorageErrorCode(err);
                            if (code === 'image/invalid-type') {
                              toast.error('Formato não suportado. Utilize JPG, JPEG, PNG ou WebP.');
                            } else if (code === 'image/too-large') {
                              toast.error('A imagem excede o limite de 15 MB.');
                            } else if (code === 'image/empty' || code === 'image/decode-failed') {
                              toast.error('Não foi possível ler a imagem seleccionada.');
                            }
                          } finally {
                            setUploadingCover(false);
                          }
                        }}
                      />
                    </label>
                  </div>

                  {uploadingCover && (
                    <div className="w-full h-2 rounded-full bg-ivory-200 overflow-hidden">
                      <div
                        className="h-full bg-champagne-600 transition-all"
                        style={{ width: `${coverProgress}%` }}
                      />
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row items-start gap-3">
                    {editingBook.coverImageUrl && isSafeUrl(editingBook.coverImageUrl) && (
                      <div className="w-full sm:w-32 rounded-xl overflow-hidden border border-ivory-200 bg-white shrink-0">
                        <SmartImage
                          src={editingBook.coverImageUrl}
                          alt={editingBook.titlePt || 'Capa'}
                          disableFallback
                          imgClassName="max-h-40"
                          onOpenFull={() =>
                            setPreviewImage({
                              url: editingBook.coverImageUrl!,
                              title: editingBook.titlePt || 'Capa do Livro',
                              sectionLabel: t('admin.tabLibrary'),
                            })
                          }
                        />
                      </div>
                    )}
                    <div className="flex-1 w-full space-y-1.5">
                      <input
                        type="text"
                        placeholder={
                          editingBook.coverImageUrl?.startsWith('data:image/') ||
                          isFirestoreMediaUrl(editingBook.coverImageUrl)
                            ? t('admin.libraryCoverStoredHint')
                            : 'https://...'
                        }
                        value={
                          editingBook.coverImageUrl?.startsWith('data:image/') ||
                          isFirestoreMediaUrl(editingBook.coverImageUrl)
                            ? ''
                            : editingBook.coverImageUrl || ''
                        }
                        onChange={(e) =>
                          setEditingBook({
                            ...editingBook,
                            coverImageUrl: e.target.value,
                          })
                        }
                        className={inputClass}
                      />
                      <div className="flex flex-wrap gap-3">
                        {editingBook.coverImageUrl && isSafeUrl(editingBook.coverImageUrl) && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImage({
                                url: editingBook.coverImageUrl!,
                                title: editingBook.titlePt || 'Capa do Livro',
                                sectionLabel: t('admin.tabLibrary'),
                              })
                            }
                            className="text-xs font-semibold text-champagne-800 hover:underline"
                          >
                            Pré-visualizar Capa (Zoom)
                          </button>
                        )}
                        {editingBook.coverImageUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingBook({
                                ...editingBook,
                                coverImageUrl: '',
                                coverStoragePath: '',
                              })
                            }
                            className="text-xs font-semibold text-red-700 hover:underline"
                          >
                            {t('common.delete')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <div className="flex flex-wrap gap-5">
                  <label className="flex items-center gap-2 text-sm text-espresso-800">
                    <input
                      type="checkbox"
                      checked={editingBook.isPublished}
                      onChange={(e) =>
                        setEditingBook({ ...editingBook, isPublished: e.target.checked })
                      }
                    />
                    <span>{t('common.published')}</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm text-espresso-800">
                    <input
                      type="checkbox"
                      checked={Boolean(editingBook.isFeatured)}
                      onChange={(e) =>
                        setEditingBook({ ...editingBook, isFeatured: e.target.checked })
                      }
                    />
                    <span>{t('common.featured')}</span>
                  </label>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingBook(null)}
                    className="px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-300 bg-white text-[#102A43] text-sm font-semibold"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving || uploadingPdf || uploadingCover}
                    className="px-5 py-2.5 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold disabled:opacity-60 shadow-sm"
                  >
                    {saving ? t('common.saving') : t('common.save')}
                  </button>
                </div>
              </div>
            </form>
          )}

          {books.length === 0 ? (
            <div className="sacred-surface rounded-2xl p-8 text-center text-sm text-[#486581]">
              {t('admin.libraryNoBooks')}
            </div>
          ) : (
            <div className="space-y-3">
              {books.map((book) => {
                const sizeLabel = formatBookSize(book.fileSizeBytes);
                return (
                  <div
                    key={book.id}
                    className="sacred-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 text-[#0756B8] flex items-center justify-center shrink-0">
                        {book.coverImageUrl && isSafeUrl(book.coverImageUrl) ? (
                          <SmartImage
                            src={book.coverImageUrl}
                            alt={book.titlePt}
                            disableFallback
                            imgClassName="max-h-28"
                            onOpenFull={() =>
                              setPreviewImage({
                                url: book.coverImageUrl!,
                                title: getLocalizedField(lang, book.titlePt, book.titleEn),
                                sectionLabel: t('admin.tabLibrary'),
                              })
                            }
                          />
                        ) : (
                          <div className="h-24 flex items-center justify-center text-[#0756B8]">
                            <BookMarked size={20} />
                          </div>
                        )}
                      </div>
                      <div className="space-y-1">
                        <h3 className="font-display text-xl font-bold text-[#102A43]">
                          {getLocalizedField(lang, book.titlePt, book.titleEn)}
                        </h3>
                        <p className="text-xs text-[#486581]">
                          {book.author}
                          {book.publishedYear ? ` · ${book.publishedYear}` : ''}
                          {sizeLabel ? ` · PDF ${sizeLabel}` : ''}
                        </p>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#087F5B]">
                          {book.isPublished ? t('common.published') : t('common.draft')}
                          {book.isFeatured ? ` · ${t('common.featured')}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyActionId === `pub_book_${book.id}`}
                        onClick={async () => {
                          setBusyActionId(`pub_book_${book.id}`);
                          try {
                            await toggleBookPublished(book.id, !book.isPublished);
                            toast.success(t('admin.savedSuccess'));
                          } catch {
                            // Handled via handleFirestoreError
                          } finally {
                            setBusyActionId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-[#EBF3FD] text-[#102A43] text-xs font-semibold disabled:opacity-60"
                      >
                        {book.isPublished ? <EyeOff size={14} /> : <Eye size={14} />}
                        <span>
                          {book.isPublished
                            ? t('admin.libraryUnpublishBtn')
                            : t('admin.libraryPublishBtn')}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPdfProgress(0);
                          setCoverProgress(0);
                          setEditingBook(book);
                        }}
                        className="px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-[#EBF3FD] text-[#102A43] text-xs font-semibold"
                      >
                        {t('common.edit')}
                      </button>
                      <button
                        type="button"
                        disabled={busyActionId === `del_book_${book.id}`}
                        onClick={async () => {
                          setBusyActionId(`del_book_${book.id}`);
                          try {
                            await deleteBook(book);
                            toast.success(t('admin.deletedSuccess'));
                          } catch {
                            // Handled via handleFirestoreError
                          } finally {
                            setBusyActionId(null);
                          }
                        }}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-red-700 hover:bg-red-50 disabled:opacity-50"
                        aria-label={t('common.delete')}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PRAYER REQUESTS INBOX */}
      {activeTab === 'prayers' && hasSectionAccess('prayers') && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: t('common.all') },
                { id: 'pending', label: t('admin.statusPending') },
                { id: 'prayed', label: t('admin.statusPrayed') },
                { id: 'archived', label: t('admin.statusArchived') },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPrayerFilter(f.id)}
                className={cn(
                  'px-3.5 min-h-[44px] rounded-xl text-xs font-semibold transition-colors',
                  prayerFilter === f.id
                    ? 'brand-gradient-primary text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-[#334E68]'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {prayerRequests
              .filter((p) => prayerFilter === 'all' || p.status === prayerFilter)
              .map((req) => {
                const replyValue =
                  prayerReplyDrafts[req.id] !== undefined
                    ? prayerReplyDrafts[req.id]
                    : req.adminResponse || '';
                return (
                  <div key={req.id} className="sacred-surface rounded-2xl p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-base text-[#102A43]">
                          {req.fullName}
                        </h3>
                        <p className="text-xs text-[#486581] break-all">
                          {req.phone ? `${req.phone} · ` : ''}
                          {req.submittedByEmail ? `${req.submittedByEmail} · ` : ''}
                          {req.createdAt?.slice(0, 10)}
                        </p>
                      </div>
                      <span className="text-xs font-bold uppercase tracking-wider text-[#0756B8] shrink-0">
                        {req.status === 'pending'
                          ? t('admin.statusPending')
                          : req.status === 'prayed'
                            ? t('admin.statusPrayed')
                            : t('admin.statusArchived')}
                      </span>
                    </div>

                    <p className="text-sm text-[#334E68] leading-relaxed whitespace-pre-line">
                      {req.requestText}
                    </p>

                    {req.adminResponse && (
                      <div className="rounded-xl bg-[#E6F5F0] border border-[#087F5B]/25 p-3.5 space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#087F5B]">
                          {t('admin.prayerReplySavedLabel')}
                          {req.respondedByEmail ? ` · ${req.respondedByEmail}` : ''}
                          {req.respondedAt ? ` · ${req.respondedAt.slice(0, 10)}` : ''}
                        </p>
                        <p className="text-sm text-[#102A43] leading-relaxed whitespace-pre-line">
                          {req.adminResponse}
                        </p>
                      </div>
                    )}

                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#334E68]">
                        {t('admin.prayerReplyLabel')}
                      </label>
                      <textarea
                        rows={2}
                        maxLength={2000}
                        value={replyValue}
                        onChange={(e) =>
                          setPrayerReplyDrafts((prev) => ({
                            ...prev,
                            [req.id]: e.target.value,
                          }))
                        }
                        placeholder={t('admin.prayerReplyPlaceholder')}
                        className={inputClass}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={
                            busyActionId === `reply_${req.id}` || !replyValue.trim()
                          }
                          onClick={async () => {
                            setBusyActionId(`reply_${req.id}`);
                            try {
                              await replyToPrayerRequest(
                                req.id,
                                replyValue,
                                req.status === 'pending' ? 'prayed' : req.status
                              );
                              toast.success(t('admin.savedSuccess'));
                            } catch {
                              // Handled via handleFirestoreError
                            } finally {
                              setBusyActionId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-lg brand-gradient-primary text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50 shadow-sm"
                        >
                          <Check size={14} />
                          <span>{t('admin.prayerReplySendBtn')}</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {req.status !== 'prayed' && (
                        <button
                          type="button"
                          disabled={busyActionId === `prayed_${req.id}`}
                          onClick={async () => {
                            setBusyActionId(`prayed_${req.id}`);
                            try {
                              await updatePrayerRequestStatus(req.id, 'prayed');
                              toast.success(t('admin.savedSuccess'));
                            } catch {
                              // Handled via handleFirestoreError
                            } finally {
                              setBusyActionId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-lg bg-[#087F5B] text-white text-xs font-semibold disabled:opacity-60"
                        >
                          <Check size={14} />
                          <span>{t('admin.markPrayed')}</span>
                        </button>
                      )}
                      {req.status !== 'archived' && (
                        <button
                          type="button"
                          disabled={busyActionId === `arch_${req.id}`}
                          onClick={async () => {
                            setBusyActionId(`arch_${req.id}`);
                            try {
                              await updatePrayerRequestStatus(req.id, 'archived');
                              toast.success(t('admin.savedSuccess'));
                            } catch {
                              // Handled via handleFirestoreError
                            } finally {
                              setBusyActionId(null);
                            }
                          }}
                          className="px-3.5 min-h-[44px] rounded-lg bg-slate-100 hover:bg-slate-200 text-[#102A43] text-xs font-semibold disabled:opacity-60"
                        >
                          {t('admin.archive')}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyActionId === `del_prayer_${req.id}`}
                        onClick={async () => {
                          setBusyActionId(`del_prayer_${req.id}`);
                          try {
                            await deletePrayerRequest(req.id);
                            toast.success(t('admin.deletedSuccess'));
                          } catch {
                            // Handled via handleFirestoreError
                          } finally {
                            setBusyActionId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3.5 min-h-[44px] rounded-lg text-red-700 hover:bg-red-50 text-xs font-semibold ml-auto disabled:opacity-50"
                      >
                        <Trash2 size={14} />
                        <span>{t('common.delete')}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* TESTIMONIES MODERATION */}
      {activeTab === 'testimonies' && hasSectionAccess('testimonies') && (
        <div className="space-y-5">
          {editingTestimony && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (editingTestimony.titlePt.trim().length < 2) {
                  toast.error(t('testimonies.validationTitle'));
                  return;
                }
                if (editingTestimony.storyPt.trim().length < 10) {
                  toast.error(t('testimonies.validationStory'));
                  return;
                }
                setSaving(true);
                try {
                  await updateTestimony(editingTestimony.id, editingTestimony);
                  setEditingTestimony(null);
                  toast.success(t('admin.savedSuccess'));
                } catch {
                  // Handled via handleFirestoreError
                } finally {
                  setSaving(false);
                }
              }}
              className="sacred-surface rounded-3xl p-6 space-y-4"
            >
              <div className="space-y-4">
                <div>
                  <label className={labelClass}>Título *</label>
                  <input
                    required
                    minLength={2}
                    maxLength={200}
                    value={editingTestimony.titlePt}
                    onChange={(e) =>
                      setEditingTestimony({ ...editingTestimony, titlePt: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Relato *</label>
                  <textarea
                    required
                    minLength={10}
                    maxLength={3500}
                    rows={4}
                    value={editingTestimony.storyPt}
                    onChange={(e) =>
                      setEditingTestimony({ ...editingTestimony, storyPt: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTestimony(null)}
                  className="px-4 py-2 min-h-[44px] rounded-xl border border-slate-300 bg-white text-[#102A43] text-sm font-semibold"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
                >
                  {t('common.save')}
                </button>
              </div>
            </form>
          )}

          {allTestimonies.map((item) => (
            <div key={item.id} className="sacred-surface rounded-2xl p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#102A43]">
                    {item.titlePt}
                  </h3>
                  <p className="text-xs text-[#486581]">
                    {item.authorName}
                    {item.location ? ` · ${item.location}` : ''}
                  </p>
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#0756B8]">
                  {item.status === 'pending'
                    ? t('admin.statusPending')
                    : item.status === 'approved'
                      ? t('admin.statusApproved')
                      : t('admin.statusRejected')}
                </span>
              </div>

              <p className="text-sm text-[#334E68] leading-relaxed whitespace-pre-line">
                {item.storyPt}
              </p>

              <div className="flex flex-wrap gap-2 pt-2">
                {item.status !== 'approved' && (
                  <button
                    type="button"
                    disabled={busyActionId === `app_test_${item.id}`}
                    onClick={async () => {
                      setBusyActionId(`app_test_${item.id}`);
                      try {
                        await updateTestimony(item.id, { status: 'approved' });
                        toast.success(t('admin.savedSuccess'));
                      } catch {
                        // Handled via handleFirestoreError
                      } finally {
                        setBusyActionId(null);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-[#087F5B] text-white text-xs font-semibold disabled:opacity-60"
                  >
                    <Check size={14} />
                    <span>{t('admin.approve')}</span>
                  </button>
                )}
                {item.status !== 'rejected' && (
                  <button
                    type="button"
                    disabled={busyActionId === `rej_test_${item.id}`}
                    onClick={async () => {
                      setBusyActionId(`rej_test_${item.id}`);
                      try {
                        await updateTestimony(item.id, { status: 'rejected' });
                        toast.success(t('admin.savedSuccess'));
                      } catch {
                        // Handled via handleFirestoreError
                      } finally {
                        setBusyActionId(null);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-[#102A43] text-xs font-semibold disabled:opacity-60"
                  >
                    <X size={14} />
                    <span>{t('admin.reject')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditingTestimony(item)}
                  className="px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-[#EBF3FD] text-[#102A43] text-xs font-semibold"
                >
                  {t('common.edit')}
                </button>
                <button
                  type="button"
                  disabled={busyActionId === `del_test_${item.id}`}
                  onClick={async () => {
                    setBusyActionId(`del_test_${item.id}`);
                    try {
                      await deleteTestimony(item.id);
                      toast.success(t('admin.deletedSuccess'));
                    } catch {
                      // Handled via handleFirestoreError
                    } finally {
                      setBusyActionId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-4 min-h-[44px] rounded-xl text-red-700 hover:bg-red-50 text-xs font-semibold ml-auto disabled:opacity-50"
                >
                  <Trash2 size={15} />
                  <span>{t('common.delete')}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CHURCH MEMBERS DIRECTORY MANAGEMENT */}
      {activeTab === 'members' && hasSectionAccess('members') && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#486581] pointer-events-none"
                />
                <input
                  type="search"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder={t('admin.membersSearchPlaceholder')}
                  className={`${inputClass} pl-10`}
                />
              </div>
              <select
                value={memberStatusFilter}
                onChange={(e) =>
                  setMemberStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
                }
                className="px-3.5 min-h-[44px] rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#102A43]"
              >
                <option value="all">{t('common.all')}</option>
                <option value="active">{t('common.active')}</option>
                <option value="inactive">{t('common.inactive')}</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditingMember({
                  uid: '',
                  email: '',
                  fullName: '',
                  phone: '',
                  city: '',
                  status: 'active',
                  pastoralNotes: '',
                })
              }
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 shrink-0 shadow-sm"
            >
              <UserPlus size={16} />
              <span>{t('admin.membersAddBtn')}</span>
            </button>
          </div>

          {editingMember && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!editingMember.fullName.trim()) return;
                setSaving(true);
                try {
                  await saveMemberProfile(editingMember);
                  setEditingMember(null);
                  toast.success(t('admin.savedSuccess'));
                } catch {
                  // Handled by store
                } finally {
                  setSaving(false);
                }
              }}
              className="sacred-surface rounded-3xl p-6 space-y-4 border-2 border-[#0756B8]/35"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-bold text-[#102A43]">
                  {editingMember.uid ? t('admin.membersEditTitle') : t('admin.membersAddBtn')}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl hover:bg-slate-100 text-[#334E68]"
                  aria-label={t('common.close')}
                >
                  <X size={18} />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className={labelClass}>{t('prayer.fullName')} *</label>
                  <input
                    required
                    maxLength={160}
                    value={editingMember.fullName}
                    onChange={(e) =>
                      setEditingMember({ ...editingMember, fullName: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{t('adminLogin.emailLabel')}</label>
                  <input
                    type="email"
                    maxLength={180}
                    value={editingMember.email || ''}
                    onChange={(e) =>
                      setEditingMember({ ...editingMember, email: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{t('contact.phone')}</label>
                  <input
                    type="tel"
                    maxLength={60}
                    value={editingMember.phone || ''}
                    onChange={(e) =>
                      setEditingMember({ ...editingMember, phone: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{t('admin.membersCityLabel')}</label>
                  <input
                    maxLength={120}
                    value={editingMember.city || ''}
                    onChange={(e) =>
                      setEditingMember({ ...editingMember, city: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>{t('admin.accountStatusLabel')}</label>
                  <select
                    value={editingMember.status}
                    onChange={(e) =>
                      setEditingMember({
                        ...editingMember,
                        status: e.target.value as 'active' | 'inactive',
                      })
                    }
                    className={inputClass}
                  >
                    <option value="active">{t('common.active')}</option>
                    <option value="inactive">{t('common.inactive')}</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>{t('admin.membersNotesLabel')}</label>
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={editingMember.pastoralNotes || ''}
                    onChange={(e) =>
                      setEditingMember({ ...editingMember, pastoralNotes: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 min-h-[44px] rounded-xl brand-gradient-primary text-white text-sm font-semibold disabled:opacity-60 shadow-sm"
                >
                  {saving ? t('common.saving') : t('common.save')}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="px-5 min-h-[44px] rounded-xl border border-slate-300 bg-white text-[#102A43] text-sm font-semibold"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          )}

          {filteredMembers.length === 0 ? (
            <div className="sacred-surface rounded-2xl p-8 text-center text-sm text-[#486581]">
              {t('admin.membersEmpty')}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMembers.map((member) => {
                const linkedPrayers = prayerRequests.filter(
                  (p) => p.submittedByUid && p.submittedByUid === member.uid
                ).length;
                return (
                  <div
                    key={member.uid}
                    className="sacred-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-xl font-bold text-[#102A43]">
                          {member.fullName}
                        </h3>
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider',
                            member.status === 'active'
                              ? 'bg-[#E6F5F0] text-[#087F5B]'
                              : 'bg-slate-200 text-slate-700'
                          )}
                        >
                          {member.status === 'active' ? t('common.active') : t('common.inactive')}
                        </span>
                      </div>
                      <p className="text-xs text-[#486581] break-all">
                        {[member.email, member.phone, member.city].filter(Boolean).join(' · ') ||
                          `ID: ${member.uid}`}
                      </p>
                      {linkedPrayers > 0 && (
                        <p className="text-xs font-semibold text-[#0756B8]">
                          {linkedPrayers} {t('admin.tabPrayers').toLowerCase()}
                        </p>
                      )}
                      {member.pastoralNotes && (
                        <p className="text-xs text-[#334E68] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 mt-1">
                          {member.pastoralNotes}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingMember(member)}
                        className="px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-[#EBF3FD] text-[#102A43] text-xs font-semibold"
                      >
                        {t('common.edit')}
                      </button>
                      <button
                        type="button"
                        disabled={busyActionId === `toggle_mem_${member.uid}`}
                        onClick={async () => {
                          setBusyActionId(`toggle_mem_${member.uid}`);
                          try {
                            await saveMemberProfile({
                              ...member,
                              status: member.status === 'active' ? 'inactive' : 'active',
                            });
                            toast.success(t('admin.savedSuccess'));
                          } catch {
                            // Handled by store
                          } finally {
                            setBusyActionId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-xl border border-slate-300 bg-white text-xs font-semibold text-[#102A43] hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Power size={14} />
                        <span>
                          {member.status === 'active'
                            ? t('admin.deactivateBtn')
                            : t('admin.activateBtn')}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={busyActionId === `del_mem_${member.uid}`}
                        onClick={async () => {
                          setBusyActionId(`del_mem_${member.uid}`);
                          try {
                            await deleteMemberProfile(member.uid);
                            toast.success(t('admin.deletedSuccess'));
                          } catch {
                            // Handled by store
                          } finally {
                            setBusyActionId(null);
                          }
                        }}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-red-700 hover:bg-red-50 disabled:opacity-50"
                        aria-label={t('common.delete')}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CHURCH FUNDS – FINANCIAL MANAGEMENT */}
      {activeTab === 'finance' && hasFinanceAccess && <AdminFinanceManager />}

      {/* ADMINISTRATORS & PERMISSIONS MANAGEMENT (Super Admin Only) */}
      {activeTab === 'admins' && isSuperAdmin && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const cleanEmail = newAdminEmail.trim().toLowerCase();
              const cleanUid = newAdminUid.trim();
              if (!cleanEmail || !cleanEmail.includes('@')) {
                toast.error(t('adminLogin.enterValidEmail'));
                return;
              }
              if (adminCreationMode === 'email_password') {
                if (newAdminPassword.length < 6) {
                  toast.error(t('admin.passwordMinHint'));
                  return;
                }
              } else if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
                toast.error(t('admin.addAdminHint'));
                return;
              }

              setSaving(true);
              try {
                if (adminCreationMode === 'email_password') {
                  await createAdminAccountWithPassword({
                    email: cleanEmail,
                    password: newAdminPassword,
                    displayName: newAdminName,
                    role: newAdminRole,
                    status: newAdminStatus,
                    permissions: newAdminPermissions,
                    financeAccess:
                      newAdminRole === 'super_admin' ||
                      newAdminRole === 'treasurer' ||
                      (newAdminRole === 'editor' && newAdminPermissions.includes('finance')) ||
                      newAdminFinanceAccess,
                  });
                  toast.success(t('admin.adminCreatedVerificationSent'));
                } else {
                  await addAdminUser({
                    uid: cleanUid,
                    email: cleanEmail,
                    displayName: newAdminName,
                    role: newAdminRole,
                    status: newAdminStatus,
                    permissions: newAdminPermissions,
                    financeAccess:
                      newAdminRole === 'super_admin' ||
                      newAdminRole === 'treasurer' ||
                      (newAdminRole === 'editor' && newAdminPermissions.includes('finance')) ||
                      newAdminFinanceAccess,
                  });
                  toast.success(t('admin.savedSuccess'));
                }
                setNewAdminUid('');
                setNewAdminEmail('');
                setNewAdminPassword('');
                setNewAdminName('');
                setNewAdminRole('editor');
                setNewAdminStatus('active');
                setNewAdminPermissions(['content', 'media', 'events']);
                setNewAdminFinanceAccess(false);
              } catch (err) {
                if (!isPermissionDeniedError(err) && !(err instanceof Error && err.message.startsWith('{'))) {
                  toast.error(mapAdminAuthErrorMessage(err, lang));
                }
              } finally {
                setSaving(false);
              }
            }}
            className="sacred-surface rounded-3xl p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#102A43]">
                  {t('admin.addAdminTitle')}
                </h2>
                <p className="text-xs text-[#486581] mt-1">{t('admin.addAdminHint')}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setAdminCreationMode('email_password')}
                  className={cn(
                    'px-3.5 min-h-[44px] rounded-xl text-xs font-semibold transition-colors',
                    adminCreationMode === 'email_password'
                      ? 'brand-gradient-primary text-white shadow-sm'
                      : 'bg-slate-100 text-[#102A43]'
                  )}
                >
                  {t('admin.createModePassword')}
                </button>
                <button
                  type="button"
                  onClick={() => setAdminCreationMode('existing_uid')}
                  className={cn(
                    'px-3.5 min-h-[44px] rounded-xl text-xs font-semibold transition-colors',
                    adminCreationMode === 'existing_uid'
                      ? 'brand-gradient-primary text-white shadow-sm'
                      : 'bg-slate-100 text-[#102A43]'
                  )}
                >
                  {t('admin.createModeUid')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className={labelClass}>{t('admin.adminNameLabel')}</label>
                <input
                  placeholder={t('admin.adminNamePlaceholder')}
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>{t('adminLogin.emailLabel')} *</label>
                <input
                  required
                  type="email"
                  placeholder="admin@igreja.org"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  className={inputClass}
                />
              </div>

              {adminCreationMode === 'email_password' ? (
                <div>
                  <label className={labelClass}>{t('admin.initialPasswordLabel')} *</label>
                  <div className="relative">
                    <input
                      required
                      minLength={6}
                      type={newAdminShowPassword ? 'text' : 'password'}
                      placeholder={t('admin.passwordMinPlaceholder')}
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      className={`${inputClass} pr-11`}
                    />
                    <button
                      type="button"
                      onClick={() => setNewAdminShowPassword((prev) => !prev)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#486581]"
                      aria-label={t('adminLogin.showPassword')}
                    >
                      {newAdminShowPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <label className={labelClass}>Firebase UID *</label>
                  <input
                    required
                    placeholder="Firebase Auth UID"
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    className={inputClass}
                  />
                </div>
              )}

              <div>
                <label className={labelClass}>{t('admin.roleLabel')}</label>
                <select
                  value={newAdminRole}
                  onChange={(e) => {
                    const nextRole = e.target.value as AdminRole;
                    setNewAdminRole(nextRole);
                    if (nextRole === 'super_admin' || nextRole === 'treasurer') {
                      setNewAdminFinanceAccess(true);
                    }
                  }}
                  className={inputClass}
                >
                  <option value="super_admin">{t('admin.roleSuperAdmin')}</option>
                  <option value="admin">{t('admin.roleAdmin')}</option>
                  <option value="editor">{t('admin.roleEditor')}</option>
                  <option value="treasurer">{t('admin.roleTreasurer')}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div>
                <label className={labelClass}>{t('admin.accountStatusLabel')}</label>
                <select
                  value={newAdminStatus}
                  onChange={(e) => setNewAdminStatus(e.target.value as AdminStatus)}
                  className={inputClass}
                >
                  <option value="active">{t('common.active')}</option>
                  <option value="inactive">{t('common.inactive')}</option>
                </select>
              </div>

              {newAdminRole === 'admin' && (
                <label className="inline-flex items-center gap-2.5 text-sm text-[#102A43] cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={newAdminFinanceAccess}
                    onChange={(e) => setNewAdminFinanceAccess(e.target.checked)}
                    className="h-5 w-5 accent-[#0756B8]"
                  />
                  <span>{t('admin.financeAccessLabel')}</span>
                </label>
              )}
            </div>

            {newAdminRole === 'editor' && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#102A43]">
                  {t('admin.editorPermissionsLabel')}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {ALL_ADMIN_SECTION_PERMISSIONS.map((perm) => {
                    const checked = newAdminPermissions.includes(perm);
                    return (
                      <label
                        key={perm}
                        className="inline-flex items-center gap-2.5 px-3 py-2 min-h-[44px] rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#102A43] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setNewAdminPermissions((prev) =>
                                prev.includes(perm) ? prev : [...prev, perm]
                              );
                            } else {
                              setNewAdminPermissions((prev) => prev.filter((item) => item !== perm));
                            }
                          }}
                          className="h-4 w-4 accent-[#0756B8]"
                        />
                        <span>{sectionPermissionLabels[perm]}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <button
                type="submit"
                disabled={saving}
                className="px-6 min-h-[48px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 shadow-sm"
              >
                {saving ? t('common.saving') : t('admin.createAdminSubmit')}
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {adminUsers.map((adm) => {
              const isOwnerTarget =
                adm.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
              const admStatus: AdminStatus = adm.status === 'inactive' ? 'inactive' : 'active';
              const admPermissions = adm.permissions || [];
              const effectiveFinance =
                adm.role === 'super_admin' ||
                adm.role === 'treasurer' ||
                (adm.role === 'editor' && admPermissions.includes('finance')) ||
                Boolean(adm.financeAccess);
              const isExpanded = expandedAdminPermissionsUid === adm.uid;

              return (
                <div key={adm.uid} className="sacred-surface rounded-2xl p-5 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-sm text-[#102A43] break-all">
                          {adm.displayName ? `${adm.displayName} · ` : ''}
                          {adm.email}
                        </p>
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider',
                            admStatus === 'active'
                              ? 'bg-[#E6F5F0] text-[#087F5B]'
                              : 'bg-red-50 text-red-700'
                          )}
                        >
                          {admStatus === 'active' ? t('common.active') : t('common.inactive')}
                        </span>
                        {isOwnerTarget && (
                          <span className="px-2 py-0.5 rounded-md bg-[#FBF6EA] text-[#93691C] border border-[#D6A84F]/40 text-[11px] font-bold uppercase">
                            {t('admin.primaryOwnerBadge')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#486581] font-mono-tabular break-all">
                        UID: {adm.uid}
                        {adm.createdAt ? ` · ${adm.createdAt.slice(0, 10)}` : ''}
                      </p>
                      {adm.role === 'editor' && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {admPermissions.length === 0 ? (
                            <span className="text-xs text-[#93691C] font-medium">
                              {t('admin.noSectionsAssigned')}
                            </span>
                          ) : (
                            admPermissions.map((perm) => (
                              <span
                                key={perm}
                                className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-semibold text-[#334E68]"
                              >
                                {sectionPermissionLabels[perm]}
                              </span>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <select
                        value={adm.role}
                        disabled={busyActionId === `perm_adm_${adm.uid}` || isOwnerTarget}
                        onChange={async (e) => {
                          const nextRole = e.target.value as AdminRole;
                          setBusyActionId(`perm_adm_${adm.uid}`);
                          try {
                            await updateAdminPermissions(adm.uid, {
                              role: nextRole,
                              status: admStatus,
                              permissions:
                                nextRole === 'editor' && admPermissions.length === 0
                                  ? ['content', 'media']
                                  : admPermissions,
                              financeAccess:
                                nextRole === 'super_admin' ||
                                nextRole === 'treasurer' ||
                                Boolean(adm.financeAccess),
                            });
                            if (nextRole === 'editor') {
                              setExpandedAdminPermissionsUid(adm.uid);
                            }
                            toast.success(t('admin.savedSuccess'));
                          } catch {
                            // Handled by store
                          } finally {
                            setBusyActionId(null);
                          }
                        }}
                        className="px-3 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-[#102A43] disabled:opacity-60"
                      >
                        <option value="super_admin">{t('admin.roleSuperAdmin')}</option>
                        <option value="admin">{t('admin.roleAdmin')}</option>
                        <option value="editor">{t('admin.roleEditor')}</option>
                        <option value="treasurer">{t('admin.roleTreasurer')}</option>
                      </select>

                      {adm.role === 'editor' && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAdminPermissionsUid(isExpanded ? null : adm.uid)
                          }
                          className="px-3.5 min-h-[44px] rounded-xl bg-[#EBF3FD] text-[#0756B8] text-xs font-semibold"
                        >
                          {t('admin.editSectionsBtn')}
                        </button>
                      )}

                      {adm.role === 'admin' && (
                        <label className="inline-flex items-center gap-2 px-3 min-h-[44px] rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#334E68] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={effectiveFinance}
                            disabled={busyActionId === `perm_adm_${adm.uid}`}
                            onChange={async (e) => {
                              setBusyActionId(`perm_adm_${adm.uid}`);
                              try {
                                await updateAdminPermissions(adm.uid, {
                                  role: adm.role,
                                  status: admStatus,
                                  financeAccess: e.target.checked,
                                });
                                toast.success(t('admin.savedSuccess'));
                              } catch {
                                // Handled by store
                              } finally {
                                setBusyActionId(null);
                              }
                            }}
                            className="h-4 w-4 accent-[#0756B8]"
                          />
                          <span>{t('admin.financeAccessLabel')}</span>
                        </label>
                      )}

                      {!isOwnerTarget && (
                        <button
                          type="button"
                          disabled={busyActionId === `status_adm_${adm.uid}`}
                          onClick={async () => {
                            const nextStatus: AdminStatus =
                              admStatus === 'active' ? 'inactive' : 'active';
                            setBusyActionId(`status_adm_${adm.uid}`);
                            try {
                              await updateAdminPermissions(adm.uid, {
                                role: adm.role,
                                status: nextStatus,
                                permissions: admPermissions,
                                financeAccess: effectiveFinance,
                              });
                              toast.success(t('admin.savedSuccess'));
                            } catch {
                              // Handled by store
                            } finally {
                              setBusyActionId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-xl border border-slate-300 bg-white text-xs font-semibold text-[#102A43] hover:bg-slate-50 disabled:opacity-50"
                        >
                          <Power size={14} />
                          <span>
                            {admStatus === 'active'
                              ? t('admin.deactivateBtn')
                              : t('admin.activateBtn')}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busyActionId === `reset_adm_${adm.uid}`}
                        onClick={async () => {
                          setBusyActionId(`reset_adm_${adm.uid}`);
                          try {
                            await sendAdminPasswordReset(adm.email);
                            toast.success(t('adminLogin.resetSentToast'));
                          } catch (err) {
                            toast.error(mapAdminAuthErrorMessage(err, lang));
                          } finally {
                            setBusyActionId(null);
                          }
                        }}
                        title={t('admin.sendPasswordResetBtn')}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-xl bg-slate-100 text-[#102A43] hover:bg-[#EBF3FD] text-xs font-semibold disabled:opacity-50"
                      >
                        <KeyRound size={14} />
                        <span className="hidden sm:inline">{t('admin.sendPasswordResetBtn')}</span>
                      </button>

                      {!isOwnerTarget && (
                        <button
                          type="button"
                          disabled={busyActionId === `del_adm_${adm.uid}`}
                          onClick={async () => {
                            setBusyActionId(`del_adm_${adm.uid}`);
                            try {
                              await removeAdminUser(adm.uid);
                              toast.success(t('admin.deletedSuccess'));
                            } catch {
                              // Handled via handleFirestoreError
                            } finally {
                              setBusyActionId(null);
                            }
                          }}
                          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-red-700 hover:bg-red-50 disabled:opacity-50"
                          aria-label={t('common.delete')}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>

                  {adm.role === 'editor' && isExpanded && (
                    <div className="pt-3 border-t border-slate-200 space-y-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#334E68]">
                        {t('admin.editorPermissionsLabel')}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {ALL_ADMIN_SECTION_PERMISSIONS.map((perm) => {
                          const checked = admPermissions.includes(perm);
                          return (
                            <label
                              key={perm}
                              className="inline-flex items-center gap-2.5 px-3 py-2 min-h-[44px] rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#102A43] cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={busyActionId === `perm_adm_${adm.uid}`}
                                onChange={async (e) => {
                                  const nextPerms = e.target.checked
                                    ? [...admPermissions, perm]
                                    : admPermissions.filter((p) => p !== perm);
                                  setBusyActionId(`perm_adm_${adm.uid}`);
                                  try {
                                    await updateAdminPermissions(adm.uid, {
                                      role: 'editor',
                                      status: admStatus,
                                      permissions: nextPerms,
                                      financeAccess: nextPerms.includes('finance'),
                                    });
                                    toast.success(t('admin.savedSuccess'));
                                  } catch {
                                    // Handled by store
                                  } finally {
                                    setBusyActionId(null);
                                  }
                                }}
                                className="h-4 w-4 accent-[#0756B8]"
                              />
                              <span>{sectionPermissionLabels[perm]}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ImagePreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
      />
        </div>
      </div>
    </div>
  );
};
