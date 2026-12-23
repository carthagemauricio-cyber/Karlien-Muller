import { deleteApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  Firestore,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore as getFirestoreWithDb,
  limit,
  query,
  serverTimestamp,
  setDoc,
  UpdateData,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  User,
} from 'firebase/auth';
import toast from 'react-hot-toast';
import i18n from '../i18n/config';
import firebaseConfig from '../../firebase-applet-config.json';
import { AdminUserRecord, MediaAsset, MediaAssetSection, MediaAssetStatus } from '../types';
import {
  registerTranslationAuthTokenProvider,
  resolveEnglishFromPortuguese,
} from './autoTranslate';
import {
  extractFirestoreMediaAssetId,
  FIRESTORE_MEDIA_PREFIX,
  isFirestoreMediaUrl,
  isSafeUrl,
  readImageDimensions,
  validateImageFile,
} from './imageUtils';

// Single shared Firebase app, Auth, and Firestore instance (Email/Password + Google Auth)
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestoreWithDb(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Attach current Firebase ID token (when signed in) to server-side translation calls
registerTranslationAuthTokenProvider(async () => {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
});

async function configureAuthPersistence(): Promise<void> {
  const candidates = [
    browserLocalPersistence,
    indexedDBLocalPersistence,
    browserSessionPersistence,
  ];
  for (const persistence of candidates) {
    try {
      await setPersistence(auth, persistence);
      return;
    } catch {
      // Try next persistence option on restrictive mobile/private browsers
    }
  }
}

const persistenceReady: Promise<void> = configureAuthPersistence();

export async function ensureAuthPersistence(): Promise<void> {
  await persistenceReady;
}

export const BOOTSTRAP_ADMIN_EMAIL = 'carthagemauricio@gmail.com';

export const MAX_FIRESTORE_PDF_BYTES = 15 * 1024 * 1024;
const FIRESTORE_PDF_PREFIX = 'firestore://book_files/';

const MAX_FIRESTORE_FINANCE_FILE_BYTES = 12 * 1024 * 1024;
const FIRESTORE_FINANCE_PREFIX = 'firestore://finance_files/';

const RAW_CHUNK_BYTES = 337500;

const resolvedPdfUrlCache = new Map<string, string>();
const inFlightPdfLoads = new Map<string, Promise<string>>();
const resolvedMediaUrlCache = new Map<string, string>();
const inFlightMediaLoads = new Map<string, Promise<string>>();
const resolvedFinanceFileCache = new Map<string, string>();
const inFlightFinanceFileLoads = new Map<string, Promise<string>>();

function makeClientId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  return `${prefix}_${randomPart}`;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const step = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, Math.min(i + step, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function notifyMediaAssetUpdated(assetIdOrUrl: string): void {
  if (typeof window === 'undefined' || !assetIdOrUrl) return;
  const assetId = extractFirestoreMediaAssetId(assetIdOrUrl) || assetIdOrUrl;
  const url = assetIdOrUrl.startsWith(FIRESTORE_MEDIA_PREFIX)
    ? assetIdOrUrl
    : `${FIRESTORE_MEDIA_PREFIX}${assetId}`;
  window.dispatchEvent(new CustomEvent('church-media-updated', { detail: { assetId, url } }));
}

export function invalidateMediaAssetCache(assetIdOrUrl: string): void {
  if (!assetIdOrUrl) return;
  const assetId = extractFirestoreMediaAssetId(assetIdOrUrl) || assetIdOrUrl;
  const cacheKey = assetIdOrUrl.startsWith(FIRESTORE_MEDIA_PREFIX)
    ? assetIdOrUrl
    : `${FIRESTORE_MEDIA_PREFIX}${assetId}`;
  const prevUrl = resolvedMediaUrlCache.get(cacheKey);
  if (prevUrl) {
    try {
      URL.revokeObjectURL(prevUrl);
    } catch {
      // Ignore revoke errors
    }
    resolvedMediaUrlCache.delete(cacheKey);
  }
  inFlightMediaLoads.delete(cacheKey);
  notifyMediaAssetUpdated(cacheKey);
}

export function clearPrivateClientBlobCaches(): void {
  for (const url of resolvedFinanceFileCache.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore revoke errors
    }
  }
  resolvedFinanceFileCache.clear();
  inFlightFinanceFileLoads.clear();
}

export function isPermissionDeniedError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    code === 'permission-denied' ||
    code === 'firestore/permission-denied' ||
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('PERMISSION_DENIED')
  );
}

export function getFirebaseErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code || '');
  }
  if (err instanceof Error) return err.message;
  return '';
}

