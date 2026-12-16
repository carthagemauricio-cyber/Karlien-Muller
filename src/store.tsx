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
  AdminUserRecord,
  Announcement,
  ChurchEvent,
  ChurchSchedule,
  DigitalBook,
  MediaAsset,
  MediaAssetSection,
  MediaAssetStatus,
  Ministry,
  PrayerRequest,
  PrayerRequestStatus,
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
  prayerRequests: PrayerRequest[];
  adminUsers: AdminUserRecord[];
  books: DigitalBook[];
  mediaAssets: MediaAsset[];
  loadingPublic: boolean;
  hasFirestoreSeed: boolean;
  authReady: boolean;
  currentUser: User | null;
  isAdmin: boolean;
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
    role: 'admin' | 'super_admin';
  }) => Promise<void>;
  removeAdminUser: (uid: string) => Promise<void>;
  initializeMinistryDefaults: () => Promise<void>;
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

export const ChurchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [siteContent, setSiteContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [ministries, setMinistries] = useState<Ministry[]>(DEFAULT_MINISTRIES);
  const [schedules, setSchedules] = useState<ChurchSchedule[]>(DEFAULT_SCHEDULES);
  const [announcements, setAnnouncements] = useState<Announcement[]>(DEFAULT_ANNOUNCEMENTS);
  const [sermons, setSermons] = useState<Sermon[]>(DEFAULT_SERMONS);
  const [events, setEvents] = useState<ChurchEvent[]>(DEFAULT_EVENTS);
  const [approvedTestimonies, setApprovedTestimonies] = useState<Testimony[]>([]);

  const [allTestimonies, setAllTestimonies] = useState<Testimony[]>([]);
  const [prayerRequests, setPrayerRequests] = useState<PrayerRequest[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [books, setBooks] = useState<DigitalBook[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);

  const [loadingPublic, setLoadingPublic] = useState(true);
  const [hasFirestoreSeed, setHasFirestoreSeed] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isListedAdmin, setIsListedAdmin] = useState(false);

  const isBootstrapAdmin = Boolean(
    currentUser &&
      currentUser.emailVerified &&
      currentUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
  );

  const isAdmin = Boolean(isBootstrapAdmin || isListedAdmin);

  const authCheckSeqRef = React.useRef(0);

  const evaluateUserAdminState = useCallback(async (user: User | null, forceRefresh = false) => {
    const seq = ++authCheckSeqRef.current;

    if (!user) {
      if (authCheckSeqRef.current === seq) {
        setCurrentUser(null);
        setIsListedAdmin(false);
        setAuthReady(true);
      }
      return false;
    }

    const activeUser = (await ensureFreshAdminToken(forceRefresh)) || user;
    if (authCheckSeqRef.current !== seq) return false;

    setCurrentUser(activeUser);

    if (!activeUser.emailVerified) {
      setIsListedAdmin(false);
      setAuthReady(true);
      return false;
    }

    const isOwner =
      activeUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    if (isOwner) {
      setIsListedAdmin(true);
      setAuthReady(true);
      try {
        const ownerDocRef = doc(db, 'admins', activeUser.uid);
        const ownerSnap = await runWithFreshAuthRetry(() => getDoc(ownerDocRef));
        if (!ownerSnap.exists() && activeUser.email) {
          await runWithFreshAuthRetry(() =>
            setDoc(
              ownerDocRef,
              stripUndefined({
                uid: activeUser.uid,
                email: activeUser.email.slice(0, 180),
                displayName: activeUser.displayName?.trim()
                  ? activeUser.displayName.trim().slice(0, 160)
                  : undefined,
                role: 'super_admin',
                createdAt: serverTimestamp(),
              })
            )
          );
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
      const listed = adminSnap.exists();
      setIsListedAdmin(listed);
      setAuthReady(true);
      return listed;
    } catch {
      if (authCheckSeqRef.current === seq) {
        setIsListedAdmin(false);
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
    if (!authReady || !isAdmin) return;
    try {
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
      ] = await runWithFreshAuthRetry(() =>
        Promise.all([
          getDoc(doc(db, 'site_content', 'main')),
          getDocs(query(collection(db, 'ministries'), limit(50))),
          getDocs(query(collection(db, 'church_schedules'), limit(100))),
          getDocs(query(collection(db, 'announcements'), limit(100))),
          getDocs(query(collection(db, 'sermons'), limit(100))),
          getDocs(query(collection(db, 'events'), limit(100))),
          getDocs(query(collection(db, 'prayer_requests'), limit(150))),
          getDocs(query(collection(db, 'testimonies'), limit(150))),
          getDocs(query(collection(db, 'books'), limit(150))),
          isBootstrapAdmin
            ? getDocs(query(collection(db, 'admins'), limit(50)))
            : Promise.resolve(null),
        ])
      );

      const isSeeded = siteSnap.exists();
      if (isSeeded) {
        setHasFirestoreSeed(true);
        const siteData = siteSnap.data() as Record<string, unknown>;
        setSiteContent(pickSiteContent(siteData, timestampToIso(siteData.updatedAt)));
      }

      if (!minSnap.empty || isSeeded) {
        setMinistries(
          minSnap.docs
            .map((d) => d.data() as Ministry)
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        );
      }
      if (!schedSnap.empty || isSeeded) {
        setSchedules(
          schedSnap.docs
            .map((d) => d.data() as ChurchSchedule)
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        );
      }
      if (!annSnap.empty || isSeeded) {
        setAnnouncements(annSnap.docs.map((d) => d.data() as Announcement));
      }
      if (!sermonSnap.empty || isSeeded) {
        setSermons(sermonSnap.docs.map((d) => d.data() as Sermon));
      }
      if (!eventSnap.empty || isSeeded) {
        setEvents(eventSnap.docs.map((d) => d.data() as ChurchEvent));
      }

      const prayers = prayerSnap.docs
        .map((d) => {
          const raw = d.data() as PrayerRequest;
          return { ...raw, createdAt: timestampToIso(raw.createdAt) };
        })
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setPrayerRequests(prayers);

      const tests = testSnap.docs
        .map((d) => {
          const raw = d.data() as Testimony;
          return { ...raw, createdAt: timestampToIso(raw.createdAt) };
        })
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setAllTestimonies(tests);
      setApprovedTestimonies(tests.filter((t) => t.status === 'approved'));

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

      if (adminsSnap) {
        setAdminUsers(
          adminsSnap.docs.map((d) => {
            const raw = d.data() as AdminUserRecord;
            return { ...raw, createdAt: timestampToIso(raw.createdAt) };
          })
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin_dashboard', { rethrow: false });
    }
  }, [authReady, isAdmin, isBootstrapAdmin]);

  useEffect(() => {
    refreshPublicData();
  }, [refreshPublicData]);

  useEffect(() => {
    if (authReady && isAdmin) {
      refreshAdminData();
    } else if (authReady) {
      setPrayerRequests([]);
      setAllTestimonies([]);
      setAdminUsers([]);
      setBooks((prev) => prev.filter((b) => b.isPublished));
    }
  }, [authReady, isAdmin, refreshAdminData]);

  // Real-time Firestore listener for MediaAssets across Admin Dashboard and Member/Public Views
  useEffect(() => {
    if (!authReady) return;

    const mediaQuery = isAdmin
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
          silentToast: !isAdmin,
          rethrow: false,
        });
      }
    );

    return () => unsubscribe();
  }, [authReady, isAdmin]);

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
      const docData = stripUndefined({
        id,
        fullName: payload.fullName.trim().slice(0, 160),
        phone: payload.phone?.trim() ? payload.phone.trim().slice(0, 60) : undefined,
        requestText: payload.requestText.trim().slice(0, 3000),
        consentAccepted: true,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'prayer_requests', id), docData);
      if (isAdmin) {
        await refreshAdminData();
      }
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
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `prayer_requests/${id}`);
    }
  };

  const deletePrayerRequest = async (id: string) => {
    try {
      await runWithFreshAuthRetry(() => deleteDoc(doc(db, 'prayer_requests', id)));
      await refreshAdminData();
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
      const docData = stripUndefined({
        id,
        authorName: payload.authorName.trim().slice(0, 160),
        location: payload.location?.trim() ? payload.location.trim().slice(0, 160) : undefined,
        titlePt: payload.titlePt.trim().slice(0, 200),
        storyPt: payload.storyPt.trim().slice(0, 3500),
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'testimonies', id), docData);
      if (isAdmin) {
        await refreshAdminData();
      }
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
    role: 'admin' | 'super_admin';
  }) => {
    const cleanUid = payload.uid.trim();
    try {
      const adminRef = doc(db, 'admins', cleanUid);
      await runWithFreshAuthRetry(async () => {
        const existingSnap = await getDoc(adminRef).catch(() => null);
        const existingCreatedAt = existingSnap?.exists()
          ? existingSnap.data()?.createdAt
          : undefined;
        await setDoc(
          adminRef,
          stripUndefined({
            uid: cleanUid,
            email: payload.email.trim().slice(0, 180),
            displayName: payload.displayName?.trim()
              ? payload.displayName.trim().slice(0, 160)
              : undefined,
            role: payload.role,
            createdAt: existingCreatedAt || serverTimestamp(),
          })
        );
      });
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `admins/${cleanUid}`);
    }
  };

  const removeAdminUser = async (uid: string) => {
    try {
      await runWithFreshAuthRetry(() => deleteDoc(doc(db, 'admins', uid)));
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
    }
  };

  // Explicit admin action to initialize institutional base docs (<= 10 docs per batch)
  const initializeMinistryDefaults = async () => {
    try {
      await runWithFreshAuthRetry(async () => {
        // Batch 1: site_content + 7 ministries (8 docs)
        const batch1 = writeBatch(db);
        batch1.set(
          doc(db, 'site_content', 'main'),
          stripUndefined({
            ...DEFAULT_SITE_CONTENT,
            updatedAt: serverTimestamp(),
          })
        );
        for (const m of DEFAULT_MINISTRIES) {
          batch1.set(
            doc(db, 'ministries', m.id),
            stripUndefined({
              ...m,
              updatedAt: serverTimestamp(),
            })
          );
        }
        await batch1.commit();

        // Batch 2: schedules + announcements + sermons + events (7 docs)
        const batch2 = writeBatch(db);
        for (const s of DEFAULT_SCHEDULES) {
          batch2.set(
            doc(db, 'church_schedules', s.id),
            stripUndefined({ ...s, updatedAt: serverTimestamp() })
          );
        }
        for (const a of DEFAULT_ANNOUNCEMENTS) {
          batch2.set(
            doc(db, 'announcements', a.id),
            stripUndefined({ ...a, updatedAt: serverTimestamp() })
          );
        }
        for (const sr of DEFAULT_SERMONS) {
          batch2.set(
            doc(db, 'sermons', sr.id),
            stripUndefined({ ...sr, updatedAt: serverTimestamp() })
          );
        }
        for (const ev of DEFAULT_EVENTS) {
          batch2.set(
            doc(db, 'events', ev.id),
            stripUndefined({ ...ev, updatedAt: serverTimestamp() })
          );
        }
        await batch2.commit();
      });

      setHasFirestoreSeed(true);
      await refreshAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'initialize_defaults');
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
      prayerRequests,
      adminUsers,
      books,
      mediaAssets,
      loadingPublic,
      hasFirestoreSeed,
      authReady,
      currentUser,
      isAdmin,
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
      deletePrayerRequest,
      submitTestimony,
      updateTestimony,
      deleteTestimony,
      addAdminUser,
      removeAdminUser,
      initializeMinistryDefaults,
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
      prayerRequests,
      adminUsers,
      books,
      mediaAssets,
      loadingPublic,
      hasFirestoreSeed,
      authReady,
      currentUser,
      isAdmin,
      isBootstrapAdmin,
      recheckAdminSession,
      refreshPublicData,
      refreshAdminData,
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
