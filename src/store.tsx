import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { onIdTokenChanged, User } from 'firebase/auth';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  createEmailPasswordAdminAuthAccount,
  db,
  deleteFirestoreBookFile,
  deleteFirestoreMediaAsset,
  deleteStorageFile,
  ensureFreshAdminToken,
  extractFirestoreBookFileId,
  getStorageErrorCode,
  handleFirestoreError,
  invalidateMediaAssetCache,
  OperationType,
  runWithFreshAuthRetry,
  syncFirestoreBookFilePublished,
  uploadOriginalImageAsset,
} from './lib/firebase';
import { extractFirestoreMediaAssetId } from './lib/imageUtils';
import { resolveEnglishFromPortuguese } from './lib/autoTranslate';
import {
  buildPublicFinanceSummaryPayload,
  DEFAULT_TRANSPARENCY_SETTINGS,
  formatMzn,
  generateReferenceCode,
  getFinanceCategoryLabel,
  roundMzn,
} from './lib/financeUtils';
import {
  AdminRole,
  AdminSectionPermission,
  AdminStatus,
  AdminUserRecord,
  ALL_ADMIN_SECTION_PERMISSIONS,
  Announcement,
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
  Ministry,
  PaymentMethod,
  PrayerRequest,
  PrayerRequestStatus,
  PublicFinanceSummary,
  Sermon,
  SiteContent,
  Testimony,
  TestimonyStatus,
} from './types';
import {
  DEFAULT_ANNOUNCEMENTS,
  DEFAULT_EVENTS,
  DEFAULT_MINISTRIES,
  DEFAULT_SCHEDULES,
  DEFAULT_SERMONS,
  DEFAULT_SITE_CONTENT,
} from './data/defaults';