export function isNetworkError(err: unknown): boolean {
  const code = getFirebaseErrorCode(err).toLowerCase();
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  return (
    code === 'auth/network-request-failed' ||
    code === 'unavailable' ||
    code === 'firestore/unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'firestore/deadline-exceeded' ||
    code === 'failed-precondition' ||
    msg.includes('client is offline') ||
    msg.includes('network-request-failed') ||
    msg.includes('network error') ||
    msg.includes('failed to fetch') ||
    msg.includes('could not reach cloud firestore backend')
  );
}

export function isSessionExpiredError(err: unknown): boolean {
  const code = getFirebaseErrorCode(err).toLowerCase();
  return (
    code === 'auth/user-token-expired' ||
    code === 'auth/id-token-revoked' ||
    code === 'auth/invalid-user-token' ||
    code === 'auth/session-expired' ||
    code === 'auth/user-disabled'
  );
}

export async function refreshAdminIdToken(user: User, forceRefresh = false): Promise<string> {
  try {
    return await user.getIdToken(forceRefresh);
  } catch (err) {
    if (isNetworkError(err)) {
      throw createCodedError('auth/network-request-failed');
    }
    throw err;
  }
}

// --- Shared Error Code Helper ---

export function createCodedError(code: string): Error & { code: string } {
  const err = new Error(code) as Error & { code: string };
  err.code = code;
  return err;
}

// --- Member Email/Password Authentication (Firebase Authentication ONLY) ---

export async function registerMemberWithEmail(
  fullName: string,
  email: string,
  password: string
): Promise<User> {
  const cleanName = fullName.trim().slice(0, 160);
  const cleanEmail = email.trim().toLowerCase();
  if (cleanName.length < 2) {
    throw createCodedError('auth/invalid-display-name');
  }
  await ensureAuthPersistence();
  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  await updateProfile(cred.user, { displayName: cleanName }).catch(() => undefined);
  await sendEmailVerification(cred.user).catch(() => undefined);

  // Immediately create the member profile (never grants admin privileges)
  await setDoc(doc(db, 'members', cred.user.uid), {
    uid: cred.user.uid,
    email: cleanEmail.slice(0, 180),
    fullName: cleanName,
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }).catch(() => undefined);

  await cred.user.getIdToken(true).catch(() => undefined);
  return cred.user;
}

export async function signInMemberWithEmail(email: string, password: string): Promise<User> {
  const cleanEmail = email.trim().toLowerCase();
  await ensureAuthPersistence();
  const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
  try {
    await cred.user.reload();
  } catch (err) {
    if (isNetworkError(err)) {
      throw createCodedError('auth/network-request-failed');
    }
    if (isSessionExpiredError(err)) {
      await signOut(auth).catch(() => undefined);
      throw err;
    }
  }
  await refreshAdminIdToken(cred.user, true);
  return cred.user;
}

export async function signOutMember(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    toast.error(i18n.t('common.signOutError', 'Erro ao terminar sessão.'));
  }
}

export async function sendMemberPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    throw createCodedError('auth/invalid-email');
  }
  auth.languageCode = i18n.language?.startsWith('en') ? 'en' : 'pt';
  await sendPasswordResetEmail(auth, cleanEmail);
}

export async function resendMemberVerificationEmail(): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw createCodedError('auth/requires-recent-login');
  }
  await sendEmailVerification(user);
}

export async function refreshMemberAuthUser(): Promise<User | null> {
  const user = auth.currentUser;
  if (!user) return null;
  await user.reload();
  await user.getIdToken(true);
  return auth.currentUser;
}

export async function changeMemberPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw createCodedError('auth/requires-recent-login');
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
  await user.getIdToken(true).catch(() => undefined);
}

// --- Administrator Authentication (Verified Owner + Active /admins/{uid}) ---

export type AdminVerificationStatus =
  | 'authorized'
  | 'disabled'
  | 'unverified_bootstrap'
  | 'not_authorized';

async function checkServerSuperAdminAndProvisionRecord(
  user: User
): Promise<AdminUserRecord | null> {
  const emailLower = (user.email || '').trim().toLowerCase();
  try {
    // Server-enforced check: firestore.rules allows listing /admins only for verified isSuperAdmin()
    await getDocs(query(collection(db, 'admins'), limit(1)));
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return null;
    }
    throw err;
  }

  const displayName = (user.displayName || 'Administrador Principal').trim().slice(0, 160);
  const record: AdminUserRecord = {
    uid: user.uid,
    email: emailLower.slice(0, 180),
    displayName,
    role: 'super_admin',
    status: 'active',
    financeAccess: true,
  };

  // Persist the Firestore role document (never stores passwords) so role lookups work consistently
  await setDoc(doc(db, 'admins', user.uid), {
    uid: user.uid,
    email: record.email,
    displayName: record.displayName,
    role: 'super_admin',
    status: 'active',
    financeAccess: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }).catch(() => undefined);

  return record;
}

