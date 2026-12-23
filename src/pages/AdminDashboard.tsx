import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  BookMarked,
  BookOpen,
  Calendar,
  Check,
  CheckCheck,
  Database,
  Eye,
  EyeOff,
  FileEdit,
  FileText,
  Globe,
  HeartHandshake,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquareQuote,
  Plus,
  Power,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useChurchStore } from '../store';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  getFirebaseErrorCode,
  getStorageErrorCode,
  isPermissionDeniedError,
  uploadPdfBookFile,
} from '../lib/firebase';
import {
  AdminRole,
  AdminSectionPermission,
  ALL_ADMIN_SECTION_PERMISSIONS,
  Announcement,
  BookCategory,
  ChurchEvent,
  ChurchSchedule,
  DigitalBook,
  MemberProfile,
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
import { MinistryLogo } from '../components/MinistryLogo';
import { ImagePreviewModal, PreviewImagePayload } from '../components/ImagePreviewModal';
import { SyncStatusBadge } from '../components/SyncStatusBadge';
import { RefreshButton } from '../components/RefreshButton';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { AdminLoginPage } from './AdminLoginPage';
import {
  isFirestoreMediaUrl,
  isSafePdfUrl,
  isSafeUrl,
  OFFICIAL_LOGO_PATH,
} from '../lib/imageUtils';
import { getLocalizedField } from '../lib/autoTranslate';
import { TranslatedText, useTranslationEngine } from '../lib/translationProvider';
import { cn } from '../lib/utils';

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
  const { t } = useTranslation();
  const { lang } = useTranslationEngine();
  const isEn = lang === 'en';
  const {
    siteContent,
    schedules,
    announcements,
    sermons,
    events,
    allTestimonies,
    prayerRequests,
    members,
    admins,
    books,
    mediaAssets,
    hasFirestoreSeed,
    adminAuthState,
    adminAuthenticated,
    adminUser,
    adminRecord,
    isAdmin,
    isSuperAdmin,
    hasFinanceAccess,
    hasSectionAccess,
    syncConnectionState,
    lastSyncedAt,
    recentSyncEvents,
    unreadSyncCount,
    isRefreshing,
    markSyncEventsRead,
    refreshAdminData,
    logoutAdmin,
    changeAdminPassword,
    createAdminAccount,
    updateAdminAccount,
    setAdminAccountStatus,
    deleteAdminAccount,
    sendPasswordResetToAdmin,
    saveSiteContent,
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
    saveMemberProfile,
    deleteMemberProfile,
    initializeMinistryDefaults,
  } = useChurchStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [contentDraft, setContentDraft] = useState<SiteContent>(siteContent);
  const [saving, setSaving] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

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
  // Individual admin password change form
  const [currentSharedPwd, setCurrentSharedPwd] = useState('');
  const [newSharedPwd, setNewSharedPwd] = useState('');
  const [confirmSharedPwd, setConfirmSharedPwd] = useState('');
  const [showCurrentSharedPwd, setShowCurrentSharedPwd] = useState(false);
  const [showNewSharedPwd, setShowNewSharedPwd] = useState(false);
  const [showConfirmSharedPwd, setShowConfirmSharedPwd] = useState(false);
  const [pwdChangeError, setPwdChangeError] = useState<string | null>(null);
  const [changingSharedPwd, setChangingSharedPwd] = useState(false);

  // Individual administrator account management (super_admin only)
  const [adminCreateMode, setAdminCreateMode] = useState<'password' | 'uid'>('password');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [showNewAdminPwd, setShowNewAdminPwd] = useState(false);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>('editor');
  const [newAdminFinance, setNewAdminFinance] = useState(false);
  const [newAdminPermissions, setNewAdminPermissions] = useState<AdminSectionPermission[]>([
    'content',
    'media',
    'events',
  ]);
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [createAdminError, setCreateAdminError] = useState<string | null>(null);
  const [editingAdminSectionsUid, setEditingAdminSectionsUid] = useState<string | null>(null);
  const [editingAdminSections, setEditingAdminSections] = useState<AdminSectionPermission[]>([]);
  const [confirmRemoveAdminUid, setConfirmRemoveAdminUid] = useState<string | null>(null);

  useEffect(() => {
    setContentDraft(siteContent);
  }, [siteContent]);

  const pendingPrayersCount = prayerRequests.filter((p) => p.status === 'pending').length;
  const pendingTestimoniesCount = allTestimonies.filter((item) => item.status === 'pending').length;
  const approvedTestimoniesCount = allTestimonies.filter((item) => item.status === 'approved').length;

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
      hasSectionAccess('events') ||
      hasSectionAccess('library')
    ) {
      list.push({ id: 'media', label: t('admin.tabMedia'), icon: <ImageIcon size={16} /> });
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
    if (adminAuthenticated) {
      list.push({ id: 'admins', label: t('admin.tabSecurity'), icon: <KeyRound size={16} /> });
    }
    return list;
  }, [
    isAdmin,
    adminAuthenticated,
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

  if (adminAuthState === 'INITIALIZING') {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
        {t('common.loading')}
      </div>
    );
  }

  if (adminAuthState !== 'AUTHENTICATED' || !adminAuthenticated) {
    return <AdminLoginPage onNavigate={onNavigate} />;
  }

  const handleLogout = async () => {
    await logoutAdmin();
    toast.success(t('adminLogin.loggedOutSuccess'), { id: 'admin-auth-toast' });
    onNavigate?.('admin-login');
  };

  const getAdminRoleLabel = (role?: AdminRole): string => {
    switch (role) {
      case 'super_admin':
        return t('admin.roleSuperAdmin');
      case 'editor':
        return t('admin.roleEditor');
      case 'treasurer':
        return t('admin.roleTreasurer');
      default:
        return t('admin.roleAdmin');
    }
  };

  const getSectionPermissionLabel = (section: AdminSectionPermission): string => {
    switch (section) {
      case 'content':
        return t('admin.tabContent');
      case 'media':
        return t('admin.tabMedia');
      case 'schedules':
        return t('admin.tabSchedules');
      case 'sermons':
        return t('admin.tabSermons');
      case 'library':
        return t('admin.tabLibrary');
      case 'events':
        return t('admin.tabEvents');
      case 'prayers':
        return t('admin.tabPrayers');
      case 'testimonies':
        return t('admin.tabTestimonies');
      case 'members':
        return t('admin.tabMembers');
      case 'finance':
        return t('admin.tabFinance');
    }
  };

  const currentRoleLabel = `${getAdminRoleLabel(adminRecord?.role)}${
    adminRecord?.displayName || adminUser?.email
      ? ` · ${adminRecord?.displayName || adminUser?.email}`
      : ''
  }`;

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
    'w-full px-3.5 py-2.5 rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[13px] sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A] min-h-[36px]';
  const labelClass = 'block text-xs font-bold uppercase tracking-wider text-[#243B32] mb-1';

  const overviewStats = [
    ...(hasSectionAccess('media') || hasSectionAccess('content')
      ? [{ label: t('admin.tabMedia'), count: mediaAssets.length, tab: 'media' as AdminTab }]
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
    <div className="max-w-[1440px] mx-auto px-4 sm:px-3.5 lg:px-4 py-3 sm:py-2">
      <div className="flex flex-col lg:flex-row gap-2.5 lg:gap-3 items-start">
        {/* Desktop SaaS Sidebar Navigation */}
        <aside className="hidden lg:flex lg:w-56 shrink-0 flex-col bg-[#075B46] dark:bg-[#091B14] text-white rounded-xl p-2.5 shadow-lg sticky top-[62px] max-h-[calc(100dvh-4.75rem)] border border-[#C9A227]/25 relative overflow-hidden">
          <div
            className="pointer-events-none select-none absolute -right-10 -bottom-10 flex items-center justify-center"
            aria-hidden="true"
          >
            <MinistryLogo
              logoImageUrl={siteContent.logoImageUrl}
              variant="watermark"
              tone="dark-bg"
              className="w-36 h-36 opacity-[0.06]"
            />
          </div>
          <div className="relative z-10 px-2 pt-0.5 pb-2.5 border-b border-white/10 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2 py-0.5 rounded-md bg-[#C9A227]/20 text-[#E2C879] border border-[#C9A227]/40 text-[10px] font-bold uppercase tracking-wider">
                {currentRoleLabel}
              </span>
            </div>
            <p className="text-[11px] font-medium text-[#DCECE5]/80 truncate">
              {t('adminLogin.sharedSessionSubtitle')}
            </p>
            <h2 className="font-display text-[13.5px] font-bold text-white leading-tight">
              {t('admin.title')}
            </h2>
          </div>

          <nav
            aria-label={t('admin.title')}
            className="flex-1 overflow-y-auto custom-scrollbar space-y-0.5 my-2 pr-0.5"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'w-full min-h-[32px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all text-left',
                  activeTab === tab.id
                    ? 'bg-white/15 text-[#E2C879] border border-[#C9A227]/45 shadow-sm'
                    : 'text-[#DCECE5] hover:bg-white/10 hover:text-white border border-transparent'
                )}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className={cn('shrink-0', activeTab === tab.id ? 'text-[#E2C879]' : 'text-white/85')}>
                    {tab.icon}
                  </span>
                  <span className="truncate">{tab.label}</span>
                </span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={cn(
                      'px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0',
                      activeTab === tab.id
                        ? 'bg-[#C9A227] text-[#091B14]'
                        : 'bg-[#C9A227] text-[#091B14]'
                    )}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <div className="pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="w-full min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-xs font-semibold text-white transition-colors"
            >
              <LogOut size={14} />
              <span>{t('admin.signOutBtn')}</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace Canvas */}
        <div className="flex-1 min-w-0 w-full space-y-2.5">
          {/* Mobile & Tablet Header + Scrollable Tabs */}
          <div className="lg:hidden space-y-4">
            <div className="relative overflow-hidden rounded-xl bg-[#075B46] dark:bg-[#091B14] border border-[#C9A227]/25 text-white p-3 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div
                className="pointer-events-none select-none absolute -right-8 -bottom-10 flex items-center justify-center"
                aria-hidden="true"
              >
                <MinistryLogo
                  logoImageUrl={siteContent.logoImageUrl}
                  variant="watermark"
                  tone="dark-bg"
                  className="w-40 h-40 opacity-[0.07]"
                />
              </div>
              <div className="relative z-10 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#C9A227]/20 text-[#E2C879] border border-[#C9A227]/40 text-[11px] font-bold uppercase tracking-wider">
                    {currentRoleLabel}
                  </span>
                  <SyncStatusBadge
                    state={syncConnectionState}
                    lastSyncedAt={lastSyncedAt}
                    tone="dark"
                  />
                </div>
                <p className="text-xs font-medium text-[#DCECE5]/85 truncate">
                  {t('adminLogin.sharedSessionSubtitle')}
                </p>
                <h1 className="font-display text-[16px] font-bold text-white">
                  {t('admin.title')}
                </h1>
                <p className="text-xs text-[#DCECE5]/85">{t('admin.subtitle')}</p>
              </div>

              <div className="relative z-10 flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <ThemeSwitcher iconOnly tone="dark" />
                <RefreshButton
                  onRefresh={() => refreshAdminData()}
                  isRefreshing={isRefreshing}
                  tone="dark"
                />
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center justify-center gap-2 px-4 min-h-[34px] sm:min-h-[36px] rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-sm font-semibold text-white"
                >
                  <LogOut size={16} />
                  <span>{t('admin.signOutBtn')}</span>
                </button>
              </div>
            </div>

            {/* Collapsible Mobile Sidebar Navigation Menu */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setMobileNavOpen((prev) => !prev)}
                aria-expanded={mobileNavOpen}
                aria-label={mobileNavOpen ? t('admin.mobileMenuClose') : t('admin.mobileMenuOpen')}
                className="w-full min-h-[38px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] text-[#243B32] dark:text-[#F4F8F5] shadow-xs transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#D6B34A] flex items-center justify-center shrink-0">
                    {mobileNavOpen ? <X size={16} /> : <Menu size={16} />}
                  </span>
                  <span className="text-sm font-semibold truncate">
                    {activeTabObj?.label || t('admin.sectionsMenuLabel')}
                  </span>
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#075B46] dark:text-[#D6B34A] shrink-0">
                  {mobileNavOpen ? t('nav.close') : t('nav.menu')}
                </span>
              </button>

              {mobileNavOpen && (
                <nav
                  aria-label={t('admin.sectionsMenuLabel')}
                  className="rounded-xl bg-[#075B46] dark:bg-[#091B14] border border-[#C9A227]/30 p-3 shadow-lg space-y-1 max-h-[60dvh] overflow-y-auto custom-scrollbar"
                >
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab.id);
                        setMobileNavOpen(false);
                      }}
                      className={cn(
                        'w-full min-h-[36px] flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all text-left',
                        activeTab === tab.id
                          ? 'bg-white/15 text-[#E2C879] border border-[#C9A227]/45'
                          : 'text-[#DCECE5] hover:bg-white/10 hover:text-white border border-transparent'
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className={cn('shrink-0', activeTab === tab.id ? 'text-[#E2C879]' : 'text-white/85')}>
                          {tab.icon}
                        </span>
                        <span className="truncate">{tab.label}</span>
                      </span>
                      {typeof tab.badge === 'number' && tab.badge > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-[#C9A227] text-[#091B14] shrink-0">
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </nav>
              )}

              {/* Quick Horizontal Tab Strip (scrollable cleanly inside viewport) */}
              <div className="flex max-w-full overflow-x-auto gap-2 pb-1 custom-scrollbar">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setMobileNavOpen(false);
                    }}
                    className={cn(
                      'inline-flex items-center gap-2 px-3.5 min-h-[36px] shrink-0 rounded-xl text-xs sm:text-sm font-semibold transition-colors',
                      activeTab === tab.id
                        ? 'brand-gradient-primary text-white shadow-sm ring-1 ring-[#C9A227]/40'
                        : 'bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] text-[#243B32] dark:text-[#F4F8F5] hover:border-[#0B7659]/50'
                    )}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                    {typeof tab.badge === 'number' && tab.badge > 0 && (
                      <span className="ml-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-[#C9A227] text-[#091B14]">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Desktop Workspace Header Bar */}
          <div className="hidden lg:flex sacred-surface rounded-xl p-3 items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#075B46] dark:text-[#57C99E]">
                {activeTabObj?.label || t('admin.title')}
              </p>
              <h1 className="font-display text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
                {activeTabObj?.label || t('admin.title')}
              </h1>
              <p className="text-sm text-[#64766D] dark:text-[#B6C9BE]">{t('admin.subtitle')}</p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <ThemeSwitcher iconOnly tone="light" />
              <RefreshButton
                onRefresh={() => refreshAdminData()}
                isRefreshing={isRefreshing}
                tone="light"
              />
              <SyncStatusBadge
                state={syncConnectionState}
                lastSyncedAt={lastSyncedAt}
                tone="light"
              />
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5] shrink-0">
                <ShieldCheck size={14} className="text-[#075B46] dark:text-[#D6B34A]" />
                <span>{currentRoleLabel}</span>
              </div>
            </div>
          </div>

          {/* Init Firestore Banner */}
          {hasSectionAccess('content') && !hasFirestoreSeed && (
            <div className="rounded-xl bg-[#DCECE5] dark:bg-[#11241C] border border-[#0B7659]/30 dark:border-[#16805E]/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5] flex items-center gap-2">
                  <Database size={18} className="text-[#0B7659] dark:text-[#6CD0A9]" />
                  <span>{t('admin.initBannerTitle')}</span>
                </h2>
                <p className="text-sm text-[#243B32] dark:text-[#F4F8F5]">{t('admin.initBannerDesc')}</p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleInitDefaults}
                className="px-3 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 shrink-0 disabled:opacity-60 shadow-sm"
              >
                {saving ? t('common.saving') : t('admin.initBtn')}
              </button>
            </div>
          )}

          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-2.5">
              {(hasSectionAccess('prayers') || hasSectionAccess('testimonies')) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {hasSectionAccess('prayers') && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('prayers')}
                      className="sacred-surface rounded-xl p-3 text-left hover:border-[#C9A227]/70 hover:shadow-md transition-all border-t-2 border-t-[#C9A227]"
                    >
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                        {t('admin.pendingPrayersLabel')}
                      </p>
                      <p className="font-display text-lg font-bold text-[#243B32] dark:text-[#F4F8F5] font-mono-tabular mt-1">
                        {pendingPrayersCount}
                      </p>
                    </button>
                  )}
                  {hasSectionAccess('testimonies') && (
                    <>
                      <button
                        type="button"
                        onClick={() => setActiveTab('testimonies')}
                        className="sacred-surface rounded-xl p-3 text-left hover:border-[#0B7659]/60 hover:shadow-md transition-all border-t-2 border-t-[#0B7659]"
                      >
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                          {t('admin.pendingTestimoniesLabel')}
                        </p>
                        <p className="font-display text-lg font-bold text-[#243B32] dark:text-[#F4F8F5] font-mono-tabular mt-1">
                          {pendingTestimoniesCount}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('testimonies')}
                        className="sacred-surface rounded-xl p-3 text-left hover:border-[#16805E]/60 hover:shadow-md transition-all border-t-2 border-t-[#16805E]"
                      >
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                          {t('admin.approvedTestimoniesLabel')}
                        </p>
                        <p className="font-display text-lg font-bold text-[#243B32] dark:text-[#F4F8F5] font-mono-tabular mt-1">
                          {approvedTestimoniesCount}
                        </p>
                      </button>
                    </>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2.5">
                {overviewStats.map((stat, idx) => {
                  const topBorders = [
                    'border-t-[#075B46] dark:border-t-[#16805E]',
                    'border-t-[#0B7659] dark:border-t-[#16805E]',
                    'border-t-[#C9A227] dark:border-t-[#D6B34A]',
                    'border-t-[#064536] dark:border-t-[#D6B34A]',
                  ];
                  return (
                    <button
                      key={stat.tab}
                      type="button"
                      onClick={() => setActiveTab(stat.tab)}
                      className={cn(
                        'sacred-surface rounded-xl p-2.5 text-left hover:border-[#C9A227]/60 hover:shadow-md transition-all space-y-1 min-h-[76px] border-t-2',
                        topBorders[idx % topBorders.length]
                      )}
                    >
                      <p className="text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                        {stat.label}
                      </p>
                      <p className="font-display text-xl font-bold text-[#243B32] dark:text-[#F4F8F5] font-mono-tabular">
                        {stat.count}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Compact Real-Time Live Activity Feed */}
              <section className="sacred-surface rounded-xl p-3 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <Activity size={18} className="text-[#075B46] dark:text-[#57C99E] shrink-0" />
                      <h2 className="font-display text-[14px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                        {t('admin.liveActivityTitle')}
                      </h2>
                      {unreadSyncCount > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-[#C9A227] dark:bg-[#D6B34A] text-[#091B14] text-[11px] font-bold font-mono-tabular">
                          {unreadSyncCount}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                      {t('admin.liveActivitySubtitle')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
                    <RefreshButton
                      onRefresh={() => refreshAdminData()}
                      isRefreshing={isRefreshing}
                      tone="light"
                      size="sm"
                    />
                    {unreadSyncCount > 0 && (
                      <button
                        type="button"
                        onClick={markSyncEventsRead}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5]"
                      >
                        <CheckCheck size={14} className="text-[#075B46] dark:text-[#57C99E]" />
                        <span>{t('admin.markAllRead')}</span>
                      </button>
                    )}
                  </div>
                </div>

                {recentSyncEvents.length === 0 ? (
                  <p className="text-sm text-[#64766D] dark:text-[#B6C9BE] py-1.5 border-t border-[#D6E5DC] dark:border-[#294638]">
                    {t('admin.liveActivityEmpty')}
                  </p>
                ) : (
                  <ul className="divide-y divide-[#D6E5DC] dark:divide-[#294638] border-t border-[#D6E5DC] dark:border-[#294638] max-h-72 overflow-y-auto custom-scrollbar">
                    {recentSyncEvents.slice(0, 12).map((ev) => {
                      const timeLabel = ev.createdAt
                        ? new Date(ev.createdAt).toLocaleTimeString(
                            lang === 'en' ? 'en-US' : 'pt-PT',
                            { hour: '2-digit', minute: '2-digit' }
                          )
                        : '';
                      return (
                        <li
                          key={ev.id}
                          className="py-2.5 flex items-start justify-between gap-3 text-xs sm:text-sm"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-medium text-[#243B32] dark:text-[#F4F8F5] break-words">
                              <TranslatedText
                                text={ev.summary}
                                context="Real-time administrative activity log notification"
                              />
                            </p>
                            <p className="text-[11px] text-[#64766D] dark:text-[#B6C9BE] truncate">
                              {ev.actorName || ev.actorEmail}
                            </p>
                          </div>
                          {timeLabel && (
                            <span className="text-[11px] text-[#64766D] dark:text-[#B6C9BE] font-mono-tabular whitespace-nowrap shrink-0 pt-0.5">
                              {timeLabel}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* Appearance & Theme Settings Card */}
              <section className="sacred-surface rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <h2 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                    {t('theme.label')}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#64766D] dark:text-[#B6C9BE]">
                    {t('theme.description')}
                  </p>
                </div>
                <ThemeSwitcher variant="segmented" />
              </section>
            </div>
          )}

      {/* MEDIA & IMAGE MANAGER */}
      {activeTab === 'media' &&
        (hasSectionAccess('media') ||
          hasSectionAccess('content') ||
          hasSectionAccess('events') ||
          hasSectionAccess('library')) && <AdminMediaManager />}

      {/* INSTITUTIONAL CONTENT & IMAGES */}
      {activeTab === 'content' && hasSectionAccess('content') && (
        <form onSubmit={handleSaveSiteContent} className="sacred-surface rounded-xl p-3.5 space-y-3">
          <div className="rounded-xl bg-[#DCECE5] dark:bg-[#11241C] border border-[#0B7659]/25 px-4 py-1.5 flex items-start gap-2.5 text-xs sm:text-sm text-[#243B32] dark:text-[#F4F8F5]">
            <Globe size={17} className="text-[#0B7659] dark:text-[#6CD0A9] shrink-0 mt-0.5" />
            <span>{t('admin.bilingualHint')}</span>
          </div>
          {/* Media */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 pb-3 border-b border-[#D6E5DC] dark:border-[#294638]">
            <div className="space-y-2">
              <ImageField
                label={isEn ? 'Official Logo' : 'Logo Oficial'}
                value={contentDraft.logoImageUrl}
                onChange={(val) => setContentDraft({ ...contentDraft, logoImageUrl: val })}
                section="institutional"
                assetTitle={isEn ? 'Official Ministry Logo' : 'Logo Oficial do Ministério'}
              />
              {contentDraft.logoImageUrl !== OFFICIAL_LOGO_PATH && (
                <button
                  type="button"
                  onClick={() =>
                    setContentDraft({ ...contentDraft, logoImageUrl: OFFICIAL_LOGO_PATH })
                  }
                  className="text-xs font-semibold text-[#0B7659] dark:text-[#6CD0A9] hover:text-[#243B32] underline"
                >
                  {t('admin.restoreOfficialLogo')}
                </button>
              )}
            </div>
            <ImageField
              label={isEn ? 'Main Image (Hero)' : 'Imagem Principal (Hero)'}
              value={contentDraft.heroImageUrl}
              onChange={(val) => setContentDraft({ ...contentDraft, heroImageUrl: val })}
              section="institutional"
              assetTitle={isEn ? 'Main Image (Hero)' : 'Imagem Principal (Hero)'}
            />
            <ImageField
              label={isEn ? 'Leadership Image' : 'Imagem da Liderança'}
              value={contentDraft.leadershipImageUrl}
              onChange={(val) => setContentDraft({ ...contentDraft, leadershipImageUrl: val })}
              section="institutional"
              assetTitle={isEn ? 'Pastoral Leadership Image' : 'Imagem da Liderança Pastoral'}
            />
          </div>

          {/* Hero & Slogan */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div>
              <label className={labelClass}>{isEn ? 'Institutional Slogan *' : 'Slogan Institucional *'}</label>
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
              <label className={labelClass}>{isEn ? 'Main Heading (Hero) *' : 'Título Principal (Hero) *'}</label>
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
              <label className={labelClass}>{isEn ? 'Main Subtitle (Hero)' : 'Subtítulo Principal (Hero)'}</label>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-4 border-t border-[#D6E5DC] dark:border-[#294638]">
            <div>
              <label className={labelClass}>{isEn ? 'Welcome Message' : 'Mensagem de Boas-Vindas'}</label>
              <textarea
                rows={4}
                maxLength={2500}
                value={contentDraft.welcomeMessagePt}
                onChange={(e) => setContentDraft({ ...contentDraft, welcomeMessagePt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{isEn ? 'Leadership Message' : 'Mensagem da Liderança'}</label>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-4 border-t border-[#D6E5DC] dark:border-[#294638]">
            <div className="md:col-span-2">
              <label className={labelClass}>{isEn ? 'Ministry History' : 'História do Ministério'}</label>
              <textarea
                rows={4}
                maxLength={4000}
                value={contentDraft.aboutHistoryPt}
                onChange={(e) => setContentDraft({ ...contentDraft, aboutHistoryPt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{isEn ? 'Mission' : 'Missão'}</label>
              <textarea
                rows={3}
                maxLength={1500}
                value={contentDraft.aboutMissionPt}
                onChange={(e) => setContentDraft({ ...contentDraft, aboutMissionPt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{isEn ? 'Vision' : 'Visão'}</label>
              <textarea
                rows={3}
                maxLength={1500}
                value={contentDraft.aboutVisionPt}
                onChange={(e) => setContentDraft({ ...contentDraft, aboutVisionPt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{isEn ? 'Christian Values' : 'Valores Cristãos'}</label>
              <textarea
                rows={3}
                maxLength={2500}
                value={contentDraft.aboutValuesPt}
                onChange={(e) => setContentDraft({ ...contentDraft, aboutValuesPt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{isEn ? 'Ministry Objectives' : 'Objectivos Ministeriais'}</label>
              <textarea
                rows={3}
                maxLength={2500}
                value={contentDraft.aboutObjectivesPt}
                onChange={(e) => setContentDraft({ ...contentDraft, aboutObjectivesPt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>{isEn ? 'Pastoral Team' : 'Equipa Pastoral'}</label>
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-4 border-t border-[#D6E5DC] dark:border-[#294638]">
            <div>
              <label className={labelClass}>{isEn ? 'Phone' : 'Telefone'}</label>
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
              <label className={labelClass}>{isEn ? 'Email Address' : 'Correio Electrónico'}</label>
              <input
                type="email"
                maxLength={160}
                value={contentDraft.contactEmail}
                onChange={(e) => setContentDraft({ ...contentDraft, contactEmail: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>{isEn ? 'Church Physical Address' : 'Endereço Físico da Igreja'}</label>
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
                <label className={labelClass}>{isEn ? 'Latitude (Map)' : 'Latitude (Mapa)'}</label>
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
                <label className={labelClass}>{isEn ? 'Longitude (Map)' : 'Longitude (Mapa)'}</label>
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
              className="px-3.5 py-1.5 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 shadow-sm"
            >
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      )}

      {/* SCHEDULES MANAGER */}
      {activeTab === 'schedules' && hasSectionAccess('schedules') && (
        <div className="space-y-2.5">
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
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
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
              className="sacred-surface rounded-xl p-3 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>{isEn ? 'Category' : 'Categoria'}</label>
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
                  <label className={labelClass}>{isEn ? 'Title *' : 'Título *'}</label>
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
                  <label className={labelClass}>{isEn ? 'Order' : 'Ordem'}</label>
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
                  <label className={labelClass}>{isEn ? 'Day *' : 'Dia *'}</label>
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
                  <label className={labelClass}>{isEn ? 'Time *' : 'Horário *'}</label>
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
                  <label className={labelClass}>{isEn ? 'Location' : 'Local'}</label>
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
                <label className={labelClass}>{isEn ? 'Description' : 'Descrição'}</label>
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
                <div className="flex flex-wrap gap-2.5">
                  <label className="flex items-center gap-2 text-sm text-[#243B32] dark:text-[#F4F8F5]">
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
                  <label className="flex items-center gap-2 text-sm text-[#243B32] dark:text-[#F4F8F5]">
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
                    className="px-4 py-2 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] text-sm font-semibold"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-3 py-2 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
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
                className="sacred-surface rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                    {getLocalizedField(lang, s.titlePt, s.titleEn)}
                  </p>
                  <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] mt-1">
                    {!s.isPublished ? `${t('common.draft')} · ` : ''}
                    {getLocalizedField(lang, s.dayPt, s.dayEn)} · {s.timeLabel}
                  </p>
                </div>
                <div className="flex gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingSchedule(s)}
                    className="px-4 min-h-[36px] rounded-xl bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5] text-xs font-semibold"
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
                    className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-xl text-[#B83232] dark:text-red-300 hover:bg-red-50 dark:hover:bg-[#D64545]/20 disabled:opacity-50"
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
        <div className="space-y-2.5">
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
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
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
              className="sacred-surface rounded-xl p-3 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className={labelClass}>{isEn ? 'Message Title *' : 'Título da Mensagem *'}</label>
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
                  <label className={labelClass}>{isEn ? 'Speaker *' : 'Ministrante *'}</label>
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
                  <label className={labelClass}>{isEn ? 'Scripture Reference' : 'Texto Bíblico'}</label>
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
                  <label className={labelClass}>{isEn ? 'Category' : 'Categoria'}</label>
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
                  <label className={labelClass}>{isEn ? 'Format' : 'Formato'}</label>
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
                  <label className={labelClass}>{isEn ? 'Video or Audio Link (URL)' : 'Link de Vídeo ou Áudio (URL)'}</label>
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
                  <label className={labelClass}>{isEn ? 'Date' : 'Data'}</label>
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
                  <label className={labelClass}>{isEn ? 'Summary / Study *' : 'Resumo / Estudo *'}</label>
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
                <div className="flex flex-wrap gap-2.5">
                  <label className="flex items-center gap-2 text-sm text-[#243B32] dark:text-[#F4F8F5]">
                    <input
                      type="checkbox"
                      checked={editingSermon.isPublished}
                      onChange={(e) =>
                        setEditingSermon({ ...editingSermon, isPublished: e.target.checked })
                      }
                    />
                    <span>{t('common.published')}</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm text-[#243B32] dark:text-[#F4F8F5]">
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
                    className="px-4 py-2 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] text-sm font-semibold"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-3 py-2 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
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
                className="sacred-surface rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                    {getLocalizedField(lang, sr.titlePt, sr.titleEn)}
                  </p>
                  <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] mt-1">
                    {!sr.isPublished ? `${t('common.draft')} · ` : ''}
                    {sr.speaker} · {sr.scriptureRef}
                  </p>
                </div>
                <div className="flex gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingSermon(sr)}
                    className="px-4 min-h-[36px] rounded-xl bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5] text-xs font-semibold"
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
                    className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-xl text-[#B83232] dark:text-red-300 hover:bg-red-50 dark:hover:bg-[#D64545]/20 disabled:opacity-50"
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
        <div className="space-y-3.5">
          {/* Events */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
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
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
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
                className="sacred-surface rounded-xl p-3 space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className={labelClass}>{isEn ? 'Event Title *' : 'Título do Evento *'}</label>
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
                    <label className={labelClass}>{isEn ? 'Date *' : 'Data *'}</label>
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
                    <label className={labelClass}>{isEn ? 'Time' : 'Horário'}</label>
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
                    <label className={labelClass}>{isEn ? 'Location *' : 'Local *'}</label>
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
                    <label className={labelClass}>{isEn ? 'Description *' : 'Descrição *'}</label>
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
                  assetTitle={editingEvent.titlePt || (isEn ? 'Event' : 'Evento')}
                />
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <div className="flex flex-wrap gap-2.5">
                    <label className="flex items-center gap-2 text-sm text-[#243B32] dark:text-[#F4F8F5]">
                      <input
                        type="checkbox"
                        checked={editingEvent.isPublished}
                        onChange={(e) =>
                          setEditingEvent({ ...editingEvent, isPublished: e.target.checked })
                        }
                      />
                      <span>{t('common.published')}</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm text-[#243B32] dark:text-[#F4F8F5]">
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
                      className="px-4 py-2 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] text-sm font-semibold"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-3 py-2 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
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
                  className="sacred-surface rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                      {getLocalizedField(lang, ev.titlePt, ev.titleEn)}
                    </p>
                    <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] mt-1">
                      {!ev.isPublished ? `${t('common.draft')} · ` : ''}
                      {ev.dateLabel} · {getLocalizedField(lang, ev.locationPt, ev.locationEn)}
                    </p>
                  </div>
                  <div className="flex gap-2 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingEvent(ev)}
                      className="px-4 min-h-[36px] rounded-xl bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5] text-xs font-semibold"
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
                      className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-xl text-[#B83232] dark:text-red-300 hover:bg-red-50 dark:hover:bg-[#D64545]/20 disabled:opacity-50"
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
          <div className="space-y-4 pt-3 border-t border-[#D6E5DC] dark:border-[#294638]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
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
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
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
                className="sacred-surface rounded-xl p-3 space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className={labelClass}>{isEn ? 'Announcement Title *' : 'Título do Comunicado *'}</label>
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
                    <label className={labelClass}>{isEn ? 'Content *' : 'Conteúdo *'}</label>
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
                    <label className={labelClass}>{isEn ? 'Priority' : 'Prioridade'}</label>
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
                      <option value="normal">{isEn ? 'Normal' : 'Normal'}</option>
                      <option value="important">{t('home.importantNotice')}</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>{isEn ? 'Date' : 'Data'}</label>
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
                  <label className="flex items-center gap-2 text-sm text-[#243B32] dark:text-[#F4F8F5]">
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
                      className="px-4 py-2 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] text-sm font-semibold"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-3 py-2 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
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
                  className="sacred-surface rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                      {getLocalizedField(lang, ann.titlePt, ann.titleEn)}
                    </p>
                    <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] mt-1">
                      {ann.isActive ? t('common.active') : t('common.inactive')} ·{' '}
                      {ann.publishedDate}
                    </p>
                  </div>
                  <div className="flex gap-2 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingAnnouncement(ann)}
                      className="px-4 min-h-[36px] rounded-xl bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5] text-xs font-semibold"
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
                      className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-xl text-[#B83232] dark:text-red-300 hover:bg-red-50 dark:hover:bg-[#D64545]/20 disabled:opacity-50"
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
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                {t('admin.tabLibrary')}
              </h2>
              <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] mt-1">{t('admin.librarySubtitle')}</p>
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
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 self-start sm:self-auto shadow-sm"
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
              className="sacred-surface rounded-xl p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between border-b border-[#D6E5DC] dark:border-[#294638] pb-3">
                <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {editingBook.id ? t('admin.libraryEditBook') : t('admin.libraryAddBook')}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingBook(null)}
                  className="p-2 rounded-lg hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
                  aria-label={t('common.cancel')}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className={labelClass}>{isEn ? 'Book Title *' : 'Título do Livro *'}</label>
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
                  <label className={labelClass}>{isEn ? 'Author *' : 'Autor *'}</label>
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
                    <label className={labelClass}>{isEn ? 'Category' : 'Categoria'}</label>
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
                    <label className={labelClass}>{isEn ? 'Year' : 'Ano'}</label>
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
                  <label className={labelClass}>{isEn ? 'Description *' : 'Descrição *'}</label>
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
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 pt-2 border-t border-[#D6E5DC] dark:border-[#294638]">
                {/* PDF Upload */}
                <div className="rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className={labelClass + ' mb-0'}>
                      {t('admin.libraryPdfLabel')}
                    </label>
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#075B46] dark:bg-[#16805E] text-white hover:bg-[#0B7659] text-xs font-semibold cursor-pointer transition-colors">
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
                    <div className="w-full h-2 rounded-full bg-[#DCECE5] dark:bg-[#294638] overflow-hidden">
                      <div
                        className="h-full bg-[#0B7659] transition-all"
                        style={{ width: `${pdfProgress}%` }}
                      />
                    </div>
                  )}

                  {editingBook.fileName && (
                    <div className="flex items-center gap-2 text-xs text-[#243B32] dark:text-[#F4F8F5] bg-white dark:bg-[#193328] px-3 py-2 rounded-xl border border-[#D6E5DC] dark:border-[#294638]">
                      <FileText size={14} className="text-[#075B46] dark:text-[#57C99E] shrink-0" />
                      <span className="truncate font-medium">{editingBook.fileName}</span>
                      {formatBookSize(editingBook.fileSizeBytes) && (
                        <span className="ml-auto font-mono-tabular text-[#64766D] dark:text-[#B6C9BE] shrink-0">
                          {formatBookSize(editingBook.fileSizeBytes)}
                        </span>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-[#64766D] dark:text-[#B6C9BE] mb-1">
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
                        className="mt-1.5 text-xs font-semibold text-[#B83232] dark:text-red-300 hover:underline"
                      >
                        {t('common.delete')}
                      </button>
                    )}
                  </div>
                </div>

                {/* Cover Upload */}
                <div className="rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className={labelClass + ' mb-0'}>
                      {t('admin.libraryCoverLabel')}
                    </label>
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#075B46] text-white hover:bg-[#064536] text-xs font-semibold cursor-pointer transition-colors">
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
                              toast.error(
                                isEn
                                  ? 'Unsupported format. Please use JPG, JPEG, PNG or WebP.'
                                  : 'Formato não suportado. Utilize JPG, JPEG, PNG ou WebP.'
                              );
                            } else if (code === 'image/too-large') {
                              toast.error(
                                isEn
                                  ? 'Image exceeds the 15 MB limit.'
                                  : 'A imagem excede o limite de 15 MB.'
                              );
                            } else if (code === 'image/empty' || code === 'image/decode-failed') {
                              toast.error(
                                isEn
                                  ? 'Could not read the selected image.'
                                  : 'Não foi possível ler a imagem seleccionada.'
                              );
                            }
                          } finally {
                            setUploadingCover(false);
                          }
                        }}
                      />
                    </label>
                  </div>

                  {uploadingCover && (
                    <div className="w-full h-2 rounded-full bg-[#DCECE5] dark:bg-[#294638] overflow-hidden">
                      <div
                        className="h-full bg-[#075B46] transition-all"
                        style={{ width: `${coverProgress}%` }}
                      />
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row items-start gap-3">
                    {editingBook.coverImageUrl && isSafeUrl(editingBook.coverImageUrl) && (
                      <div className="w-full sm:w-32 rounded-xl overflow-hidden border border-[#D6E5DC] dark:border-[#294638] bg-white dark:bg-[#193328] shrink-0">
                        <SmartImage
                          src={editingBook.coverImageUrl}
                          alt={editingBook.titlePt || (isEn ? 'Cover' : 'Capa')}
                          disableFallback
                          imgClassName="max-h-40"
                          onOpenFull={() =>
                            setPreviewImage({
                              url: editingBook.coverImageUrl!,
                              title: editingBook.titlePt || (isEn ? 'Book Cover' : 'Capa do Livro'),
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
                                title: editingBook.titlePt || (isEn ? 'Book Cover' : 'Capa do Livro'),
                                sectionLabel: t('admin.tabLibrary'),
                              })
                            }
                            className="text-xs font-semibold text-[#0B7659] dark:text-[#6CD0A9] hover:underline"
                          >
                            {isEn ? 'Preview Cover (Zoom)' : 'Pré-visualizar Capa (Zoom)'}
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
                            className="text-xs font-semibold text-[#B83232] dark:text-red-300 hover:underline"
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
                <div className="flex flex-wrap gap-2.5">
                  <label className="flex items-center gap-2 text-sm text-[#243B32] dark:text-[#F4F8F5]">
                    <input
                      type="checkbox"
                      checked={editingBook.isPublished}
                      onChange={(e) =>
                        setEditingBook({ ...editingBook, isPublished: e.target.checked })
                      }
                    />
                    <span>{t('common.published')}</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm text-[#243B32] dark:text-[#F4F8F5]">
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
                    className="px-4 py-2.5 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] text-sm font-semibold"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving || uploadingPdf || uploadingCover}
                    className="px-3 py-2.5 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold disabled:opacity-60 shadow-sm"
                  >
                    {saving ? t('common.saving') : t('common.save')}
                  </button>
                </div>
              </div>
            </form>
          )}

          {books.length === 0 ? (
            <div className="sacred-surface rounded-xl p-3.5 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
              {t('admin.libraryNoBooks')}
            </div>
          ) : (
            <div className="space-y-3">
              {books.map((book) => {
                const sizeLabel = formatBookSize(book.fileSizeBytes);
                return (
                  <div
                    key={book.id}
                    className="sacred-surface rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-20 rounded-xl overflow-hidden border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9] flex items-center justify-center shrink-0">
                        {book.coverImageUrl && isSafeUrl(book.coverImageUrl) ? (
                          <SmartImage
                            src={book.coverImageUrl}
                            alt={getLocalizedField(lang, book.titlePt, book.titleEn)}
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
                          <div className="h-24 flex items-center justify-center text-[#0B7659] dark:text-[#6CD0A9]">
                            <BookMarked size={20} />
                          </div>
                        )}
                      </div>
                      <div className="space-y-1">
                        <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                          {getLocalizedField(lang, book.titlePt, book.titleEn)}
                        </h3>
                        <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                          {book.author}
                          {book.publishedYear ? ` · ${book.publishedYear}` : ''}
                          {sizeLabel ? ` · PDF ${sizeLabel}` : ''}
                        </p>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#075B46] dark:text-[#57C99E]">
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
                        className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-xl bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5] text-xs font-semibold disabled:opacity-60"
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
                        className="px-4 min-h-[36px] rounded-xl bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5] text-xs font-semibold"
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
                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-xl text-[#B83232] dark:text-red-300 hover:bg-red-50 dark:hover:bg-[#D64545]/20 disabled:opacity-50"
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
        <div className="space-y-2">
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
                  'px-3.5 min-h-[36px] rounded-xl text-xs font-semibold transition-colors',
                  prayerFilter === f.id
                    ? 'brand-gradient-primary text-white shadow-sm'
                    : 'bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] text-[#243B32] dark:text-[#F4F8F5]'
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
                  <div key={req.id} className="sacred-surface rounded-xl p-3 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-[13px] text-[#243B32] dark:text-[#F4F8F5]">
                          {req.fullName}
                        </h3>
                        <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] break-all">
                          {req.phone ? `${req.phone} · ` : ''}
                          {req.submittedByEmail ? `${req.submittedByEmail} · ` : ''}
                          {req.createdAt?.slice(0, 10)}
                        </p>
                      </div>
                      <span className="text-xs font-bold uppercase tracking-wider text-[#0B7659] dark:text-[#6CD0A9] shrink-0">
                        {req.status === 'pending'
                          ? t('admin.statusPending')
                          : req.status === 'prayed'
                            ? t('admin.statusPrayed')
                            : t('admin.statusArchived')}
                      </span>
                    </div>

                    <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
                      <TranslatedText
                        text={req.requestText}
                        context="Confidential Christian prayer request"
                      />
                    </p>

                    {req.adminResponse && (
                      <div className="rounded-xl bg-[#DCECE5] dark:bg-[#11241C] border border-[#075B46]/25 p-3.5 space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#075B46] dark:text-[#57C99E]">
                          {t('admin.prayerReplySavedLabel')}
                          {req.respondedByEmail ? ` · ${req.respondedByEmail}` : ''}
                          {req.respondedAt ? ` · ${req.respondedAt.slice(0, 10)}` : ''}
                        </p>
                        <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
                          <TranslatedText
                            text={req.adminResponse}
                            context="Pastoral reply to a prayer request"
                          />
                        </p>
                      </div>
                    )}

                    <div className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-3.5 space-y-2.5">
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5]">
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
                                req.status === 'pending' ? 'prayed' : req.status,
                                req.updatedAt
                              );
                              toast.success(t('admin.savedSuccess'));
                            } catch {
                              // Handled via handleFirestoreError
                            } finally {
                              setBusyActionId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-4 min-h-[36px] rounded-lg brand-gradient-primary text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50 shadow-sm"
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
                              await updatePrayerRequestStatus(
                                req.id,
                                'prayed',
                                undefined,
                                req.updatedAt
                              );
                              toast.success(t('admin.savedSuccess'));
                            } catch {
                              // Handled via handleFirestoreError
                            } finally {
                              setBusyActionId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-lg bg-[#075B46] text-white text-xs font-semibold disabled:opacity-60"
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
                              await updatePrayerRequestStatus(
                                req.id,
                                'archived',
                                undefined,
                                req.updatedAt
                              );
                              toast.success(t('admin.savedSuccess'));
                            } catch {
                              // Handled via handleFirestoreError
                            } finally {
                              setBusyActionId(null);
                            }
                          }}
                          className="px-3.5 min-h-[36px] rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] dark:hover:bg-[#294638] text-[#243B32] dark:text-[#F4F8F5] text-xs font-semibold disabled:opacity-60"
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
                        className="inline-flex items-center gap-1 px-3.5 min-h-[36px] rounded-lg text-[#B83232] dark:text-red-300 hover:bg-red-50 dark:hover:bg-[#D64545]/20 text-xs font-semibold ml-auto disabled:opacity-50"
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
        <div className="space-y-2">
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
              className="sacred-surface rounded-xl p-3 space-y-4"
            >
              <div className="space-y-4">
                <div>
                  <label className={labelClass}>{isEn ? 'Title *' : 'Título *'}</label>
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
                  <label className={labelClass}>{isEn ? 'Story *' : 'Relato *'}</label>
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
                  className="px-4 py-2 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] text-sm font-semibold"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-3 py-2 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
                >
                  {t('common.save')}
                </button>
              </div>
            </form>
          )}

          {allTestimonies.map((item) => (
            <div key={item.id} className="sacred-surface rounded-xl p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                    {getLocalizedField(lang, item.titlePt, item.titleEn)}
                  </h3>
                  <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                    {item.authorName}
                    {item.location ? ` · ${item.location}` : ''}
                  </p>
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#0B7659] dark:text-[#6CD0A9]">
                  {item.status === 'pending'
                    ? t('admin.statusPending')
                    : item.status === 'approved'
                      ? t('admin.statusApproved')
                      : t('admin.statusRejected')}
                </span>
              </div>

              <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
                {getLocalizedField(lang, item.storyPt, item.storyEn)}
              </p>

              <div className="flex flex-wrap gap-2 pt-2">
                {item.status !== 'approved' && (
                  <button
                    type="button"
                    disabled={busyActionId === `app_test_${item.id}`}
                    onClick={async () => {
                      setBusyActionId(`app_test_${item.id}`);
                      try {
                        await updateTestimony(item.id, {
                          status: 'approved',
                          updatedAt: item.updatedAt,
                        });
                        toast.success(t('admin.savedSuccess'));
                      } catch {
                        // Handled via handleFirestoreError
                      } finally {
                        setBusyActionId(null);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 min-h-[36px] rounded-xl bg-[#075B46] text-white text-xs font-semibold disabled:opacity-60"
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
                        await updateTestimony(item.id, {
                          status: 'rejected',
                          updatedAt: item.updatedAt,
                        });
                        toast.success(t('admin.savedSuccess'));
                      } catch {
                        // Handled via handleFirestoreError
                      } finally {
                        setBusyActionId(null);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 min-h-[36px] rounded-xl bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] dark:hover:bg-[#294638] text-[#243B32] dark:text-[#F4F8F5] text-xs font-semibold disabled:opacity-60"
                  >
                    <X size={14} />
                    <span>{t('admin.reject')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditingTestimony(item)}
                  className="px-4 min-h-[36px] rounded-xl bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5] text-xs font-semibold"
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
                  className="inline-flex items-center gap-1 px-4 min-h-[36px] rounded-xl text-[#B83232] dark:text-red-300 hover:bg-red-50 dark:hover:bg-[#D64545]/20 text-xs font-semibold ml-auto disabled:opacity-50"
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
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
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
                className="px-3.5 min-h-[36px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-white dark:bg-[#193328] text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5]"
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
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 shrink-0 shadow-sm"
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
              className="sacred-surface rounded-xl p-3 space-y-4 border-2 border-[#0B7659]/35"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {editingMember.uid ? t('admin.membersEditTitle') : t('admin.membersAddBtn')}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-xl hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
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
                  className="px-3 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold disabled:opacity-60 shadow-sm"
                >
                  {saving ? t('common.saving') : t('common.save')}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="px-3 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] text-sm font-semibold"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          )}

          {filteredMembers.length === 0 ? (
            <div className="sacred-surface rounded-xl p-3.5 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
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
                    className="sacred-surface rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                          {member.fullName}
                        </h3>
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider',
                            member.status === 'active'
                              ? 'bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E]'
                              : 'bg-[#DCECE5] dark:bg-[#294638] text-[#243B32] dark:text-[#F4F8F5]'
                          )}
                        >
                          {member.status === 'active' ? t('common.active') : t('common.inactive')}
                        </span>
                      </div>
                      <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] break-all">
                        {[member.email, member.phone, member.city].filter(Boolean).join(' · ') ||
                          `ID: ${member.uid}`}
                      </p>
                      {linkedPrayers > 0 && (
                        <p className="text-xs font-semibold text-[#0B7659] dark:text-[#6CD0A9]">
                          {linkedPrayers} {t('admin.tabPrayers').toLowerCase()}
                        </p>
                      )}
                      {member.pastoralNotes && (
                        <p className="text-xs text-[#243B32] dark:text-[#F4F8F5] bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] rounded-xl px-3 py-2 mt-1">
                          <TranslatedText
                            text={member.pastoralNotes}
                            context="Pastoral care notes for a church member"
                          />
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingMember(member)}
                        className="px-4 min-h-[36px] rounded-xl bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5] text-xs font-semibold"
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
                        className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] disabled:opacity-50"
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
                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-xl text-[#B83232] dark:text-red-300 hover:bg-red-50 dark:hover:bg-[#D64545]/20 disabled:opacity-50"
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

      {/* ADMINISTRATORS & SECURITY MANAGEMENT */}
      {activeTab === 'admins' && adminAuthenticated && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-2.5 items-start">
            {/* Active Session & Own Password Change */}
            <div className={cn('space-y-2.5', isSuperAdmin ? 'xl:col-span-5' : 'xl:col-span-7')}>
              <div className="sacred-surface rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t-4 border-t-[#075B46]">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#075B46] dark:text-[#57C99E]">
                    <ShieldCheck size={15} />
                    <span>{t('adminLogin.activeSessionTitle')}</span>
                  </div>
                  <p className="text-sm font-bold text-[#243B32] dark:text-[#F4F8F5] truncate">
                    {adminRecord?.displayName || adminUser?.displayName || adminUser?.email}
                  </p>
                  {adminUser?.email && (
                    <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] truncate">{adminUser.email}</p>
                  )}
                  <div className="pt-0.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9] text-[11px] font-bold">
                      {getAdminRoleLabel(adminRecord?.role)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center justify-center gap-2 px-4 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] shrink-0"
                >
                  <LogOut size={16} />
                  <span>{t('admin.signOutBtn')}</span>
                </button>
              </div>

              {Boolean(adminUser?.providerData?.some((p) => p.providerId === 'password')) && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setPwdChangeError(null);
                  if (!currentSharedPwd) {
                    setPwdChangeError(t('admin.currentPasswordRequired'));
                    return;
                  }
                  if (newSharedPwd.length < 8) {
                    setPwdChangeError(t('adminLogin.passwordTooShort'));
                    return;
                  }
                  if (newSharedPwd !== confirmSharedPwd) {
                    setPwdChangeError(t('adminLogin.passwordsMismatch'));
                    return;
                  }
                  if (currentSharedPwd === newSharedPwd) {
                    setPwdChangeError(t('admin.passwordUnchangedError'));
                    return;
                  }

                  setChangingSharedPwd(true);
                  try {
                    await changeAdminPassword(currentSharedPwd, newSharedPwd);
                    setCurrentSharedPwd('');
                    setNewSharedPwd('');
                    setConfirmSharedPwd('');
                    toast.success(t('admin.passwordChangedSuccess'));
                  } catch (err) {
                    const code = getFirebaseErrorCode(err);
                    switch (code) {
                      case 'auth/wrong-password':
                      case 'auth/invalid-credential':
                      case 'auth/invalid-login-credentials':
                        setPwdChangeError(t('admin.invalidCurrentPassword'));
                        break;
                      case 'auth/weak-password':
                        setPwdChangeError(t('adminLogin.weakPassword'));
                        break;
                      case 'auth/too-many-requests':
                        setPwdChangeError(t('adminLogin.tooManyAttemptsGeneric'));
                        break;
                      case 'auth/requires-recent-login':
                        setPwdChangeError(t('adminLogin.requiresRecentLogin'));
                        break;
                      case 'auth/network-request-failed':
                        setPwdChangeError(t('adminLogin.networkError'));
                        break;
                      default:
                        setPwdChangeError(t('common.system_error'));
                    }
                  } finally {
                    setChangingSharedPwd(false);
                  }
                }}
                className="sacred-surface rounded-xl p-3.5 space-y-2"
              >
                <div className="space-y-1">
                  <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5] flex items-center gap-2">
                    <KeyRound size={20} className="text-[#0B7659] dark:text-[#6CD0A9]" />
                    <span>{t('admin.changeSharedPasswordTitle')}</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
                    {t('admin.changeSharedPasswordDesc')}
                  </p>
                </div>

                {pwdChangeError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-50 dark:bg-[#D64545]/15 border border-red-200 dark:border-[#D64545]/35 px-4 py-1.5 text-xs sm:text-sm text-[#9B2C2C] dark:text-red-200 flex items-start gap-2.5"
                  >
                    <ShieldAlert size={16} className="shrink-0 mt-0.5 text-[#B83232] dark:text-red-300" />
                    <span>{pwdChangeError}</span>
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label htmlFor="admin-change-current-pwd" className={labelClass}>
                      {t('admin.currentPasswordLabel')} *
                    </label>
                    <div className="relative">
                      <Lock
                        size={16}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
                      />
                      <input
                        id="admin-change-current-pwd"
                        type={showCurrentSharedPwd ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={currentSharedPwd}
                        onChange={(e) => setCurrentSharedPwd(e.target.value)}
                        placeholder="••••••••"
                        className={`${inputClass} pl-10 pr-12`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentSharedPwd((prev) => !prev)}
                        aria-label={
                          showCurrentSharedPwd
                            ? t('adminLogin.hidePassword')
                            : t('adminLogin.showPassword')
                        }
                        className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#64766D] dark:text-[#B6C9BE]"
                      >
                        {showCurrentSharedPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="admin-change-new-pwd" className={labelClass}>
                      {t('admin.newPasswordLabel')} *
                    </label>
                    <div className="relative">
                      <KeyRound
                        size={16}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
                      />
                      <input
                        id="admin-change-new-pwd"
                        type={showNewSharedPwd ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={newSharedPwd}
                        onChange={(e) => setNewSharedPwd(e.target.value)}
                        placeholder={t('adminLogin.minEightPlaceholder')}
                        className={`${inputClass} pl-10 pr-12`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewSharedPwd((prev) => !prev)}
                        aria-label={
                          showNewSharedPwd
                            ? t('adminLogin.hidePassword')
                            : t('adminLogin.showPassword')
                        }
                        className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#64766D] dark:text-[#B6C9BE]"
                      >
                        {showNewSharedPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="admin-change-confirm-pwd" className={labelClass}>
                      {t('adminLogin.confirmPasswordLabel')} *
                    </label>
                    <div className="relative">
                      <Lock
                        size={16}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
                      />
                      <input
                        id="admin-change-confirm-pwd"
                        type={showConfirmSharedPwd ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={confirmSharedPwd}
                        onChange={(e) => setConfirmSharedPwd(e.target.value)}
                        placeholder={t('adminLogin.confirmPasswordPlaceholder')}
                        className={`${inputClass} pl-10 pr-12`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmSharedPwd((prev) => !prev)}
                        aria-label={
                          showConfirmSharedPwd
                            ? t('adminLogin.hidePassword')
                            : t('adminLogin.showPassword')
                        }
                        className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#64766D] dark:text-[#B6C9BE]"
                      >
                        {showConfirmSharedPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={changingSharedPwd}
                  className="px-3.5 min-h-[38px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 shadow-sm"
                >
                  {changingSharedPwd ? t('common.saving') : t('admin.changeSharedPasswordBtn')}
                </button>
              </form>
              )}
            </div>

            {/* Individual Administrator Account Management (Super Admin only) */}
            {isSuperAdmin && (
              <div className="xl:col-span-7 space-y-2.5">
                {/* Create / Authorize New Admin */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setCreateAdminError(null);

                    const cleanName = newAdminName.trim();
                    const cleanEmail = newAdminEmail.trim().toLowerCase();
                    if (cleanName.length < 2) {
                      setCreateAdminError(t('member.invalidDisplayName'));
                      return;
                    }
                    if (!cleanEmail) {
                      setCreateAdminError(t('adminLogin.emailRequired'));
                      return;
                    }
                    if (adminCreateMode === 'password') {
                      if (newAdminPassword.length < 8) {
                        setCreateAdminError(t('adminLogin.passwordTooShort'));
                        return;
                      }
                    } else if (newAdminUid.trim().length < 6) {
                      setCreateAdminError(t('admin.addAdminHint'));
                      return;
                    }

                    setCreatingAdmin(true);
                    try {
                      await createAdminAccount({
                        displayName: cleanName,
                        email: cleanEmail,
                        password: adminCreateMode === 'password' ? newAdminPassword : undefined,
                        existingUid: adminCreateMode === 'uid' ? newAdminUid.trim() : undefined,
                        role: newAdminRole,
                        permissions: newAdminRole === 'editor' ? newAdminPermissions : undefined,
                        financeAccess:
                          newAdminRole === 'super_admin' || newAdminRole === 'treasurer'
                            ? true
                            : newAdminFinance,
                      });
                      setNewAdminName('');
                      setNewAdminEmail('');
                      setNewAdminPassword('');
                      setNewAdminUid('');
                      setNewAdminFinance(false);
                      toast.success(
                        adminCreateMode === 'password'
                          ? t('admin.adminCreatedVerificationSent')
                          : t('admin.savedSuccess')
                      );
                    } catch (err) {
                      const code = getFirebaseErrorCode(err);
                      switch (code) {
                        case 'auth/email-already-in-use':
                          setCreateAdminError(t('adminLogin.emailAlreadyInUse'));
                          break;
                        case 'auth/invalid-email':
                          setCreateAdminError(t('adminLogin.invalidEmail'));
                          break;
                        case 'auth/weak-password':
                          setCreateAdminError(t('adminLogin.weakPassword'));
                          break;
                        case 'auth/operation-not-allowed':
                          setCreateAdminError(t('adminLogin.emailPasswordDisabled'));
                          break;
                        default:
                          setCreateAdminError(t('common.system_error'));
                      }
                    } finally {
                      setCreatingAdmin(false);
                    }
                  }}
                  className="sacred-surface rounded-xl p-3.5 space-y-2 border-t-4 border-t-[#0B7659]"
                >
                  <div className="space-y-1">
                    <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5] flex items-center gap-2">
                      <UserPlus size={20} className="text-[#0B7659] dark:text-[#6CD0A9]" />
                      <span>{t('admin.addAdminTitle')}</span>
                    </h2>
                    <p className="text-xs sm:text-sm text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
                      {t('admin.addAdminHint')}
                    </p>
                  </div>

                  {/* Mode Toggle */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638]">
                    <button
                      type="button"
                      onClick={() => {
                        setAdminCreateMode('password');
                        setCreateAdminError(null);
                      }}
                      className={cn(
                        'min-h-[34px] px-3 rounded-xl text-xs font-bold transition-all',
                        adminCreateMode === 'password'
                          ? 'bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] shadow-sm'
                          : 'text-[#64766D] dark:text-[#B6C9BE] hover:text-[#243B32]'
                      )}
                    >
                      {t('admin.createModePassword')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminCreateMode('uid');
                        setCreateAdminError(null);
                      }}
                      className={cn(
                        'min-h-[34px] px-3 rounded-xl text-xs font-bold transition-all',
                        adminCreateMode === 'uid'
                          ? 'bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] shadow-sm'
                          : 'text-[#64766D] dark:text-[#B6C9BE] hover:text-[#243B32]'
                      )}
                    >
                      {t('admin.createModeUid')}
                    </button>
                  </div>

                  {createAdminError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-red-50 dark:bg-[#D64545]/15 border border-red-200 dark:border-[#D64545]/35 px-4 py-1.5 text-xs sm:text-sm text-[#9B2C2C] dark:text-red-200 flex items-start gap-2.5"
                    >
                      <ShieldAlert size={16} className="shrink-0 mt-0.5 text-[#B83232] dark:text-red-300" />
                      <span>{createAdminError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="new-admin-name" className={labelClass}>
                        {t('admin.adminNameLabel')} *
                      </label>
                      <input
                        id="new-admin-name"
                        type="text"
                        required
                        maxLength={160}
                        value={newAdminName}
                        onChange={(e) => setNewAdminName(e.target.value)}
                        placeholder={t('admin.adminNamePlaceholder')}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="new-admin-email" className={labelClass}>
                        {t('admin.adminEmailFieldLabel')} *
                      </label>
                      <input
                        id="new-admin-email"
                        type="email"
                        required
                        maxLength={180}
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder={t('adminLogin.emailPlaceholder')}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {adminCreateMode === 'password' ? (
                      <div>
                        <label htmlFor="new-admin-password" className={labelClass}>
                          {t('admin.initialPasswordLabel')} *
                        </label>
                        <div className="relative">
                          <input
                            id="new-admin-password"
                            type={showNewAdminPwd ? 'text' : 'password'}
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={newAdminPassword}
                            onChange={(e) => setNewAdminPassword(e.target.value)}
                            placeholder={t('adminLogin.minEightPlaceholder')}
                            className={`${inputClass} pr-11`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewAdminPwd((prev) => !prev)}
                            aria-label={
                              showNewAdminPwd
                                ? t('adminLogin.hidePassword')
                                : t('adminLogin.showPassword')
                            }
                            className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#64766D] dark:text-[#B6C9BE]"
                          >
                            {showNewAdminPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label htmlFor="new-admin-uid" className={labelClass}>
                          Firebase Auth UID *
                        </label>
                        <input
                          id="new-admin-uid"
                          type="text"
                          required
                          maxLength={128}
                          value={newAdminUid}
                          onChange={(e) => setNewAdminUid(e.target.value)}
                          placeholder={isEn ? 'e.g. Abc123Xyz...' : 'ex: Abc123Xyz...'}
                          className={`${inputClass} font-mono`}
                        />
                      </div>
                    )}

                    <div>
                      <label htmlFor="new-admin-role" className={labelClass}>
                        {t('admin.roleLabel')} *
                      </label>
                      <select
                        id="new-admin-role"
                        value={newAdminRole}
                        onChange={(e) => setNewAdminRole(e.target.value as AdminRole)}
                        className={inputClass}
                      >
                        <option value="super_admin">{t('admin.roleSuperAdmin')}</option>
                        <option value="admin">{t('admin.roleAdmin')}</option>
                        <option value="editor">{t('admin.roleEditor')}</option>
                        <option value="treasurer">{t('admin.roleTreasurer')}</option>
                      </select>
                    </div>
                  </div>

                  {(newAdminRole === 'admin' || newAdminRole === 'editor') && (
                    <label className="flex items-center gap-2.5 text-sm text-[#243B32] dark:text-[#F4F8F5] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAdminFinance}
                        onChange={(e) => setNewAdminFinance(e.target.checked)}
                        className="w-4 h-4 accent-[#075B46]"
                      />
                      <span>{t('admin.financeAccessLabel')}</span>
                    </label>
                  )}

                  {newAdminRole === 'editor' && (
                    <div className="space-y-2">
                      <p className={labelClass}>{t('admin.editorPermissionsLabel')}</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {ALL_ADMIN_SECTION_PERMISSIONS.map((perm) => {
                          const checked = newAdminPermissions.includes(perm);
                          return (
                            <label
                              key={perm}
                              className={cn(
                                'flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors',
                                checked
                                  ? 'bg-[#DCECE5] dark:bg-[#11241C] border-[#075B46]/40 text-[#243B32] dark:text-[#F4F8F5]'
                                  : 'bg-[#EAF3EF] dark:bg-[#11241C] border-[#D6E5DC] dark:border-[#294638] text-[#64766D] dark:text-[#B6C9BE]'
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setNewAdminPermissions((prev) =>
                                    prev.includes(perm)
                                      ? prev.filter((item) => item !== perm)
                                      : [...prev, perm]
                                  )
                                }
                                className="w-4 h-4 accent-[#075B46] shrink-0"
                              />
                              <span className="truncate">{getSectionPermissionLabel(perm)}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={creatingAdmin}
                    className="inline-flex items-center justify-center gap-2 px-3.5 min-h-[38px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 shadow-sm"
                  >
                    <UserPlus size={16} />
                    <span>
                      {creatingAdmin ? t('common.saving') : t('admin.createAdminSubmit')}
                    </span>
                  </button>
                </form>

                {/* Registered Administrators List */}
                <div className="sacred-surface rounded-xl p-3.5 space-y-4">
                  <div className="space-y-1">
                    <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                      {t('admin.adminAccountsTitle')}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
                      {t('admin.adminAccountsSubtitle')}
                    </p>
                    <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">{t('admin.adminNoCustomClaimsNote')}</p>
                  </div>

                  {admins.length === 0 ? (
                    <div className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-3 text-sm text-[#64766D] dark:text-[#B6C9BE]">
                      {t('admin.adminEmptyList')}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {admins.map((adm) => {
                        const isOwner =
                          adm.email.trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
                        const isSelf = adm.uid === adminUser?.uid;
                        const isActive = adm.status !== 'inactive';
                        const isProtected = isOwner || isSelf;
                        const isEditingSections = editingAdminSectionsUid === adm.uid;

                        return (
                          <div
                            key={adm.uid}
                            className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-4 space-y-3"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-sm font-bold text-[#243B32] dark:text-[#F4F8F5] truncate">
                                    {adm.displayName || adm.email}
                                  </p>
                                  <span
                                    className={cn(
                                      'px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider',
                                      isActive
                                        ? 'bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E]'
                                        : 'bg-red-50 dark:bg-[#D64545]/15 text-[#B83232] dark:text-red-300'
                                    )}
                                  >
                                    {isActive
                                      ? t('admin.adminStatusActive')
                                      : t('admin.adminStatusDisabled')}
                                  </span>
                                  {isOwner && (
                                    <span className="px-2 py-0.5 rounded-md bg-[#FBF5E3] dark:bg-[#2A2210] border border-[#C9A227]/40 text-[11px] font-bold text-[#8B6C12] dark:text-[#E2C879]">
                                      {t('admin.primaryOwnerBadge')}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] truncate">{adm.email}</p>
                                <p className="text-[11px] font-mono text-[#64766D] dark:text-[#B6C9BE] truncate">
                                  UID: {adm.uid}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <select
                                  value={adm.role}
                                  disabled={isProtected || busyActionId === adm.uid}
                                  onChange={async (e) => {
                                    const nextRole = e.target.value as AdminRole;
                                    setBusyActionId(adm.uid);
                                    try {
                                      await updateAdminAccount(adm.uid, {
                                        role: nextRole,
                                        financeAccess:
                                          nextRole === 'super_admin' || nextRole === 'treasurer'
                                            ? true
                                            : Boolean(adm.financeAccess),
                                      });
                                      toast.success(t('admin.savedSuccess'));
                                    } finally {
                                      setBusyActionId(null);
                                    }
                                  }}
                                  className="px-2.5 py-2 min-h-[40px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-white dark:bg-[#193328] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5] disabled:opacity-60"
                                >
                                  <option value="super_admin">{t('admin.roleSuperAdmin')}</option>
                                  <option value="admin">{t('admin.roleAdmin')}</option>
                                  <option value="editor">{t('admin.roleEditor')}</option>
                                  <option value="treasurer">{t('admin.roleTreasurer')}</option>
                                </select>
                              </div>
                            </div>

                            {/* Editor sections display / inline editor */}
                            {adm.role === 'editor' && (
                              <div className="pt-1 space-y-2">
                                {isEditingSections ? (
                                  <div className="space-y-2 rounded-xl bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] p-3">
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                      {ALL_ADMIN_SECTION_PERMISSIONS.map((perm) => {
                                        const checked = editingAdminSections.includes(perm);
                                        return (
                                          <label
                                            key={perm}
                                            className="flex items-center gap-1.5 text-xs text-[#243B32] dark:text-[#F4F8F5] cursor-pointer"
                                          >
                                            <input
                                              type="checkbox"
                                              checked={checked}
                                              onChange={() =>
                                                setEditingAdminSections((prev) =>
                                                  prev.includes(perm)
                                                    ? prev.filter((item) => item !== perm)
                                                    : [...prev, perm]
                                                )
                                              }
                                              className="w-3.5 h-3.5 accent-[#075B46]"
                                            />
                                            <span className="truncate">
                                              {getSectionPermissionLabel(perm)}
                                            </span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                    <div className="flex items-center gap-2 pt-1">
                                      <button
                                        type="button"
                                        disabled={busyActionId === adm.uid}
                                        onClick={async () => {
                                          setBusyActionId(adm.uid);
                                          try {
                                            await updateAdminAccount(adm.uid, {
                                              permissions: editingAdminSections,
                                            });
                                            setEditingAdminSectionsUid(null);
                                            toast.success(t('admin.savedSuccess'));
                                          } finally {
                                            setBusyActionId(null);
                                          }
                                        }}
                                        className="px-3 min-h-[36px] rounded-lg brand-gradient-primary text-white text-xs font-semibold"
                                      >
                                        {t('common.save')}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingAdminSectionsUid(null)}
                                        className="px-3 min-h-[36px] rounded-lg border border-[#D6E5DC] dark:border-[#294638] bg-white dark:bg-[#193328] text-xs font-semibold text-[#64766D] dark:text-[#B6C9BE]"
                                      >
                                        {t('common.cancel')}
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {adm.permissions && adm.permissions.length > 0 ? (
                                      adm.permissions.map((perm) => (
                                        <span
                                          key={perm}
                                          className="px-2 py-0.5 rounded bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] text-[11px] font-medium text-[#243B32] dark:text-[#F4F8F5]"
                                        >
                                          {getSectionPermissionLabel(perm)}
                                        </span>
                                      ))
                                    ) : (
                                      <span className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                                        {t('admin.noSectionsAssigned')}
                                      </span>
                                    )}
                                    {!isProtected && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingAdminSectionsUid(adm.uid);
                                          setEditingAdminSections(adm.permissions || []);
                                        }}
                                        className="text-xs font-bold text-[#0B7659] dark:text-[#6CD0A9] hover:underline ml-1"
                                      >
                                        {t('admin.editSectionsBtn')}
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Action Buttons */}
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#D6E5DC] dark:border-[#294638]">
                              <button
                                type="button"
                                disabled={busyActionId === adm.uid}
                                onClick={async () => {
                                  setBusyActionId(adm.uid);
                                  try {
                                    await sendPasswordResetToAdmin(adm.email);
                                    toast.success(
                                      t('admin.adminResetSentSuccess', { email: adm.email })
                                    );
                                  } catch {
                                    toast.error(t('common.system_error'));
                                  } finally {
                                    setBusyActionId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#DCECE5] dark:hover:bg-[#193328] disabled:opacity-50"
                              >
                                <Mail size={14} />
                                <span>{t('admin.sendPasswordResetBtn')}</span>
                              </button>

                              {!isProtected && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyActionId === adm.uid}
                                    onClick={async () => {
                                      setBusyActionId(adm.uid);
                                      try {
                                        const nextStatus = isActive ? 'inactive' : 'active';
                                        await setAdminAccountStatus(adm.uid, nextStatus);
                                        toast.success(
                                          nextStatus === 'inactive'
                                            ? t('admin.adminAccountDisabledSuccess')
                                            : t('admin.adminAccountActivatedSuccess')
                                        );
                                      } finally {
                                        setBusyActionId(null);
                                      }
                                    }}
                                    className={cn(
                                      'inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl border text-xs font-semibold disabled:opacity-50',
                                      isActive
                                        ? 'bg-[#FBF5E3] dark:bg-[#2A2210] border-[#C9A227]/40 dark:border-[#D6B34A]/35 text-[#7A5D0D] dark:text-[#E2C879] hover:bg-amber-100'
                                        : 'bg-[#DCECE5] dark:bg-[#11241C] border-[#075B46]/30 dark:border-[#16805E]/40 text-[#075B46] dark:text-[#57C99E] hover:bg-emerald-100'
                                    )}
                                  >
                                    <Power size={14} />
                                    <span>
                                      {isActive
                                        ? t('admin.deactivateBtn')
                                        : t('admin.activateBtn')}
                                    </span>
                                  </button>

                                  {confirmRemoveAdminUid === adm.uid ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={busyActionId === adm.uid}
                                        onClick={async () => {
                                          setBusyActionId(adm.uid);
                                          try {
                                            await deleteAdminAccount(adm.uid);
                                            setConfirmRemoveAdminUid(null);
                                            toast.success(t('admin.adminAccountRemovedSuccess'));
                                          } finally {
                                            setBusyActionId(null);
                                          }
                                        }}
                                        className="px-3 min-h-[38px] rounded-xl bg-red-700 text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-50"
                                      >
                                        {t('admin.adminRemoveBtn')}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmRemoveAdminUid(null)}
                                        className="px-2.5 min-h-[38px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-white dark:bg-[#193328] text-xs font-semibold text-[#64766D] dark:text-[#B6C9BE]"
                                      >
                                        {t('common.cancel')}
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmRemoveAdminUid(adm.uid)}
                                      className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-white dark:bg-[#193328] border border-red-200 dark:border-[#D64545]/35 text-xs font-semibold text-[#B83232] dark:text-red-300 hover:bg-red-50 dark:hover:bg-[#D64545]/20"
                                    >
                                      <Trash2 size={14} />
                                      <span>{t('admin.adminRemoveBtn')}</span>
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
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
