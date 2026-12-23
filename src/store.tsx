import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  onAuthStateChanged,
  updateProfile,
  User,
} from 'firebase/auth';
import toast from 'react-hot-toast';
import i18n from './i18n/config';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  changeSharedAdminPassword,
  clearPrivateClientBlobCaches,
  db,
  deleteChunkedDocument,
  extractFirestoreBookFileId,
  getFirebaseErrorCode,
  getStorageErrorCode,
  handleFirestoreError,
  invalidateMediaAssetCache,
  isNetworkError,
  isPermissionDeniedError,
  isSessionExpiredError,
  OperationType,
  provisionNewAdminAuthAccount,
  refreshAdminIdToken,
  refreshMemberAuthUser,
  sendAdminPasswordReset,
  signInAdminWithEmail,
  signInAdminWithGoogle,
  signOutSharedAdmin,
  uploadOriginalImageAsset,
  verifyAuthorizedAdmin,
} from './lib/firebase';
import {
  detectLikelyLanguage,
  resolveEnglishFromPortuguese,
  shouldSkipTranslation,
  translateDynamicBatch,
} from './lib/autoTranslate';
import {
  backfillExistingFirestoreTranslations,
  scheduleBilingualDocTranslation,
} from './lib/firestoreTranslate';
import { extractFirestoreMediaAssetId } from './lib/imageUtils';
import {
  buildPublicFinanceSummaryPayload,
  DEFAULT_TRANSPARENCY_SETTINGS,
  EXPENSE_CATEGORIES,
  formatMzn,
  generateReferenceCode,
  getFinanceCategoryLabel,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  roundMzn,
} from './lib/financeUtils';
import {
  computeReconnectDelayMs,
  createSyncConflictError,
  hasVersionConflict,
  isSyncConflictError,
  rememberSeenEventKey,
} from './lib/syncUtils';
import {
  AdminAuthState,
  AdminSectionPermission,
  AdminSyncEvent,
  AdminSyncEventType,
  AdminUserRecord,
  Announcement,
  BookCategory,
  ChurchEvent,
  ChurchSchedule,
  DigitalBook,
  FinanceAuditLog,
  FinanceCategory,
  FinanceTransaction,
  FinanceTransactionType,
  FinanceTransparencySettings,
  MediaAsset,
  MediaAssetSection,
  MediaAssetStatus,
  MemberProfile,
  PaymentMethod,
  PrayerRequest,
  PrayerRequestStatus,
  PublicFinanceSummary,
  Sermon,
  SiteContent,
  SyncConnectionState,
  Testimony,
  TestimonyStatus,
} from './types';
import {
  DEFAULT_ANNOUNCEMENTS,
  DEFAULT_EVENTS,
  DEFAULT_SCHEDULES,
  DEFAULT_SERMONS,
  DEFAULT_SITE_CONTENT,
} from './data/defaults';

interface ChurchContextValue {
  siteContent: SiteContent;
  schedules: ChurchSchedule[];
  announcements: Announcement[];
  sermons: Sermon[];
  events: ChurchEvent[];
  approvedTestimonies: Testimony[];
  allTestimonies: Testimony[];
  myTestimonies: Testimony[];
  prayerRequests: PrayerRequest[];
  myPrayerRequests: PrayerRequest[];
  members: MemberProfile[];
  admins: AdminUserRecord[];
  memberProfile: MemberProfile | null;
  books: DigitalBook[];
  mediaAssets: MediaAsset[];
  financeTransactions: FinanceTransaction[];
  publicFinanceSummary: PublicFinanceSummary | null;
  loadingPublic: boolean;
  hasFirestoreSeed: boolean;
  // Member Firebase Email/Password auth state (strictly separated from Admin auth)
  authReady: boolean;
  currentUser: User | null;
  refreshCurrentMember: () => Promise<User | null>;
  updateOwnMemberProfile: (updates: {
    fullName: string;
    phone?: string;
    city?: string;
  }) => Promise<void>;
  // Firebase Individual Administrator Auth Session state (single source of truth)
  adminAuthState: AdminAuthState;
  adminAuthErrorCode: string | null;
  adminAuthReady: boolean;
  adminAuthenticated: boolean;
  adminUser: User | null;
  adminRecord: AdminUserRecord | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  hasFinanceAccess: boolean;
  hasSectionAccess: (section: AdminSectionPermission) => boolean;
  // Real-time multi-administrator synchronization state
  syncConnectionState: SyncConnectionState;
  lastSyncedAt: string | null;
  recentSyncEvents: AdminSyncEvent[];
  unreadSyncCount: number;
  isRefreshing: boolean;
  markSyncEventsRead: () => void;
  loginAdminWithGoogle: () => Promise<void>;
  loginAdmin: (email: string, password: string) => Promise<void>;
  logoutAdmin: () => Promise<void>;
  changeAdminPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  createAdminAccount: (payload: {
    displayName: string;
    email: string;
    password?: string;
    existingUid?: string;
    role: AdminUserRecord['role'];
    permissions?: AdminSectionPermission[];
    financeAccess?: boolean;
  }) => Promise<{ uid: string; email: string }>;
  updateAdminAccount: (
    uid: string,
    updates: {
      displayName?: string;
      role?: AdminUserRecord['role'];
      status?: AdminUserRecord['status'];
      permissions?: AdminSectionPermission[];
      financeAccess?: boolean;
    }
  ) => Promise<void>;
  setAdminAccountStatus: (uid: string, status: 'active' | 'inactive') => Promise<void>;
  deleteAdminAccount: (uid: string) => Promise<void>;
  sendPasswordResetToAdmin: (email: string) => Promise<void>;
  recheckAdminSession: () => Promise<boolean>;
  refreshPublicData: (options?: { silent?: boolean }) => Promise<boolean>;
  refreshAdminData: (options?: { silent?: boolean }) => Promise<boolean>;
  saveSiteContent: (content: SiteContent) => Promise<void>;
  saveSchedule: (schedule: ChurchSchedule) => Promise<void>;
  deleteSchedule: (id: string) => Promise<void>;
  saveAnnouncement: (announcement: Announcement) => Promise<void>;
  deleteAnnouncement: (id: string) => Promise<void>;
  saveSermon: (sermon: Sermon) => Promise<void>;
  deleteSermon: (id: string) => Promise<void>;
  saveEvent: (eventItem: ChurchEvent) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  saveBook: (book: Omit<DigitalBook, 'id'> & { id?: string }) => Promise<void>;
  toggleBookPublished: (id: string, isPublished: boolean) => Promise<void>;
  deleteBook: (book: DigitalBook) => Promise<void>;
  uploadMediaAsset: (options: {
    file: File;
    section: MediaAssetSection;
    titlePt?: string;
    descriptionPt?: string;
    status?: MediaAssetStatus;
    isPublished?: boolean;
    existingAssetId?: string;
    onProgress?: (percent: number) => void;
  }) => Promise<MediaAsset>;
  updateMediaAssetMeta: (
    assetId: string,
    updates: {
      titlePt: string;
      descriptionPt?: string;
      section: MediaAssetSection;
      status?: MediaAssetStatus;
      isPublished?: boolean;
    }
  ) => Promise<void>;
  setMediaAssetStatus: (assetId: string, status: MediaAssetStatus) => Promise<void>;
  toggleMediaAssetPublished: (assetId: string, isPublished: boolean) => Promise<void>;
  deleteMediaAsset: (asset: MediaAsset) => Promise<void>;
  submitPrayerRequest: (payload: {
    fullName: string;
    phone?: string;
    requestText: string;
    consentAccepted: boolean;
  }) => Promise<void>;
  updatePrayerRequestStatus: (
    id: string,
    status: PrayerRequestStatus,
    adminNotes?: string,
    expectedUpdatedAt?: string
  ) => Promise<void>;
  replyToPrayerRequest: (
    id: string,
    adminResponse: string,
    status?: PrayerRequestStatus,
    expectedUpdatedAt?: string
  ) => Promise<void>;
  deletePrayerRequest: (id: string) => Promise<void>;
  submitTestimony: (payload: {
    authorName: string;
    location?: string;
    titlePt: string;
    storyPt: string;
  }) => Promise<void>;
  updateTestimony: (
    id: string,
    updates: Partial<Testimony> & { status: TestimonyStatus }
  ) => Promise<void>;
  deleteTestimony: (id: string) => Promise<void>;
  saveMemberProfile: (member: Omit<MemberProfile, 'createdAt' | 'updatedAt'>) => Promise<void>;
  deleteMemberProfile: (uid: string) => Promise<void>;
  syncOwnMemberProfile: (user: User) => Promise<void>;
  initializeMinistryDefaults: () => Promise<void>;
  createFinanceTransaction: (payload: {
    type: FinanceTransactionType;
    transactionDate: string;
    category: FinanceCategory;
    amountMzn: number;
    paymentMethod: PaymentMethod;
    description: string;
    reason?: string;
    contributorName?: string;
    recipientSupplier?: string;
    receiptNumber?: string;
    attachmentUrl?: string;
    attachmentStoragePath?: string;
    attachmentFileName?: string;
    attachmentContentType?: string;
  }) => Promise<FinanceTransaction>;
  updateFinanceTransaction: (
    txId: string,
    updates: {
      transactionDate: string;
      category: FinanceCategory;
      amountMzn: number;
      paymentMethod: PaymentMethod;
      description: string;
      reason?: string;
      contributorName?: string;
      recipientSupplier?: string;
      receiptNumber?: string;
      attachmentUrl?: string;
      attachmentStoragePath?: string;
      attachmentFileName?: string;
      attachmentContentType?: string;
    }
  ) => Promise<void>;
  reverseFinanceTransaction: (txId: string, reason: string) => Promise<void>;
  fetchTransactionAuditLogs: (txId: string) => Promise<FinanceAuditLog[]>;
  saveFinanceTransparencySettings: (settings: FinanceTransparencySettings) => Promise<void>;
}

const ChurchContext = createContext<ChurchContextValue | null>(null);

function makeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  return `${prefix}_${randomPart}`;
}

function timestampToIso(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null) {
    if ('toDate' in val) {
      const fn = (val as { toDate?: () => Date }).toDate;
      if (typeof fn === 'function') {
        try {
          return fn.call(val).toISOString();
        } catch {
          return undefined;
        }
      }
    }
    if ('seconds' in val && typeof (val as { seconds?: unknown }).seconds === 'number') {
      return new Date((val as { seconds: number }).seconds * 1000).toISOString();
    }
  }
  return undefined;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): DocumentData {
  const clean: DocumentData = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      clean[k] = v;
    }
  }
  return clean;
}