export async function verifyAuthorizedAdmin(user: User | null): Promise<{
  authorized: boolean;
  status: AdminVerificationStatus;
  record: AdminUserRecord | null;
}> {
  if (!user) {
    return { authorized: false, status: 'not_authorized', record: null };
  }

  const emailLower = (user.email || '').trim().toLowerCase();
  const isValidAdminRole = (
    value: unknown
  ): value is AdminUserRecord['role'] =>
    value === 'super_admin' ||
    value === 'admin' ||
    value === 'editor' ||
    value === 'treasurer';

  // Always verify administrator permissions from the Firestore /admins/{uid} role assignment first
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    if (snap.exists()) {
      const docData = snap.data() as Partial<AdminUserRecord>;
      if (docData.status === 'inactive') {
        return { authorized: false, status: 'disabled', record: null };
      }
      const role: AdminUserRecord['role'] = isValidAdminRole(docData.role) ? docData.role : 'admin';
      return {
        authorized: true,
        status: 'authorized',
        record: {
          uid: user.uid,
          email: (docData.email || emailLower).slice(0, 180),
          displayName: docData.displayName || user.displayName || undefined,
          role,
          status: 'active',
          permissions: Array.isArray(docData.permissions) ? docData.permissions : undefined,
          financeAccess:
            role === 'super_admin' || role === 'treasurer' ? true : Boolean(docData.financeAccess),
        },
      };
    }
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      throw err;
    }
  }

  // Fallback: verify directly against Firestore Security Rules (never trust client-side email alone)
  const serverVerifiedRecord = await checkServerSuperAdminAndProvisionRecord(user);
  if (serverVerifiedRecord) {
    return {
      authorized: true,
      status: 'authorized',
      record: serverVerifiedRecord,
    };
  }

  if (!user.emailVerified && emailLower) {
    return { authorized: false, status: 'unverified_bootstrap', record: null };
  }

  return { authorized: false, status: 'not_authorized', record: null };
}

export async function signInAdminWithGoogle(): Promise<{
  user: User;
  record: AdminUserRecord;
}> {
  await ensureAuthPersistence();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);

  // Validate and refresh ID token before verifying administrator permissions
  await refreshAdminIdToken(cred.user, true);

  let verification: Awaited<ReturnType<typeof verifyAuthorizedAdmin>>;
  try {
    verification = await verifyAuthorizedAdmin(cred.user);
  } catch (err) {
    // Do not falsely treat temporary network errors as unauthorized credentials
    if (isNetworkError(err)) {
      throw createCodedError('auth/network-request-failed');
    }
    throw err;
  }

  if (!verification.authorized || !verification.record) {
    if (verification.status === 'unverified_bootstrap') {
      await signOut(auth).catch(() => undefined);
      throw createCodedError('auth/email-not-verified-owner');
    }
    await signOut(auth).catch(() => undefined);
    if (verification.status === 'disabled') {
      throw createCodedError('auth/admin-disabled');
    }
    throw createCodedError('auth/admin-not-authorized');
  }

  return {
    user: cred.user,
    record: verification.record,
  };
}

export async function signInAdminWithEmail(
  email: string,
  password: string
): Promise<{
  user: User;
  record: AdminUserRecord;
}> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    throw createCodedError('auth/invalid-email');
  }
  if (!password) {
    throw createCodedError('auth/missing-password');
  }

  await ensureAuthPersistence();
  const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);

  // Reload account status and force-refresh token to detect revoked/disabled accounts immediately
  try {
    await cred.user.reload();
  } catch (err) {
    if (isNetworkError(err)) {
      throw createCodedError('auth/network-request-failed');
    }
    if (isSessionExpiredError(err)) {
      await signOut(auth).catch(() => undefined);
      throw err;
    }
  }

  await refreshAdminIdToken(cred.user, true);

  let verification: Awaited<ReturnType<typeof verifyAuthorizedAdmin>>;
  try {
    verification = await verifyAuthorizedAdmin(cred.user);
  } catch (err) {
    if (isNetworkError(err)) {
      throw createCodedError('auth/network-request-failed');
    }
    throw err;
  }

  if (!verification.authorized || !verification.record) {
    if (verification.status === 'unverified_bootstrap') {
      await sendEmailVerification(cred.user).catch(() => undefined);
      await signOut(auth).catch(() => undefined);
      throw createCodedError('auth/email-not-verified-owner');
    }
    await signOut(auth).catch(() => undefined);
    if (verification.status === 'disabled') {
      throw createCodedError('auth/admin-disabled');
    }
    throw createCodedError('auth/admin-not-authorized');
  }

  return {
    user: cred.user,
    record: verification.record,
  };
}