interface ChurchContextValue {
  siteContent: SiteContent;
  ministries: Ministry[];
  schedules: ChurchSchedule[];
  announcements: Announcement[];
  sermons: Sermon[];
  events: ChurchEvent[];
  approvedTestimonies: Testimony[];
  allTestimonies: Testimony[];
  myTestimonies: Testimony[];
  prayerRequests: PrayerRequest[];
  myPrayerRequests: PrayerRequest[];
  adminUsers: AdminUserRecord[];
  members: MemberProfile[];
  books: DigitalBook[];
  mediaAssets: MediaAsset[];
  financeTransactions: FinanceTransaction[];
  publicFinanceSummary: PublicFinanceSummary | null;
  loadingPublic: boolean;
  hasFirestoreSeed: boolean;
  authReady: boolean;
  currentUser: User | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isAccountDisabled: boolean;
  hasFinanceAccess: boolean;
  adminRole: AdminRole | null;
  adminStatus: AdminStatus;
  adminPermissions: AdminSectionPermission[];
  hasSectionAccess: (section: AdminSectionPermission) => boolean;
  isBootstrapAdmin: boolean;
  recheckAdminSession: () => Promise<boolean>;
  refreshPublicData: () => Promise<void>;
  refreshAdminData: () => Promise<void>;
  saveSiteContent: (content: SiteContent) => Promise<void>;
  saveMinistry: (ministry: Ministry) => Promise<void>;
  deleteMinistry: (id: string) => Promise<void>;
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
    adminNotes?: string
  ) => Promise<void>;
  replyToPrayerRequest: (
    id: string,
    adminResponse: string,
    status?: PrayerRequestStatus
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
  addAdminUser: (payload: {
    uid: string;
    email: string;
    displayName?: string;
    role: AdminRole;
    status?: AdminStatus;
    permissions?: AdminSectionPermission[];
    financeAccess?: boolean;
  }) => Promise<void>;
  createAdminAccountWithPassword: (payload: {
    email: string;
    password: string;
    displayName?: string;
    role: AdminRole;
    status?: AdminStatus;
    permissions?: AdminSectionPermission[];
    financeAccess?: boolean;
  }) => Promise<void>;
  updateAdminPermissions: (
    uid: string,
    updates: {
      role: AdminRole;
      status?: AdminStatus;
      permissions?: AdminSectionPermission[];
      financeAccess: boolean;
    }
  ) => Promise<void>;
  removeAdminUser: (uid: string) => Promise<void>;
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

function isFirestoreTimestampValue(val: unknown): boolean {
  return (
    typeof val === 'object' &&
    val !== null &&
    (('toDate' in val && typeof (val as { toDate?: unknown }).toDate === 'function') ||
      ('seconds' in val && typeof (val as { seconds?: unknown }).seconds === 'number'))
  );
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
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

function sanitizePermissions(raw: unknown): AdminSectionPermission[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<string>(ALL_ADMIN_SECTION_PERMISSIONS);
  const result: AdminSectionPermission[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && allowed.has(item) && !result.includes(item as AdminSectionPermission)) {
      result.push(item as AdminSectionPermission);
    }
  }
  return result;
}

export const ChurchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [siteContent, setSiteContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [ministries, setMinistries] = useState<Ministry[]>(DEFAULT_MINISTRIES);
  const [schedules, setSchedules] = useState<ChurchSchedule[]>(DEFAULT_SCHEDULES);
  const [announcements, setAnnouncements] = useState<Announcement[]>(DEFAULT_ANNOUNCEMENTS);
  const [sermons, setSermons] = useState<Sermon[]>(DEFAULT_SERMONS);
  const [events, setEvents] = useState<ChurchEvent[]>(DEFAULT_EVENTS);
  const [approvedTestimonies, setApprovedTestimonies] = useState<Testimony[]>([]);

  const [allTestimonies, setAllTestimonies] = useState<Testimony[]>([]);
  const [myTestimonies, setMyTestimonies] = useState<Testimony[]>([]);
  const [prayerRequests, setPrayerRequests] = useState<PrayerRequest[]>([]);
  const [myPrayerRequests, setMyPrayerRequests] = useState<PrayerRequest[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [books, setBooks] = useState<DigitalBook[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [financeTransactions, setFinanceTransactions] = useState<FinanceTransaction[]>([]);
  const [publicFinanceSummary, setPublicFinanceSummary] = useState<PublicFinanceSummary | null>(
    null
  );

  const [loadingPublic, setLoadingPublic] = useState(true);
  const [hasFirestoreSeed, setHasFirestoreSeed] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isListedAdmin, setIsListedAdmin] = useState(false);
  const [isListedFinanceUser, setIsListedFinanceUser] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [adminStatus, setAdminStatus] = useState<AdminStatus>('active');
  const [adminPermissions, setAdminPermissions] = useState<AdminSectionPermission[]>([]);
  const [isAccountDisabled, setIsAccountDisabled] = useState(false);

  const isBootstrapAdmin = Boolean(
    currentUser &&
      currentUser.emailVerified &&
      currentUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
  );

  const isSuperAdmin = Boolean(
    isBootstrapAdmin ||
      (isListedAdmin && adminStatus === 'active' && adminRole === 'super_admin')
  );

  const isAdmin = Boolean(isBootstrapAdmin || (isListedAdmin && adminStatus === 'active'));
  const hasFinanceAccess = Boolean(
    isBootstrapAdmin || (isListedFinanceUser && adminStatus === 'active')
  );

  const hasSectionAccess = useCallback(
    (section: AdminSectionPermission): boolean => {
      if (isBootstrapAdmin) return true;
      if (!authReady || adminStatus !== 'active') return false;
      if (adminRole === 'super_admin' || adminRole === 'admin') return true;
      if (adminRole === 'treasurer') return section === 'finance';
      if (adminRole === 'editor') return adminPermissions.includes(section);
      return false;
    },
    [authReady, isBootstrapAdmin, adminStatus, adminRole, adminPermissions]
  );

  const authCheckSeqRef = React.useRef(0);

  const evaluateUserAdminState = useCallback(async (user: User | null, forceRefresh = false) => {
    const seq = ++authCheckSeqRef.current;

    if (!user) {
      if (authCheckSeqRef.current === seq) {
        setCurrentUser(null);
        setIsListedAdmin(false);
        setIsListedFinanceUser(false);
        setAdminRole(null);
        setAdminStatus('active');
        setAdminPermissions([]);
        setIsAccountDisabled(false);
        setAuthReady(true);
      }
      return false;
    }

    const activeUser = (await ensureFreshAdminToken(forceRefresh)) || user;
    if (authCheckSeqRef.current !== seq) return false;

    setCurrentUser(activeUser);

    if (!activeUser.emailVerified) {
      setIsListedAdmin(false);
      setIsListedFinanceUser(false);
      setAdminRole(null);
      setAdminStatus('active');
      setAdminPermissions([]);
      setIsAccountDisabled(false);
      setAuthReady(true);
      return false;
    }

    const isOwner =
      activeUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    if (isOwner) {
      setIsListedAdmin(true);
      setIsListedFinanceUser(true);
      setAdminRole('super_admin');
      setAdminStatus('active');
      setAdminPermissions([...ALL_ADMIN_SECTION_PERMISSIONS]);
      setIsAccountDisabled(false);
      setAuthReady(true);
      try {
        const ownerDocRef = doc(db, 'admins', activeUser.uid);
        const ownerSnap = await runWithFreshAuthRetry(() => getDoc(ownerDocRef));
        if (activeUser.email) {
          const cleanEmail = activeUser.email.slice(0, 180);
          const cleanDisplayName = activeUser.displayName?.trim()
            ? activeUser.displayName.trim().slice(0, 160)
            : undefined;
          if (!ownerSnap.exists()) {
            await runWithFreshAuthRetry(() =>
              setDoc(
                ownerDocRef,
                stripUndefined({
                  uid: activeUser.uid,
                  email: cleanEmail,
                  displayName: cleanDisplayName,
                  role: 'super_admin',
                  status: 'active',
                  permissions: [...ALL_ADMIN_SECTION_PERMISSIONS],
                  financeAccess: true,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                })
              )
            );
          } else {
            const ownerData = ownerSnap.data() as Partial<AdminUserRecord> & { createdAt?: unknown };
            const hasValidCreatedAt = isFirestoreTimestampValue(ownerData.createdAt);
            if (
              ownerData.role !== 'super_admin' ||
              ownerData.status !== 'active' ||
              ownerData.financeAccess !== true ||
              ownerData.email !== cleanEmail ||
              !hasValidCreatedAt
            ) {
              await runWithFreshAuthRetry(() =>
                hasValidCreatedAt
                  ? updateDoc(
                      ownerDocRef,
                      stripUndefined({
                        email: cleanEmail,
                        displayName: cleanDisplayName || ownerData.displayName,
                        role: 'super_admin',
                        status: 'active',
                        permissions: [...ALL_ADMIN_SECTION_PERMISSIONS],
                        financeAccess: true,
                        updatedAt: serverTimestamp(),
                      })
                    )
                  : setDoc(
                      ownerDocRef,
                      stripUndefined({
                        uid: ownerData.uid || activeUser.uid,
                        email: cleanEmail,
                        displayName: cleanDisplayName || ownerData.displayName,
                        role: 'super_admin',
                        status: 'active',
                        permissions: [...ALL_ADMIN_SECTION_PERMISSIONS],
                        financeAccess: true,
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp(),
                      })
                    )
              );
            }
          }
        }
      } catch {
        // Bootstrap rule still grants access via verified token email
      }
      return true;
    }

    try {
      const adminSnap = await runWithFreshAuthRetry(() =>
        getDoc(doc(db, 'admins', activeUser.uid))
      );
      if (authCheckSeqRef.current !== seq) return false;
      if (!adminSnap.exists()) {
        setIsListedAdmin(false);
        setIsListedFinanceUser(false);
        setAdminRole(null);
        setAdminStatus('active');
        setAdminPermissions([]);
        setIsAccountDisabled(false);
        setAuthReady(true);
        return false;
      }
      const record = adminSnap.data() as Partial<AdminUserRecord>;
      const status: AdminStatus = record.status === 'inactive' ? 'inactive' : 'active';
      const role: AdminRole =
        record.role === 'super_admin' ||
        record.role === 'treasurer' ||
        record.role === 'editor'
          ? record.role
          : 'admin';
      const permissions =
        role === 'super_admin' || role === 'admin'
          ? [...ALL_ADMIN_SECTION_PERMISSIONS]
          : sanitizePermissions(record.permissions);

      if (status === 'inactive') {
        setIsListedAdmin(false);
        setIsListedFinanceUser(false);
        setAdminRole(role);
        setAdminStatus('inactive');
        setAdminPermissions([]);
        setIsAccountDisabled(true);
        setAuthReady(true);
        return false;
      }

      const contentAdmin =
        role === 'super_admin' ||
        role === 'admin' ||
        (role === 'editor' && permissions.some((p) => p !== 'finance'));
      const financeAdmin =
        role === 'super_admin' ||
        role === 'treasurer' ||
        Boolean(record.financeAccess) ||
        (role === 'editor' && permissions.includes('finance'));

      setIsListedAdmin(contentAdmin);
      setIsListedFinanceUser(financeAdmin);
      setAdminRole(role);
      setAdminStatus('active');
      setAdminPermissions(permissions);
      setIsAccountDisabled(false);
      setAuthReady(true);
      return contentAdmin || financeAdmin;
    } catch {
      if (authCheckSeqRef.current === seq) {
        setIsListedAdmin(false);
        setIsListedFinanceUser(false);
        setAdminRole(null);
        setAdminStatus('active');
        setAdminPermissions([]);
        setIsAccountDisabled(false);
        setAuthReady(true);
      }
      return false;
    }
  }, []);

  useEffect(() => {
    const unsub = onIdTokenChanged(auth, (user) => {
      void evaluateUserAdminState(user, false);
    });
    return () => unsub();
  }, [evaluateUserAdminState]);

  const recheckAdminSession = useCallback(async () => {
    setAuthReady(false);
    return evaluateUserAdminState(auth.currentUser, true);
  }, [evaluateUserAdminState]);

  const refreshPublicData = useCallback(async () => {
    setLoadingPublic(true);
    try {
      const [
        siteSnap,
        minSnap,
        schedSnap,
        annSnap,
        sermonSnap,
        eventSnap,
        testSnap,
        bookSnap,
      ] = await Promise.all([
        getDoc(doc(db, 'site_content', 'main')).catch(() => null),
        getDocs(query(collection(db, 'ministries'), where('isPublished', '==', true), limit(25))).catch(
          () => null
        ),
        getDocs(
          query(collection(db, 'church_schedules'), where('isPublished', '==', true), limit(50))
        ).catch(() => null),
        getDocs(
          query(collection(db, 'announcements'), where('isActive', '==', true), limit(30))
        ).catch(() => null),
        getDocs(query(collection(db, 'sermons'), where('isPublished', '==', true), limit(60))).catch(
          () => null
        ),
        getDocs(query(collection(db, 'events'), where('isPublished', '==', true), limit(40))).catch(
          () => null
        ),
        getDocs(query(collection(db, 'testimonies'), where('status', '==', 'approved'), limit(60))).catch(
          () => null
        ),
        getDocs(query(collection(db, 'books'), where('isPublished', '==', true), limit(100))).catch(
          () => null
        ),
      ]);

      const isSeeded = Boolean(siteSnap && siteSnap.exists());
      if (isSeeded && siteSnap) {
        setHasFirestoreSeed(true);
        const data = siteSnap.data() as Record<string, unknown>;
        setSiteContent(pickSiteContent(data, timestampToIso(data.updatedAt)));
      }

      if (minSnap && (!minSnap.empty || isSeeded)) {
        const list = minSnap.docs
          .map((d) => d.data() as Ministry)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setMinistries(list);
      }

      if (schedSnap && (!schedSnap.empty || isSeeded)) {
        const list = schedSnap.docs
          .map((d) => d.data() as ChurchSchedule)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setSchedules(list);
      }

      if (annSnap && (!annSnap.empty || isSeeded)) {
        const list = annSnap.docs
          .map((d) => d.data() as Announcement)
          .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''));
        setAnnouncements(list);
      }

      if (sermonSnap && (!sermonSnap.empty || isSeeded)) {
        const list = sermonSnap.docs
          .map((d) => d.data() as Sermon)
          .sort((a, b) => Number(b.featured) - Number(a.featured));
        setSermons(list);
      }

      if (eventSnap && (!eventSnap.empty || isSeeded)) {
        const list = eventSnap.docs
          .map((d) => d.data() as ChurchEvent)
          .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
        setEvents(list);
      }

      if (testSnap) {
        const list = testSnap.docs
          .map((d) => {
            const raw = d.data() as Testimony;
            return {
              ...raw,
              createdAt: timestampToIso(raw.createdAt),
            };
          })
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setApprovedTestimonies(list);
      }

      if (bookSnap) {
        const list = bookSnap.docs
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
      }
    } finally {
      setLoadingPublic(false);
    }
  }, []);

  const refreshAdminData = useCallback(async () => {
    if (!authReady || (!isAdmin && !hasFinanceAccess)) return;
    try {
      const canContent = hasSectionAccess('content');
      const canMin = hasSectionAccess('ministries');
      const canSched = hasSectionAccess('schedules');
      const canEvents = hasSectionAccess('events');
      const canSermons = hasSectionAccess('sermons');
      const canPrayers = hasSectionAccess('prayers');
      const canTestimonies = hasSectionAccess('testimonies');
      const canLibrary = hasSectionAccess('library');
      const canMembers = hasSectionAccess('members');

      const [
        siteSnap,
        minSnap,
        schedSnap,
        annSnap,
        sermonSnap,
        eventSnap,
        prayerSnap,
        testSnap,
        bookSnap,
        adminsSnap,
        membersSnap,
      ] = await runWithFreshAuthRetry(() =>
        Promise.all([
          getDoc(doc(db, 'site_content', 'main')).catch(() => null),
          canMin ? getDocs(query(collection(db, 'ministries'), limit(50))) : Promise.resolve(null),
          canSched
            ? getDocs(query(collection(db, 'church_schedules'), limit(100)))
            : Promise.resolve(null),
          canEvents
            ? getDocs(query(collection(db, 'announcements'), limit(100)))
            : Promise.resolve(null),
          canSermons ? getDocs(query(collection(db, 'sermons'), limit(100))) : Promise.resolve(null),
          canEvents ? getDocs(query(collection(db, 'events'), limit(100))) : Promise.resolve(null),
          canPrayers
            ? getDocs(query(collection(db, 'prayer_requests'), limit(150)))
            : Promise.resolve(null),
          canTestimonies
            ? getDocs(query(collection(db, 'testimonies'), limit(150)))
            : Promise.resolve(null),
          canLibrary ? getDocs(query(collection(db, 'books'), limit(150))) : Promise.resolve(null),
          isSuperAdmin
            ? getDocs(query(collection(db, 'admins'), limit(50)))
            : Promise.resolve(null),
          canMembers
            ? getDocs(query(collection(db, 'members'), limit(250)))
            : Promise.resolve(null),
        ])
      );

      const isSeeded = Boolean(siteSnap && siteSnap.exists());
      if (isSeeded && siteSnap && canContent) {
        setHasFirestoreSeed(true);
        const siteData = siteSnap.data() as Record<string, unknown>;
        setSiteContent(pickSiteContent(siteData, timestampToIso(siteData.updatedAt)));
      }

      if (minSnap && (!minSnap.empty || isSeeded)) {
        setMinistries(
          minSnap.docs
            .map((d) => d.data() as Ministry)
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        );
      }
      if (schedSnap && (!schedSnap.empty || isSeeded)) {
        setSchedules(
          schedSnap.docs
            .map((d) => d.data() as ChurchSchedule)
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        );
      }
      if (annSnap && (!annSnap.empty || isSeeded)) {
        setAnnouncements(annSnap.docs.map((d) => d.data() as Announcement));
      }
      if (sermonSnap && (!sermonSnap.empty || isSeeded)) {
        setSermons(sermonSnap.docs.map((d) => d.data() as Sermon));
      }
      if (eventSnap && (!eventSnap.empty || isSeeded)) {
        setEvents(eventSnap.docs.map((d) => d.data() as ChurchEvent));
      }

      if (prayerSnap) {
        const prayers = prayerSnap.docs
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
        setPrayerRequests(prayers);
      }

      if (testSnap) {
        const tests = testSnap.docs
          .map((d) => {
            const raw = d.data() as Testimony;
            return { ...raw, createdAt: timestampToIso(raw.createdAt) };
          })
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setAllTestimonies(tests);
        setApprovedTestimonies(tests.filter((t) => t.status === 'approved'));
      }

      if (bookSnap) {
        const bookList = bookSnap.docs
          .map((d) => {
            const raw = d.data() as DigitalBook;
            return {
              ...raw,
              createdAt: timestampToIso(raw.createdAt),
              updatedAt: timestampToIso(raw.updatedAt),
            };
          })
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setBooks(bookList);
      }

      if (adminsSnap) {
        setAdminUsers(
          adminsSnap.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return {
              ...(raw as unknown as AdminUserRecord),
              status: raw.status === 'inactive' ? ('inactive' as const) : ('active' as const),
              permissions: sanitizePermissions(raw.permissions),
              createdAt: timestampToIso(raw.createdAt),
              updatedAt: timestampToIso(raw.updatedAt),
            };
          })
        );
      }

      if (membersSnap) {
        setMembers(
          membersSnap.docs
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
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin_dashboard', { rethrow: false });
    }
  }, [authReady, isAdmin, hasFinanceAccess, isSuperAdmin, hasSectionAccess]);

  // Real-time Firestore listener for institutional site content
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

  // Real-time Firestore listeners for ministries, schedules, announcements, sermons, events, and books
  useEffect(() => {
    const canMin = hasSectionAccess('ministries');
    const canSched = hasSectionAccess('schedules');
    const canEvents = hasSectionAccess('events');
    const canSermons = hasSectionAccess('sermons');
    const canLibrary = hasSectionAccess('library');

    const minQuery = canMin
      ? query(collection(db, 'ministries'), limit(50))
      : query(collection(db, 'ministries'), where('isPublished', '==', true), limit(25));

    const schedQuery = canSched
      ? query(collection(db, 'church_schedules'), limit(100))
      : query(collection(db, 'church_schedules'), where('isPublished', '==', true), limit(50));

    const annQuery = canEvents
      ? query(collection(db, 'announcements'), limit(100))
      : query(collection(db, 'announcements'), where('isActive', '==', true), limit(30));

    const sermonQuery = canSermons
      ? query(collection(db, 'sermons'), limit(100))
      : query(collection(db, 'sermons'), where('isPublished', '==', true), limit(60));

    const eventQuery = canEvents
      ? query(collection(db, 'events'), limit(100))
      : query(collection(db, 'events'), where('isPublished', '==', true), limit(40));

    const bookQuery = canLibrary
      ? query(collection(db, 'books'), limit(150))
      : query(collection(db, 'books'), where('isPublished', '==', true), limit(100));

    const unsubMinistries = onSnapshot(
      minQuery,
      (snap) => {
        if (!snap.empty || hasFirestoreSeed) {
          setMinistries(
            snap.docs
              .map((d) => d.data() as Ministry)
              .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          );
        }
      },
      () => undefined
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
      unsubMinistries();
      unsubSchedules();
      unsubAnnouncements();
      unsubSermons();
      unsubEvents();
      unsubBooks();
    };
  }, [hasSectionAccess, hasFirestoreSeed]);

  // Real-time Firestore listeners for testimonies (public approved + moderation + member own submissions)
  useEffect(() => {
    if (hasSectionAccess('testimonies')) {
      const adminTestQuery = query(collection(db, 'testimonies'), limit(150));
      const unsub = onSnapshot(
        adminTestQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => {
              const raw = d.data() as Testimony;
              return { ...raw, createdAt: timestampToIso(raw.createdAt) };
            })
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setAllTestimonies(list);
          setApprovedTestimonies(list.filter((t) => t.status === 'approved'));
          setMyTestimonies(
            currentUser?.uid ? list.filter((t) => t.submittedByUid === currentUser.uid) : []
          );
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'testimonies', { rethrow: false });
        }
      );
      return () => unsub();
    }

    setAllTestimonies([]);
    const approvedQuery = query(
      collection(db, 'testimonies'),
      where('status', '==', 'approved'),
      limit(60)
    );
    const unsubApproved = onSnapshot(
      approvedQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const raw = d.data() as Testimony;
            return { ...raw, createdAt: timestampToIso(raw.createdAt) };
          })
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setApprovedTestimonies(list);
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
  }, [authReady, hasSectionAccess, currentUser?.uid]);

  // Real-time Firestore listener for prayer requests & pastoral replies (inbox + member own requests)
  useEffect(() => {
    if (!authReady) return;

    if (hasSectionAccess('prayers')) {
      const adminPrayerQuery = query(collection(db, 'prayer_requests'), limit(150));
      const unsub = onSnapshot(
        adminPrayerQuery,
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
          setPrayerRequests(list);
          setMyPrayerRequests(
            currentUser?.uid ? list.filter((p) => p.submittedByUid === currentUser.uid) : []
          );
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'prayer_requests', { rethrow: false });
        }
      );
      return () => unsub();
    }

    setPrayerRequests([]);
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
  }, [authReady, hasSectionAccess, currentUser?.uid]);

  // Real-time Firestore listener for administrators registry (active Super Admins only)
  useEffect(() => {
    if (!authReady) return;
    if (!isSuperAdmin) {
      setAdminUsers([]);
      return;
    }

    const unsub = onSnapshot(
      query(collection(db, 'admins'), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return {
              ...(raw as unknown as AdminUserRecord),
              uid: asString(raw.uid, d.id),
              status: raw.status === 'inactive' ? ('inactive' as const) : ('active' as const),
              permissions: sanitizePermissions(raw.permissions),
              createdAt: timestampToIso(raw.createdAt),
              updatedAt: timestampToIso(raw.updatedAt),
            };
          })
          .sort((a, b) => (a.email || '').localeCompare(b.email || ''));
        setAdminUsers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'admins', {
          silentToast: true,
          rethrow: false,
        });
      }
    );
    return () => unsub();
  }, [authReady, isSuperAdmin]);

  // Real-time Firestore listener for Church Members Directory (authorized members managers only)
  useEffect(() => {
    if (!authReady || !hasSectionAccess('members')) {
      setMembers([]);
      return;
    }

    const unsub = onSnapshot(
      query(collection(db, 'members'), limit(250)),
      (snap) => {
        const list = snap.docs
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
          .sort((a, b) => (a.fullName || '').localeCompare(b.fullName || ''));
        setMembers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'members', {
          silentToast: true,
          rethrow: false,
        });
      }
    );
    return () => unsub();
  }, [authReady, hasSectionAccess]);

  // Real-time Firestore listener for MediaAssets across Admin Dashboard and Member/Public Views
  useEffect(() => {
    if (!authReady) return;

    const isMediaOp =
      hasSectionAccess('media') ||
      hasSectionAccess('content') ||
      hasSectionAccess('ministries') ||
      hasSectionAccess('events') ||
      hasSectionAccess('library');

    const mediaQuery = isMediaOp
      ? query(collection(db, 'media_assets'), limit(200))
      : query(collection(db, 'media_assets'), where('isPublished', '==', true), limit(200));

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
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'media_assets', {
          silentToast: !isMediaOp,
          rethrow: false,
        });
      }
    );

    return () => unsubscribe();
  }, [authReady, hasSectionAccess]);

  // Real-time listener for aggregated public financial transparency summary
  useEffect(() => {
    if (!authReady) return;

    const summaryRef = doc(db, 'finance_public', 'summary');
    const unsubscribe = onSnapshot(
      summaryRef,
      (snap) => {
        if (!snap.exists()) {
          setPublicFinanceSummary(null);
          return;
        }
        const raw = snap.data() as Record<string, unknown>;
        setPublicFinanceSummary({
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
        });
      },
      () => {
        // When hidden (isPublished == false), non-finance users are denied by Firestore rules
        setPublicFinanceSummary(null);
      }
    );

    return () => unsubscribe();
  }, [authReady, hasFinanceAccess]);

  // Real-time listener for private church financial ledger (strictly gated on finance authorization)
  useEffect(() => {
    if (!authReady || !hasFinanceAccess) {
      setFinanceTransactions([]);
      return;
    }

    const txQuery = query(collection(db, 'finance_transactions'), limit(500));
    const unsubscribe = onSnapshot(
      txQuery,
      (snapshot) => {
        const list: FinanceTransaction[] = snapshot.docs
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
          });
        setFinanceTransactions(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'finance_transactions', {
          rethrow: false,
        });
      }
    );

    return () => unsubscribe();
  }, [authReady, hasFinanceAccess]);

  const syncMediaAssetPublishedForUrl = async (url: string | undefined, publish: boolean) => {
    const assetId = extractFirestoreMediaAssetId(url);
    if (!assetId) return;
    try {
      const updates: Record<string, unknown> = {
        status: publish ? 'published' : 'draft',
        isPublished: Boolean(publish),
        updatedAt: serverTimestamp(),
      };
      if (publish) {
        updates.publishedAt = serverTimestamp();
      }
      await updateDoc(doc(db, 'media_assets', assetId), updates);
    } catch {
      // Ignore if external URL or asset doc does not exist
    }
  };

  const saveSiteContent = async (content: SiteContent) => {
    try {
      const prev = siteContent;
      const sloganPt = (asString(content.sloganPt).trim() || DEFAULT_SITE_CONTENT.sloganPt).slice(0, 160);
      const heroTitlePt = (asString(content.heroTitlePt).trim() || DEFAULT_SITE_CONTENT.heroTitlePt).slice(0, 200);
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

      const sloganEn = (
        resolveEnglishFromPortuguese(sloganPt, prev.sloganPt, prev.sloganEn) ||
        DEFAULT_SITE_CONTENT.sloganEn
      ).slice(0, 160);
      const heroTitleEn = (
        resolveEnglishFromPortuguese(heroTitlePt, prev.heroTitlePt, prev.heroTitleEn) ||
        DEFAULT_SITE_CONTENT.heroTitleEn
      ).slice(0, 200);
      const heroSubtitleEn = resolveEnglishFromPortuguese(
        heroSubtitlePt,
        prev.heroSubtitlePt,
        prev.heroSubtitleEn
      ).slice(0, 800);
      const welcomeTitleEn = resolveEnglishFromPortuguese(
        welcomeTitlePt,
        prev.welcomeTitlePt,
        prev.welcomeTitleEn
      ).slice(0, 200);
      const welcomeMessageEn = resolveEnglishFromPortuguese(
        welcomeMessagePt,
        prev.welcomeMessagePt,
        prev.welcomeMessageEn
      ).slice(0, 2500);
      const leadershipTitleEn = resolveEnglishFromPortuguese(
        leadershipTitlePt,
        prev.leadershipTitlePt,
        prev.leadershipTitleEn
      ).slice(0, 200);
      const leadershipMessageEn = resolveEnglishFromPortuguese(
        leadershipMessagePt,
        prev.leadershipMessagePt,
        prev.leadershipMessageEn
      ).slice(0, 2500);
      const aboutHistoryEn = resolveEnglishFromPortuguese(
        aboutHistoryPt,
        prev.aboutHistoryPt,
        prev.aboutHistoryEn
      ).slice(0, 4000);
      const aboutMissionEn = resolveEnglishFromPortuguese(
        aboutMissionPt,
        prev.aboutMissionPt,
        prev.aboutMissionEn
      ).slice(0, 1500);
      const aboutVisionEn = resolveEnglishFromPortuguese(
        aboutVisionPt,
        prev.aboutVisionPt,
        prev.aboutVisionEn
      ).slice(0, 1500);
      const aboutValuesEn = resolveEnglishFromPortuguese(
        aboutValuesPt,
        prev.aboutValuesPt,
        prev.aboutValuesEn
      ).slice(0, 2500);
      const aboutObjectivesEn = resolveEnglishFromPortuguese(
        aboutObjectivesPt,
        prev.aboutObjectivesPt,
        prev.aboutObjectivesEn
      ).slice(0, 2500);
      const leadershipTeamEn = resolveEnglishFromPortuguese(
        leadershipTeamPt,
        prev.leadershipTeamPt,
        prev.leadershipTeamEn
      ).slice(0, 2500);
      const contactAddressEn = resolveEnglishFromPortuguese(
        contactAddressPt,
        prev.contactAddressPt,
        prev.contactAddressEn
      ).slice(0, 300);

      const resolvedContent: SiteContent = {
        sloganPt,
        sloganEn,
        heroTitlePt,
        heroTitleEn,
        heroSubtitlePt,
        heroSubtitleEn,
        welcomeTitlePt,
        welcomeTitleEn,
        welcomeMessagePt,
        welcomeMessageEn,
        leadershipTitlePt,
        leadershipTitleEn,
        leadershipMessagePt,
        leadershipMessageEn,
        aboutHistoryPt,
        aboutHistoryEn,
        aboutMissionPt,
        aboutMissionEn,
        aboutVisionPt,
        aboutVisionEn,
        aboutValuesPt,
        aboutValuesEn,
        aboutObjectivesPt,
        aboutObjectivesEn,
        leadershipTeamPt,
        leadershipTeamEn,
        contactPhone: asString(content.contactPhone).trim().slice(0, 80),
        contactWhatsApp: asString(content.contactWhatsApp).trim().slice(0, 80),
        contactEmail: asString(content.contactEmail).trim().slice(0, 160),
        contactAddressPt,
        contactAddressEn,
        mapLat: asFiniteNumber(content.mapLat),
        mapLng: asFiniteNumber(content.mapLng),
        socialFacebook: asString(content.socialFacebook).trim().slice(0, 300),
        socialInstagram: asString(content.socialInstagram).trim().slice(0, 300),
        socialYoutube: asString(content.socialYoutube).trim().slice(0, 300),
        heroImageUrl: asString(content.heroImageUrl).trim().slice(0, 245000),
        leadershipImageUrl: asString(content.leadershipImageUrl).trim().slice(0, 245000),
        logoImageUrl: asString(content.logoImageUrl).trim().slice(0, 245000),
      };

      const payload = stripUndefined({
        ...resolvedContent,
        updatedAt: serverTimestamp(),
      });
      await runWithFreshAuthRetry(() => setDoc(doc(db, 'site_content', 'main'), payload));
      await Promise.all([
        syncMediaAssetPublishedForUrl(resolvedContent.logoImageUrl, true),
        syncMediaAssetPublishedForUrl(resolvedContent.heroImageUrl, true),
        syncMediaAssetPublishedForUrl(resolvedContent.leadershipImageUrl, true),
      ]);
      setSiteContent({ ...resolvedContent, updatedAt: new Date().toISOString() });
      setHasFirestoreSeed(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'site_content/main');
    }
  };

  const saveMinistry = async (ministry: Ministry) => {
    const id = ministry.id || makeId('ministry');
    const prev = ministries.find((m) => m.id === id);
    try {
      const namePt = ministry.namePt.trim().slice(0, 160);
      const descriptionPt = ministry.descriptionPt.trim().slice(0, 2000);
      const activitiesPt = (ministry.activitiesPt || '').trim().slice(0, 1500);
      const leaderPlaceholderPt = (ministry.leaderPlaceholderPt || '').trim().slice(0, 200);
      const schedulePlaceholderPt = (ministry.schedulePlaceholderPt || '').trim().slice(0, 200);

      const nameEn = resolveEnglishFromPortuguese(namePt, prev?.namePt, prev?.nameEn).slice(0, 160);
      const descriptionEn = resolveEnglishFromPortuguese(
        descriptionPt,
        prev?.descriptionPt,
        prev?.descriptionEn
      ).slice(0, 2000);
      const activitiesEn = resolveEnglishFromPortuguese(
        activitiesPt,
        prev?.activitiesPt,
        prev?.activitiesEn
      ).slice(0, 1500);
      const leaderPlaceholderEn = resolveEnglishFromPortuguese(
        leaderPlaceholderPt,
        prev?.leaderPlaceholderPt,
        prev?.leaderPlaceholderEn
      ).slice(0, 200);
      const schedulePlaceholderEn = resolveEnglishFromPortuguese(
        schedulePlaceholderPt,
        prev?.schedulePlaceholderPt,
        prev?.schedulePlaceholderEn
      ).slice(0, 200);

      const payload = stripUndefined({
        id,
        slug: (ministry.slug.trim() || id).slice(0, 80),
        order:
          Number.isFinite(Number(ministry.order)) && Number(ministry.order) > 0
            ? Number(ministry.order)
            : 1,
        namePt,
        nameEn,
        descriptionPt,
        descriptionEn,
        activitiesPt,
        activitiesEn,
        leaderPlaceholderPt,
        leaderPlaceholderEn,
        schedulePlaceholderPt,
        schedulePlaceholderEn,
        imageUrl: (ministry.imageUrl || '').trim().slice(0, 250000),
        isPublished: Boolean(ministry.isPublished),
        updatedAt: serverTimestamp(),
      });
      await runWithFreshAuthRetry(() => setDoc(doc(db, 'ministries', id), payload));
      if (ministry.isPublished) {
        await syncMediaAssetPublishedForUrl(ministry.imageUrl, true);
      }
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `ministries/${id}`);
    }
  };

  const deleteMinistry = async (id: string) => {
    try {
      await runWithFreshAuthRetry(() => deleteDoc(doc(db, 'ministries', id)));
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `ministries/${id}`);
    }
  };

  const saveSchedule = async (schedule: ChurchSchedule) => {
    const id = schedule.id || makeId('sched');
    const prev = schedules.find((s) => s.id === id);
    try {
      const titlePt = schedule.titlePt.trim().slice(0, 160);
      const dayPt = schedule.dayPt.trim().slice(0, 120);
      const locationPt = (schedule.locationPt || '').trim().slice(0, 200);
      const descriptionPt = (schedule.descriptionPt || '').trim().slice(0, 1500);

      const titleEn = resolveEnglishFromPortuguese(titlePt, prev?.titlePt, prev?.titleEn).slice(
        0,
        160
      );
      const dayEn = resolveEnglishFromPortuguese(dayPt, prev?.dayPt, prev?.dayEn).slice(0, 120);
      const locationEn = resolveEnglishFromPortuguese(
        locationPt,
        prev?.locationPt,
        prev?.locationEn
      ).slice(0, 200);
      const descriptionEn = resolveEnglishFromPortuguese(
        descriptionPt,
        prev?.descriptionPt,
        prev?.descriptionEn
      ).slice(0, 1500);

      const payload = stripUndefined({
        id,
        category: schedule.category,
        titlePt,
        titleEn,
        dayPt,
        dayEn,
        timeLabel: schedule.timeLabel.trim().slice(0, 120),
        locationPt,
        locationEn,
        descriptionPt,
        descriptionEn,
        isFeatured: Boolean(schedule.isFeatured),
        isPublished: Boolean(schedule.isPublished),
        order:
          Number.isFinite(Number(schedule.order)) && Number(schedule.order) > 0
            ? Number(schedule.order)
            : 1,
        updatedAt: serverTimestamp(),
      });
      await runWithFreshAuthRetry(() => setDoc(doc(db, 'church_schedules', id), payload));
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `church_schedules/${id}`);
    }
  };

  const deleteSchedule = async (id: string) => {
    try {
      await runWithFreshAuthRetry(() => deleteDoc(doc(db, 'church_schedules', id)));
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `church_schedules/${id}`);
    }
  };

  const saveAnnouncement = async (announcement: Announcement) => {
    const id = announcement.id || makeId('ann');
    const prev = announcements.find((a) => a.id === id);
    try {
      const titlePt = announcement.titlePt.trim().slice(0, 180);
      const contentPt = announcement.contentPt.trim().slice(0, 2500);
      const titleEn = resolveEnglishFromPortuguese(titlePt, prev?.titlePt, prev?.titleEn).slice(
        0,
        180
      );
      const contentEn = resolveEnglishFromPortuguese(
        contentPt,
        prev?.contentPt,
        prev?.contentEn
      ).slice(0, 2500);
      const payload = stripUndefined({
        id,
        titlePt,
        titleEn,
        contentPt,
        contentEn,
        priority: announcement.priority,
        publishedDate: (announcement.publishedDate || '').trim().slice(0, 60),
        isActive: Boolean(announcement.isActive),
        updatedAt: serverTimestamp(),
      });
      await runWithFreshAuthRetry(() => setDoc(doc(db, 'announcements', id), payload));
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `announcements/${id}`);
    }
  };

  const deleteAnnouncement = async (id: string) => {
    try {
      await runWithFreshAuthRetry(() => deleteDoc(doc(db, 'announcements', id)));
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`);
    }
  };

  const saveSermon = async (sermon: Sermon) => {
    const id = sermon.id || makeId('sermon');
    const prev = sermons.find((s) => s.id === id);
    try {
      const titlePt = sermon.titlePt.trim().slice(0, 200);
      const summaryPt = sermon.summaryPt.trim().slice(0, 3000);
      const titleEn = resolveEnglishFromPortuguese(titlePt, prev?.titlePt, prev?.titleEn).slice(
        0,
        200
      );
      const summaryEn = resolveEnglishFromPortuguese(
        summaryPt,
        prev?.summaryPt,
        prev?.summaryEn
      ).slice(0, 3000);
      const payload = stripUndefined({
        id,
        titlePt,
        titleEn,
        speaker: sermon.speaker.trim().slice(0, 160),
        category: sermon.category,
        mediaType: sermon.mediaType,
        mediaUrl: (sermon.mediaUrl || '').trim().slice(0, 600),
        scriptureRef: (sermon.scriptureRef || '').trim().slice(0, 160),
        summaryPt,
        summaryEn,
        date: (sermon.date || '').trim().slice(0, 60),
        featured: Boolean(sermon.featured),
        isPublished: Boolean(sermon.isPublished),
        updatedAt: serverTimestamp(),
      });
      await runWithFreshAuthRetry(() => setDoc(doc(db, 'sermons', id), payload));
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `sermons/${id}`);
    }
  };

  const deleteSermon = async (id: string) => {
    try {
      await runWithFreshAuthRetry(() => deleteDoc(doc(db, 'sermons', id)));
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `sermons/${id}`);
    }
  };

  const saveEvent = async (eventItem: ChurchEvent) => {
    const id = eventItem.id || makeId('event');
    const prev = events.find((ev) => ev.id === id);
    try {
      const titlePt = eventItem.titlePt.trim().slice(0, 200);
      const descriptionPt = eventItem.descriptionPt.trim().slice(0, 3000);
      const locationPt = eventItem.locationPt.trim().slice(0, 240);
      const titleEn = resolveEnglishFromPortuguese(titlePt, prev?.titlePt, prev?.titleEn).slice(
        0,
        200
      );
      const descriptionEn = resolveEnglishFromPortuguese(
        descriptionPt,
        prev?.descriptionPt,
        prev?.descriptionEn
      ).slice(0, 3000);
      const locationEn = resolveEnglishFromPortuguese(
        locationPt,
        prev?.locationPt,
        prev?.locationEn
      ).slice(0, 240);
      const payload = stripUndefined({
        id,
        titlePt,
        titleEn,
        descriptionPt,
        descriptionEn,
        dateLabel: eventItem.dateLabel.trim().slice(0, 120),
        timeLabel: (eventItem.timeLabel || '').trim().slice(0, 120),
        locationPt,
        locationEn,
        imageUrl: (eventItem.imageUrl || '').trim().slice(0, 250000),
        isFeatured: Boolean(eventItem.isFeatured),
        isPublished: Boolean(eventItem.isPublished),
        updatedAt: serverTimestamp(),
      });
      await runWithFreshAuthRetry(() => setDoc(doc(db, 'events', id), payload));
      if (eventItem.isPublished) {
        await syncMediaAssetPublishedForUrl(eventItem.imageUrl, true);
      }
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `events/${id}`);
    }
  };

  const deleteEvent = async (id: string) => {
    try {
      await runWithFreshAuthRetry(() => deleteDoc(doc(db, 'events', id)));
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `events/${id}`);
    }
  };

  const saveBook = async (book: Omit<DigitalBook, 'id'> & { id?: string }) => {
    const isNew = !book.id;
    const id = book.id || makeId('book');
    const prev = isNew ? undefined : books.find((b) => b.id === id);
    try {
      const normalizedSize =
        typeof book.fileSizeBytes === 'number' &&
        Number.isFinite(book.fileSizeBytes) &&
        book.fileSizeBytes >= 0
          ? Math.round(book.fileSizeBytes)
          : 0;

      const normalizedPdfUrl = book.pdfUrl
        .trim()
        .replace(/^https?:\/\//i, (match) => match.toLowerCase())
        .slice(0, 2000);

      const titlePt = book.titlePt.trim().slice(0, 200);
      const descriptionPt = book.descriptionPt.trim().slice(0, 3000);
      const titleEn = resolveEnglishFromPortuguese(titlePt, prev?.titlePt, prev?.titleEn).slice(
        0,
        200
      );
      const descriptionEn = resolveEnglishFromPortuguese(
        descriptionPt,
        prev?.descriptionPt,
        prev?.descriptionEn
      ).slice(0, 3000);

      const baseFields = {
        id,
        titlePt,
        titleEn,
        author: book.author.trim().slice(0, 160),
        category: book.category,
        descriptionPt,
        descriptionEn,
        coverImageUrl: (book.coverImageUrl || '').trim().slice(0, 250000),
        coverStoragePath: (book.coverStoragePath || '').trim().slice(0, 400),
        pdfUrl: normalizedPdfUrl,
        pdfStoragePath: (book.pdfStoragePath || '').trim().slice(0, 400),
        fileName: (book.fileName || '').trim().slice(0, 240),
        fileSizeBytes: normalizedSize,
        publishedYear: (book.publishedYear || '').trim().slice(0, 20),
        isFeatured: Boolean(book.isFeatured),
        isPublished: Boolean(book.isPublished),
      };

      const bookRef = doc(db, 'books', id);
      await runWithFreshAuthRetry(async () => {
        if (isNew) {
          await setDoc(
            bookRef,
            stripUndefined({
              ...baseFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
          return;
        }
        const existingSnap = await getDoc(bookRef).catch(() => null);
        if (!existingSnap?.exists()) {
          await setDoc(
            bookRef,
            stripUndefined({
              ...baseFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        } else if (!existingSnap.data()?.createdAt) {
          await updateDoc(
            bookRef,
            stripUndefined({
              ...baseFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        } else {
          await updateDoc(
            bookRef,
            stripUndefined({
              ...baseFields,
              updatedAt: serverTimestamp(),
            })
          );
        }
      });

      const bookFileId = extractFirestoreBookFileId(normalizedPdfUrl, baseFields.pdfStoragePath);
      if (bookFileId) {
        await syncFirestoreBookFilePublished(bookFileId, Boolean(book.isPublished));
      }
      if (book.isPublished) {
        await syncMediaAssetPublishedForUrl(baseFields.coverImageUrl, true);
      }
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `books/${id}`);
    }
  };

  const toggleBookPublished = async (id: string, isPublished: boolean) => {
    try {
      await runWithFreshAuthRetry(() =>
        updateDoc(doc(db, 'books', id), {
          isPublished: Boolean(isPublished),
          updatedAt: serverTimestamp(),
        })
      );
      const targetBook = books.find((b) => b.id === id);
      const bookFileId = extractFirestoreBookFileId(
        targetBook?.pdfUrl,
        targetBook?.pdfStoragePath
      );
      if (bookFileId) {
        await syncFirestoreBookFilePublished(bookFileId, Boolean(isPublished));
      }
      if (isPublished && targetBook?.coverImageUrl) {
        await syncMediaAssetPublishedForUrl(targetBook.coverImageUrl, true);
      }
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `books/${id}`);
    }
  };

  const deleteBook = async (book: DigitalBook) => {
    try {
      await runWithFreshAuthRetry(() => deleteDoc(doc(db, 'books', book.id)));
      const bookFileId = extractFirestoreBookFileId(book.pdfUrl, book.pdfStoragePath);
      await Promise.all([
        bookFileId ? deleteFirestoreBookFile(bookFileId) : deleteStorageFile(book.pdfStoragePath),
        deleteStorageFile(book.coverStoragePath),
      ]);
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `books/${book.id}`);
    }
  };

  const uploadMediaAsset = async (options: {
    file: File;
    section: MediaAssetSection;
    titlePt?: string;
    descriptionPt?: string;
    status?: MediaAssetStatus;
    isPublished?: boolean;
    existingAssetId?: string;
    onProgress?: (percent: number) => void;
  }): Promise<MediaAsset> => {
    try {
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
      handleFirestoreError(error, OperationType.WRITE, 'media_assets');
      throw error;
    }
  };

  const updateMediaAssetMeta = async (
    assetId: string,
    updates: {
      titlePt: string;
      descriptionPt?: string;
      section: MediaAssetSection;
      status?: MediaAssetStatus;
      isPublished?: boolean;
    }
  ) => {
    const prev = mediaAssets.find((m) => m.id === assetId);
    try {
      const titlePt = (updates.titlePt.trim() || prev?.titlePt || 'Imagem do Ministério').slice(0, 200);
      const descriptionPt = (updates.descriptionPt || '').trim().slice(0, 2000);
      const titleEn = resolveEnglishFromPortuguese(titlePt, prev?.titlePt, prev?.titleEn).slice(0, 200);
      const descriptionEn = descriptionPt
        ? resolveEnglishFromPortuguese(descriptionPt, prev?.descriptionPt, prev?.descriptionEn).slice(
            0,
            2000
          )
        : '';
      const nextStatus: MediaAssetStatus =
        updates.status ??
        (updates.isPublished !== undefined
          ? updates.isPublished
            ? 'published'
            : 'draft'
          : prev?.status || 'draft');
      const nextPublished = nextStatus === 'published';

      const payload: Record<string, unknown> = {
        titlePt,
        titleEn,
        descriptionPt,
        descriptionEn,
        section: updates.section,
        status: nextStatus,
        isPublished: nextPublished,
        updatedAt: serverTimestamp(),
      };
      if (nextPublished && (!prev?.isPublished || !prev?.publishedAt)) {
        payload.publishedAt = serverTimestamp();
      }

      await runWithFreshAuthRetry(() => updateDoc(doc(db, 'media_assets', assetId), payload));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `media_assets/${assetId}`);
    }
  };

  const setMediaAssetStatus = async (assetId: string, status: MediaAssetStatus) => {
    try {
      const isPublished = status === 'published';
      const payload: Record<string, unknown> = {
        status,
        isPublished,
        updatedAt: serverTimestamp(),
      };
      if (isPublished) {
        payload.publishedAt = serverTimestamp();
      }
      await runWithFreshAuthRetry(() => updateDoc(doc(db, 'media_assets', assetId), payload));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `media_assets/${assetId}`);
    }
  };

  const toggleMediaAssetPublished = async (assetId: string, isPublished: boolean) => {
    await setMediaAssetStatus(assetId, isPublished ? 'published' : 'draft');
  };

  const deleteMediaAsset = async (asset: MediaAsset) => {
    try {
      invalidateMediaAssetCache(asset.id);
      if (asset.chunkCount > 0 || extractFirestoreMediaAssetId(asset.url, asset.storagePath)) {
        await runWithFreshAuthRetry(() => deleteFirestoreMediaAsset(asset.id));
      } else {
        await runWithFreshAuthRetry(() => deleteDoc(doc(db, 'media_assets', asset.id)));
      }
      if (asset.storagePath && !asset.storagePath.startsWith('media_assets/')) {
        await deleteStorageFile(asset.storagePath);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `media_assets/${asset.id}`);
    }
  };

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
    adminNotes?: string
  ) => {
    try {
      const updates: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (adminNotes !== undefined) {
        updates.adminNotes = adminNotes.slice(0, 1000);
      }
      await runWithFreshAuthRetry(() => updateDoc(doc(db, 'prayer_requests', id), updates));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `prayer_requests/${id}`);
    }
  };

  const replyToPrayerRequest = async (
    id: string,
    adminResponse: string,
    status?: PrayerRequestStatus
  ) => {
    const cleanResponse = adminResponse.trim().slice(0, 2000);
    if (!cleanResponse) return;
    try {
      const activeUser = await ensureFreshAdminToken(false);
      const actorEmail = (
        activeUser?.email ||
        currentUser?.email ||
        BOOTSTRAP_ADMIN_EMAIL
      ).slice(0, 180);
      const updates: Record<string, unknown> = {
        adminResponse: cleanResponse,
        respondedAt: serverTimestamp(),
        respondedByEmail: actorEmail,
        updatedAt: serverTimestamp(),
      };
      if (status !== undefined) {
        updates.status = status;
      }
      await runWithFreshAuthRetry(() => updateDoc(doc(db, 'prayer_requests', id), updates));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `prayer_requests/${id}`);
    }
  };

  const deletePrayerRequest = async (id: string) => {
    try {
      await runWithFreshAuthRetry(() => deleteDoc(doc(db, 'prayer_requests', id)));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `prayer_requests/${id}`);
    }
  };

  const submitTestimony = async (payload: {
    authorName: string;
    location?: string;
    titlePt: string;
    storyPt: string;
  }) => {
    const id = makeId('testimony');
    try {
      const activeUser = auth.currentUser;
      const docData = stripUndefined({
        id,
        authorName: payload.authorName.trim().slice(0, 160),
        location: payload.location?.trim() ? payload.location.trim().slice(0, 160) : undefined,
        titlePt: payload.titlePt.trim().slice(0, 200),
        storyPt: payload.storyPt.trim().slice(0, 3500),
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
    const prev = allTestimonies.find((item) => item.id === id);
    try {
      const titlePt =
        updates.titlePt !== undefined ? updates.titlePt.trim().slice(0, 200) : undefined;
      const storyPt =
        updates.storyPt !== undefined ? updates.storyPt.trim().slice(0, 3500) : undefined;
      const titleEn =
        titlePt !== undefined
          ? resolveEnglishFromPortuguese(titlePt, prev?.titlePt, prev?.titleEn).slice(0, 200)
          : updates.titleEn !== undefined
            ? updates.titleEn.trim().slice(0, 200)
            : undefined;
      const storyEn =
        storyPt !== undefined
          ? resolveEnglishFromPortuguese(storyPt, prev?.storyPt, prev?.storyEn).slice(0, 3500)
          : updates.storyEn !== undefined
            ? updates.storyEn.trim().slice(0, 3500)
            : undefined;

      const cleanUpdates = stripUndefined({
        status: updates.status,
        titlePt,
        titleEn,
        storyPt,
        storyEn,
        authorName:
          updates.authorName !== undefined ? updates.authorName.trim().slice(0, 160) : undefined,
        location: updates.location !== undefined ? updates.location.trim().slice(0, 160) : undefined,
        updatedAt: serverTimestamp(),
      });
      await runWithFreshAuthRetry(() => updateDoc(doc(db, 'testimonies', id), cleanUpdates));
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `testimonies/${id}`);
    }
  };

  const deleteTestimony = async (id: string) => {
    try {
      await runWithFreshAuthRetry(() => deleteDoc(doc(db, 'testimonies', id)));
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `testimonies/${id}`);
    }
  };

  const addAdminUser = async (payload: {
    uid: string;
    email: string;
    displayName?: string;
    role: AdminRole;
    status?: AdminStatus;
    permissions?: AdminSectionPermission[];
    financeAccess?: boolean;
  }) => {
    const cleanUid = payload.uid.trim();
    const cleanEmail = payload.email.trim().toLowerCase().slice(0, 180);
    let isUpdateOp = false;
    try {
      const adminRef = doc(db, 'admins', cleanUid);
      const isOwnerTarget =
        cleanEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() ||
        (Boolean(currentUser?.email) &&
          currentUser?.uid === cleanUid &&
          currentUser?.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase());

      const effectiveRole: AdminRole = isOwnerTarget ? 'super_admin' : payload.role;
      const nextStatus: AdminStatus = isOwnerTarget
        ? 'active'
        : payload.status === 'inactive'
          ? 'inactive'
          : 'active';
      const nextPermissions: AdminSectionPermission[] =
        effectiveRole === 'super_admin' || effectiveRole === 'admin'
          ? [...ALL_ADMIN_SECTION_PERMISSIONS]
          : effectiveRole === 'treasurer'
            ? ['finance']
            : sanitizePermissions(payload.permissions);
      const grantedFinance =
        effectiveRole === 'super_admin' ||
        effectiveRole === 'treasurer' ||
        (effectiveRole === 'editor' && nextPermissions.includes('finance')) ||
        Boolean(payload.financeAccess);

      await runWithFreshAuthRetry(async () => {
        const existingSnap = await getDoc(adminRef).catch(() => null);
        isUpdateOp = Boolean(existingSnap?.exists());
        const existingCreatedAt = existingSnap?.exists()
          ? existingSnap.data()?.createdAt
          : undefined;
        const hasValidCreatedAt = isFirestoreTimestampValue(existingCreatedAt);

        if (isUpdateOp && hasValidCreatedAt) {
          await updateDoc(
            adminRef,
            stripUndefined({
              email: cleanEmail,
              displayName: payload.displayName?.trim()
                ? payload.displayName.trim().slice(0, 160)
                : undefined,
              role: effectiveRole,
              status: nextStatus,
              permissions: nextPermissions,
              financeAccess: grantedFinance,
              updatedAt: serverTimestamp(),
            })
          );
        } else {
          await setDoc(
            adminRef,
            stripUndefined({
              uid: cleanUid,
              email: cleanEmail,
              displayName: payload.displayName?.trim()
                ? payload.displayName.trim().slice(0, 160)
                : undefined,
              role: effectiveRole,
              status: nextStatus,
              permissions: nextPermissions,
              financeAccess: grantedFinance,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        }
      });
    } catch (error) {
      handleFirestoreError(
        error,
        isUpdateOp ? OperationType.UPDATE : OperationType.CREATE,
        `admins/${cleanUid}`
      );
    }
  };

  const createAdminAccountWithPassword: ChurchContextValue['createAdminAccountWithPassword'] = async (
    payload
  ) => {
    const created = await createEmailPasswordAdminAuthAccount({
      email: payload.email,
      password: payload.password,
      displayName: payload.displayName,
    });
    await addAdminUser({
      uid: created.uid,
      email: created.email,
      displayName: created.displayName || payload.displayName,
      role: payload.role,
      status: payload.status || 'active',
      permissions: payload.permissions,
      financeAccess: payload.financeAccess,
    });
  };

  const updateAdminPermissions = async (
    uid: string,
    updates: {
      role: AdminRole;
      status?: AdminStatus;
      permissions?: AdminSectionPermission[];
      financeAccess: boolean;
    }
  ) => {
    try {
      const target = adminUsers.find((a) => a.uid === uid);
      if (!target) return;
      const isOwnerTarget = target.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
      const effectiveRole: AdminRole = isOwnerTarget ? 'super_admin' : updates.role;
      const effectiveStatus: AdminStatus = isOwnerTarget
        ? 'active'
        : updates.status || target.status || 'active';
      const nextPermissions: AdminSectionPermission[] =
        effectiveRole === 'super_admin' || effectiveRole === 'admin'
          ? [...ALL_ADMIN_SECTION_PERMISSIONS]
          : effectiveRole === 'treasurer'
            ? ['finance']
            : sanitizePermissions(updates.permissions ?? target.permissions);
      const grantedFinance =
        effectiveRole === 'super_admin' ||
        effectiveRole === 'treasurer' ||
        (effectiveRole === 'editor' && nextPermissions.includes('finance')) ||
        Boolean(updates.financeAccess);
      await runWithFreshAuthRetry(() =>
        updateDoc(doc(db, 'admins', uid), {
          role: effectiveRole,
          status: effectiveStatus,
          permissions: nextPermissions,
          financeAccess: grantedFinance,
          updatedAt: serverTimestamp(),
        })
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `admins/${uid}`);
    }
  };

  const removeAdminUser = async (uid: string) => {
    try {
      const target = adminUsers.find((a) => a.uid === uid);
      if (target && target.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
        return;
      }
      await runWithFreshAuthRetry(() => deleteDoc(doc(db, 'admins', uid)));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
    }
  };

  const saveMemberProfile: ChurchContextValue['saveMemberProfile'] = async (member) => {
    const cleanUid = (member.uid || '').trim() || makeId('member');
    try {
      const memberRef = doc(db, 'members', cleanUid);
      await runWithFreshAuthRetry(async () => {
        const existingSnap = await getDoc(memberRef).catch(() => null);
        const existingCreatedAt = existingSnap?.exists()
          ? existingSnap.data()?.createdAt
          : undefined;
        await setDoc(
          memberRef,
          stripUndefined({
            uid: cleanUid,
            email: member.email?.trim() ? member.email.trim().toLowerCase().slice(0, 180) : undefined,
            fullName: member.fullName.trim().slice(0, 160),
            phone: member.phone?.trim() ? member.phone.trim().slice(0, 60) : undefined,
            city: member.city?.trim() ? member.city.trim().slice(0, 120) : undefined,
            status: member.status === 'inactive' ? 'inactive' : 'active',
            pastoralNotes: member.pastoralNotes?.trim()
              ? member.pastoralNotes.trim().slice(0, 2000)
              : undefined,
            createdAt: existingCreatedAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `members/${cleanUid}`);
    }
  };

  const deleteMemberProfile = async (uid: string) => {
    try {
      await runWithFreshAuthRetry(() => deleteDoc(doc(db, 'members', uid)));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `members/${uid}`);
    }
  };

  const syncOwnMemberProfile = useCallback(async (user: User) => {
    if (!user?.uid) return;
    try {
      const cleanName = (
        user.displayName?.trim() ||
        user.email?.split('@')[0] ||
        'Membro da Congregação'
      ).slice(0, 160);
      const cleanEmail = user.email?.trim() ? user.email.trim().toLowerCase().slice(0, 180) : undefined;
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
        if ((cleanEmail && data.email !== cleanEmail) || (!data.fullName && cleanName)) {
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
  }, []);

  const syncPublicFinanceSummary = async (
    nextTransactions: FinanceTransaction[],
    nextSettings?: FinanceTransparencySettings
  ) => {
    const activeSettings: FinanceTransparencySettings = nextSettings ?? {
      isPublished: publicFinanceSummary?.isPublished ?? DEFAULT_TRANSPARENCY_SETTINGS.isPublished,
      showIncome: publicFinanceSummary?.showIncome ?? DEFAULT_TRANSPARENCY_SETTINGS.showIncome,
      showExpenses: publicFinanceSummary?.showExpenses ?? DEFAULT_TRANSPARENCY_SETTINGS.showExpenses,
      showBalance: publicFinanceSummary?.showBalance ?? DEFAULT_TRANSPARENCY_SETTINGS.showBalance,
      showTithesOfferings:
        publicFinanceSummary?.showTithesOfferings ??
        DEFAULT_TRANSPARENCY_SETTINGS.showTithesOfferings,
      showMonthlyCharts:
        publicFinanceSummary?.showMonthlyCharts ?? DEFAULT_TRANSPARENCY_SETTINGS.showMonthlyCharts,
      transparencyNotePt: publicFinanceSummary?.transparencyNotePt ?? '',
      transparencyNoteEn: publicFinanceSummary?.transparencyNoteEn ?? '',
    };

    const actorEmail = currentUser?.email || BOOTSTRAP_ADMIN_EMAIL;
    const summaryPayload = buildPublicFinanceSummaryPayload(
      nextTransactions,
      activeSettings,
      actorEmail,
      publicFinanceSummary || undefined
    );

    await runWithFreshAuthRetry(() =>
      setDoc(
        doc(db, 'finance_public', 'summary'),
        stripUndefined({
          ...summaryPayload,
          updatedAt: serverTimestamp(),
        })
      )
    );
  };

  const createFinanceTransaction: ChurchContextValue['createFinanceTransaction'] = async (
    payload
  ) => {
    const txId = makeId('fin');
    const logId = makeId('flog');
    try {
      const activeUser = await ensureFreshAdminToken(false);
      const actorUid = activeUser?.uid || currentUser?.uid || '';
      const actorEmail = activeUser?.email || currentUser?.email || BOOTSTRAP_ADMIN_EMAIL;
      const actorName = activeUser?.displayName?.trim() || currentUser?.displayName?.trim();
      const amountMzn = roundMzn(payload.amountMzn);
      if (amountMzn <= 0) {
        throw new Error('finance/invalid-amount');
      }
      const referenceCode = generateReferenceCode(
        payload.type,
        financeTransactions,
        payload.transactionDate
      );

      const txDocData = stripUndefined({
        id: txId,
        referenceCode,
        type: payload.type,
        transactionDate: payload.transactionDate,
        category: payload.category,
        amountMzn,
        paymentMethod: payload.paymentMethod,
        description: payload.description.trim().slice(0, 500),
        reason: payload.reason?.trim() ? payload.reason.trim().slice(0, 1000) : undefined,
        contributorName:
          payload.type === 'income' && payload.contributorName?.trim()
            ? payload.contributorName.trim().slice(0, 160)
            : undefined,
        recipientSupplier:
          payload.type === 'expense' && payload.recipientSupplier?.trim()
            ? payload.recipientSupplier.trim().slice(0, 160)
            : undefined,
        receiptNumber: payload.receiptNumber?.trim()
          ? payload.receiptNumber.trim().slice(0, 100)
          : undefined,
        attachmentUrl: payload.attachmentUrl?.trim()
          ? payload.attachmentUrl.trim().slice(0, 2000)
          : undefined,
        attachmentStoragePath: payload.attachmentStoragePath?.trim()
          ? payload.attachmentStoragePath.trim().slice(0, 400)
          : undefined,
        attachmentFileName: payload.attachmentFileName?.trim()
          ? payload.attachmentFileName.trim().slice(0, 240)
          : undefined,
        attachmentContentType: payload.attachmentContentType?.trim()
          ? payload.attachmentContentType.trim().slice(0, 80)
          : undefined,
        status: 'confirmed',
        createdByUid: actorUid,
        createdByEmail: actorEmail.slice(0, 180),
        createdByName: actorName ? actorName.slice(0, 160) : undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const auditSummary = `Registo inicial (${getFinanceCategoryLabel(payload.category, 'pt')}) · ${formatMzn(amountMzn, 'pt')}`;
      const logDocData = {
        id: logId,
        transactionId: txId,
        referenceCode,
        action: 'created',
        actorUid,
        actorEmail: actorEmail.slice(0, 180),
        summary: auditSummary.slice(0, 1000),
        snapshotAmountMzn: amountMzn,
        snapshotStatus: 'confirmed',
        createdAt: serverTimestamp(),
      };

      await runWithFreshAuthRetry(async () => {
        const batch = writeBatch(db);
        batch.set(doc(db, 'finance_transactions', txId), txDocData);
        batch.set(doc(db, 'finance_transactions', txId, 'audit_logs', logId), logDocData);
        await batch.commit();
      });

      const createdRecord: FinanceTransaction = {
        ...(txDocData as unknown as FinanceTransaction),
        id: txId,
        referenceCode,
        amountMzn,
        status: 'confirmed',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const nextList = [createdRecord, ...financeTransactions.filter((t) => t.id !== txId)];
      await syncPublicFinanceSummary(nextList).catch(() => undefined);
      return createdRecord;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `finance_transactions/${txId}`);
      throw error;
    }
  };

  const updateFinanceTransaction: ChurchContextValue['updateFinanceTransaction'] = async (
    txId,
    updates
  ) => {
    const existingTx = financeTransactions.find((t) => t.id === txId);
    if (!existingTx || existingTx.status !== 'confirmed') {
      throw new Error('finance/cannot-edit-reversed');
    }
    const logId = makeId('flog');
    try {
      const activeUser = await ensureFreshAdminToken(false);
      const actorUid = activeUser?.uid || currentUser?.uid || '';
      const actorEmail = activeUser?.email || currentUser?.email || BOOTSTRAP_ADMIN_EMAIL;
      const amountMzn = roundMzn(updates.amountMzn);
      if (amountMzn <= 0) {
        throw new Error('finance/invalid-amount');
      }

      const nextPayload = stripUndefined({
        id: existingTx.id,
        referenceCode: existingTx.referenceCode,
        type: existingTx.type,
        transactionDate: updates.transactionDate,
        category: updates.category,
        amountMzn,
        paymentMethod: updates.paymentMethod,
        description: updates.description.trim().slice(0, 500),
        reason: updates.reason?.trim() ? updates.reason.trim().slice(0, 1000) : '',
        contributorName:
          existingTx.type === 'income' ? (updates.contributorName?.trim() || '').slice(0, 160) : '',
        recipientSupplier:
          existingTx.type === 'expense'
            ? (updates.recipientSupplier?.trim() || '').slice(0, 160)
            : '',
        receiptNumber: (updates.receiptNumber?.trim() || '').slice(0, 100),
        attachmentUrl: (updates.attachmentUrl?.trim() || '').slice(0, 2000),
        attachmentStoragePath: (updates.attachmentStoragePath?.trim() || '').slice(0, 400),
        attachmentFileName: (updates.attachmentFileName?.trim() || '').slice(0, 240),
        attachmentContentType: (updates.attachmentContentType?.trim() || '').slice(0, 80),
        status: 'confirmed',
        updatedByUid: actorUid,
        updatedByEmail: actorEmail.slice(0, 180),
        updatedAt: serverTimestamp(),
      });

      const changes: string[] = [];
      if (existingTx.amountMzn !== amountMzn) {
        changes.push(`Valor: ${formatMzn(existingTx.amountMzn, 'pt')} -> ${formatMzn(amountMzn, 'pt')}`);
      }
      if (existingTx.category !== updates.category) {
        changes.push(
          `Categoria: ${getFinanceCategoryLabel(existingTx.category, 'pt')} -> ${getFinanceCategoryLabel(updates.category, 'pt')}`
        );
      }
      if (existingTx.transactionDate !== updates.transactionDate) {
        changes.push(`Data: ${existingTx.transactionDate} -> ${updates.transactionDate}`);
      }
      if (existingTx.description !== updates.description.trim()) {
        changes.push('Descrição actualizada');
      }
      const auditSummary =
        changes.length > 0 ? `Edição: ${changes.join(' | ')}` : 'Registo actualizado';

      const logDocData = {
        id: logId,
        transactionId: txId,
        referenceCode: existingTx.referenceCode,
        action: 'updated',
        actorUid,
        actorEmail: actorEmail.slice(0, 180),
        summary: auditSummary.slice(0, 1000),
        snapshotAmountMzn: amountMzn,
        snapshotStatus: 'confirmed',
        createdAt: serverTimestamp(),
      };

      await runWithFreshAuthRetry(async () => {
        const batch = writeBatch(db);
        batch.update(doc(db, 'finance_transactions', txId), nextPayload);
        batch.set(doc(db, 'finance_transactions', txId, 'audit_logs', logId), logDocData);
        await batch.commit();
      });

      const updatedList = financeTransactions.map((t) =>
        t.id === txId
          ? {
              ...t,
              ...updates,
              amountMzn,
              updatedByUid: actorUid,
              updatedByEmail: actorEmail,
              updatedAt: new Date().toISOString(),
            }
          : t
      );
      await syncPublicFinanceSummary(updatedList).catch(() => undefined);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `finance_transactions/${txId}`);
    }
  };

  const reverseFinanceTransaction: ChurchContextValue['reverseFinanceTransaction'] = async (
    txId,
    reason
  ) => {
    const existingTx = financeTransactions.find((t) => t.id === txId);
    if (!existingTx || existingTx.status === 'reversed') return;
    const cleanReason = reason.trim().slice(0, 500);
    if (cleanReason.length < 3) {
      throw new Error('finance/reversal-reason-required');
    }
    const logId = makeId('flog');
    try {
      const activeUser = await ensureFreshAdminToken(false);
      const actorUid = activeUser?.uid || currentUser?.uid || '';
      const actorEmail = activeUser?.email || currentUser?.email || BOOTSTRAP_ADMIN_EMAIL;

      const reversalUpdates = {
        status: 'reversed',
        reversalReason: cleanReason,
        reversedByUid: actorUid,
        reversedByEmail: actorEmail.slice(0, 180),
        reversedAt: serverTimestamp(),
        updatedByUid: actorUid,
        updatedByEmail: actorEmail.slice(0, 180),
        updatedAt: serverTimestamp(),
      };

      const logDocData = {
        id: logId,
        transactionId: txId,
        referenceCode: existingTx.referenceCode,
        action: 'reversed',
        actorUid,
        actorEmail: actorEmail.slice(0, 180),
        summary: `Transacção anulada/estornada (${formatMzn(existingTx.amountMzn, 'pt')}). Motivo: ${cleanReason}`.slice(
          0,
          1000
        ),
        snapshotAmountMzn: existingTx.amountMzn,
        snapshotStatus: 'reversed',
        createdAt: serverTimestamp(),
      };

      await runWithFreshAuthRetry(async () => {
        const batch = writeBatch(db);
        batch.update(doc(db, 'finance_transactions', txId), reversalUpdates);
        batch.set(doc(db, 'finance_transactions', txId, 'audit_logs', logId), logDocData);
        await batch.commit();
      });

      const updatedList = financeTransactions.map((t) =>
        t.id === txId
          ? {
              ...t,
              status: 'reversed' as const,
              reversalReason: cleanReason,
              reversedByUid: actorUid,
              reversedByEmail: actorEmail,
              reversedAt: new Date().toISOString(),
            }
          : t
      );
      await syncPublicFinanceSummary(updatedList).catch(() => undefined);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `finance_transactions/${txId}`);
    }
  };

  const fetchTransactionAuditLogs = async (txId: string): Promise<FinanceAuditLog[]> => {
    try {
      const snap = await runWithFreshAuthRetry(() =>
        getDocs(query(collection(db, 'finance_transactions', txId, 'audit_logs'), limit(50)))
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
      });
      return [];
    }
  };

  const saveFinanceTransparencySettings = async (settings: FinanceTransparencySettings) => {
    try {
      await syncPublicFinanceSummary(financeTransactions, settings);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'finance_public/summary');
    }
  };

  // Explicit admin action to initialize missing institutional base docs safely without overwriting existing records
  const initializeMinistryDefaults = async () => {
    let stagePath = 'initialize_defaults/site_content/main';
    try {
      await ensureFreshAdminToken(true);

      const siteRef = doc(db, 'site_content', 'main');
      const siteSnap = await runWithFreshAuthRetry(() => getDoc(siteRef));
      if (!siteSnap.exists()) {
        await runWithFreshAuthRetry(() =>
          setDoc(
            siteRef,
            stripUndefined({
              ...DEFAULT_SITE_CONTENT,
              updatedAt: serverTimestamp(),
            })
          )
        );
      }

      const seedMissingCollectionDocs = async <T extends { id: string }>(
        collectionName: string,
        items: T[]
      ) => {
        stagePath = `initialize_defaults/${collectionName}`;
        const missingItems: T[] = [];
        for (const item of items) {
          const snap = await runWithFreshAuthRetry(() =>
            getDoc(doc(db, collectionName, item.id))
          ).catch(() => null);
          if (!snap?.exists()) {
            missingItems.push(item);
          }
        }

        // Keep <= 2 docs per batch so cumulative Firestore rule evaluations stay well below limits
        for (let i = 0; i < missingItems.length; i += 2) {
          const chunk = missingItems.slice(i, i + 2);
          await runWithFreshAuthRetry(async () => {
            const batch = writeBatch(db);
            for (const entry of chunk) {
              batch.set(
                doc(db, collectionName, entry.id),
                stripUndefined({
                  ...entry,
                  updatedAt: serverTimestamp(),
                })
              );
            }
            await batch.commit();
          });
        }
      };

      await seedMissingCollectionDocs('ministries', DEFAULT_MINISTRIES);
      await seedMissingCollectionDocs('church_schedules', DEFAULT_SCHEDULES);
      await seedMissingCollectionDocs('announcements', DEFAULT_ANNOUNCEMENTS);
      await seedMissingCollectionDocs('sermons', DEFAULT_SERMONS);
      await seedMissingCollectionDocs('events', DEFAULT_EVENTS);

      setHasFirestoreSeed(true);
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, stagePath);
    }
  };

  const value = useMemo<ChurchContextValue>(
    () => ({
      siteContent,
      ministries,
      schedules,
      announcements,
      sermons,
      events,
      approvedTestimonies,
      allTestimonies,
      myTestimonies,
      prayerRequests,
      myPrayerRequests,
      adminUsers,
      members,
      books,
      mediaAssets,
      financeTransactions,
      publicFinanceSummary,
      loadingPublic,
      hasFirestoreSeed,
      authReady,
      currentUser,
      isAdmin,
      isSuperAdmin,
      isAccountDisabled,
      hasFinanceAccess,
      adminRole,
      adminStatus,
      adminPermissions,
      hasSectionAccess,
      isBootstrapAdmin,
      recheckAdminSession,
      refreshPublicData,
      refreshAdminData,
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
      addAdminUser,
      createAdminAccountWithPassword,
      updateAdminPermissions,
      removeAdminUser,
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
      ministries,
      schedules,
      announcements,
      sermons,
      events,
      approvedTestimonies,
      allTestimonies,
      myTestimonies,
      prayerRequests,
      myPrayerRequests,
      adminUsers,
      members,
      books,
      mediaAssets,
      financeTransactions,
      publicFinanceSummary,
      loadingPublic,
      hasFirestoreSeed,
      authReady,
      currentUser,
      isAdmin,
      isSuperAdmin,
      isAccountDisabled,
      hasFinanceAccess,
      adminRole,
      adminStatus,
      adminPermissions,
      hasSectionAccess,
      isBootstrapAdmin,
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