function asString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function asFiniteNumber(val: unknown, fallback?: number): number | undefined {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function pickSiteContent(raw: Record<string, unknown>, updatedAt?: string): SiteContent {
  return {
    sloganPt: asString(raw.sloganPt, DEFAULT_SITE_CONTENT.sloganPt),
    sloganEn: asString(raw.sloganEn, DEFAULT_SITE_CONTENT.sloganEn),
    heroTitlePt: asString(raw.heroTitlePt, DEFAULT_SITE_CONTENT.heroTitlePt),
    heroTitleEn: asString(raw.heroTitleEn, DEFAULT_SITE_CONTENT.heroTitleEn),
    heroSubtitlePt: asString(raw.heroSubtitlePt, DEFAULT_SITE_CONTENT.heroSubtitlePt),
    heroSubtitleEn: asString(raw.heroSubtitleEn, DEFAULT_SITE_CONTENT.heroSubtitleEn),
    welcomeTitlePt: asString(raw.welcomeTitlePt, DEFAULT_SITE_CONTENT.welcomeTitlePt),
    welcomeTitleEn: asString(raw.welcomeTitleEn, DEFAULT_SITE_CONTENT.welcomeTitleEn),
    welcomeMessagePt: asString(raw.welcomeMessagePt, DEFAULT_SITE_CONTENT.welcomeMessagePt),
    welcomeMessageEn: asString(raw.welcomeMessageEn, DEFAULT_SITE_CONTENT.welcomeMessageEn),
    leadershipTitlePt: asString(raw.leadershipTitlePt, DEFAULT_SITE_CONTENT.leadershipTitlePt),
    leadershipTitleEn: asString(raw.leadershipTitleEn, DEFAULT_SITE_CONTENT.leadershipTitleEn),
    leadershipMessagePt: asString(raw.leadershipMessagePt, DEFAULT_SITE_CONTENT.leadershipMessagePt),
    leadershipMessageEn: asString(raw.leadershipMessageEn, DEFAULT_SITE_CONTENT.leadershipMessageEn),
    aboutHistoryPt: asString(raw.aboutHistoryPt, DEFAULT_SITE_CONTENT.aboutHistoryPt),
    aboutHistoryEn: asString(raw.aboutHistoryEn, DEFAULT_SITE_CONTENT.aboutHistoryEn),
    aboutMissionPt: asString(raw.aboutMissionPt, DEFAULT_SITE_CONTENT.aboutMissionPt),
    aboutMissionEn: asString(raw.aboutMissionEn, DEFAULT_SITE_CONTENT.aboutMissionEn),
    aboutVisionPt: asString(raw.aboutVisionPt, DEFAULT_SITE_CONTENT.aboutVisionPt),
    aboutVisionEn: asString(raw.aboutVisionEn, DEFAULT_SITE_CONTENT.aboutVisionEn),
    aboutValuesPt: asString(raw.aboutValuesPt, DEFAULT_SITE_CONTENT.aboutValuesPt),
    aboutValuesEn: asString(raw.aboutValuesEn, DEFAULT_SITE_CONTENT.aboutValuesEn),
    aboutObjectivesPt: asString(raw.aboutObjectivesPt, DEFAULT_SITE_CONTENT.aboutObjectivesPt),
    aboutObjectivesEn: asString(raw.aboutObjectivesEn, DEFAULT_SITE_CONTENT.aboutObjectivesEn),
    leadershipTeamPt: asString(raw.leadershipTeamPt, DEFAULT_SITE_CONTENT.leadershipTeamPt),
    leadershipTeamEn: asString(raw.leadershipTeamEn, DEFAULT_SITE_CONTENT.leadershipTeamEn),
    contactPhone: asString(raw.contactPhone, DEFAULT_SITE_CONTENT.contactPhone),
    contactWhatsApp: asString(raw.contactWhatsApp, DEFAULT_SITE_CONTENT.contactWhatsApp),
    contactEmail: asString(raw.contactEmail, DEFAULT_SITE_CONTENT.contactEmail),
    contactAddressPt: asString(raw.contactAddressPt, DEFAULT_SITE_CONTENT.contactAddressPt),
    contactAddressEn: asString(raw.contactAddressEn, DEFAULT_SITE_CONTENT.contactAddressEn),
    mapLat: asFiniteNumber(raw.mapLat, DEFAULT_SITE_CONTENT.mapLat),
    mapLng: asFiniteNumber(raw.mapLng, DEFAULT_SITE_CONTENT.mapLng),
    socialFacebook: asString(raw.socialFacebook, DEFAULT_SITE_CONTENT.socialFacebook),
    socialInstagram: asString(raw.socialInstagram, DEFAULT_SITE_CONTENT.socialInstagram),
    socialYoutube: asString(raw.socialYoutube, DEFAULT_SITE_CONTENT.socialYoutube),
    heroImageUrl: asString(raw.heroImageUrl, DEFAULT_SITE_CONTENT.heroImageUrl),
    leadershipImageUrl: asString(raw.leadershipImageUrl, DEFAULT_SITE_CONTENT.leadershipImageUrl),
    logoImageUrl: asString(raw.logoImageUrl, DEFAULT_SITE_CONTENT.logoImageUrl),
    updatedAt,
  };
}

function normalizeMediaAsset(raw: Record<string, unknown>, docId: string): MediaAsset {
  const rawStatus = raw.status;
  const legacyPublished = Boolean(raw.isPublished);
  const status: MediaAssetStatus =
    rawStatus === 'published' || rawStatus === 'archived' || rawStatus === 'draft'
      ? rawStatus
      : legacyPublished
        ? 'published'
        : 'draft';
  const isPublished = status === 'published';

  return {
    ...(raw as unknown as MediaAsset),
    id: asString(raw.id, docId),
    titlePt: asString(raw.titlePt, 'Imagem do Ministério'),
    status,
    isPublished,
    publishedAt: timestampToIso(raw.publishedAt),
    createdAt: timestampToIso(raw.createdAt),
    updatedAt: timestampToIso(raw.updatedAt),
  };
}

async function syncMediaPublishedForUrl(url: string | undefined, publish: boolean): Promise<void> {
  const assetId = extractFirestoreMediaAssetId(url);
  if (!assetId) return;
  try {
    const assetRef = doc(db, 'media_assets', assetId);
    const snap = await getDoc(assetRef).catch(() => null);
    if (!snap || !snap.exists()) return;
    const updates: DocumentData = {
      status: publish ? 'published' : 'draft',
      isPublished: Boolean(publish),
      updatedAt: serverTimestamp(),
    };
    if (publish) {
      updates.publishedAt = serverTimestamp();
    }
    await updateDoc(assetRef, updates);
  } catch {
    // Ignore if external URL or asset doc does not exist
  }
}

function buildPublicFinanceSummaryFromSnap(raw: Record<string, unknown>): PublicFinanceSummary {
  return {
    isPublished: Boolean(raw.isPublished),
    showIncome: raw.showIncome !== false,
    showExpenses: raw.showExpenses !== false,
    showBalance: raw.showBalance !== false,
    showTithesOfferings: raw.showTithesOfferings !== false,
    showMonthlyCharts: raw.showMonthlyCharts !== false,
    transparencyNotePt: asString(raw.transparencyNotePt),
    transparencyNoteEn: asString(raw.transparencyNoteEn),
    totalIncomeMzn: Number(raw.totalIncomeMzn) || 0,
    totalExpensesMzn: Number(raw.totalExpensesMzn) || 0,
    currentBalanceMzn: Number(raw.currentBalanceMzn) || 0,
    totalTithesMzn: Number(raw.totalTithesMzn) || 0,
    totalOfferingsMzn: Number(raw.totalOfferingsMzn) || 0,
    totalDonationsAndOtherMzn: Number(raw.totalDonationsAndOtherMzn) || 0,
    monthlySeries: Array.isArray(raw.monthlySeries) ? raw.monthlySeries : [],
    yearlySeries: Array.isArray(raw.yearlySeries) ? raw.yearlySeries : [],
    updatedByEmail: asString(raw.updatedByEmail),
    updatedAt: timestampToIso(raw.updatedAt),
  };
}

export const ChurchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [siteContent, setSiteContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [schedules, setSchedules] = useState<ChurchSchedule[]>(DEFAULT_SCHEDULES);
  const [announcements, setAnnouncements] = useState<Announcement[]>(DEFAULT_ANNOUNCEMENTS);
  const [sermons, setSermons] = useState<Sermon[]>(DEFAULT_SERMONS);
  const [events, setEvents] = useState<ChurchEvent[]>(DEFAULT_EVENTS);
  const [approvedTestimonies, setApprovedTestimonies] = useState<Testimony[]>([]);

  const [allTestimonies, setAllTestimonies] = useState<Testimony[]>([]);
  const [myTestimonies, setMyTestimonies] = useState<Testimony[]>([]);
  const [prayerRequests, setPrayerRequests] = useState<PrayerRequest[]>([]);
  const [myPrayerRequests, setMyPrayerRequests] = useState<PrayerRequest[]>([]);
  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [memberProfile, setMemberProfile] = useState<MemberProfile | null>(null);
  const [books, setBooks] = useState<DigitalBook[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [financeTransactions, setFinanceTransactions] = useState<FinanceTransaction[]>([]);
  const [publicFinanceSummary, setPublicFinanceSummary] = useState<PublicFinanceSummary | null>(
    null
  );

  const [loadingPublic, setLoadingPublic] = useState(true);
  const [hasFirestoreSeed, setHasFirestoreSeed] = useState(false);

  // Unified Firebase Authentication state (single auth & db instance)
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Single source of truth for Administrator Authentication state
  const [adminAuthState, setAdminAuthState] = useState<AdminAuthState>('INITIALIZING');
  const [adminAuthErrorCode, setAdminAuthErrorCode] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<User | null>(null);
  const [adminRecord, setAdminRecord] = useState<AdminUserRecord | null>(null);
  const authSyncSeqRef = useRef(0);
  const authOperationInFlightRef = useRef(false);
  const preserveExpiredOnSignOutRef = useRef(false);
  const adminAuthStateRef = useRef<AdminAuthState>('INITIALIZING');
  const adminAuthErrorCodeRef = useRef<string | null>(null);
  const adminUserUidRef = useRef<string | null>(null);

  // Centralized real-time admin synchronization state
  const [syncConnectionState, setSyncConnectionState] =
    useState<SyncConnectionState>('synchronizing');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [recentSyncEvents, setRecentSyncEvents] = useState<AdminSyncEvent[]>([]);
  const [unreadSyncCount, setUnreadSyncCount] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [listenerRestartKey, setListenerRestartKey] = useState(0);
  const refreshInFlightRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const seenEventKeysRef = useRef<Set<string>>(new Set());

  const markSyncEventsRead = useCallback(() => {
    setUnreadSyncCount(0);
  }, []);

  const commitAdminAuthState = useCallback(
    (next: AdminAuthState, errorCode: string | null = null) => {
      adminAuthStateRef.current = next;
      adminAuthErrorCodeRef.current = errorCode;
      setAdminAuthState(next);
      setAdminAuthErrorCode(errorCode);
    },
    []
  );

  // Derived compatibility flags (always consistent with adminAuthState)
  const adminAuthReady = adminAuthState !== 'INITIALIZING';
  const adminAuthenticated =
    adminAuthState === 'AUTHENTICATED' && Boolean(adminRecord) && Boolean(adminUser);

  useEffect(() => {
    adminUserUidRef.current = adminUser?.uid ?? null;
  }, [adminUser?.uid]);

  const isAdmin = adminAuthenticated && Boolean(adminRecord);
  const isSuperAdmin = adminAuthenticated && adminRecord?.role === 'super_admin';
  const hasFinanceAccess =
    adminAuthenticated &&
    Boolean(
      adminRecord &&
        (adminRecord.role === 'super_admin' ||
          adminRecord.role === 'treasurer' ||
          adminRecord.financeAccess)
    );

  const hasSectionAccess = useCallback(
    (section: AdminSectionPermission): boolean => {
      if (!adminAuthenticated || !adminRecord) return false;
      if (adminRecord.role === 'super_admin' || adminRecord.role === 'admin') {
        return true;
      }
      if (adminRecord.role === 'treasurer') {
        return section === 'finance';
      }
      if (adminRecord.role === 'editor') {
        if (section === 'finance') {
          return Boolean(adminRecord.financeAccess);
        }
        return Array.isArray(adminRecord.permissions) && adminRecord.permissions.includes(section);
      }
      return false;
    },
    [adminAuthenticated, adminRecord]
  );

  const clearPrivateAdminState = useCallback(() => {
    adminUserUidRef.current = null;
    setAdminUser(null);
    setAdminRecord(null);
    setPrayerRequests([]);
    setAllTestimonies([]);
    setMembers([]);
    setAdmins([]);
    setFinanceTransactions([]);
    setRecentSyncEvents([]);
    setUnreadSyncCount(0);
    setLastSyncedAt(null);
    seenEventKeysRef.current.clear();
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    reconnectAttemptsRef.current = 0;
    clearPrivateClientBlobCaches();
  }, []);

  const syncAdminAuthState = useCallback(
    async (user: User | null): Promise<boolean> => {
      const seq = ++authSyncSeqRef.current;
      if (!user) {
        clearPrivateAdminState();
        if (preserveExpiredOnSignOutRef.current) {
          preserveExpiredOnSignOutRef.current = false;
          commitAdminAuthState(
            'SESSION_EXPIRED',
            adminAuthErrorCodeRef.current || 'auth/user-token-expired'
          );
        } else {
          commitAdminAuthState('UNAUTHENTICATED', null);
        }
        return false;
      }

      try {
        // Validate token (refresh automatically only when needed; throw on genuine expiry/revocation or offline)
        await refreshAdminIdToken(user, false);
        const verification = await verifyAuthorizedAdmin(user);
        if (seq !== authSyncSeqRef.current) {
          return false;
        }
        if (!verification.authorized || !verification.record) {
          // Keep ordinary members signed in; simply clear any admin state
          clearPrivateAdminState();
          commitAdminAuthState('UNAUTHENTICATED', null);
          return false;
        }
        adminUserUidRef.current = user.uid;
        setAdminUser(user);
        setAdminRecord(verification.record);
        commitAdminAuthState('AUTHENTICATED', null);
        return true;
      } catch (err) {
        if (seq !== authSyncSeqRef.current) {
          return false;
        }
        if (isNetworkError(err)) {
          // Never falsely declare an active authenticated session expired during a temporary network drop
          if (
            adminAuthStateRef.current === 'AUTHENTICATED' &&
            adminUserUidRef.current === user.uid
          ) {
            return true;
          }
          adminUserUidRef.current = user.uid;
          setAdminUser(user);
          commitAdminAuthState('AUTHENTICATION_ERROR', 'auth/network-request-failed');
          return false;
        }
        if (isSessionExpiredError(err)) {
          const code = getFirebaseErrorCode(err) || 'auth/user-token-expired';
          preserveExpiredOnSignOutRef.current = true;
          await signOutSharedAdmin().catch(() => undefined);
          clearPrivateAdminState();
          preserveExpiredOnSignOutRef.current = false;
          commitAdminAuthState('SESSION_EXPIRED', code);
          toast.error(
            i18n.t(
              'adminLogin.sessionExpiredNotice',
              'A sua sessão expirou. Inicie sessão novamente.'
            ),
            { id: 'admin-auth-toast' }
          );
          return false;
        }
        clearPrivateAdminState();
        commitAdminAuthState('AUTHENTICATION_ERROR', getFirebaseErrorCode(err) || 'auth/unknown');
        return false;
      }
    },
    [clearPrivateAdminState, commitAdminAuthState]
  );

  // Single unified Firebase Auth listener (restores persistent session across reloads)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (!user) {
        setMemberProfile(null);
      }
      setAuthReady(true);
      // Explicit login/logout operations own their complete sequential verification flow
      if (authOperationInFlightRef.current) {
        return;
      }
      void syncAdminAuthState(user);
    });
    return () => unsub();
  }, [syncAdminAuthState]);

  // Recover automatically when mobile network connectivity returns after a transient error
  useEffect(() => {
    const handleOnline = () => {
      if (
        adminAuthStateRef.current === 'AUTHENTICATION_ERROR' &&
        auth.currentUser &&
        !authOperationInFlightRef.current
      ) {
        void syncAdminAuthState(auth.currentUser);
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [syncAdminAuthState]);

  // Real-time revocation listener: sync role changes or revoke session immediately if disabled/removed
  useEffect(() => {
    if (!adminAuthenticated || !adminUser?.uid) return undefined;
    const expectedUid = adminUser.uid;
    const emailLower = (adminUser.email || '').trim().toLowerCase();
    let cancelled = false;

    const adminDocRef = doc(db, 'admins', expectedUid);
    const unsub = onSnapshot(
      adminDocRef,
      (snap) => {
        if (cancelled) return;
        // Ignore transient cache misses on slow mobile networks before server confirmation
        const fromCache = snap.metadata.fromCache;
        if (!snap.exists()) {
          if (fromCache) return;
          void verifyAuthorizedAdmin(adminUser)
            .then((verification) => {
              if (cancelled || auth.currentUser?.uid !== expectedUid) return;
              if (!verification.authorized || !verification.record) {
                preserveExpiredOnSignOutRef.current = false;
                void signOutSharedAdmin().finally(() => {
                  if (cancelled) return;
                  clearPrivateAdminState();
                  commitAdminAuthState('UNAUTHENTICATED', null);
                  toast.error(
                    i18n.t(
                      'adminLogin.adminNotAuthorized',
                      'Esta conta não possui autorização administrativa activa na base de dados.'
                    ),
                    { id: 'admin-auth-toast' }
                  );
                });
              }
            })
            .catch(() => undefined);
          return;
        }
        const raw = snap.data() as Partial<AdminUserRecord>;
        if (raw.status === 'inactive') {
          preserveExpiredOnSignOutRef.current = false;
          void signOutSharedAdmin().finally(() => {
            if (cancelled) return;
            clearPrivateAdminState();
            commitAdminAuthState('UNAUTHENTICATED', 'auth/admin-disabled');
            toast.error(
              i18n.t(
                'adminLogin.userDisabled',
                'Esta conta administrativa encontra-se desactivada.'
              ),
              { id: 'admin-auth-toast' }
            );
          });
          return;
        }
        const role: AdminUserRecord['role'] =
          raw.role === 'super_admin' ||
          raw.role === 'admin' ||
          raw.role === 'editor' ||
          raw.role === 'treasurer'
            ? raw.role
            : 'admin';
        setAdminRecord({
          uid: adminUser.uid,
          email: (raw.email || emailLower).slice(0, 180),
          displayName: raw.displayName || adminUser.displayName || undefined,
          role,
          status: 'active',
          permissions: Array.isArray(raw.permissions) ? raw.permissions : undefined,
          financeAccess:
            role === 'super_admin' || role === 'treasurer' ? true : Boolean(raw.financeAccess),
        });
      },
      (err) => {
        if (cancelled || isNetworkError(err)) return;
        if (isPermissionDeniedError(err) && !authOperationInFlightRef.current) {
          void syncAdminAuthState(adminUser);
        }
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [adminAuthenticated, adminUser, clearPrivateAdminState, commitAdminAuthState, syncAdminAuthState]);

  // Real-time listener for the signed-in member's own profile document
  useEffect(() => {
    if (!authReady || !currentUser?.uid) {
      setMemberProfile(null);
      return undefined;
    }
    const unsub = onSnapshot(
      doc(db, 'members', currentUser.uid),
      (snap) => {
        if (!snap.exists()) {
          setMemberProfile(null);
          return;
        }
        const raw = snap.data() as Record<string, unknown>;
        setMemberProfile({
          uid: asString(raw.uid, snap.id),
          email: asString(raw.email, currentUser.email || ''),
          fullName: asString(raw.fullName, currentUser.displayName || ''),
          phone: asString(raw.phone),
          city: asString(raw.city),
          status: raw.status === 'inactive' ? 'inactive' : 'active',
          createdAt: timestampToIso(raw.createdAt),
          updatedAt: timestampToIso(raw.updatedAt),
        });
      },
      () => undefined
    );
    return () => unsub();
  }, [authReady, currentUser?.uid, currentUser?.email, currentUser?.displayName]);

  const refreshCurrentMember = useCallback(async (): Promise<User | null> => {
    const refreshed = await refreshMemberAuthUser();
    setCurrentUser(refreshed);
    return refreshed;
  }, []);

  const loginAdminWithGoogle = useCallback(async () => {
    authOperationInFlightRef.current = true;
    preserveExpiredOnSignOutRef.current = false;
    authSyncSeqRef.current += 1;
    try {
      const result = await signInAdminWithGoogle();
      authSyncSeqRef.current += 1;
      adminUserUidRef.current = result.user.uid;
      setCurrentUser(result.user);
      setAdminUser(result.user);
      setAdminRecord(result.record);
      commitAdminAuthState('AUTHENTICATED', null);
    } catch (err) {
      authSyncSeqRef.current += 1;
      if (!auth.currentUser) {
        clearPrivateAdminState();
        commitAdminAuthState('UNAUTHENTICATED', getFirebaseErrorCode(err) || null);
      } else if (isNetworkError(err)) {
        commitAdminAuthState('AUTHENTICATION_ERROR', 'auth/network-request-failed');
      }
      throw err;
    } finally {
      authOperationInFlightRef.current = false;
    }
  }, [clearPrivateAdminState, commitAdminAuthState]);

  const loginAdmin = useCallback(
    async (email: string, password: string) => {
      authOperationInFlightRef.current = true;
      preserveExpiredOnSignOutRef.current = false;
      authSyncSeqRef.current += 1;
      try {
        const result = await signInAdminWithEmail(email, password);
        authSyncSeqRef.current += 1;
        adminUserUidRef.current = result.user.uid;
        setCurrentUser(result.user);
        setAdminUser(result.user);
        setAdminRecord(result.record);
        commitAdminAuthState('AUTHENTICATED', null);
      } catch (err) {
        authSyncSeqRef.current += 1;
        if (!auth.currentUser) {
          clearPrivateAdminState();
          commitAdminAuthState('UNAUTHENTICATED', getFirebaseErrorCode(err) || null);
        } else if (isNetworkError(err)) {
          commitAdminAuthState('AUTHENTICATION_ERROR', 'auth/network-request-failed');
        }
        throw err;
      } finally {
        authOperationInFlightRef.current = false;
      }
    },
    [clearPrivateAdminState, commitAdminAuthState]
  );

  const logoutAdmin = useCallback(async () => {
    authOperationInFlightRef.current = true;
    preserveExpiredOnSignOutRef.current = false;
    authSyncSeqRef.current += 1;
    try {
      await signOutSharedAdmin();
    } finally {
      clearPrivateAdminState();
      setCurrentUser(null);
      setMemberProfile(null);
      commitAdminAuthState('UNAUTHENTICATED', null);
      authOperationInFlightRef.current = false;
    }
  }, [clearPrivateAdminState, commitAdminAuthState]);

  const changeAdminPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      await changeSharedAdminPassword(currentPassword, newPassword);
    },
    []
  );

  const recheckAdminSession = useCallback(async (): Promise<boolean> => {
    return syncAdminAuthState(auth.currentUser);
  }, [syncAdminAuthState]);

  const refreshPublicData = useCallback(
    async (options?: { silent?: boolean }): Promise<boolean> => {
      if (refreshInFlightRef.current) return false;
      const silent = Boolean(options?.silent);

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (!silent) {
          toast.error(
            i18n.t(
              'refresh.offlineError',
              'Sem ligação à internet. Os dados atuais foram mantidos — tente novamente quando estiver online.'
            ),
            { id: 'manual-refresh-toast' }
          );
        }
        return false;
      }

      refreshInFlightRef.current = true;
      setIsRefreshing(true);
      setLoadingPublic(true);
      try {
        const results = await Promise.allSettled([
          getDocFromServer(doc(db, 'site_content', 'main')),
          getDocsFromServer(
            query(collection(db, 'church_schedules'), where('isPublished', '==', true), limit(50))
          ),
          getDocsFromServer(
            query(collection(db, 'announcements'), where('isActive', '==', true), limit(30))
          ),
          getDocsFromServer(
            query(collection(db, 'sermons'), where('isPublished', '==', true), limit(60))
          ),
          getDocsFromServer(
            query(collection(db, 'events'), where('isPublished', '==', true), limit(40))
          ),
          getDocsFromServer(
            query(collection(db, 'testimonies'), where('status', '==', 'approved'), limit(60))
          ),
          getDocsFromServer(
            query(collection(db, 'books'), where('isPublished', '==', true), limit(100))
          ),
          getDocFromServer(doc(db, 'finance_public', 'summary')),
        ]);

        const [
          siteRes,
          schedRes,
          annRes,
          sermonRes,
          eventRes,
          testRes,
          bookRes,
          financeSummaryRes,
        ] = results;

        const fulfilledCount = results.filter((r) => r.status === 'fulfilled').length;
        if (fulfilledCount === 0) {
          if (!silent) {
            toast.error(
              i18n.t(
                'refresh.error',
                'Não foi possível atualizar os dados. Verifique a ligação à internet e tente novamente.'
              ),
              { id: 'manual-refresh-toast' }
            );
          }
          return false;
        }

        const siteSnap = siteRes.status === 'fulfilled' ? siteRes.value : null;
        const isSeeded = Boolean(siteSnap && siteSnap.exists());
        if (isSeeded && siteSnap) {
          setHasFirestoreSeed(true);
          const data = siteSnap.data() as Record<string, unknown>;
          setSiteContent(pickSiteContent(data, timestampToIso(data.updatedAt)));
        }

        if (schedRes.status === 'fulfilled' && (!schedRes.value.empty || isSeeded)) {
          const list = schedRes.value.docs
            .map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as unknown as ChurchSchedule),
                id: asString(raw.id, d.id),
                updatedAt: timestampToIso(raw.updatedAt),
              };
            })
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          setSchedules(list);
        }

        if (annRes.status === 'fulfilled' && (!annRes.value.empty || isSeeded)) {
          const list = annRes.value.docs
            .map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as unknown as Announcement),
                id: asString(raw.id, d.id),
                updatedAt: timestampToIso(raw.updatedAt),
              };
            })
            .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''));
          setAnnouncements(list);
        }

        if (sermonRes.status === 'fulfilled' && (!sermonRes.value.empty || isSeeded)) {
          const list = sermonRes.value.docs
            .map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as unknown as Sermon),
                id: asString(raw.id, d.id),
                updatedAt: timestampToIso(raw.updatedAt),
              };
            })
            .sort((a, b) => Number(b.featured) - Number(a.featured));
          setSermons(list);
        }

        if (eventRes.status === 'fulfilled' && (!eventRes.value.empty || isSeeded)) {
          const list = eventRes.value.docs
            .map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as unknown as ChurchEvent),
                id: asString(raw.id, d.id),
                updatedAt: timestampToIso(raw.updatedAt),
              };
            })
            .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
          setEvents(list);
        }

        if (testRes.status === 'fulfilled') {
          const list = testRes.value.docs
            .map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as unknown as Testimony),
                id: asString(raw.id, d.id),
                createdAt: timestampToIso(raw.createdAt),
                updatedAt: timestampToIso(raw.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setApprovedTestimonies(list);
        }

        if (bookRes.status === 'fulfilled') {
          const list = bookRes.value.docs
            .map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as unknown as DigitalBook),
                id: asString(raw.id, d.id),
                createdAt: timestampToIso(raw.createdAt),
                updatedAt: timestampToIso(raw.updatedAt),
              };
            })
            .sort((a, b) => {
              const featDiff = Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
              if (featDiff !== 0) return featDiff;
              return (b.createdAt || '').localeCompare(a.createdAt || '');
            });
          setBooks(list);
        }

        if (financeSummaryRes.status === 'fulfilled') {
          if (financeSummaryRes.value.exists()) {
            setPublicFinanceSummary(
              buildPublicFinanceSummaryFromSnap(
                financeSummaryRes.value.data() as Record<string, unknown>
              )
            );
          } else {
            setPublicFinanceSummary(null);
          }
        }

        setLastSyncedAt(new Date().toISOString());
        if (!silent) {
          toast.success(
            i18n.t('refresh.success', 'Dados atualizados com sucesso!'),
            { id: 'manual-refresh-toast' }
          );
        }
        return true;
      } catch {
        if (!silent) {
          toast.error(
            i18n.t(
              'refresh.error',
              'Não foi possível atualizar os dados. Verifique a ligação à internet e tente novamente.'
            ),
            { id: 'manual-refresh-toast' }
          );
        }
        return false;
      } finally {
        refreshInFlightRef.current = false;
        setIsRefreshing(false);
        setLoadingPublic(false);
      }
    },
    []
  );

  const refreshAdminData = useCallback(
    async (options?: { silent?: boolean }): Promise<boolean> => {
      if (!adminAuthenticated || !auth.currentUser) return false;
      if (refreshInFlightRef.current) return false;
      const silent = Boolean(options?.silent);

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setSyncConnectionState('offline');
        if (!silent) {
          toast.error(
            i18n.t(
              'refresh.offlineError',
              'Sem ligação à internet. Os dados atuais foram mantidos — tente novamente quando estiver online.'
            ),
            { id: 'manual-refresh-toast' }
          );
        }
        return false;
      }

      refreshInFlightRef.current = true;
      setIsRefreshing(true);
      setSyncConnectionState('synchronizing');

      try {
        const results = await Promise.allSettled([
          getDocFromServer(doc(db, 'site_content', 'main')),
          getDocsFromServer(query(collection(db, 'church_schedules'), limit(100))),
          getDocsFromServer(query(collection(db, 'announcements'), limit(100))),
          getDocsFromServer(query(collection(db, 'sermons'), limit(120))),
          getDocsFromServer(query(collection(db, 'events'), limit(100))),
          getDocsFromServer(query(collection(db, 'prayer_requests'), limit(200))),
          getDocsFromServer(query(collection(db, 'testimonies'), limit(200))),
          getDocsFromServer(query(collection(db, 'books'), limit(200))),
          getDocsFromServer(query(collection(db, 'media_assets'), limit(250))),
          getDocsFromServer(query(collection(db, 'members'), limit(300))),
          getDocFromServer(doc(db, 'finance_public', 'summary')),
          hasFinanceAccess
            ? getDocsFromServer(query(collection(db, 'finance_transactions'), limit(500)))
            : Promise.resolve(null),
          isSuperAdmin
            ? getDocsFromServer(query(collection(db, 'admins'), limit(100)))
            : Promise.resolve(null),
          getDocsFromServer(
            query(collection(db, 'admin_events'), orderBy('createdAt', 'desc'), limit(40))
          ),
        ]);

        const [
          siteRes,
          schedRes,
          annRes,
          sermonRes,
          eventRes,
          prayerRes,
          testimonyRes,
          bookRes,
          mediaRes,
          memberRes,
          financeSummaryRes,
          financeTxRes,
          adminRes,
          adminEventsRes,
        ] = results;

        const fulfilledCount = results.filter((r) => r.status === 'fulfilled').length;
        const failedCount = results.filter((r) => r.status === 'rejected').length;

        // If every single server fetch failed, preserve all existing state and notify clearly
        if (fulfilledCount === 0) {
          setSyncConnectionState(
            typeof navigator !== 'undefined' && navigator.onLine === false
              ? 'offline'
              : 'reconnecting'
          );
          if (!silent) {
            toast.error(
              i18n.t(
                'refresh.error',
                'Não foi possível atualizar os dados. Verifique a ligação à internet e tente novamente.'
              ),
              { id: 'manual-refresh-toast' }
            );
          }
          return false;
        }

        const siteSnap = siteRes.status === 'fulfilled' ? siteRes.value : null;
        const isSeeded = Boolean(siteSnap && siteSnap.exists());
        if (siteSnap) {
          setHasFirestoreSeed(isSeeded);
          if (isSeeded) {
            const data = siteSnap.data() as Record<string, unknown>;
            setSiteContent(pickSiteContent(data, timestampToIso(data.updatedAt)));
          }
        }

        if (schedRes.status === 'fulfilled' && (!schedRes.value.empty || isSeeded)) {
          setSchedules(
            schedRes.value.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as ChurchSchedule),
                  id: asString(raw.id, d.id),
                  updatedAt: timestampToIso(raw.updatedAt),
                };
              })
              .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          );
        }

        if (annRes.status === 'fulfilled' && (!annRes.value.empty || isSeeded)) {
          setAnnouncements(
            annRes.value.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as Announcement),
                  id: asString(raw.id, d.id),
                  updatedAt: timestampToIso(raw.updatedAt),
                };
              })
              .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''))
          );
        }

        if (sermonRes.status === 'fulfilled' && (!sermonRes.value.empty || isSeeded)) {
          setSermons(
            sermonRes.value.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as Sermon),
                  id: asString(raw.id, d.id),
                  updatedAt: timestampToIso(raw.updatedAt),
                };
              })
              .sort((a, b) => Number(b.featured) - Number(a.featured))
          );
        }

        if (eventRes.status === 'fulfilled' && (!eventRes.value.empty || isSeeded)) {
          setEvents(
            eventRes.value.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as ChurchEvent),
                  id: asString(raw.id, d.id),
                  updatedAt: timestampToIso(raw.updatedAt),
                };
              })
              .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured))
          );
        }

        if (prayerRes.status === 'fulfilled') {
          setPrayerRequests(
            prayerRes.value.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as PrayerRequest),
                  id: asString(raw.id, d.id),
                  createdAt: timestampToIso(raw.createdAt),
                  updatedAt: timestampToIso(raw.updatedAt),
                  respondedAt: timestampToIso(raw.respondedAt),
                };
              })
              .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
          );
        }

        if (testimonyRes.status === 'fulfilled') {
          const list = testimonyRes.value.docs
            .map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as unknown as Testimony),
                id: asString(raw.id, d.id),
                createdAt: timestampToIso(raw.createdAt),
                updatedAt: timestampToIso(raw.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setAllTestimonies(list);
          setApprovedTestimonies(list.filter((item) => item.status === 'approved'));
        }

        if (bookRes.status === 'fulfilled') {
          setBooks(
            bookRes.value.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as DigitalBook),
                  id: asString(raw.id, d.id),
                  createdAt: timestampToIso(raw.createdAt),
                  updatedAt: timestampToIso(raw.updatedAt),
                };
              })
              .sort((a, b) => {
                const featDiff = Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
                if (featDiff !== 0) return featDiff;
                return (b.createdAt || '').localeCompare(a.createdAt || '');
              })
          );
        }

        if (mediaRes.status === 'fulfilled') {
          setMediaAssets(
            mediaRes.value.docs
              .map((d) => normalizeMediaAsset(d.data() as Record<string, unknown>, d.id))
              .sort((a, b) => {
                const aDate = a.updatedAt || a.createdAt || '';
                const bDate = b.updatedAt || b.createdAt || '';
                return bDate.localeCompare(aDate);
              })
          );
        }

        if (memberRes.status === 'fulfilled') {
          setMembers(
            memberRes.value.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as MemberProfile),
                  uid: asString(raw.uid, d.id),
                  status: raw.status === 'inactive' ? ('inactive' as const) : ('active' as const),
                  createdAt: timestampToIso(raw.createdAt),
                  updatedAt: timestampToIso(raw.updatedAt),
                };
              })
              .sort((a, b) => (a.fullName || '').localeCompare(b.fullName || ''))
          );
        }

        if (financeSummaryRes.status === 'fulfilled') {
          if (financeSummaryRes.value.exists()) {
            setPublicFinanceSummary(
              buildPublicFinanceSummaryFromSnap(
                financeSummaryRes.value.data() as Record<string, unknown>
              )
            );
          } else {
            setPublicFinanceSummary(null);
          }
        }

        if (financeTxRes.status === 'fulfilled' && financeTxRes.value) {
          setFinanceTransactions(
            financeTxRes.value.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as FinanceTransaction),
                  id: asString(raw.id, d.id),
                  amountMzn: Number(raw.amountMzn) || 0,
                  status:
                    raw.status === 'reversed' ? ('reversed' as const) : ('confirmed' as const),
                  createdAt: timestampToIso(raw.createdAt),
                  updatedAt: timestampToIso(raw.updatedAt),
                  reversedAt: timestampToIso(raw.reversedAt),
                };
              })
              .sort((a, b) => {
                const dateCmp = (b.transactionDate || '').localeCompare(a.transactionDate || '');
                if (dateCmp !== 0) return dateCmp;
                return (b.createdAt || '').localeCompare(a.createdAt || '');
              })
          );
        } else if (!hasFinanceAccess) {
          setFinanceTransactions([]);
        }

        if (adminRes.status === 'fulfilled' && adminRes.value) {
          setAdmins(
            adminRes.value.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                const role: AdminUserRecord['role'] =
                  raw.role === 'super_admin' ||
                  raw.role === 'admin' ||
                  raw.role === 'editor' ||
                  raw.role === 'treasurer'
                    ? raw.role
                    : 'admin';
                return {
                  uid: asString(raw.uid, d.id),
                  email: asString(raw.email),
                  displayName: asString(raw.displayName) || undefined,
                  role,
                  status: raw.status === 'inactive' ? ('inactive' as const) : ('active' as const),
                  permissions: Array.isArray(raw.permissions)
                    ? (raw.permissions as AdminSectionPermission[])
                    : undefined,
                  financeAccess:
                    role === 'super_admin' || role === 'treasurer'
                      ? true
                      : Boolean(raw.financeAccess),
                  createdAt: timestampToIso(raw.createdAt),
                  updatedAt: timestampToIso(raw.updatedAt),
                };
              })
              .sort((a, b) => (a.displayName || a.email).localeCompare(b.displayName || b.email))
          );
        } else if (!isSuperAdmin) {
          setAdmins([]);
        }

        if (adminEventsRes.status === 'fulfilled') {
          const items: AdminSyncEvent[] = adminEventsRes.value.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return {
              id: asString(raw.id, d.id),
              type: asString(raw.type, 'CONTENT_UPDATED') as AdminSyncEventType,
              entity: asString(raw.entity),
              entityId: asString(raw.entityId),
              summary: asString(raw.summary),
              actorUid: asString(raw.actorUid),
              actorEmail: asString(raw.actorEmail),
              actorName: asString(raw.actorName) || undefined,
              createdAt: timestampToIso(raw.createdAt),
            };
          });
          const currentUid = auth.currentUser?.uid;
          let newlyDiscoveredFromOthers = 0;
          for (const item of items) {
            const isNew = rememberSeenEventKey(seenEventKeysRef.current, item.id);
            if (isNew && item.actorUid && item.actorUid !== currentUid) {
              newlyDiscoveredFromOthers += 1;
            }
          }
          if (newlyDiscoveredFromOthers > 0) {
            setUnreadSyncCount((prev) => Math.min(prev + newlyDiscoveredFromOthers, 99));
          }
          setRecentSyncEvents((prev) => {
            const merged = new Map<string, AdminSyncEvent>();
            for (const ev of [...items, ...prev]) {
              merged.set(ev.id, ev);
            }
            return Array.from(merged.values())
              .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
              .slice(0, 40);
          });
        }

        setLastSyncedAt(new Date().toISOString());
        setSyncConnectionState('connected');

        if (!silent) {
          if (failedCount > 0) {
            toast(
              i18n.t(
                'refresh.partialSuccess',
                'Alguns dados foram atualizados, mas não foi possível aceder a todas as secções.'
              ),
              { id: 'manual-refresh-toast', icon: '⚠️' }
            );
          } else {
            toast.success(
              i18n.t('refresh.success', 'Dados atualizados com sucesso!'),
              { id: 'manual-refresh-toast' }
            );
          }
        }
        return true;
      } catch (error) {
        setSyncConnectionState(
          typeof navigator !== 'undefined' && navigator.onLine === false
            ? 'offline'
            : 'reconnecting'
        );
        handleFirestoreError(error, OperationType.LIST, 'admin/manual-refresh', {
          rethrow: false,
          useAdminAuth: true,
        });
        if (!silent) {
          toast.error(
            i18n.t(
              'refresh.error',
              'Não foi possível atualizar os dados. Verifique a ligação à internet e tente novamente.'
            ),
            { id: 'manual-refresh-toast' }
          );
        }
        return false;
      } finally {
        refreshInFlightRef.current = false;
        setIsRefreshing(false);
      }
    },
    [adminAuthenticated, hasFinanceAccess, isSuperAdmin]
  );

  const pushUniqueSyncEvent = useCallback(
    (event: AdminSyncEvent, options?: { notify?: boolean; countUnread?: boolean }) => {
      if (!rememberSeenEventKey(seenEventKeysRef.current, event.id)) {
        return;
      }
      setRecentSyncEvents((prev) => {
        if (prev.some((existing) => existing.id === event.id)) return prev;
        return [event, ...prev]
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
          .slice(0, 40);
      });
      if (options?.countUnread) {
        setUnreadSyncCount((prev) => Math.min(prev + 1, 99));
      }
      if (options?.notify) {
        toast(event.summary, {
          id: `admin-sync-${event.id}`,
          icon: '🔄',
        });
      }
    },
    []
  );

  // Centralized real-time synchronization engine for authorized administrators
  useEffect(() => {
    const clearReconnectTimer = () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };

    if (adminAuthState !== 'AUTHENTICATED' || !adminAuthenticated) {
      clearReconnectTimer();
      setSyncConnectionState('synchronizing');
      return undefined;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSyncConnectionState('offline');
    } else {
      setSyncConnectionState(
        reconnectAttemptsRef.current > 0 ? 'reconnecting' : 'synchronizing'
      );
    }

    let disposed = false;
    const unsubs: (() => void)[] = [];
    const readyKeys = new Set<string>();
    const markListenerReady = (key: string) => {
      if (disposed) return;
      readyKeys.add(key);
      reconnectAttemptsRef.current = 0;
      clearReconnectTimer();
      setLastSyncedAt(new Date().toISOString());
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setSyncConnectionState('offline');
      } else {
        setSyncConnectionState('connected');
      }
    };

    const scheduleReconnect = (source: string, error: unknown) => {
      if (disposed) return;
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.LIST, source, {
          rethrow: false,
          useAdminAuth: true,
        });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        clearReconnectTimer();
        setSyncConnectionState('offline');
        return;
      }
      setSyncConnectionState('reconnecting');
      if (reconnectTimerRef.current !== null) return;
      const delayMs = computeReconnectDelayMs(reconnectAttemptsRef.current);
      reconnectAttemptsRef.current += 1;
      reconnectTimerRef.current = window.setTimeout(() => {
        reconnectTimerRef.current = null;
        if (!disposed) {
          setListenerRestartKey((k) => k + 1);
        }
      }, delayMs);
    };

    // 1. Church Schedules
    unsubs.push(
      onSnapshot(
        query(collection(db, 'church_schedules'), limit(100)),
        (snap) => {
          if (disposed) return;
          setSchedules(
            snap.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as ChurchSchedule),
                  id: asString(raw.id, d.id),
                  updatedAt: timestampToIso(raw.updatedAt),
                };
              })
              .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          );
          markListenerReady('church_schedules');
        },
        (err) => scheduleReconnect('church_schedules', err)
      )
    );

    // 2. Announcements
    unsubs.push(
      onSnapshot(
        query(collection(db, 'announcements'), limit(100)),
        (snap) => {
          if (disposed) return;
          setAnnouncements(
            snap.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as Announcement),
                  id: asString(raw.id, d.id),
                  updatedAt: timestampToIso(raw.updatedAt),
                };
              })
              .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''))
          );
          markListenerReady('announcements');
        },
        (err) => scheduleReconnect('announcements', err)
      )
    );

    // 3. Sermons
    unsubs.push(
      onSnapshot(
        query(collection(db, 'sermons'), limit(120)),
        (snap) => {
          if (disposed) return;
          setSermons(
            snap.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as Sermon),
                  id: asString(raw.id, d.id),
                  updatedAt: timestampToIso(raw.updatedAt),
                };
              })
              .sort((a, b) => Number(b.featured) - Number(a.featured))
          );
          markListenerReady('sermons');
        },
        (err) => scheduleReconnect('sermons', err)
      )
    );

    // 4. Events
    unsubs.push(
      onSnapshot(
        query(collection(db, 'events'), limit(100)),
        (snap) => {
          if (disposed) return;
          setEvents(
            snap.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as ChurchEvent),
                  id: asString(raw.id, d.id),
                  updatedAt: timestampToIso(raw.updatedAt),
                };
              })
              .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured))
          );
          markListenerReady('events');
        },
        (err) => scheduleReconnect('events', err)
      )
    );

    // 5. Prayer Requests (detects incoming public submissions live)
    let prayersInitialized = false;
    unsubs.push(
      onSnapshot(
        query(collection(db, 'prayer_requests'), limit(200)),
        (snap) => {
          if (disposed) return;
          if (prayersInitialized) {
            for (const change of snap.docChanges()) {
              if (change.type === 'added') {
                const raw = change.doc.data() as Record<string, unknown>;
                const senderName = asString(raw.fullName).trim();
                const summary = senderName
                  ? `${i18n.t('admin.syncEventPrayerReceived')}: ${senderName}`
                  : i18n.t('admin.syncEventPrayerReceived');
                pushUniqueSyncEvent(
                  {
                    id: `incoming_prayer_${change.doc.id}`,
                    type: 'PRAYER_RECEIVED',
                    entity: 'prayer_requests',
                    entityId: change.doc.id,
                    summary: summary.slice(0, 300),
                    actorUid: asString(raw.submittedByUid, 'public'),
                    actorEmail: asString(raw.submittedByEmail, 'public'),
                    actorName: senderName || undefined,
                    createdAt: timestampToIso(raw.createdAt) || new Date().toISOString(),
                  },
                  { notify: true, countUnread: true }
                );
              }
            }
          }
          prayersInitialized = true;
          setPrayerRequests(
            snap.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as PrayerRequest),
                  id: asString(raw.id, d.id),
                  createdAt: timestampToIso(raw.createdAt),
                  updatedAt: timestampToIso(raw.updatedAt),
                  respondedAt: timestampToIso(raw.respondedAt),
                };
              })
              .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
          );
          markListenerReady('prayer_requests');
        },
        (err) => scheduleReconnect('prayer_requests', err)
      )
    );

    // 6. Testimonies (all statuses for admins + keeps approvedTestimonies synced)
    let testimoniesInitialized = false;
    unsubs.push(
      onSnapshot(
        query(collection(db, 'testimonies'), limit(200)),
        (snap) => {
          if (disposed) return;
          if (testimoniesInitialized) {
            for (const change of snap.docChanges()) {
              if (change.type === 'added') {
                const raw = change.doc.data() as Record<string, unknown>;
                const author = asString(raw.authorName).trim();
                const summary = author
                  ? `${i18n.t('admin.syncEventTestimonyReceived')}: ${author}`
                  : i18n.t('admin.syncEventTestimonyReceived');
                pushUniqueSyncEvent(
                  {
                    id: `incoming_testimony_${change.doc.id}`,
                    type: 'TESTIMONY_RECEIVED',
                    entity: 'testimonies',
                    entityId: change.doc.id,
                    summary: summary.slice(0, 300),
                    actorUid: asString(raw.submittedByUid, 'public'),
                    actorEmail: 'public',
                    actorName: author || undefined,
                    createdAt: timestampToIso(raw.createdAt) || new Date().toISOString(),
                  },
                  { notify: true, countUnread: true }
                );
              }
            }
          }
          testimoniesInitialized = true;
          const list = snap.docs
            .map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as unknown as Testimony),
                id: asString(raw.id, d.id),
                createdAt: timestampToIso(raw.createdAt),
                updatedAt: timestampToIso(raw.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setAllTestimonies(list);
          setApprovedTestimonies(list.filter((item) => item.status === 'approved'));
          markListenerReady('testimonies');
        },
        (err) => scheduleReconnect('testimonies', err)
      )
    );

    // 7. Digital Books
    unsubs.push(
      onSnapshot(
        query(collection(db, 'books'), limit(200)),
        (snap) => {
          if (disposed) return;
          setBooks(
            snap.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as DigitalBook),
                  id: asString(raw.id, d.id),
                  createdAt: timestampToIso(raw.createdAt),
                  updatedAt: timestampToIso(raw.updatedAt),
                };
              })
              .sort((a, b) => {
                const featDiff = Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
                if (featDiff !== 0) return featDiff;
                return (b.createdAt || '').localeCompare(a.createdAt || '');
              })
          );
          markListenerReady('books');
        },
        (err) => scheduleReconnect('books', err)
      )
    );

    // 8. Media Assets (invalidates local blob cache when another admin updates/deletes)
    let mediaInitialized = false;
    unsubs.push(
      onSnapshot(
        query(collection(db, 'media_assets'), limit(250)),
        (snap) => {
          if (disposed) return;
          if (mediaInitialized) {
            for (const change of snap.docChanges()) {
              if (change.type === 'modified' || change.type === 'removed') {
                invalidateMediaAssetCache(change.doc.id);
              }
            }
          }
          mediaInitialized = true;
          setMediaAssets(
            snap.docs
              .map((d) => normalizeMediaAsset(d.data() as Record<string, unknown>, d.id))
              .sort((a, b) => {
                const aDate = a.updatedAt || a.createdAt || '';
                const bDate = b.updatedAt || b.createdAt || '';
                return bDate.localeCompare(aDate);
              })
          );
          markListenerReady('media_assets');
        },
        (err) => scheduleReconnect('media_assets', err)
      )
    );

    // 9. Members Directory (detects new member registrations live)
    let membersInitialized = false;
    unsubs.push(
      onSnapshot(
        query(collection(db, 'members'), limit(300)),
        (snap) => {
          if (disposed) return;
          if (membersInitialized) {
            for (const change of snap.docChanges()) {
              if (change.type === 'added') {
                const raw = change.doc.data() as Record<string, unknown>;
                const memberName = asString(raw.fullName || raw.email).trim();
                const summary = memberName
                  ? `${i18n.t('admin.syncEventUserRegistered')}: ${memberName}`
                  : i18n.t('admin.syncEventUserRegistered');
                pushUniqueSyncEvent(
                  {
                    id: `incoming_member_${change.doc.id}`,
                    type: 'USER_REGISTERED',
                    entity: 'members',
                    entityId: change.doc.id,
                    summary: summary.slice(0, 300),
                    actorUid: asString(raw.uid, change.doc.id),
                    actorEmail: asString(raw.email, 'member'),
                    actorName: memberName || undefined,
                    createdAt: timestampToIso(raw.createdAt) || new Date().toISOString(),
                  },
                  { notify: true, countUnread: true }
                );
              }
            }
          }
          membersInitialized = true;
          setMembers(
            snap.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as MemberProfile),
                  uid: asString(raw.uid, d.id),
                  status: raw.status === 'inactive' ? ('inactive' as const) : ('active' as const),
                  createdAt: timestampToIso(raw.createdAt),
                  updatedAt: timestampToIso(raw.updatedAt),
                };
              })
              .sort((a, b) => (a.fullName || '').localeCompare(b.fullName || ''))
          );
          markListenerReady('members');
        },
        (err) => scheduleReconnect('members', err)
      )
    );

    // 10. Public Finance Transparency Summary
    unsubs.push(
      onSnapshot(
        doc(db, 'finance_public', 'summary'),
        (snap) => {
          if (disposed) return;
          if (!snap.exists()) {
            setPublicFinanceSummary(null);
          } else {
            setPublicFinanceSummary(
              buildPublicFinanceSummaryFromSnap(snap.data() as Record<string, unknown>)
            );
          }
          markListenerReady('finance_public');
        },
        (err) => scheduleReconnect('finance_public/summary', err)
      )
    );

    // 11. Finance Transactions (strictly for finance-authorized roles)
    if (hasFinanceAccess) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'finance_transactions'), limit(500)),
          (snap) => {
            if (disposed) return;
            setFinanceTransactions(
              snap.docs
                .map((d) => {
                  const raw = d.data() as Record<string, unknown>;
                  return {
                    ...(raw as unknown as FinanceTransaction),
                    id: asString(raw.id, d.id),
                    amountMzn: Number(raw.amountMzn) || 0,
                    status: raw.status === 'reversed' ? ('reversed' as const) : ('confirmed' as const),
                    createdAt: timestampToIso(raw.createdAt),
                    updatedAt: timestampToIso(raw.updatedAt),
                    reversedAt: timestampToIso(raw.reversedAt),
                  };
                })
                .sort((a, b) => {
                  const dateCmp = (b.transactionDate || '').localeCompare(a.transactionDate || '');
                  if (dateCmp !== 0) return dateCmp;
                  return (b.createdAt || '').localeCompare(a.createdAt || '');
                })
            );
            markListenerReady('finance_transactions');
          },
          (err) => scheduleReconnect('finance_transactions', err)
        )
      );
    } else {
      setFinanceTransactions([]);
    }

    // 12. Admins Registry (strictly for super_admin)
    if (isSuperAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'admins'), limit(100)),
          (snap) => {
            if (disposed) return;
            setAdmins(
              snap.docs
                .map((d) => {
                  const raw = d.data() as Record<string, unknown>;
                  const role: AdminUserRecord['role'] =
                    raw.role === 'super_admin' ||
                    raw.role === 'admin' ||
                    raw.role === 'editor' ||
                    raw.role === 'treasurer'
                      ? raw.role
                      : 'admin';
                  return {
                    uid: asString(raw.uid, d.id),
                    email: asString(raw.email),
                    displayName: asString(raw.displayName) || undefined,
                    role,
                    status: raw.status === 'inactive' ? ('inactive' as const) : ('active' as const),
                    permissions: Array.isArray(raw.permissions)
                      ? (raw.permissions as AdminSectionPermission[])
                      : undefined,
                    financeAccess:
                      role === 'super_admin' || role === 'treasurer'
                        ? true
                        : Boolean(raw.financeAccess),
                    createdAt: timestampToIso(raw.createdAt),
                    updatedAt: timestampToIso(raw.updatedAt),
                  };
                })
                .sort((a, b) => (a.displayName || a.email).localeCompare(b.displayName || b.email))
            );
            markListenerReady('admins');
          },
          (err) => scheduleReconnect('admins', err)
        )
      );
    } else {
      setAdmins([]);
    }

    // 13. Append-only Administrative Sync Event Stream
    let eventsInitialized = false;
    unsubs.push(
      onSnapshot(
        query(collection(db, 'admin_events'), orderBy('createdAt', 'desc'), limit(40)),
        (snap) => {
          if (disposed) return;
          const items: AdminSyncEvent[] = snap.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return {
              id: asString(raw.id, d.id),
              type: (asString(raw.type, 'CONTENT_UPDATED') as AdminSyncEventType),
              entity: asString(raw.entity),
              entityId: asString(raw.entityId),
              summary: asString(raw.summary),
              actorUid: asString(raw.actorUid),
              actorEmail: asString(raw.actorEmail),
              actorName: asString(raw.actorName) || undefined,
              createdAt: timestampToIso(raw.createdAt),
            };
          });

          if (!eventsInitialized) {
            eventsInitialized = true;
            for (const item of items) {
              rememberSeenEventKey(seenEventKeysRef.current, item.id);
            }
            setRecentSyncEvents((prev) => {
              const merged = new Map<string, AdminSyncEvent>();
              for (const ev of [...items, ...prev]) {
                merged.set(ev.id, ev);
              }
              return Array.from(merged.values())
                .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
                .slice(0, 40);
            });
          } else {
            const currentUid = auth.currentUser?.uid;
            for (const change of snap.docChanges()) {
              if (change.type === 'added') {
                const raw = change.doc.data() as Record<string, unknown>;
                const ev: AdminSyncEvent = {
                  id: asString(raw.id, change.doc.id),
                  type: (asString(raw.type, 'CONTENT_UPDATED') as AdminSyncEventType),
                  entity: asString(raw.entity),
                  entityId: asString(raw.entityId),
                  summary: asString(raw.summary),
                  actorUid: asString(raw.actorUid),
                  actorEmail: asString(raw.actorEmail),
                  actorName: asString(raw.actorName) || undefined,
                  createdAt: timestampToIso(raw.createdAt) || new Date().toISOString(),
                };
                const isOtherAdmin = Boolean(ev.actorUid && ev.actorUid !== currentUid);
                pushUniqueSyncEvent(ev, { notify: isOtherAdmin, countUnread: isOtherAdmin });
              }
            }
          }
          markListenerReady('admin_events');
        },
        (err) => scheduleReconnect('admin_events', err)
      )
    );

    const handleOnline = () => {
      if (disposed) return;
      clearReconnectTimer();
      reconnectAttemptsRef.current = 0;
      setSyncConnectionState('synchronizing');
      setListenerRestartKey((k) => k + 1);
    };
    const handleOffline = () => {
      if (disposed) return;
      clearReconnectTimer();
      setSyncConnectionState('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      disposed = true;
      clearReconnectTimer();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      for (const unsub of unsubs) {
        try {
          unsub();
        } catch {
          // Ignore unsubscribe cleanup failures
        }
      }
    };
  }, [
    adminAuthState,
    adminAuthenticated,
    hasFinanceAccess,
    isSuperAdmin,
    listenerRestartKey,
    pushUniqueSyncEvent,
  ]);

  // Real-time Firestore listener for institutional site content (public read)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'site_content', 'main'),
      (snap) => {
        if (snap.exists()) {
          setHasFirestoreSeed(true);
          const data = snap.data() as Record<string, unknown>;
          setSiteContent(pickSiteContent(data, timestampToIso(data.updatedAt)));
        }
        setLoadingPublic(false);
      },
      () => {
        setLoadingPublic(false);
      }
    );
    return () => unsub();
  }, []);

  // Real-time public Firestore listeners for published schedules, announcements, sermons, events, books
  useEffect(() => {
    if (adminAuthenticated) return undefined;

    const schedQuery = query(
      collection(db, 'church_schedules'),
      where('isPublished', '==', true),
      limit(50)
    );
    const annQuery = query(
      collection(db, 'announcements'),
      where('isActive', '==', true),
      limit(30)
    );
    const sermonQuery = query(
      collection(db, 'sermons'),
      where('isPublished', '==', true),
      limit(60)
    );
    const eventQuery = query(
      collection(db, 'events'),
      where('isPublished', '==', true),
      limit(40)
    );
    const bookQuery = query(
      collection(db, 'books'),
      where('isPublished', '==', true),
      limit(100)
    );

    const unsubSchedules = onSnapshot(
      schedQuery,
      (snap) => {
        if (!snap.empty || hasFirestoreSeed) {
          setSchedules(
            snap.docs
              .map((d) => d.data() as ChurchSchedule)
              .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          );
        }
      },
      () => undefined
    );

    const unsubAnnouncements = onSnapshot(
      annQuery,
      (snap) => {
        if (!snap.empty || hasFirestoreSeed) {
          setAnnouncements(
            snap.docs
              .map((d) => d.data() as Announcement)
              .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''))
          );
        }
      },
      () => undefined
    );

    const unsubSermons = onSnapshot(
      sermonQuery,
      (snap) => {
        if (!snap.empty || hasFirestoreSeed) {
          setSermons(
            snap.docs
              .map((d) => d.data() as Sermon)
              .sort((a, b) => Number(b.featured) - Number(a.featured))
          );
        }
      },
      () => undefined
    );

    const unsubEvents = onSnapshot(
      eventQuery,
      (snap) => {
        if (!snap.empty || hasFirestoreSeed) {
          setEvents(
            snap.docs
              .map((d) => d.data() as ChurchEvent)
              .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured))
          );
        }
      },
      () => undefined
    );

    const unsubBooks = onSnapshot(
      bookQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const raw = d.data() as DigitalBook;
            return {
              ...raw,
              createdAt: timestampToIso(raw.createdAt),
              updatedAt: timestampToIso(raw.updatedAt),
            };
          })
          .sort((a, b) => {
            const featDiff = Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
            if (featDiff !== 0) return featDiff;
            return (b.createdAt || '').localeCompare(a.createdAt || '');
          });
        setBooks(list);
      },
      () => undefined
    );

    return () => {
      unsubSchedules();
      unsubAnnouncements();
      unsubSermons();
      unsubEvents();
      unsubBooks();
    };
  }, [adminAuthenticated, hasFirestoreSeed]);

  // Real-time Firestore listeners for approved testimonies & signed-in member's own testimonies
  useEffect(() => {
    const approvedQuery = query(
      collection(db, 'testimonies'),
      where('status', '==', 'approved'),
      limit(60)
    );
    const unsubApproved = onSnapshot(
      approvedQuery,
      (snap) => {
        if (!adminAuthenticated) {
          const list = snap.docs
            .map((d) => {
              const raw = d.data() as Testimony;
              return { ...raw, createdAt: timestampToIso(raw.createdAt) };
            })
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setApprovedTestimonies(list);
        }
      },
      () => undefined
    );

    let unsubOwn: (() => void) | undefined;
    if (authReady && currentUser?.uid) {
      const ownQuery = query(
        collection(db, 'testimonies'),
        where('submittedByUid', '==', currentUser.uid),
        limit(50)
      );
      unsubOwn = onSnapshot(
        ownQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => {
              const raw = d.data() as Testimony;
              return { ...raw, createdAt: timestampToIso(raw.createdAt) };
            })
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setMyTestimonies(list);
        },
        () => undefined
      );
    } else {
      setMyTestimonies([]);
    }

    return () => {
      unsubApproved();
      if (unsubOwn) unsubOwn();
    };
  }, [authReady, adminAuthenticated, currentUser?.uid]);

  // Real-time Firestore listener for signed-in member's own prayer requests & pastoral replies
  useEffect(() => {
    if (!authReady) return;
    if (currentUser?.uid) {
      const memberPrayerQuery = query(
        collection(db, 'prayer_requests'),
        where('submittedByUid', '==', currentUser.uid),
        limit(100)
      );
      const unsubOwn = onSnapshot(
        memberPrayerQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as unknown as PrayerRequest),
                id: asString(raw.id, d.id),
                createdAt: timestampToIso(raw.createdAt),
                updatedAt: timestampToIso(raw.updatedAt),
                respondedAt: timestampToIso(raw.respondedAt),
              };
            })
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setMyPrayerRequests(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'prayer_requests/member', {
            silentToast: true,
            rethrow: false,
          });
        }
      );
      return () => unsubOwn();
    }

    setMyPrayerRequests([]);
    return undefined;
  }, [authReady, currentUser?.uid]);

  // Real-time Firestore listener for published MediaAssets (for public & member views)
  useEffect(() => {
    if (adminAuthenticated) return undefined;

    const mediaQuery = query(
      collection(db, 'media_assets'),
      where('isPublished', '==', true),
      limit(200)
    );
    const prevUpdatedMap = new Map<string, string>();
    let initialized = false;

    const unsubscribe = onSnapshot(
      mediaQuery,
      (snapshot) => {
        if (initialized) {
          snapshot.docChanges().forEach((change) => {
            const d = change.doc.data() as Record<string, unknown>;
            const updatedIso = timestampToIso(d.updatedAt) || '';
            const prevIso = prevUpdatedMap.get(change.doc.id) || '';
            if (
              change.type === 'removed' ||
              (change.type === 'modified' && updatedIso && updatedIso !== prevIso)
            ) {
              invalidateMediaAssetCache(change.doc.id);
            }
          });
        }
        initialized = true;
        prevUpdatedMap.clear();

        const list = snapshot.docs
          .map((d) => {
            const normalized = normalizeMediaAsset(d.data() as Record<string, unknown>, d.id);
            if (normalized.updatedAt) {
              prevUpdatedMap.set(normalized.id, normalized.updatedAt);
            }
            return normalized;
          })
          .sort((a, b) => {
            const aDate = a.publishedAt || a.createdAt || '';
            const bDate = b.publishedAt || b.createdAt || '';
            return bDate.localeCompare(aDate);
          });

        setMediaAssets(list);
      },
      () => undefined
    );

    return () => unsubscribe();
  }, [adminAuthenticated]);

  // Real-time listener for published public financial transparency summary
  useEffect(() => {
    if (adminAuthenticated) return undefined;

    const summaryRef = doc(db, 'finance_public', 'summary');
    const unsubscribe = onSnapshot(
      summaryRef,
      (snap) => {
        if (!snap.exists()) {
          setPublicFinanceSummary(null);
          return;
        }
        setPublicFinanceSummary(
          buildPublicFinanceSummaryFromSnap(snap.data() as Record<string, unknown>)
        );
      },
      () => {
        setPublicFinanceSummary(null);
      }
    );

    return () => unsubscribe();
  }, [adminAuthenticated]);

  // Safe background backfill: when an authorized admin loads existing Firestore
  // records, identify any missing or stale wrong-language companion fields and
  // persist real Gemini translations without overwriting original values.
  useEffect(() => {
    if (!adminAuthenticated || !hasFirestoreSeed) return undefined;
    const timer = setTimeout(() => {
      backfillExistingFirestoreTranslations({
        siteContent,
        announcements,
        schedules,
        sermons,
        events,
        books,
        mediaAssets,
        testimonies: allTestimonies,
        publicFinanceSummary,
      });
    }, 1200);
    return () => clearTimeout(timer);
  }, [
    adminAuthenticated,
    hasFirestoreSeed,
    siteContent,
    announcements,
    schedules,
    sermons,
    events,
    books,
    mediaAssets,
    allTestimonies,
    publicFinanceSummary,
  ]);

  // --- Helper to get current Admin actor identity ---
  const getAdminActor = (): { uid: string; email: string; displayName: string } => {
    const u = auth.currentUser;
    if (!u || !adminAuthenticated) {
      throw new Error('auth/admin-not-authorized');
    }
    return {
      uid: u.uid.slice(0, 128),
      email: (adminRecord?.email || u.email || BOOTSTRAP_ADMIN_EMAIL).slice(0, 180),
      displayName: (adminRecord?.displayName || u.displayName || 'Administração').slice(0, 160),
    };
  };

  // --- Append-only Real-Time Admin Sync Event Emitter ---
  const emitAdminSyncEvent = async (
    type: AdminSyncEventType,
    entity: string,
    entityId: string,
    summary: string
  ): Promise<void> => {
    try {
      const actor = getAdminActor();
      const id = makeId('evt');
      const payload = stripUndefined({
        id,
        type,
        entity: entity.trim().slice(0, 64) || 'record',
        entityId: entityId.trim().slice(0, 128) || 'main',
        summary: summary.trim().slice(0, 300) || type,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName || undefined,
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'admin_events', id), payload);
    } catch {
      // Non-fatal: authoritative entity mutation already succeeded
    }
  };

  const handleSyncMutationError = (
    error: unknown,
    operation: OperationType,
    path: string
  ): void => {
    if (isSyncConflictError(error)) {
      toast.error(
        i18n.t(
          'admin.conflictDetected',
          'Este registo foi actualizado por outro administrador. Os dados mais recentes foram carregados — reveja e guarde novamente.'
        ),
        { id: 'admin-conflict-toast' }
      );
      throw error;
    }
    handleFirestoreError(error, operation, path, { useAdminAuth: true });
  };

  // --- Helper to recompute public finance summary ---
  const recomputeAndSavePublicFinanceSummary = async (
    nextSettings?: FinanceTransparencySettings
  ): Promise<PublicFinanceSummary> => {
    const actor = getAdminActor();
    const [txSnap, existingSummarySnap] = await Promise.all([
      getDocs(query(collection(db, 'finance_transactions'), limit(500))),
      getDoc(doc(db, 'finance_public', 'summary')).catch(() => null),
    ]);

    const transactions: FinanceTransaction[] = txSnap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      return {
        ...(raw as unknown as FinanceTransaction),
        id: asString(raw.id, d.id),
        amountMzn: Number(raw.amountMzn) || 0,
        status: raw.status === 'reversed' ? ('reversed' as const) : ('confirmed' as const),
      };
    });

    const prevData = existingSummarySnap?.exists()
      ? (existingSummarySnap.data() as Record<string, unknown>)
      : undefined;

    const activeSettings: FinanceTransparencySettings = nextSettings ?? {
      isPublished: prevData ? Boolean(prevData.isPublished) : DEFAULT_TRANSPARENCY_SETTINGS.isPublished,
      showIncome: prevData ? prevData.showIncome !== false : DEFAULT_TRANSPARENCY_SETTINGS.showIncome,
      showExpenses: prevData
        ? prevData.showExpenses !== false
        : DEFAULT_TRANSPARENCY_SETTINGS.showExpenses,
      showBalance: prevData ? prevData.showBalance !== false : DEFAULT_TRANSPARENCY_SETTINGS.showBalance,
      showTithesOfferings: prevData
        ? prevData.showTithesOfferings !== false
        : DEFAULT_TRANSPARENCY_SETTINGS.showTithesOfferings,
      showMonthlyCharts: prevData
        ? prevData.showMonthlyCharts !== false
        : DEFAULT_TRANSPARENCY_SETTINGS.showMonthlyCharts,
      transparencyNotePt: asString(prevData?.transparencyNotePt),
      transparencyNoteEn: asString(prevData?.transparencyNoteEn),
    };

    const payload = buildPublicFinanceSummaryPayload(
      transactions,
      activeSettings,
      actor.email,
      prevData as unknown as PublicFinanceSummary | undefined
    );

    await setDoc(
      doc(db, 'finance_public', 'summary'),
      stripUndefined({
        ...payload,
        updatedAt: serverTimestamp(),
      })
    );

    if (payload.transparencyNotePt) {
      scheduleBilingualDocTranslation(
        'finance_public',
        'summary',
        [
          {
            ptField: 'transparencyNotePt',
            enField: 'transparencyNoteEn',
            ptValue: payload.transparencyNotePt,
            enValue: payload.transparencyNoteEn || '',
            maxLen: 1200,
          },
        ],
        'Church financial transparency note'
      );
    }

    return {
      ...payload,
      updatedAt: new Date().toISOString(),
    };
  };

  // --- Direct Firebase Admin Mutations ---

  const saveSiteContent = async (content: SiteContent) => {
    try {
      getAdminActor();
      const docRef = doc(db, 'site_content', 'main');
      const expectedUpdatedAt = content.updatedAt;

      const tr = (pt: unknown, prevPt?: string, prevEn?: string, maxLen = 2500) =>
        resolveEnglishFromPortuguese(asString(pt).trim().slice(0, maxLen), prevPt, prevEn).slice(
          0,
          maxLen
        );

      const sloganPt = asString(content.sloganPt).trim().slice(0, 160) || DEFAULT_SITE_CONTENT.sloganPt;
      const heroTitlePt = asString(content.heroTitlePt).trim().slice(0, 200) || DEFAULT_SITE_CONTENT.heroTitlePt;
      const heroSubtitlePt = asString(content.heroSubtitlePt).trim().slice(0, 800);
      const welcomeTitlePt = asString(content.welcomeTitlePt).trim().slice(0, 200);
      const welcomeMessagePt = asString(content.welcomeMessagePt).trim().slice(0, 2500);
      const leadershipTitlePt = asString(content.leadershipTitlePt).trim().slice(0, 200);
      const leadershipMessagePt = asString(content.leadershipMessagePt).trim().slice(0, 2500);
      const aboutHistoryPt = asString(content.aboutHistoryPt).trim().slice(0, 4000);
      const aboutMissionPt = asString(content.aboutMissionPt).trim().slice(0, 1500);
      const aboutVisionPt = asString(content.aboutVisionPt).trim().slice(0, 1500);
      const aboutValuesPt = asString(content.aboutValuesPt).trim().slice(0, 2500);
      const aboutObjectivesPt = asString(content.aboutObjectivesPt).trim().slice(0, 2500);
      const leadershipTeamPt = asString(content.leadershipTeamPt).trim().slice(0, 2500);
      const contactAddressPt = asString(content.contactAddressPt).trim().slice(0, 300);
      const heroImageUrl = asString(content.heroImageUrl).trim().slice(0, 250000);
      const leadershipImageUrl = asString(content.leadershipImageUrl).trim().slice(0, 250000);
      const logoImageUrl = asString(content.logoImageUrl).trim().slice(0, 250000);

      let savedEnSnapshot: Record<string, string> = {};
      await runTransaction(db, async (tx) => {
        const prevSnap = await tx.get(docRef);
        const prev = prevSnap.exists() ? (prevSnap.data() as Record<string, unknown>) : {};
        if (prevSnap.exists() && hasVersionConflict(timestampToIso(prev.updatedAt), expectedUpdatedAt)) {
          throw createSyncConflictError('site_content/main');
        }
        const prevContent = prev as Partial<SiteContent>;

        savedEnSnapshot = {
          sloganEn: tr(sloganPt, prevContent.sloganPt, prevContent.sloganEn, 160),
          heroTitleEn: tr(heroTitlePt, prevContent.heroTitlePt, prevContent.heroTitleEn, 200),
          heroSubtitleEn: tr(heroSubtitlePt, prevContent.heroSubtitlePt, prevContent.heroSubtitleEn, 800),
          welcomeTitleEn: tr(welcomeTitlePt, prevContent.welcomeTitlePt, prevContent.welcomeTitleEn, 200),
          welcomeMessageEn: tr(welcomeMessagePt, prevContent.welcomeMessagePt, prevContent.welcomeMessageEn, 2500),
          leadershipTitleEn: tr(leadershipTitlePt, prevContent.leadershipTitlePt, prevContent.leadershipTitleEn, 200),
          leadershipMessageEn: tr(
            leadershipMessagePt,
            prevContent.leadershipMessagePt,
            prevContent.leadershipMessageEn,
            2500
          ),
          aboutHistoryEn: tr(aboutHistoryPt, prevContent.aboutHistoryPt, prevContent.aboutHistoryEn, 4000),
          aboutMissionEn: tr(aboutMissionPt, prevContent.aboutMissionPt, prevContent.aboutMissionEn, 1500),
          aboutVisionEn: tr(aboutVisionPt, prevContent.aboutVisionPt, prevContent.aboutVisionEn, 1500),
          aboutValuesEn: tr(aboutValuesPt, prevContent.aboutValuesPt, prevContent.aboutValuesEn, 2500),
          aboutObjectivesEn: tr(
            aboutObjectivesPt,
            prevContent.aboutObjectivesPt,
            prevContent.aboutObjectivesEn,
            2500
          ),
          leadershipTeamEn: tr(leadershipTeamPt, prevContent.leadershipTeamPt, prevContent.leadershipTeamEn, 2500),
          contactAddressEn: tr(contactAddressPt, prevContent.contactAddressPt, prevContent.contactAddressEn, 300),
        };

        const payload = stripUndefined({
          sloganPt,
          sloganEn: savedEnSnapshot.sloganEn,
          heroTitlePt,
          heroTitleEn: savedEnSnapshot.heroTitleEn,
          heroSubtitlePt,
          heroSubtitleEn: savedEnSnapshot.heroSubtitleEn,
          welcomeTitlePt,
          welcomeTitleEn: savedEnSnapshot.welcomeTitleEn,
          welcomeMessagePt,
          welcomeMessageEn: savedEnSnapshot.welcomeMessageEn,
          leadershipTitlePt,
          leadershipTitleEn: savedEnSnapshot.leadershipTitleEn,
          leadershipMessagePt,
          leadershipMessageEn: savedEnSnapshot.leadershipMessageEn,
          aboutHistoryPt,
          aboutHistoryEn: savedEnSnapshot.aboutHistoryEn,
          aboutMissionPt,
          aboutMissionEn: savedEnSnapshot.aboutMissionEn,
          aboutVisionPt,
          aboutVisionEn: savedEnSnapshot.aboutVisionEn,
          aboutValuesPt,
          aboutValuesEn: savedEnSnapshot.aboutValuesEn,
          aboutObjectivesPt,
          aboutObjectivesEn: savedEnSnapshot.aboutObjectivesEn,
          leadershipTeamPt,
          leadershipTeamEn: savedEnSnapshot.leadershipTeamEn,
          contactPhone: asString(content.contactPhone).trim().slice(0, 80),
          contactWhatsApp: asString(content.contactWhatsApp).trim().slice(0, 80),
          contactEmail: asString(content.contactEmail).trim().slice(0, 160),
          contactAddressPt,
          contactAddressEn: savedEnSnapshot.contactAddressEn,
          mapLat: asFiniteNumber(content.mapLat),
          mapLng: asFiniteNumber(content.mapLng),
          socialFacebook: asString(content.socialFacebook).trim().slice(0, 300),
          socialInstagram: asString(content.socialInstagram).trim().slice(0, 300),
          socialYoutube: asString(content.socialYoutube).trim().slice(0, 300),
          heroImageUrl,
          leadershipImageUrl,
          logoImageUrl,
          updatedAt: serverTimestamp(),
        });

        tx.set(docRef, payload);
      });

      scheduleBilingualDocTranslation(
        'site_content',
        'main',
        [
          { ptField: 'sloganPt', enField: 'sloganEn', ptValue: sloganPt, enValue: savedEnSnapshot.sloganEn || '', maxLen: 160 },
          { ptField: 'heroTitlePt', enField: 'heroTitleEn', ptValue: heroTitlePt, enValue: savedEnSnapshot.heroTitleEn || '', maxLen: 200 },
          { ptField: 'heroSubtitlePt', enField: 'heroSubtitleEn', ptValue: heroSubtitlePt, enValue: savedEnSnapshot.heroSubtitleEn || '', maxLen: 800 },
          { ptField: 'welcomeTitlePt', enField: 'welcomeTitleEn', ptValue: welcomeTitlePt, enValue: savedEnSnapshot.welcomeTitleEn || '', maxLen: 200 },
          { ptField: 'welcomeMessagePt', enField: 'welcomeMessageEn', ptValue: welcomeMessagePt, enValue: savedEnSnapshot.welcomeMessageEn || '', maxLen: 2500 },
          { ptField: 'leadershipTitlePt', enField: 'leadershipTitleEn', ptValue: leadershipTitlePt, enValue: savedEnSnapshot.leadershipTitleEn || '', maxLen: 200 },
          { ptField: 'leadershipMessagePt', enField: 'leadershipMessageEn', ptValue: leadershipMessagePt, enValue: savedEnSnapshot.leadershipMessageEn || '', maxLen: 2500 },
          { ptField: 'aboutHistoryPt', enField: 'aboutHistoryEn', ptValue: aboutHistoryPt, enValue: savedEnSnapshot.aboutHistoryEn || '', maxLen: 4000 },
          { ptField: 'aboutMissionPt', enField: 'aboutMissionEn', ptValue: aboutMissionPt, enValue: savedEnSnapshot.aboutMissionEn || '', maxLen: 1500 },
          { ptField: 'aboutVisionPt', enField: 'aboutVisionEn', ptValue: aboutVisionPt, enValue: savedEnSnapshot.aboutVisionEn || '', maxLen: 1500 },
          { ptField: 'aboutValuesPt', enField: 'aboutValuesEn', ptValue: aboutValuesPt, enValue: savedEnSnapshot.aboutValuesEn || '', maxLen: 2500 },
          { ptField: 'aboutObjectivesPt', enField: 'aboutObjectivesEn', ptValue: aboutObjectivesPt, enValue: savedEnSnapshot.aboutObjectivesEn || '', maxLen: 2500 },
          { ptField: 'leadershipTeamPt', enField: 'leadershipTeamEn', ptValue: leadershipTeamPt, enValue: savedEnSnapshot.leadershipTeamEn || '', maxLen: 2500 },
          { ptField: 'contactAddressPt', enField: 'contactAddressEn', ptValue: contactAddressPt, enValue: savedEnSnapshot.contactAddressEn || '', maxLen: 300 },
        ],
        'Church institutional site content and page headings'
      );

      await Promise.all([
        syncMediaPublishedForUrl(heroImageUrl, true),
        syncMediaPublishedForUrl(leadershipImageUrl, true),
        syncMediaPublishedForUrl(logoImageUrl, true),
      ]);

      setHasFirestoreSeed(true);
      await emitAdminSyncEvent(
        'CONTENT_UPDATED',
        'site_content',
        'main',
        'Conteúdo institucional actualizado'
      );
    } catch (error) {
      handleSyncMutationError(error, OperationType.WRITE, 'site_content/main');
    }
  };

  const saveSchedule = async (schedule: ChurchSchedule) => {
    const id = schedule.id || makeId('sched');
    try {
      getAdminActor();
      const docRef = doc(db, 'church_schedules', id);
      const expectedUpdatedAt = schedule.updatedAt;

      const titlePt = asString(schedule.titlePt).trim().slice(0, 160) || 'Culto da Congregação';
      const dayPt = asString(schedule.dayPt).trim().slice(0, 120);
      const locationPt = asString(schedule.locationPt).trim().slice(0, 200);
      const descriptionPt = asString(schedule.descriptionPt).trim().slice(0, 1500);
      const category =
        schedule.category === 'prayer' || schedule.category === 'special'
          ? schedule.category
          : 'weekly';

      let savedEn = { titleEn: titlePt, dayEn: dayPt, locationEn: locationPt, descriptionEn: descriptionPt };
      await runTransaction(db, async (tx) => {
        const prevSnap = await tx.get(docRef);
        const rawPrev = prevSnap.exists() ? (prevSnap.data() as Record<string, unknown>) : {};
        if (prevSnap.exists() && hasVersionConflict(timestampToIso(rawPrev.updatedAt), expectedUpdatedAt)) {
          throw createSyncConflictError(`church_schedules/${id}`);
        }
        const prev = rawPrev as Partial<ChurchSchedule>;

        savedEn = {
          titleEn: resolveEnglishFromPortuguese(titlePt, prev.titlePt, prev.titleEn).slice(0, 160),
          dayEn: resolveEnglishFromPortuguese(dayPt, prev.dayPt, prev.dayEn).slice(0, 120),
          locationEn: resolveEnglishFromPortuguese(
            locationPt,
            prev.locationPt,
            prev.locationEn
          ).slice(0, 200),
          descriptionEn: resolveEnglishFromPortuguese(
            descriptionPt,
            prev.descriptionPt,
            prev.descriptionEn
          ).slice(0, 1500),
        };

        tx.set(
          docRef,
          stripUndefined({
            id,
            category,
            titlePt,
            titleEn: savedEn.titleEn,
            dayPt,
            dayEn: savedEn.dayEn,
            timeLabel: asString(schedule.timeLabel).trim().slice(0, 120),
            locationPt,
            locationEn: savedEn.locationEn,
            descriptionPt,
            descriptionEn: savedEn.descriptionEn,
            isFeatured: Boolean(schedule.isFeatured),
            isPublished: schedule.isPublished !== false,
            order: typeof schedule.order === 'number' && Number.isFinite(schedule.order) ? schedule.order : 1,
            updatedAt: serverTimestamp(),
          })
        );
      });
      scheduleBilingualDocTranslation(
        'church_schedules',
        id,
        [
          { ptField: 'titlePt', enField: 'titleEn', ptValue: titlePt, enValue: savedEn.titleEn, maxLen: 160 },
          { ptField: 'dayPt', enField: 'dayEn', ptValue: dayPt, enValue: savedEn.dayEn, maxLen: 120 },
          { ptField: 'locationPt', enField: 'locationEn', ptValue: locationPt, enValue: savedEn.locationEn, maxLen: 200 },
          { ptField: 'descriptionPt', enField: 'descriptionEn', ptValue: descriptionPt, enValue: savedEn.descriptionEn, maxLen: 1500 },
        ],
        'Church service and prayer schedule'
      );
      await emitAdminSyncEvent('CONTENT_UPDATED', 'church_schedules', id, `Horário actualizado: ${titlePt}`);
    } catch (error) {
      handleSyncMutationError(error, OperationType.WRITE, `church_schedules/${id}`);
    }
  };

  const deleteSchedule = async (id: string) => {
    try {
      getAdminActor();
      await deleteDoc(doc(db, 'church_schedules', id));
      await emitAdminSyncEvent('RECORD_DELETED', 'church_schedules', id, 'Horário removido');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `church_schedules/${id}`, {
        useAdminAuth: true,
      });
    }
  };

  const saveAnnouncement = async (announcement: Announcement) => {
    const id = announcement.id || makeId('ann');
    try {
      getAdminActor();
      const docRef = doc(db, 'announcements', id);
      const expectedUpdatedAt = announcement.updatedAt;

      const titlePt = asString(announcement.titlePt).trim().slice(0, 180) || 'Comunicado';
      const contentPt = asString(announcement.contentPt).trim().slice(0, 2500);

      let savedEn = { titleEn: titlePt, contentEn: contentPt };
      await runTransaction(db, async (tx) => {
        const prevSnap = await tx.get(docRef);
        const rawPrev = prevSnap.exists() ? (prevSnap.data() as Record<string, unknown>) : {};
        if (prevSnap.exists() && hasVersionConflict(timestampToIso(rawPrev.updatedAt), expectedUpdatedAt)) {
          throw createSyncConflictError(`announcements/${id}`);
        }
        const prev = rawPrev as Partial<Announcement>;

        savedEn = {
          titleEn: resolveEnglishFromPortuguese(titlePt, prev.titlePt, prev.titleEn).slice(0, 180),
          contentEn: resolveEnglishFromPortuguese(contentPt, prev.contentPt, prev.contentEn).slice(
            0,
            2500
          ),
        };

        tx.set(
          docRef,
          stripUndefined({
            id,
            titlePt,
            titleEn: savedEn.titleEn,
            contentPt,
            contentEn: savedEn.contentEn,
            priority: announcement.priority === 'important' ? 'important' : 'normal',
            publishedDate: asString(announcement.publishedDate).trim().slice(0, 60),
            isActive: announcement.isActive !== false,
            updatedAt: serverTimestamp(),
          })
        );
      });
      scheduleBilingualDocTranslation(
        'announcements',
        id,
        [
          { ptField: 'titlePt', enField: 'titleEn', ptValue: titlePt, enValue: savedEn.titleEn, maxLen: 180 },
          { ptField: 'contentPt', enField: 'contentEn', ptValue: contentPt, enValue: savedEn.contentEn, maxLen: 2500 },
        ],
        'Church announcement'
      );
      await emitAdminSyncEvent('CONTENT_UPDATED', 'announcements', id, `Comunicado actualizado: ${titlePt}`);
    } catch (error) {
      handleSyncMutationError(error, OperationType.WRITE, `announcements/${id}`);
    }
  };

  const deleteAnnouncement = async (id: string) => {
    try {
      getAdminActor();
      await deleteDoc(doc(db, 'announcements', id));
      await emitAdminSyncEvent('RECORD_DELETED', 'announcements', id, 'Comunicado removido');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`, {
        useAdminAuth: true,
      });
    }
  };

  const saveSermon = async (sermon: Sermon) => {
    const id = sermon.id || makeId('sermon');
    try {
      getAdminActor();
      const docRef = doc(db, 'sermons', id);
      const expectedUpdatedAt = sermon.updatedAt;

      const titlePt = asString(sermon.titlePt).trim().slice(0, 200) || 'Mensagem';
      const summaryPt = asString(sermon.summaryPt).trim().slice(0, 3000);
      const validCats = ['revival', 'healing', 'deliverance', 'bible_teaching', 'faith'];
      const validTypes = ['video', 'audio', 'article'];

      let savedEn = { titleEn: titlePt, summaryEn: summaryPt };
      await runTransaction(db, async (tx) => {
        const prevSnap = await tx.get(docRef);
        const rawPrev = prevSnap.exists() ? (prevSnap.data() as Record<string, unknown>) : {};
        if (prevSnap.exists() && hasVersionConflict(timestampToIso(rawPrev.updatedAt), expectedUpdatedAt)) {
          throw createSyncConflictError(`sermons/${id}`);
        }
        const prev = rawPrev as Partial<Sermon>;

        savedEn = {
          titleEn: resolveEnglishFromPortuguese(titlePt, prev.titlePt, prev.titleEn).slice(0, 200),
          summaryEn: resolveEnglishFromPortuguese(summaryPt, prev.summaryPt, prev.summaryEn).slice(
            0,
            3000
          ),
        };

        tx.set(
          docRef,
          stripUndefined({
            id,
            titlePt,
            titleEn: savedEn.titleEn,
            speaker: asString(sermon.speaker).trim().slice(0, 160),
            category: validCats.includes(sermon.category) ? sermon.category : 'revival',
            mediaType: validTypes.includes(sermon.mediaType) ? sermon.mediaType : 'video',
            mediaUrl: asString(sermon.mediaUrl).trim().slice(0, 600),
            scriptureRef: asString(sermon.scriptureRef).trim().slice(0, 160),
            summaryPt,
            summaryEn: savedEn.summaryEn,
            date: asString(sermon.date).trim().slice(0, 60),
            featured: Boolean(sermon.featured),
            isPublished: sermon.isPublished !== false,
            updatedAt: serverTimestamp(),
          })
        );
      });
      scheduleBilingualDocTranslation(
        'sermons',
        id,
        [
          { ptField: 'titlePt', enField: 'titleEn', ptValue: titlePt, enValue: savedEn.titleEn, maxLen: 200 },
          { ptField: 'summaryPt', enField: 'summaryEn', ptValue: summaryPt, enValue: savedEn.summaryEn, maxLen: 3000 },
        ],
        'Church sermon and Bible teaching'
      );
      await emitAdminSyncEvent('CONTENT_UPDATED', 'sermons', id, `Pregação actualizada: ${titlePt}`);
    } catch (error) {
      handleSyncMutationError(error, OperationType.WRITE, `sermons/${id}`);
    }
  };

  const deleteSermon = async (id: string) => {
    try {
      getAdminActor();
      await deleteDoc(doc(db, 'sermons', id));
      await emitAdminSyncEvent('RECORD_DELETED', 'sermons', id, 'Pregação removida');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `sermons/${id}`, { useAdminAuth: true });
    }
  };

  const saveEvent = async (eventItem: ChurchEvent) => {
    const id = eventItem.id || makeId('event');
    try {
      getAdminActor();
      const docRef = doc(db, 'events', id);
      const expectedUpdatedAt = eventItem.updatedAt;

      const titlePt = asString(eventItem.titlePt).trim().slice(0, 200) || 'Evento';
      const descriptionPt = asString(eventItem.descriptionPt).trim().slice(0, 3000);
      const locationPt = asString(eventItem.locationPt).trim().slice(0, 240);
      const imageUrl = asString(eventItem.imageUrl).trim().slice(0, 250000);
      const isPublished = eventItem.isPublished !== false;

      let savedEn = { titleEn: titlePt, descriptionEn: descriptionPt, locationEn: locationPt };
      await runTransaction(db, async (tx) => {
        const prevSnap = await tx.get(docRef);
        const rawPrev = prevSnap.exists() ? (prevSnap.data() as Record<string, unknown>) : {};
        if (prevSnap.exists() && hasVersionConflict(timestampToIso(rawPrev.updatedAt), expectedUpdatedAt)) {
          throw createSyncConflictError(`events/${id}`);
        }
        const prev = rawPrev as Partial<ChurchEvent>;

        savedEn = {
          titleEn: resolveEnglishFromPortuguese(titlePt, prev.titlePt, prev.titleEn).slice(0, 200),
          descriptionEn: resolveEnglishFromPortuguese(
            descriptionPt,
            prev.descriptionPt,
            prev.descriptionEn
          ).slice(0, 3000),
          locationEn: resolveEnglishFromPortuguese(
            locationPt,
            prev.locationPt,
            prev.locationEn
          ).slice(0, 240),
        };

        tx.set(
          docRef,
          stripUndefined({
            id,
            titlePt,
            titleEn: savedEn.titleEn,
            descriptionPt,
            descriptionEn: savedEn.descriptionEn,
            dateLabel: asString(eventItem.dateLabel).trim().slice(0, 120),
            timeLabel: asString(eventItem.timeLabel).trim().slice(0, 120),
            locationPt,
            locationEn: savedEn.locationEn,
            imageUrl,
            isFeatured: Boolean(eventItem.isFeatured),
            isPublished,
            updatedAt: serverTimestamp(),
          })
        );
      });

      scheduleBilingualDocTranslation(
        'events',
        id,
        [
          { ptField: 'titlePt', enField: 'titleEn', ptValue: titlePt, enValue: savedEn.titleEn, maxLen: 200 },
          { ptField: 'descriptionPt', enField: 'descriptionEn', ptValue: descriptionPt, enValue: savedEn.descriptionEn, maxLen: 3000 },
          { ptField: 'locationPt', enField: 'locationEn', ptValue: locationPt, enValue: savedEn.locationEn, maxLen: 240 },
        ],
        'Church event'
      );

      if (imageUrl) {
        await syncMediaPublishedForUrl(imageUrl, isPublished);
      }
      await emitAdminSyncEvent('CONTENT_UPDATED', 'events', id, `Evento actualizado: ${titlePt}`);
    } catch (error) {
      handleSyncMutationError(error, OperationType.WRITE, `events/${id}`);
    }
  };

  const deleteEvent = async (id: string) => {
    try {
      getAdminActor();
      await deleteDoc(doc(db, 'events', id));
      await emitAdminSyncEvent('RECORD_DELETED', 'events', id, 'Evento removido');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `events/${id}`, { useAdminAuth: true });
    }
  };

  const saveBook = async (book: Omit<DigitalBook, 'id'> & { id?: string }) => {
    const isNew = !book.id;
    const id = book.id || makeId('book');
    try {
      getAdminActor();
      const docRef = doc(db, 'books', id);
      const prevSnap = await getDoc(docRef).catch(() => null);
      const prevExists = Boolean(prevSnap?.exists());
      const prev = prevSnap?.exists() ? (prevSnap.data() as Partial<DigitalBook>) : {};

      const titlePt = asString(book.titlePt).trim().slice(0, 200) || 'Livro Digital';
      const descriptionPt = asString(book.descriptionPt).trim().slice(0, 3000);
      const validCategories: BookCategory[] = [
        'revival',
        'healing',
        'deliverance',
        'bible_study',
        'devotional',
        'leadership',
        'family',
      ];
      const category = validCategories.includes(book.category) ? book.category : 'revival';
      const isPublished = book.isPublished !== false;
      const pdfUrl = asString(book.pdfUrl).trim().slice(0, 2000);
      const pdfStoragePath = asString(book.pdfStoragePath).trim().slice(0, 400);
      const coverImageUrl = asString(book.coverImageUrl).trim().slice(0, 250000);

      const titleEn = resolveEnglishFromPortuguese(titlePt, prev.titlePt, prev.titleEn).slice(0, 200);
      const descriptionEn = resolveEnglishFromPortuguese(
        descriptionPt,
        prev.descriptionPt,
        prev.descriptionEn
      ).slice(0, 3000);

      const baseData = stripUndefined({
        id,
        titlePt,
        titleEn,
        author: asString(book.author).trim().slice(0, 160) || 'Autor Cristão',
        category,
        descriptionPt,
        descriptionEn,
        coverImageUrl,
        coverStoragePath: asString(book.coverStoragePath).trim().slice(0, 400),
        pdfUrl,
        pdfStoragePath,
        fileName: asString(book.fileName).trim().slice(0, 240),
        fileSizeBytes: asFiniteNumber(book.fileSizeBytes),
        publishedYear: asString(book.publishedYear).trim().slice(0, 20),
        isFeatured: Boolean(book.isFeatured),
        isPublished,
        updatedAt: serverTimestamp(),
      });

      if (prevExists) {
        await updateDoc(docRef, baseData);
      } else {
        await setDoc(docRef, {
          ...baseData,
          createdAt: serverTimestamp(),
        });
      }

      scheduleBilingualDocTranslation(
        'books',
        id,
        [
          { ptField: 'titlePt', enField: 'titleEn', ptValue: titlePt, enValue: titleEn, maxLen: 200 },
          { ptField: 'descriptionPt', enField: 'descriptionEn', ptValue: descriptionPt, enValue: descriptionEn, maxLen: 3000 },
        ],
        'Digital Christian library PDF book title and description'
      );

      const fileId = extractFirestoreBookFileId(pdfUrl, pdfStoragePath);
      if (fileId) {
        await updateDoc(doc(db, 'book_files', fileId), {
          isPublished,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }

      if (coverImageUrl) {
        await syncMediaPublishedForUrl(coverImageUrl, isPublished);
      }

      await emitAdminSyncEvent('CONTENT_UPDATED', 'books', id, `Livro actualizado: ${titlePt}`);
    } catch (error) {
      handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `books/${id}`, {
        useAdminAuth: true,
      });
    }
  };

  const toggleBookPublished = async (id: string, isPublished: boolean) => {
    try {
      getAdminActor();
      const docRef = doc(db, 'books', id);
      const snap = await getDoc(docRef);
      if (!snap.exists()) return;
      const data = snap.data() as Partial<DigitalBook>;

      await updateDoc(docRef, {
        isPublished: Boolean(isPublished),
        updatedAt: serverTimestamp(),
      });

      const fileId = extractFirestoreBookFileId(data.pdfUrl, data.pdfStoragePath);
      if (fileId) {
        await updateDoc(doc(db, 'book_files', fileId), {
          isPublished: Boolean(isPublished),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }

      if (data.coverImageUrl) {
        await syncMediaPublishedForUrl(data.coverImageUrl, Boolean(isPublished));
      }

      await emitAdminSyncEvent(
        'CONTENT_UPDATED',
        'books',
        id,
        isPublished ? 'Livro publicado na biblioteca' : 'Livro movido para rascunho'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `books/${id}`, { useAdminAuth: true });
    }
  };

  const deleteBook = async (book: DigitalBook) => {
    try {
      getAdminActor();
      await deleteDoc(doc(db, 'books', book.id));
      const fileId = extractFirestoreBookFileId(book.pdfUrl, book.pdfStoragePath);
      if (fileId) {
        await deleteChunkedDocument('book_files', fileId).catch(() => undefined);
      }
      await emitAdminSyncEvent('RECORD_DELETED', 'books', book.id, `Livro removido: ${book.titlePt}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `books/${book.id}`, {
        useAdminAuth: true,
      });
    }
  };

  const uploadMediaAsset: ChurchContextValue['uploadMediaAsset'] = async (options) => {
    try {
      getAdminActor();
      const resolvedStatus: MediaAssetStatus =
        options.status ?? (options.isPublished === false ? 'draft' : 'published');
      const uploaded = await uploadOriginalImageAsset({
        file: options.file,
        section: options.section,
        titlePt: options.titlePt,
        descriptionPt: options.descriptionPt,
        status: resolvedStatus,
        isPublished: resolvedStatus === 'published',
        existingAssetId: options.existingAssetId,
        onProgress: options.onProgress,
      });
      await emitAdminSyncEvent(
        'CONTENT_UPDATED',
        'media_assets',
        uploaded.id,
        `Imagem carregada: ${uploaded.titlePt}`
      );
      return uploaded;
    } catch (error) {
      const code = getStorageErrorCode(error);
      if (
        code === 'image/invalid-type' ||
        code === 'image/too-large' ||
        code === 'image/empty' ||
        code === 'image/decode-failed'
      ) {
        throw error;
      }
      handleFirestoreError(error, OperationType.WRITE, 'media_assets', { useAdminAuth: true });
      throw error;
    }
  };

  const updateMediaAssetMeta: ChurchContextValue['updateMediaAssetMeta'] = async (
    assetId,
    updates
  ) => {
    try {
      getAdminActor();
      const docRef = doc(db, 'media_assets', assetId);
      const prevSnap = await getDoc(docRef);
      if (!prevSnap.exists()) return;
      const prev = prevSnap.data() as Partial<MediaAsset>;

      const titlePt = updates.titlePt.trim().slice(0, 200) || prev.titlePt || 'Imagem do Ministério';
      const descriptionPt = (updates.descriptionPt ?? '').trim().slice(0, 2000);
      const nextStatus: MediaAssetStatus =
        updates.status ??
        (updates.isPublished === undefined
          ? prev.status === 'published' || prev.status === 'archived'
            ? prev.status
            : 'draft'
          : updates.isPublished
            ? 'published'
            : 'draft');
      const isPublished = nextStatus === 'published';

      const validSections: MediaAssetSection[] = [
        'institutional',
        'ministry',
        'event',
        'library',
        'gallery',
      ];
      const section = validSections.includes(updates.section)
        ? updates.section
        : prev.section || 'gallery';

      const titleEn = resolveEnglishFromPortuguese(titlePt, prev.titlePt, prev.titleEn).slice(0, 200);
      const descriptionEn = descriptionPt
        ? resolveEnglishFromPortuguese(
            descriptionPt,
            prev.descriptionPt,
            prev.descriptionEn
          ).slice(0, 2000)
        : '';

      const payload: DocumentData = {
        titlePt,
        titleEn,
        descriptionPt,
        descriptionEn,
        section,
        status: nextStatus,
        isPublished,
        updatedAt: serverTimestamp(),
      };
      if (isPublished) {
        payload.publishedAt = serverTimestamp();
      }

      await updateDoc(docRef, payload);
      scheduleBilingualDocTranslation(
        'media_assets',
        assetId,
        [
          { ptField: 'titlePt', enField: 'titleEn', ptValue: titlePt, enValue: titleEn, maxLen: 200 },
          { ptField: 'descriptionPt', enField: 'descriptionEn', ptValue: descriptionPt, enValue: descriptionEn, maxLen: 2000 },
        ],
        'Church media gallery title and image description'
      );
      await emitAdminSyncEvent('CONTENT_UPDATED', 'media_assets', assetId, `Média actualizada: ${titlePt}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `media_assets/${assetId}`, {
        useAdminAuth: true,
      });
    }
  };

  const setMediaAssetStatus = async (assetId: string, status: MediaAssetStatus) => {
    try {
      getAdminActor();
      const isPublished = status === 'published';
      const payload: DocumentData = {
        status,
        isPublished,
        updatedAt: serverTimestamp(),
      };
      if (isPublished) {
        payload.publishedAt = serverTimestamp();
      }
      await updateDoc(doc(db, 'media_assets', assetId), payload);
      await emitAdminSyncEvent(
        'CONTENT_UPDATED',
        'media_assets',
        assetId,
        `Estado de média alterado para ${status}`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `media_assets/${assetId}`, {
        useAdminAuth: true,
      });
    }
  };

  const toggleMediaAssetPublished = async (assetId: string, isPublished: boolean) => {
    await setMediaAssetStatus(assetId, isPublished ? 'published' : 'draft');
  };

  const deleteMediaAsset = async (asset: MediaAsset) => {
    try {
      getAdminActor();
      invalidateMediaAssetCache(asset.id);
      await deleteChunkedDocument('media_assets', asset.id);
      await emitAdminSyncEvent('RECORD_DELETED', 'media_assets', asset.id, `Média removida: ${asset.titlePt}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `media_assets/${asset.id}`, {
        useAdminAuth: true,
      });
    }
  };

  // Public & Member client-side prayer submission (strictly creates pending only)
  const submitPrayerRequest = async (payload: {
    fullName: string;
    phone?: string;
    requestText: string;
    consentAccepted: boolean;
  }) => {
    const id = makeId('prayer');
    try {
      const activeUser = auth.currentUser;
      const docData = stripUndefined({
        id,
        fullName: payload.fullName.trim().slice(0, 160),
        phone: payload.phone?.trim() ? payload.phone.trim().slice(0, 60) : undefined,
        requestText: payload.requestText.trim().slice(0, 3000),
        consentAccepted: true,
        status: 'pending',
        submittedByUid: activeUser?.uid || undefined,
        submittedByEmail: activeUser?.email ? activeUser.email.slice(0, 180) : undefined,
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'prayer_requests', id), docData);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `prayer_requests/${id}`);
    }
  };

  const updatePrayerRequestStatus = async (
    id: string,
    status: PrayerRequestStatus,
    adminNotes?: string,
    expectedUpdatedAt?: string
  ) => {
    try {
      getAdminActor();
      const docRef = doc(db, 'prayer_requests', id);
      await runTransaction(db, async (tx) => {
        const prevSnap = await tx.get(docRef);
        if (!prevSnap.exists()) return;
        const rawPrev = prevSnap.data() as Record<string, unknown>;
        if (hasVersionConflict(timestampToIso(rawPrev.updatedAt), expectedUpdatedAt)) {
          throw createSyncConflictError(`prayer_requests/${id}`);
        }
        const updates: DocumentData = {
          status,
          updatedAt: serverTimestamp(),
        };
        if (adminNotes !== undefined) {
          updates.adminNotes = adminNotes.trim().slice(0, 1000);
        }
        tx.update(docRef, updates);
      });
      await emitAdminSyncEvent(
        'PRAYER_UPDATED',
        'prayer_requests',
        id,
        `Estado de pedido de oração actualizado (${status})`
      );
    } catch (error) {
      handleSyncMutationError(error, OperationType.UPDATE, `prayer_requests/${id}`);
    }
  };

  const replyToPrayerRequest = async (
    id: string,
    adminResponse: string,
    status?: PrayerRequestStatus,
    expectedUpdatedAt?: string
  ) => {
    const cleanResponse = adminResponse.trim().slice(0, 2000);
    if (!cleanResponse) return;
    try {
      const actor = getAdminActor();
      const docRef = doc(db, 'prayer_requests', id);
      await runTransaction(db, async (tx) => {
        const prevSnap = await tx.get(docRef);
        if (!prevSnap.exists()) return;
        const rawPrev = prevSnap.data() as Record<string, unknown>;
        if (hasVersionConflict(timestampToIso(rawPrev.updatedAt), expectedUpdatedAt)) {
          throw createSyncConflictError(`prayer_requests/${id}`);
        }
        const updates: DocumentData = {
          adminResponse: cleanResponse,
          respondedAt: serverTimestamp(),
          respondedByEmail: actor.email,
          updatedAt: serverTimestamp(),
        };
        if (status) {
          updates.status = status;
        }
        tx.update(docRef, updates);
      });
      await emitAdminSyncEvent(
        'PRAYER_REPLIED',
        'prayer_requests',
        id,
        'Resposta pastoral enviada ao pedido de oração'
      );
    } catch (error) {
      handleSyncMutationError(error, OperationType.UPDATE, `prayer_requests/${id}`);
    }
  };

  const deletePrayerRequest = async (id: string) => {
    try {
      getAdminActor();
      await deleteDoc(doc(db, 'prayer_requests', id));
      await emitAdminSyncEvent('RECORD_DELETED', 'prayer_requests', id, 'Pedido de oração removido');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `prayer_requests/${id}`, {
        useAdminAuth: true,
      });
    }
  };

  // Public & Member client-side testimony submission (strictly creates pending only)
  const submitTestimony = async (payload: {
    authorName: string;
    location?: string;
    titlePt: string;
    storyPt: string;
  }) => {
    const id = makeId('testimony');
    try {
      const activeUser = auth.currentUser;
      const rawTitle = payload.titlePt.trim().slice(0, 200);
      const rawStory = payload.storyPt.trim().slice(0, 3500);
      const isEnglishTitle = !shouldSkipTranslation(rawTitle) && detectLikelyLanguage(rawTitle) === 'en';
      const isEnglishStory = !shouldSkipTranslation(rawStory) && detectLikelyLanguage(rawStory) === 'en';

      let titlePt = rawTitle;
      let titleEn = isEnglishTitle ? rawTitle : resolveEnglishFromPortuguese(rawTitle).slice(0, 200);
      let storyPt = rawStory;
      let storyEn = isEnglishStory ? rawStory : resolveEnglishFromPortuguese(rawStory).slice(0, 3500);

      // Translate inline before create (members cannot updateDoc on testimonies afterwards)
      const [enTranslated, ptTranslated] = await Promise.all([
        translateDynamicBatch(
          [
            ...(!isEnglishTitle ? [{ id: 'title', text: rawTitle, sourceLang: 'pt' as const }] : []),
            ...(!isEnglishStory ? [{ id: 'story', text: rawStory, sourceLang: 'pt' as const }] : []),
          ],
          'en',
          'Christian church member testimony',
          20_000
        ),
        translateDynamicBatch(
          [
            ...(isEnglishTitle ? [{ id: 'title', text: rawTitle, sourceLang: 'en' as const }] : []),
            ...(isEnglishStory ? [{ id: 'story', text: rawStory, sourceLang: 'en' as const }] : []),
          ],
          'pt',
          'Christian church member testimony',
          20_000
        ),
      ]);

      if (!isEnglishTitle) {
        titleEn = (enTranslated.get('title') || titleEn).slice(0, 200);
      } else {
        titlePt = (ptTranslated.get('title') || rawTitle).slice(0, 200);
      }
      if (!isEnglishStory) {
        storyEn = (enTranslated.get('story') || storyEn).slice(0, 3500);
      } else {
        storyPt = (ptTranslated.get('story') || rawStory).slice(0, 3500);
      }

      const docData = stripUndefined({
        id,
        authorName: payload.authorName.trim().slice(0, 160),
        location: payload.location?.trim() ? payload.location.trim().slice(0, 160) : undefined,
        titlePt,
        titleEn: titleEn || undefined,
        storyPt,
        storyEn: storyEn || undefined,
        status: 'pending',
        submittedByUid: activeUser?.uid || undefined,
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'testimonies', id), docData);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `testimonies/${id}`);
    }
  };

  const updateTestimony = async (
    id: string,
    updates: Partial<Testimony> & { status: TestimonyStatus }
  ) => {
    try {
      getAdminActor();
      const docRef = doc(db, 'testimonies', id);
      const expectedUpdatedAt = updates.updatedAt;
      const txResult = await runTransaction(db, async (tx) => {
        const prevSnap = await tx.get(docRef);
        if (!prevSnap.exists()) return null;
        const rawPrev = prevSnap.data() as Record<string, unknown>;
        if (hasVersionConflict(timestampToIso(rawPrev.updatedAt), expectedUpdatedAt)) {
          throw createSyncConflictError(`testimonies/${id}`);
        }
        const prev = rawPrev as Partial<Testimony>;

        const status: TestimonyStatus =
          updates.status === 'approved' || updates.status === 'rejected' ? updates.status : 'pending';
        const titlePt =
          typeof updates.titlePt === 'string' ? updates.titlePt.trim().slice(0, 200) : undefined;
        const resolvedTitle = titlePt || prev.titlePt || '';
        const storyPt =
          typeof updates.storyPt === 'string' ? updates.storyPt.trim().slice(0, 3500) : undefined;

        const titleEn =
          titlePt !== undefined
            ? resolveEnglishFromPortuguese(titlePt, prev.titlePt, prev.titleEn).slice(0, 200)
            : typeof updates.titleEn === 'string'
              ? updates.titleEn.trim().slice(0, 200)
              : undefined;

        const storyEn =
          storyPt !== undefined
            ? resolveEnglishFromPortuguese(storyPt, prev.storyPt, prev.storyEn).slice(0, 3500)
            : typeof updates.storyEn === 'string'
              ? updates.storyEn.trim().slice(0, 3500)
              : undefined;

        tx.update(
          docRef,
          stripUndefined({
            status,
            titlePt,
            titleEn,
            storyPt,
            storyEn,
            authorName:
              typeof updates.authorName === 'string'
                ? updates.authorName.trim().slice(0, 160)
                : undefined,
            location:
              typeof updates.location === 'string'
                ? updates.location.trim().slice(0, 160)
                : undefined,
            updatedAt: serverTimestamp(),
          })
        );

        return {
          status,
          title: resolvedTitle,
          titlePt: titlePt ?? prev.titlePt ?? '',
          titleEn: titleEn ?? prev.titleEn ?? '',
          storyPt: storyPt ?? prev.storyPt ?? '',
          storyEn: storyEn ?? prev.storyEn ?? '',
        };
      });

      if (!txResult) return;
      const { status: resolvedStatus, title: resolvedTitle } = txResult;

      scheduleBilingualDocTranslation(
        'testimonies',
        id,
        [
          { ptField: 'titlePt', enField: 'titleEn', ptValue: txResult.titlePt, enValue: txResult.titleEn, maxLen: 200 },
          { ptField: 'storyPt', enField: 'storyEn', ptValue: txResult.storyPt, enValue: txResult.storyEn, maxLen: 3500 },
        ],
        'Christian church member testimony'
      );

      const eventType: AdminSyncEventType =
        resolvedStatus === 'approved'
          ? 'TESTIMONY_APPROVED'
          : resolvedStatus === 'rejected'
            ? 'TESTIMONY_REJECTED'
            : 'TESTIMONY_UPDATED';
      const summary =
        resolvedStatus === 'approved'
          ? `Testemunho aprovado${resolvedTitle ? `: ${resolvedTitle}` : ''}`
          : resolvedStatus === 'rejected'
            ? `Testemunho rejeitado${resolvedTitle ? `: ${resolvedTitle}` : ''}`
            : `Testemunho actualizado${resolvedTitle ? `: ${resolvedTitle}` : ''}`;
      await emitAdminSyncEvent(eventType, 'testimonies', id, summary);
    } catch (error) {
      handleSyncMutationError(error, OperationType.UPDATE, `testimonies/${id}`);
    }
  };

  const deleteTestimony = async (id: string) => {
    try {
      getAdminActor();
      await deleteDoc(doc(db, 'testimonies', id));
      await emitAdminSyncEvent('RECORD_DELETED', 'testimonies', id, 'Testemunho removido');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `testimonies/${id}`, {
        useAdminAuth: true,
      });
    }
  };

  const saveMemberProfile: ChurchContextValue['saveMemberProfile'] = async (member) => {
    const cleanUid = (member.uid || '').trim() || makeId('member');
    try {
      getAdminActor();
      const memberRef = doc(db, 'members', cleanUid);
      const existingSnap = await getDoc(memberRef).catch(() => null);
      const existingExists = Boolean(existingSnap?.exists());

      const payload = stripUndefined({
        uid: cleanUid,
        email: asString(member.email).trim()
          ? asString(member.email).trim().toLowerCase().slice(0, 180)
          : undefined,
        fullName: asString(member.fullName).trim().slice(0, 160) || 'Membro',
        phone: asString(member.phone).trim() ? asString(member.phone).trim().slice(0, 60) : undefined,
        city: asString(member.city).trim() ? asString(member.city).trim().slice(0, 120) : undefined,
        status: member.status === 'inactive' ? 'inactive' : 'active',
        pastoralNotes: asString(member.pastoralNotes).trim()
          ? asString(member.pastoralNotes).trim().slice(0, 2000)
          : undefined,
        updatedAt: serverTimestamp(),
      });

      if (existingExists) {
        await updateDoc(memberRef, payload);
      } else {
        await setDoc(memberRef, {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      await emitAdminSyncEvent(
        'USER_UPDATED',
        'members',
        cleanUid,
        `Ficha de membro actualizada: ${asString(payload.fullName)}`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `members/${cleanUid}`, {
        useAdminAuth: true,
      });
    }
  };

  const deleteMemberProfile = async (uid: string) => {
    try {
      getAdminActor();
      await deleteDoc(doc(db, 'members', uid));
      await emitAdminSyncEvent('RECORD_DELETED', 'members', uid, 'Membro removido');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `members/${uid}`, {
        useAdminAuth: true,
      });
    }
  };

  // Member client-side self-profile sync & permitted profile updates
  const syncOwnMemberProfile = useCallback(async (user: User) => {
    if (!user?.uid || isAdmin) return;
    try {
      const cleanName = (
        user.displayName?.trim() ||
        user.email?.split('@')[0] ||
        'Membro da Congregação'
      ).slice(0, 160);
      const cleanEmail = user.email?.trim()
        ? user.email.trim().toLowerCase().slice(0, 180)
        : undefined;
      const memberRef = doc(db, 'members', user.uid);
      const existingSnap = await getDoc(memberRef).catch(() => null);
      if (!existingSnap || !existingSnap.exists()) {
        await setDoc(
          memberRef,
          stripUndefined({
            uid: user.uid,
            email: cleanEmail,
            fullName: cleanName,
            status: 'active',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      } else {
        const data = existingSnap.data() as Partial<MemberProfile>;
        if (data.status === 'active' && ((cleanEmail && data.email !== cleanEmail) || (!data.fullName && cleanName))) {
          await updateDoc(
            memberRef,
            stripUndefined({
              email: cleanEmail || data.email,
              fullName: data.fullName || cleanName,
              updatedAt: serverTimestamp(),
            })
          );
        }
      }
    } catch {
      // Non-fatal silent background profile sync
    }
  }, [isAdmin]);

  const updateOwnMemberProfile: ChurchContextValue['updateOwnMemberProfile'] = async (updates) => {
    const user = auth.currentUser;
    if (!user?.uid) {
      throw new Error('auth/requires-recent-login');
    }
    const cleanName = updates.fullName.trim().slice(0, 160);
    if (cleanName.length < 2) {
      throw new Error('auth/invalid-display-name');
    }
    const memberRef = doc(db, 'members', user.uid);
    const existingSnap = await getDoc(memberRef).catch(() => null);
    const payload = stripUndefined({
      fullName: cleanName,
      phone: (updates.phone ?? '').trim().slice(0, 60),
      city: (updates.city ?? '').trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
    if (existingSnap && existingSnap.exists()) {
      await updateDoc(memberRef, payload);
    } else {
      await setDoc(
        memberRef,
        stripUndefined({
          uid: user.uid,
          email: user.email?.trim().toLowerCase().slice(0, 180),
          fullName: cleanName,
          phone: (updates.phone ?? '').trim().slice(0, 60) || undefined,
          city: (updates.city ?? '').trim().slice(0, 120) || undefined,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    await updateProfile(user, { displayName: cleanName }).catch(() => undefined);
    setMemberProfile((prev) =>
      prev
        ? {
            ...prev,
            fullName: cleanName,
            phone: (updates.phone ?? '').trim().slice(0, 60),
            city: (updates.city ?? '').trim().slice(0, 120),
          }
        : prev
    );
    setCurrentUser(auth.currentUser ?? user);
  };

  // --- Super Administrator Account Management (/admins/{uid}) ---

  const createAdminAccount: ChurchContextValue['createAdminAccount'] = async (payload) => {
    getAdminActor();
    if (!isSuperAdmin) {
      throw new Error('permission-denied');
    }
    const cleanName = payload.displayName.trim().slice(0, 160);
    const cleanEmail = payload.email.trim().toLowerCase().slice(0, 180);
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('auth/invalid-email');
    }

    let uid = (payload.existingUid || '').trim();
    if (!uid) {
      if (!payload.password || payload.password.length < 8) {
        const err = new Error('auth/weak-password') as Error & { code?: string };
        err.code = 'auth/weak-password';
        throw err;
      }
      const created = await provisionNewAdminAuthAccount(
        cleanEmail,
        payload.password,
        cleanName
      );
      uid = created.uid;
    }

    const role = payload.role;
    const docPayload = stripUndefined({
      uid,
      email: cleanEmail,
      displayName: cleanName || undefined,
      role,
      status: 'active',
      permissions:
        role === 'editor' && Array.isArray(payload.permissions) ? payload.permissions : undefined,
      financeAccess:
        role === 'super_admin' || role === 'treasurer' ? true : Boolean(payload.financeAccess),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'admins', uid), docPayload);
    await emitAdminSyncEvent('ADMIN_UPDATED', 'admins', uid, `Administrador adicionado: ${cleanEmail}`);
    return { uid, email: cleanEmail };
  };

  const updateAdminAccount: ChurchContextValue['updateAdminAccount'] = async (uid, updates) => {
    getAdminActor();
    if (!isSuperAdmin) {
      throw new Error('permission-denied');
    }
    const docRef = doc(db, 'admins', uid);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return;
    const prev = snap.data() as Partial<AdminUserRecord>;
    const nextRole = updates.role ?? prev.role ?? 'admin';
    const payload = stripUndefined({
      displayName:
        updates.displayName !== undefined
          ? updates.displayName.trim().slice(0, 160) || undefined
          : prev.displayName,
      role: nextRole,
      status: updates.status ?? (prev.status === 'inactive' ? 'inactive' : 'active'),
      permissions:
        nextRole === 'editor'
          ? updates.permissions ?? (Array.isArray(prev.permissions) ? prev.permissions : [])
          : [],
      financeAccess:
        nextRole === 'super_admin' || nextRole === 'treasurer'
          ? true
          : updates.financeAccess !== undefined
            ? Boolean(updates.financeAccess)
            : Boolean(prev.financeAccess),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(docRef, payload);
    await emitAdminSyncEvent('ADMIN_UPDATED', 'admins', uid, `Permissões de administrador actualizadas`);
  };

  const setAdminAccountStatus = async (uid: string, status: 'active' | 'inactive') => {
    await updateAdminAccount(uid, { status });
  };

  const deleteAdminAccount = async (uid: string) => {
    getAdminActor();
    if (!isSuperAdmin) {
      throw new Error('permission-denied');
    }
    await deleteDoc(doc(db, 'admins', uid));
    await emitAdminSyncEvent('RECORD_DELETED', 'admins', uid, 'Conta administrativa removida');
  };

  const sendPasswordResetToAdmin = async (email: string) => {
    getAdminActor();
    if (!isSuperAdmin) {
      throw new Error('permission-denied');
    }
    await sendAdminPasswordReset(email);
  };

  const createFinanceTransaction: ChurchContextValue['createFinanceTransaction'] = async (
    payload
  ) => {
    try {
      const actor = getAdminActor();
      const type: FinanceTransactionType = payload.type === 'expense' ? 'expense' : 'income';
      const transactionDate = asString(payload.transactionDate);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
        throw new Error('finance/invalid-date');
      }

      const validCats: readonly string[] =
        type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      if (!validCats.includes(payload.category)) {
        throw new Error('finance/invalid-category');
      }

      const amountMzn = roundMzn(Number(payload.amountMzn));
      if (!Number.isFinite(amountMzn) || amountMzn <= 0) {
        throw new Error('finance/invalid-amount');
      }

      const paymentMethod: PaymentMethod = PAYMENT_METHODS.includes(payload.paymentMethod)
        ? payload.paymentMethod
        : 'cash';

      const description = asString(payload.description).trim().slice(0, 500);
      if (!description) {
        throw new Error('finance/description-required');
      }

      const txSnap = await getDocs(query(collection(db, 'finance_transactions'), limit(500)));
      const existingList = txSnap.docs.map((d) => d.data() as FinanceTransaction);
      const txId = makeId('fin');
      const logId = makeId('flog');
      const referenceCode = generateReferenceCode(type, existingList, transactionDate);

      const txDocData = stripUndefined({
        id: txId,
        referenceCode,
        type,
        transactionDate,
        category: payload.category,
        amountMzn,
        paymentMethod,
        description,
        reason: asString(payload.reason).trim()
          ? asString(payload.reason).trim().slice(0, 1000)
          : undefined,
        contributorName:
          type === 'income' && asString(payload.contributorName).trim()
            ? asString(payload.contributorName).trim().slice(0, 160)
            : undefined,
        recipientSupplier:
          type === 'expense' && asString(payload.recipientSupplier).trim()
            ? asString(payload.recipientSupplier).trim().slice(0, 160)
            : undefined,
        receiptNumber: asString(payload.receiptNumber).trim()
          ? asString(payload.receiptNumber).trim().slice(0, 100)
          : undefined,
        attachmentUrl: asString(payload.attachmentUrl).trim()
          ? asString(payload.attachmentUrl).trim().slice(0, 2000)
          : undefined,
        attachmentStoragePath: asString(payload.attachmentStoragePath).trim()
          ? asString(payload.attachmentStoragePath).trim().slice(0, 400)
          : undefined,
        attachmentFileName: asString(payload.attachmentFileName).trim()
          ? asString(payload.attachmentFileName).trim().slice(0, 240)
          : undefined,
        attachmentContentType: asString(payload.attachmentContentType).trim()
          ? asString(payload.attachmentContentType).trim().slice(0, 80)
          : undefined,
        status: 'confirmed',
        createdByUid: actor.uid,
        createdByEmail: actor.email,
        createdByName: actor.displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const auditSummary = `Registo inicial (${getFinanceCategoryLabel(payload.category, 'pt')}) · ${formatMzn(amountMzn, 'pt')}`;
      const logDocData = {
        id: logId,
        transactionId: txId,
        referenceCode,
        action: 'created',
        actorUid: actor.uid,
        actorEmail: actor.email,
        summary: auditSummary.slice(0, 1000),
        snapshotAmountMzn: amountMzn,
        snapshotStatus: 'confirmed',
        createdAt: serverTimestamp(),
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'finance_transactions', txId), txDocData);
      batch.set(doc(db, 'finance_transactions', txId, 'audit_logs', logId), logDocData);
      await batch.commit();

      await recomputeAndSavePublicFinanceSummary().catch(() => undefined);
      await emitAdminSyncEvent(
        'FINANCE_UPDATED',
        'finance_transactions',
        txId,
        `Transacção registada: ${referenceCode} (${formatMzn(amountMzn, 'pt')})`
      );

      return {
        ...(txDocData as unknown as FinanceTransaction),
        id: txId,
        referenceCode,
        amountMzn,
        status: 'confirmed',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'finance_transactions', {
        useAdminAuth: true,
      });
      throw error;
    }
  };

  const updateFinanceTransaction: ChurchContextValue['updateFinanceTransaction'] = async (
    txId,
    updates
  ) => {
    try {
      const actor = getAdminActor();
      const txRef = doc(db, 'finance_transactions', txId);
      const snap = await getDoc(txRef);
      if (!snap.exists()) throw new Error('finance/not-found');

      const existingTx = snap.data() as FinanceTransaction;
      if (existingTx.status !== 'confirmed') {
        throw new Error('finance/cannot-edit-reversed');
      }

      const transactionDate = asString(updates.transactionDate);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
        throw new Error('finance/invalid-date');
      }
      const validCats: readonly string[] =
        existingTx.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      if (!validCats.includes(updates.category)) {
        throw new Error('finance/invalid-category');
      }
      const amountMzn = roundMzn(Number(updates.amountMzn));
      if (!Number.isFinite(amountMzn) || amountMzn <= 0) {
        throw new Error('finance/invalid-amount');
      }
      const paymentMethod: PaymentMethod = PAYMENT_METHODS.includes(updates.paymentMethod)
        ? updates.paymentMethod
        : 'cash';
      const description = asString(updates.description).trim().slice(0, 500);

      const nextPayload = stripUndefined({
        transactionDate,
        category: updates.category,
        amountMzn,
        paymentMethod,
        description,
        reason: asString(updates.reason).trim().slice(0, 1000),
        contributorName:
          existingTx.type === 'income' ? asString(updates.contributorName).trim().slice(0, 160) : '',
        recipientSupplier:
          existingTx.type === 'expense'
            ? asString(updates.recipientSupplier).trim().slice(0, 160)
            : '',
        receiptNumber: asString(updates.receiptNumber).trim().slice(0, 100),
        attachmentUrl: asString(updates.attachmentUrl).trim().slice(0, 2000),
        attachmentStoragePath: asString(updates.attachmentStoragePath).trim().slice(0, 400),
        attachmentFileName: asString(updates.attachmentFileName).trim().slice(0, 240),
        attachmentContentType: asString(updates.attachmentContentType).trim().slice(0, 80),
        updatedByUid: actor.uid,
        updatedByEmail: actor.email,
        updatedAt: serverTimestamp(),
      });

      const changes: string[] = [];
      if (existingTx.amountMzn !== amountMzn) {
        changes.push(
          `Valor: ${formatMzn(existingTx.amountMzn, 'pt')} -> ${formatMzn(amountMzn, 'pt')}`
        );
      }
      if (existingTx.category !== updates.category) {
        changes.push(
          `Categoria: ${getFinanceCategoryLabel(existingTx.category, 'pt')} -> ${getFinanceCategoryLabel(updates.category, 'pt')}`
        );
      }
      if (existingTx.transactionDate !== transactionDate) {
        changes.push(`Data: ${existingTx.transactionDate} -> ${transactionDate}`);
      }
      if (existingTx.description !== description) {
        changes.push('Descrição actualizada');
      }
      const auditSummary =
        changes.length > 0 ? `Edição: ${changes.join(' | ')}` : 'Registo actualizado';

      const logId = makeId('flog');
      const logDocData = {
        id: logId,
        transactionId: txId,
        referenceCode: existingTx.referenceCode,
        action: 'updated',
        actorUid: actor.uid,
        actorEmail: actor.email,
        summary: auditSummary.slice(0, 1000),
        snapshotAmountMzn: amountMzn,
        snapshotStatus: 'confirmed',
        createdAt: serverTimestamp(),
      };

      const batch = writeBatch(db);
      batch.update(txRef, nextPayload);
      batch.set(doc(db, 'finance_transactions', txId, 'audit_logs', logId), logDocData);
      await batch.commit();

      await recomputeAndSavePublicFinanceSummary().catch(() => undefined);
      await emitAdminSyncEvent(
        'FINANCE_UPDATED',
        'finance_transactions',
        txId,
        `Transacção actualizada: ${existingTx.referenceCode}`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `finance_transactions/${txId}`, {
        useAdminAuth: true,
      });
    }
  };

  const reverseFinanceTransaction: ChurchContextValue['reverseFinanceTransaction'] = async (
    txId,
    reason
  ) => {
    try {
      const actor = getAdminActor();
      const cleanReason = reason.trim().slice(0, 500);
      if (cleanReason.length < 3) {
        throw new Error('finance/reversal-reason-required');
      }

      const txRef = doc(db, 'finance_transactions', txId);
      const snap = await getDoc(txRef);
      if (!snap.exists()) throw new Error('finance/not-found');
      const existingTx = snap.data() as FinanceTransaction;
      if (existingTx.status === 'reversed') return;

      const logId = makeId('flog');
      const batch = writeBatch(db);
      batch.update(txRef, {
        status: 'reversed',
        reversalReason: cleanReason,
        reversedByUid: actor.uid,
        reversedByEmail: actor.email,
        reversedAt: serverTimestamp(),
        updatedByUid: actor.uid,
        updatedByEmail: actor.email,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'finance_transactions', txId, 'audit_logs', logId), {
        id: logId,
        transactionId: txId,
        referenceCode: existingTx.referenceCode,
        action: 'reversed',
        actorUid: actor.uid,
        actorEmail: actor.email,
        summary: `Transacção anulada/estornada (${formatMzn(existingTx.amountMzn, 'pt')}). Motivo: ${cleanReason}`.slice(
          0,
          1000
        ),
        snapshotAmountMzn: existingTx.amountMzn,
        snapshotStatus: 'reversed',
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      await recomputeAndSavePublicFinanceSummary().catch(() => undefined);
      await emitAdminSyncEvent(
        'FINANCE_UPDATED',
        'finance_transactions',
        txId,
        `Transacção anulada: ${existingTx.referenceCode}`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `finance_transactions/${txId}`, {
        useAdminAuth: true,
      });
    }
  };

  const fetchTransactionAuditLogs = async (txId: string): Promise<FinanceAuditLog[]> => {
    try {
      getAdminActor();
      const snap = await getDocs(
        query(collection(db, 'finance_transactions', txId, 'audit_logs'), limit(50))
      );
      return snap.docs
        .map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            ...(raw as unknown as FinanceAuditLog),
            id: asString(raw.id, d.id),
            snapshotAmountMzn: Number(raw.snapshotAmountMzn) || 0,
            createdAt: timestampToIso(raw.createdAt),
          };
        })
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `finance_transactions/${txId}/audit_logs`, {
        rethrow: false,
        useAdminAuth: true,
      });
      return [];
    }
  };

  const saveFinanceTransparencySettings = async (settings: FinanceTransparencySettings) => {
    try {
      const normalized: FinanceTransparencySettings = {
        isPublished: Boolean(settings.isPublished),
        showIncome: settings.showIncome !== false,
        showExpenses: settings.showExpenses !== false,
        showBalance: settings.showBalance !== false,
        showTithesOfferings: settings.showTithesOfferings !== false,
        showMonthlyCharts: settings.showMonthlyCharts !== false,
        transparencyNotePt: asString(settings.transparencyNotePt).trim().slice(0, 1200),
        transparencyNoteEn: asString(settings.transparencyNoteEn).trim().slice(0, 1200),
      };
      const summary = await recomputeAndSavePublicFinanceSummary(normalized);
      setPublicFinanceSummary(summary);
      await emitAdminSyncEvent(
        'SETTINGS_UPDATED',
        'finance_public',
        'summary',
        'Definições de transparência financeira actualizadas'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'finance_public/summary', {
        useAdminAuth: true,
      });
    }
  };

  const initializeMinistryDefaults = async () => {
    try {
      getAdminActor();
      const batch = writeBatch(db);

      batch.set(
        doc(db, 'site_content', 'main'),
        stripUndefined({
          ...DEFAULT_SITE_CONTENT,
          updatedAt: serverTimestamp(),
        })
      );

      for (const s of DEFAULT_SCHEDULES) {
        batch.set(
          doc(db, 'church_schedules', s.id),
          stripUndefined({ ...s, updatedAt: serverTimestamp() })
        );
      }
      for (const a of DEFAULT_ANNOUNCEMENTS) {
        batch.set(
          doc(db, 'announcements', a.id),
          stripUndefined({ ...a, updatedAt: serverTimestamp() })
        );
      }
      for (const sr of DEFAULT_SERMONS) {
        batch.set(
          doc(db, 'sermons', sr.id),
          stripUndefined({ ...sr, updatedAt: serverTimestamp() })
        );
      }
      for (const ev of DEFAULT_EVENTS) {
        batch.set(
          doc(db, 'events', ev.id),
          stripUndefined({ ...ev, updatedAt: serverTimestamp() })
        );
      }

      await batch.commit();
      setHasFirestoreSeed(true);
      await emitAdminSyncEvent(
        'SETTINGS_UPDATED',
        'site_content',
        'main',
        'Dados iniciais do ministério restaurados'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'initialize_defaults', {
        useAdminAuth: true,
      });
    }
  };

  const value = useMemo<ChurchContextValue>(
    () => ({
      siteContent,
      schedules,
      announcements,
      sermons,
      events,
      approvedTestimonies,
      allTestimonies,
      myTestimonies,
      prayerRequests,
      myPrayerRequests,
      members,
      admins,
      memberProfile,
      books,
      mediaAssets,
      financeTransactions,
      publicFinanceSummary,
      loadingPublic,
      hasFirestoreSeed,
      authReady,
      currentUser,
      refreshCurrentMember,
      updateOwnMemberProfile,
      adminAuthState,
      adminAuthErrorCode,
      adminAuthReady,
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
      loginAdminWithGoogle,
      loginAdmin,
      logoutAdmin,
      changeAdminPassword,
      createAdminAccount,
      updateAdminAccount,
      setAdminAccountStatus,
      deleteAdminAccount,
      sendPasswordResetToAdmin,
      recheckAdminSession,
      refreshPublicData,
      refreshAdminData,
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
      updateMediaAssetMeta,
      setMediaAssetStatus,
      toggleMediaAssetPublished,
      deleteMediaAsset,
      submitPrayerRequest,
      updatePrayerRequestStatus,
      replyToPrayerRequest,
      deletePrayerRequest,
      submitTestimony,
      updateTestimony,
      deleteTestimony,
      saveMemberProfile,
      deleteMemberProfile,
      syncOwnMemberProfile,
      initializeMinistryDefaults,
      createFinanceTransaction,
      updateFinanceTransaction,
      reverseFinanceTransaction,
      fetchTransactionAuditLogs,
      saveFinanceTransparencySettings,
    }),
    [
      siteContent,
      schedules,
      announcements,
      sermons,
      events,
      approvedTestimonies,
      allTestimonies,
      myTestimonies,
      prayerRequests,
      myPrayerRequests,
      members,
      admins,
      memberProfile,
      books,
      mediaAssets,
      financeTransactions,
      publicFinanceSummary,
      loadingPublic,
      hasFirestoreSeed,
      authReady,
      currentUser,
      refreshCurrentMember,
      adminAuthState,
      adminAuthErrorCode,
      adminAuthReady,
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
      loginAdminWithGoogle,
      loginAdmin,
      logoutAdmin,
      changeAdminPassword,
      recheckAdminSession,
      refreshPublicData,
      refreshAdminData,
      syncOwnMemberProfile,
    ]
  );

  return <ChurchContext.Provider value={value}>{children}</ChurchContext.Provider>;
};

export function useChurchStore(): ChurchContextValue {
  const ctx = useContext(ChurchContext);
  if (!ctx) {
    throw new Error('useChurchStore must be used inside ChurchProvider');
  }
  return ctx;
}