export async function signOutSharedAdmin(): Promise<void> {
  try {
    await signOut(auth);
  } finally {
    clearPrivateClientBlobCaches();
  }
}

export async function sendAdminPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    throw createCodedError('auth/invalid-email');
  }
  auth.languageCode = i18n.language?.startsWith('en') ? 'en' : 'pt';
  await sendPasswordResetEmail(auth, cleanEmail);
}

export async function changeSharedAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw createCodedError('auth/requires-recent-login');
  }
  const email = user.email.trim().toLowerCase();
  const credential = EmailAuthProvider.credential(email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
  await user.getIdToken(true);
}

/**
 * Creates a new Firebase Auth account for an additional administrator using a short-lived
 * temporary Firebase app instance so the currently signed-in super admin is never logged out.
 */
export async function provisionNewAdminAuthAccount(
  email: string,
  initialPassword: string,
  displayName: string
): Promise<{ uid: string; email: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = displayName.trim().slice(0, 160);
  const tempName = `admin-creator-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const tempApp = initializeApp(firebaseConfig, tempName);
  const tempAuth = getAuth(tempApp);
  try {
    const cred = await createUserWithEmailAndPassword(tempAuth, cleanEmail, initialPassword);
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName }).catch(() => undefined);
    }
    await sendEmailVerification(cred.user).catch(() => undefined);
    const createdUid = cred.user.uid;
    await signOut(tempAuth).catch(() => undefined);
    return { uid: createdUid, email: cleanEmail };
  } finally {
    await deleteApp(tempApp).catch(() => undefined);
  }
}

export async function resendAdminVerificationEmail(email: string, password: string): Promise<void> {
  const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  try {
    await sendEmailVerification(cred.user);
  } finally {
    await signOut(auth).catch(() => undefined);
  }
}


export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string;
    email: string;
    emailVerified: boolean;
    isAnonymous: boolean;
    tenantId: string | null;
    providerInfo: {
      providerId: string | null;
      email: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  options?: { silentToast?: boolean; rethrow?: boolean; useAdminAuth?: boolean }
) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const activeUser = auth.currentUser;

  const errInfo: FirestoreErrorInfo = {
    error: errorMessage,
    authInfo: {
      userId: activeUser?.uid || 'anonymous',
      email: activeUser?.email || 'anonymous',
      emailVerified: activeUser?.emailVerified || false,
      isAnonymous: activeUser?.isAnonymous ?? true,
      tenantId: activeUser?.tenantId ?? null,
      providerInfo:
        activeUser?.providerData?.map((provider) => ({
          providerId: provider.providerId ?? null,
          email: provider.email ?? null,
        })) || [],
    },
    operationType,
    path,
  };

  console.error('Firestore Error:', JSON.stringify(errInfo));

  if (!options?.silentToast) {
    if (
      isPermissionDeniedError(error) ||
      errorMessage.includes('Missing or insufficient permissions')
    ) {
      toast.error(
        i18n.t('common.permission_error', 'Permissão insuficiente para realizar esta acção.'),
        { duration: 6000 }
      );
    } else if (errorMessage.includes('Quota exceeded')) {
      toast.error(
        i18n.t(
          'common.quota_error',
          'Limite diário da base de dados atingido. Tente novamente amanhã.'
        ),
        { duration: 6000 }
      );
    } else {
      toast.error(
        i18n.t('common.system_error', 'Ocorreu um erro ao comunicar com a base de dados.'),
        { duration: 5000 }
      );
    }
  }

  if (options?.rethrow !== false) {
    throw new Error(JSON.stringify(errInfo));
  }
}

export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: client is offline.');
    }
  }
}

export function getStorageErrorCode(err: unknown): string {
  return getFirebaseErrorCode(err);
}

// --- Chunked File Storage in Firestore (PDFs, Original Images, Finance Receipts) ---

async function deleteSubcollectionChunks(
  database: Firestore,
  collectionName: 'book_files' | 'media_assets' | 'finance_files',
  docId: string
): Promise<void> {
  const chunksSnap = await getDocs(
    query(collection(database, collectionName, docId, 'chunks'), limit(150))
  );
  const docs = chunksSnap.docs;
  for (let i = 0; i < docs.length; i += 25) {
    const batch = writeBatch(database);
    for (const d of docs.slice(i, i + 25)) {
      batch.delete(d.ref);
    }
    await batch.commit();
  }
}

export async function deleteChunkedDocument(
  collectionName: 'book_files' | 'media_assets' | 'finance_files',
  docId: string
): Promise<void> {
  if (!docId) return;
  await deleteSubcollectionChunks(db, collectionName, docId).catch(() => undefined);
  await deleteDoc(doc(db, collectionName, docId)).catch(() => undefined);
}

async function writeChunksInBatches(
  database: Firestore,
  collectionName: 'book_files' | 'media_assets' | 'finance_files',
  docId: string,
  bytes: Uint8Array,
  onProgress?: (percent: number) => void,
  startPct = 40,
  endPct = 95
): Promise<number> {
  const totalChunks = Math.max(1, Math.ceil(bytes.length / RAW_CHUNK_BYTES));
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += RAW_CHUNK_BYTES) {
    const slice = bytes.subarray(offset, Math.min(offset + RAW_CHUNK_BYTES, bytes.length));
    chunks.push(arrayBufferToBase64(slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength)));
  }

  for (let start = 0; start < chunks.length; start += 8) {
    const end = Math.min(start + 8, chunks.length);
    const batch = writeBatch(database);
    for (let i = start; i < end; i++) {
      const chunkId = `c_${String(i).padStart(4, '0')}`;
      batch.set(doc(database, collectionName, docId, 'chunks', chunkId), {
        index: i,
        data: chunks[i],
      });
    }
    await batch.commit();
    const ratio = end / totalChunks;
    onProgress?.(Math.round(startPct + (endPct - startPct) * ratio));
  }
  return chunks.length;
}

export function extractFirestoreBookFileId(
  pdfUrl?: string,
  pdfStoragePath?: string
): string | null {
  const urlMatch = pdfUrl?.trim().match(/^firestore:\/\/book_files\/([a-zA-Z0-9_-]+)$/);
  if (urlMatch?.[1]) return urlMatch[1];
  const pathMatch = pdfStoragePath?.trim().match(/^book_files\/([a-zA-Z0-9_-]+)$/);
  if (pathMatch?.[1]) return pathMatch[1];
  return null;
}

export async function uploadPdfBookFile(
  file: File,
  isPublished: boolean,
  onProgress?: (percent: number) => void
): Promise<{ url: string; storagePath: string }> {
  if (!file || file.size <= 0) {
    throw new Error('pdf/empty');
  }
  if (file.size > MAX_FIRESTORE_PDF_BYTES) {
    const err = new Error('pdf/too-large');
    (err as Error & { code?: string }).code = 'pdf/too-large';
    throw err;
  }

  onProgress?.(10);
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const fileId = makeClientId('bookf');
  const fileName = (file.name.trim() || 'livro.pdf').slice(0, 240);
  const chunkCount = Math.max(1, Math.ceil(bytes.length / RAW_CHUNK_BYTES));
  onProgress?.(25);

  const headerRef = doc(db, 'book_files', fileId);
  await setDoc(headerRef, {
    id: fileId,
    fileName,
    contentType: 'application/pdf',
    fileSizeBytes: bytes.length,
    chunkCount,
    isPublished: Boolean(isPublished),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await writeChunksInBatches(db, 'book_files', fileId, bytes, onProgress, 30, 96);
  } catch (err) {
    await deleteChunkedDocument('book_files', fileId).catch(() => undefined);
    throw err;
  }

  const url = `${FIRESTORE_PDF_PREFIX}${fileId}`;
  const storagePath = `book_files/${fileId}`;
  onProgress?.(100);

  const blobUrl = URL.createObjectURL(new Blob([buffer], { type: 'application/pdf' }));
  resolvedPdfUrlCache.set(url, blobUrl);
  return { url, storagePath };
}

export async function resolvePdfBlobUrl(pdfUrl: string): Promise<string> {
  const trimmed = pdfUrl.trim();
  if (!trimmed.startsWith(FIRESTORE_PDF_PREFIX)) {
    return trimmed;
  }

  const cached = resolvedPdfUrlCache.get(trimmed);
  if (cached) return cached;

  const existingPromise = inFlightPdfLoads.get(trimmed);
  if (existingPromise) return existingPromise;

  const fileId = extractFirestoreBookFileId(trimmed);
  if (!fileId) return trimmed;

  const loadPromise = (async () => {
    const snap = await getDocs(query(collection(db, 'book_files', fileId, 'chunks'), limit(150)));
    const sorted = snap.docs
      .map((d) => d.data() as { index: number; data: string })
      .sort((a, b) => a.index - b.index);

    if (sorted.length === 0) {
      throw new Error('pdf/not-found');
    }

    const byteParts = sorted.map((chunk) => base64ToUint8Array(chunk.data));
    const blob = new Blob(byteParts, { type: 'application/pdf' });
    const blobUrl = URL.createObjectURL(blob);
    resolvedPdfUrlCache.set(trimmed, blobUrl);
    return blobUrl;
  })();

  inFlightPdfLoads.set(trimmed, loadPromise);
  try {
    return await loadPromise;
  } finally {
    inFlightPdfLoads.delete(trimmed);
  }
}

export async function uploadOriginalImageAsset(options: {
  file: File;
  section: MediaAssetSection;
  titlePt?: string;
  descriptionPt?: string;
  status?: MediaAssetStatus;
  isPublished?: boolean;
  existingAssetId?: string;
  onProgress?: (percent: number) => void;
}): Promise<MediaAsset> {
  const { file, section, existingAssetId, onProgress } = options;
  const resolvedStatus: MediaAssetStatus =
    options.status ?? (options.isPublished === false ? 'draft' : 'published');
  const isPublished = resolvedStatus === 'published';
  const contentType = validateImageFile(file);
  const { width, height } = await readImageDimensions(file);
  onProgress?.(15);

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunkCount = Math.max(1, Math.ceil(bytes.length / RAW_CHUNK_BYTES));
  const assetId = existingAssetId?.trim() || makeClientId('media');
  const cleanTitlePt = (options.titlePt?.trim() || file.name.replace(/\.[^.]+$/, '') || 'Imagem do Ministério').slice(0, 200);
  const cleanDescPt = (options.descriptionPt || '').trim().slice(0, 2000);
  const titleEn = resolveEnglishFromPortuguese(cleanTitlePt).slice(0, 200);
  const descriptionEn = cleanDescPt ? resolveEnglishFromPortuguese(cleanDescPt).slice(0, 2000) : '';

  const activeUser = auth.currentUser;
  const uploadedByUid = (activeUser?.uid || 'admin').slice(0, 128);
  const uploadedByEmail = (activeUser?.email || BOOTSTRAP_ADMIN_EMAIL).slice(0, 180);

  onProgress?.(30);
  const assetRef = doc(db, 'media_assets', assetId);
  const prevSnap = existingAssetId ? await getDoc(assetRef).catch(() => null) : null;
  const prevExists = Boolean(prevSnap?.exists());

  if (prevExists) {
    await deleteSubcollectionChunks(db, 'media_assets', assetId).catch(() => undefined);
  }

  const url = `${FIRESTORE_MEDIA_PREFIX}${assetId}`;
  const storagePath = `media_assets/${assetId}`;

  const basePayload: UpdateData<DocumentData> = {
    id: assetId,
    titlePt: cleanTitlePt,
    titleEn,
    descriptionPt: cleanDescPt,
    descriptionEn,
    section,
    fileName: (file.name.trim() || 'imagem').slice(0, 240),
    contentType,
    fileSizeBytes: bytes.length,
    width,
    height,
    chunkCount,
    url,
    storagePath,
    uploadedByUid,
    uploadedByEmail,
    status: resolvedStatus,
    isPublished,
    updatedAt: serverTimestamp(),
  };

  if (isPublished) {
    basePayload.publishedAt = serverTimestamp();
  }

  if (prevExists) {
    await updateDoc(assetRef, basePayload);
  } else {
    await setDoc(assetRef, {
      ...basePayload,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await writeChunksInBatches(db, 'media_assets', assetId, bytes, onProgress, 35, 96);
  } catch (err) {
    if (!prevExists) {
      await deleteChunkedDocument('media_assets', assetId).catch(() => undefined);
    }
    throw err;
  }

  onProgress?.(100);

  // Trigger non-blocking Gemini translation for newly uploaded media title & description
  void import('./firestoreTranslate')
    .then(({ scheduleBilingualDocTranslation }) => {
      scheduleBilingualDocTranslation(
        'media_assets',
        assetId,
        [
          {
            ptField: 'titlePt',
            enField: 'titleEn',
            ptValue: cleanTitlePt,
            enValue: titleEn,
            maxLen: 200,
          },
          {
            ptField: 'descriptionPt',
            enField: 'descriptionEn',
            ptValue: cleanDescPt,
            enValue: descriptionEn,
            maxLen: 2000,
          },
        ],
        'Church media gallery title and image description'
      );
    })
    .catch(() => undefined);

  const nowIso = new Date().toISOString();
  const asset: MediaAsset = {
    id: assetId,
    titlePt: cleanTitlePt,
    titleEn,
    descriptionPt: cleanDescPt,
    descriptionEn,
    section,
    fileName: (file.name.trim() || 'imagem').slice(0, 240),
    contentType,
    fileSizeBytes: bytes.length,
    width,
    height,
    chunkCount,
    url,
    storagePath,
    uploadedByUid,
    uploadedByEmail,
    status: resolvedStatus,
    isPublished,
    publishedAt: isPublished ? nowIso : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const oldCached = resolvedMediaUrlCache.get(asset.url);
  if (oldCached) {
    try {
      URL.revokeObjectURL(oldCached);
    } catch {
      // Ignore revoke error
    }
  }
  const freshBlobUrl = URL.createObjectURL(new Blob([buffer], { type: contentType }));
  resolvedMediaUrlCache.set(asset.url, freshBlobUrl);
  notifyMediaAssetUpdated(asset.url);
  return asset;
}

export async function resolveMediaAssetUrl(mediaUrl: string): Promise<string> {
  const trimmed = mediaUrl.trim();
  if (!trimmed || !isSafeUrl(trimmed)) {
    throw new Error('image/invalid-url');
  }
  if (!isFirestoreMediaUrl(trimmed)) {
    return trimmed;
  }

  const cached = resolvedMediaUrlCache.get(trimmed);
  if (cached) return cached;

  const existingPromise = inFlightMediaLoads.get(trimmed);
  if (existingPromise) return existingPromise;

  const assetId = extractFirestoreMediaAssetId(trimmed);
  if (!assetId) {
    throw new Error('image/invalid-id');
  }

  const loadPromise = (async () => {
    const [metaSnap, chunksSnap] = await Promise.all([
      getDoc(doc(db, 'media_assets', assetId)).catch(() => null),
      getDocs(query(collection(db, 'media_assets', assetId, 'chunks'), limit(150))),
    ]);

    const metaData = metaSnap?.exists()
      ? (metaSnap.data() as Partial<MediaAsset>)
      : undefined;
    const contentType = metaData?.contentType || 'image/jpeg';

    const sorted = chunksSnap.docs
      .map((d) => d.data() as { index: number; data: string })
      .sort((a, b) => a.index - b.index);

    if (sorted.length === 0) {
      throw new Error('image/not-found');
    }

    const byteParts = sorted.map((chunk) => base64ToUint8Array(chunk.data));
    const blob = new Blob(byteParts, { type: contentType });
    const blobUrl = URL.createObjectURL(blob);
    resolvedMediaUrlCache.set(trimmed, blobUrl);
    return blobUrl;
  })();

  inFlightMediaLoads.set(trimmed, loadPromise);
  try {
    return await loadPromise;
  } finally {
    inFlightMediaLoads.delete(trimmed);
  }
}

export async function verifyImageLoadable(
  rawUrl: string
): Promise<{ ok: boolean; resolvedUrl?: string; width?: number; height?: number; error?: string }> {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'URL vazio' };
  }
  if (!isSafeUrl(trimmed)) {
    return { ok: false, error: 'URL não suportado' };
  }
  try {
    const resolved = await resolveMediaAssetUrl(trimmed);
    return await new Promise((resolve) => {
      const img = new Image();
      const timer = setTimeout(() => {
        resolve({ ok: false, resolvedUrl: resolved, error: 'Tempo limite excedido' });
      }, 12000);
      img.onload = () => {
        clearTimeout(timer);
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          resolve({
            ok: true,
            resolvedUrl: resolved,
            width: img.naturalWidth,
            height: img.naturalHeight,
          });
        } else {
          resolve({ ok: false, resolvedUrl: resolved, error: 'Dimensões inválidas' });
        }
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve({ ok: false, resolvedUrl: resolved, error: 'Ficheiro indisponível ou corrompido' });
      };
      img.referrerPolicy = 'no-referrer';
      img.src = resolved;
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Falha ao carregar imagem',
    };
  }
}

export type FinanceAttachmentContentType =
  | 'application/pdf'
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp';

function validateFinanceAttachmentFile(file: File): FinanceAttachmentContentType {
  if (!file || file.size <= 0) {
    const err = new Error('finance_file/empty');
    (err as Error & { code?: string }).code = 'finance_file/empty';
    throw err;
  }
  if (file.size > MAX_FIRESTORE_FINANCE_FILE_BYTES) {
    const err = new Error('finance_file/too-large');
    (err as Error & { code?: string }).code = 'finance_file/too-large';
    throw err;
  }
  const mime = (file.type || '').toLowerCase();
  const ext = file.name.toLowerCase().split('.').pop() || '';
  if (mime === 'application/pdf' || ext === 'pdf') return 'application/pdf';
  if (mime === 'image/jpeg' || mime === 'image/jpg' || ext === 'jpg' || ext === 'jpeg') {
    return 'image/jpeg';
  }
  if (mime === 'image/png' || ext === 'png') return 'image/png';
  if (mime === 'image/webp' || ext === 'webp') return 'image/webp';

  const err = new Error('finance_file/invalid-type');
  (err as Error & { code?: string }).code = 'finance_file/invalid-type';
  throw err;
}

export function extractFirestoreFinanceFileId(
  url?: string,
  storagePath?: string
): string | null {
  const urlMatch = url?.trim().match(/^firestore:\/\/finance_files\/([a-zA-Z0-9_-]+)$/);
  if (urlMatch?.[1]) return urlMatch[1];
  const pathMatch = storagePath?.trim().match(/^finance_files\/([a-zA-Z0-9_-]+)$/);
  if (pathMatch?.[1]) return pathMatch[1];
  return null;
}

export async function uploadFinanceReceiptFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{
  url: string;
  storagePath: string;
  fileName: string;
  contentType: FinanceAttachmentContentType;
}> {
  const contentType = validateFinanceAttachmentFile(file);
  const cleanName = (file.name.trim() || 'comprovativo').slice(0, 240);

  onProgress?.(15);
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const fileId = makeClientId('finf');
  const chunkCount = Math.max(1, Math.ceil(bytes.length / RAW_CHUNK_BYTES));
  const uploadedByUid = (auth.currentUser?.uid || 'admin').slice(0, 128);
  onProgress?.(30);

  await setDoc(doc(db, 'finance_files', fileId), {
    id: fileId,
    fileName: cleanName,
    contentType,
    fileSizeBytes: bytes.length,
    chunkCount,
    uploadedByUid,
    createdAt: serverTimestamp(),
  });

  try {
    await writeChunksInBatches(db, 'finance_files', fileId, bytes, onProgress, 35, 96);
  } catch (err) {
    await deleteChunkedDocument('finance_files', fileId).catch(() => undefined);
    throw err;
  }

  const url = `${FIRESTORE_FINANCE_PREFIX}${fileId}`;
  const storagePath = `finance_files/${fileId}`;
  onProgress?.(100);

  const blobUrl = URL.createObjectURL(new Blob([buffer], { type: contentType }));
  resolvedFinanceFileCache.set(url, blobUrl);
  return { url, storagePath, fileName: cleanName, contentType };
}

export async function resolveFinanceAttachmentUrl(
  attachmentUrl: string,
  contentTypeHint?: string
): Promise<string> {
  const trimmed = attachmentUrl.trim();
  if (!trimmed.startsWith(FIRESTORE_FINANCE_PREFIX)) {
    return trimmed;
  }
  const cached = resolvedFinanceFileCache.get(trimmed);
  if (cached) return cached;

  const existing = inFlightFinanceFileLoads.get(trimmed);
  if (existing) return existing;

  const fileId = extractFirestoreFinanceFileId(trimmed);
  if (!fileId) return trimmed;

  const loadPromise = (async () => {
    const [metaSnap, chunksSnap] = await Promise.all([
      getDoc(doc(db, 'finance_files', fileId)).catch(() => null),
      getDocs(query(collection(db, 'finance_files', fileId, 'chunks'), limit(150))),
    ]);

    const sorted = chunksSnap.docs
      .map((d) => d.data() as { index: number; data: string })
      .sort((a, b) => a.index - b.index);

    if (sorted.length === 0) {
      throw new Error('finance_file/not-found');
    }

    const metaType = metaSnap?.exists()
      ? (metaSnap.data()?.contentType as string | undefined)
      : undefined;
    const contentType = metaType || contentTypeHint || 'application/pdf';
    const byteParts = sorted.map((chunk) => base64ToUint8Array(chunk.data));
    const blob = new Blob(byteParts, { type: contentType });
    const blobUrl = URL.createObjectURL(blob);
    resolvedFinanceFileCache.set(trimmed, blobUrl);
    return blobUrl;
  })();

  inFlightFinanceFileLoads.set(trimmed, loadPromise);
  try {
    return await loadPromise;
  } finally {
    inFlightFinanceFileLoads.delete(trimmed);
  }
}

export async function deleteFinanceAttachment(url?: string, storagePath?: string): Promise<void> {
  const firestoreId = extractFirestoreFinanceFileId(url, storagePath);
  if (!firestoreId) return;
  const cacheKey = `${FIRESTORE_FINANCE_PREFIX}${firestoreId}`;
  const prevUrl = resolvedFinanceFileCache.get(cacheKey);
  if (prevUrl) {
    try {
      URL.revokeObjectURL(prevUrl);
    } catch {
      // Ignore
    }
    resolvedFinanceFileCache.delete(cacheKey);
  }
  await deleteChunkedDocument('finance_files', firestoreId).catch(() => undefined);
}

testConnection();
