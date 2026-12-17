import { deleteApp, initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore as getFirestoreWithDb,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  getStorage,
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import toast from 'react-hot-toast';
import i18n from '../i18n/config';
import firebaseConfig from '../../firebase-applet-config.json';
import { MediaAsset, MediaAssetSection, MediaAssetStatus } from '../types';
import { resolveEnglishFromPortuguese } from './autoTranslate';
import {
  extractFirestoreMediaAssetId,
  FIRESTORE_MEDIA_PREFIX,
  isFirestoreMediaUrl,
  isSafeUrl,
  readImageDimensions,
  validateImageFile,
} from './imageUtils';

const app = initializeApp(firebaseConfig);
const firestoreDb = getFirestoreWithDb(app, firebaseConfig.firestoreDatabaseId);

export const db = firestoreDb;
export const auth = getAuth(app);
void setPersistence(auth, browserLocalPersistence).catch(() => undefined);

export const storage = getStorage(app);
storage.maxUploadRetryTime = 8000;
storage.maxOperationRetryTime = 8000;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export const BOOTSTRAP_ADMIN_EMAIL = 'carthagemauricio@gmail.com';

export const MAX_FIRESTORE_PDF_BYTES = 15 * 1024 * 1024;
const RAW_CHUNK_BYTES = 337500; // Multiple of 3 -> 450,000 base64 chars per chunk
const FIRESTORE_PDF_PREFIX = 'firestore://book_files/';

const MAX_FIRESTORE_FINANCE_FILE_BYTES = 12 * 1024 * 1024;
const FIRESTORE_FINANCE_PREFIX = 'firestore://finance_files/';
const resolvedFinanceFileCache = new Map<string, string>();
const inFlightFinanceFileLoads = new Map<string, Promise<string>>();

let storageBucketUnavailableUntil = 0;
let lastStorageErrorCode: string | null = null;
const STORAGE_COOLDOWN_MS = 2 * 60 * 1000;
const resolvedPdfUrlCache = new Map<string, string>();
const inFlightPdfLoads = new Map<string, Promise<string>>();
const resolvedMediaUrlCache = new Map<string, string>();
const inFlightMediaLoads = new Map<string, Promise<string>>();
const mediaMetaCache = new Map<string, { contentType: string; width: number; height: number }>();

function isStorageCooldownActive(): boolean {
  return Date.now() < storageBucketUnavailableUntil;
}

export function getMediaStorageDiagnostic(): {
  bucketName: string;
  storageReady: boolean;
  lastErrorCode: string | null;
} {
  return {
    bucketName: firebaseConfig.storageBucket || '',
    storageReady: !isStorageCooldownActive(),
    lastErrorCode: lastStorageErrorCode,
  };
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
  mediaMetaCache.delete(cacheKey);
  notifyMediaAssetUpdated(cacheKey);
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

export async function ensureFreshAdminToken(forceRefresh = false): Promise<User | null> {
  const user = auth.currentUser;
  if (!user) return null;

  try {
    if (!user.emailVerified || forceRefresh) {
      await user.reload().catch(() => undefined);
    }
    const activeUser = auth.currentUser || user;
    const tokenResult = await activeUser.getIdTokenResult(forceRefresh);
    const expiresAtMs = Date.parse(tokenResult.expirationTime);
    const needsRefresh =
      forceRefresh || !Number.isFinite(expiresAtMs) || expiresAtMs - Date.now() < 5 * 60 * 1000;
    if (needsRefresh) {
      await activeUser.getIdToken(true);
    }
    return auth.currentUser || activeUser;
  } catch {
    try {
      await user.getIdToken(true);
    } catch {
      // Ignore refresh failure; downstream call will surface accurate auth/permission error
    }
    return auth.currentUser || user;
  }
}

export async function runWithFreshAuthRetry<T>(fn: () => Promise<T>): Promise<T> {
  await ensureFreshAdminToken(false);
  try {
    return await fn();
  } catch (err) {
    if (isPermissionDeniedError(err) && auth.currentUser) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      await ensureFreshAdminToken(true);
      return await fn();
    }
    throw err;
  }
}

export async function signInAdminWithGoogle() {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    if (cred?.user) {
      await cred.user.reload().catch(() => undefined);
      await cred.user.getIdToken(true).catch(() => undefined);
    }
    return cred;
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return null;
    }
    if (code === 'auth/popup-blocked') {
      toast.error(
        'O navegador bloqueou a janela de início de sessão. Permita popups para continuar.'
      );
      return null;
    }
    toast.error('Não foi possível iniciar sessão com o Google.');
    return null;
  }
}

export function mapAdminAuthErrorMessage(err: unknown, lang: string): string {
  const isEn = lang.startsWith('en');
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return isEn
        ? 'Invalid email or password. Please verify your credentials or reset your password.'
        : 'E-mail ou palavra-passe inválidos. Verifique os dados ou recupere a sua palavra-passe.';
    case 'auth/invalid-email':
      return isEn
        ? 'Please enter a valid email address.'
        : 'Por favor, indique um endereço de e-mail válido.';
    case 'auth/user-disabled':
      return isEn
        ? 'This administrator account has been disabled in Firebase Authentication.'
        : 'Esta conta de administrador foi desactivada no Firebase Authentication.';
    case 'auth/too-many-requests':
      return isEn
        ? 'Too many attempts. Please wait a few minutes before trying again.'
        : 'Demasiadas tentativas. Aguarde alguns minutos antes de tentar novamente.';
    case 'auth/email-already-in-use':
      return isEn
        ? 'An account with this email already exists in Firebase Authentication.'
        : 'Já existe uma conta com este e-mail no Firebase Authentication.';
    case 'auth/weak-password':
      return isEn
        ? 'Password must be at least 6 characters long.'
        : 'A palavra-passe deve ter pelo menos 6 caracteres.';
    case 'auth/operation-not-allowed':
      return isEn
        ? 'Email/Password sign-in is not yet enabled in Firebase Console -> Authentication -> Sign-in method.'
        : 'O login por E-mail/Palavra-passe ainda não está activado no Firebase Console -> Authentication -> Sign-in method.';
    case 'auth/network-request-failed':
      return isEn
        ? 'Network connection error. Please check your internet and try again.'
        : 'Erro de ligação à internet. Verifique a sua rede e tente novamente.';
    default:
      return isEn
        ? 'Authentication failed. Please check your credentials and try again.'
        : 'Não foi possível autenticar. Verifique os seus dados e tente novamente.';
  }
}

export async function signInAdminWithEmailPassword(
  email: string,
  password: string
): Promise<User> {
  await setPersistence(auth, browserLocalPersistence).catch(() => undefined);
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  await cred.user.reload().catch(() => undefined);
  await cred.user.getIdToken(true).catch(() => undefined);
  return auth.currentUser || cred.user;
}

export async function sendAdminPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendAdminVerificationEmail(): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('auth/no-current-user');
  }
  await sendEmailVerification(user);
}

export async function createEmailPasswordAdminAuthAccount(options: {
  email: string;
  password: string;
  displayName?: string;
}): Promise<{ uid: string; email: string; displayName?: string }> {
  const cleanEmail = options.email.trim().toLowerCase();
  const cleanName = options.displayName?.trim()
    ? options.displayName.trim().slice(0, 160)
    : undefined;
  const secondaryApp = initializeApp(
    firebaseConfig,
    `admin_provisioner_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  );
  const secondaryAuth = getAuth(secondaryApp);
  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      cleanEmail,
      options.password
    );
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName }).catch(() => undefined);
    }
    await sendEmailVerification(cred.user).catch(() => undefined);
    await signOut(secondaryAuth).catch(() => undefined);
    return {
      uid: cred.user.uid,
      email: cred.user.email || cleanEmail,
      displayName: cleanName,
    };
  } finally {
    await deleteApp(secondaryApp).catch(() => undefined);
  }
}

export async function signOutAdmin() {
  try {
    return await signOut(auth);
  } catch {
    toast.error('Erro ao terminar sessão.');
    return undefined;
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
  options?: { silentToast?: boolean; rethrow?: boolean }
) {
  const errorMessage = error instanceof Error ? error.message : String(error);

  const errInfo: FirestoreErrorInfo = {
    error: errorMessage,
    authInfo: {
      userId: auth.currentUser?.uid || 'anonymous',
      email: auth.currentUser?.email || 'anonymous',
      emailVerified: auth.currentUser?.emailVerified || false,
      isAnonymous: auth.currentUser?.isAnonymous ?? true,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId ?? null,
          email: provider.email ?? null,
        })) || [],
    },
    operationType,
    path,
  };

  console.error('Firestore Error:', JSON.stringify(errInfo));

  if (!options?.silentToast) {
    if (isPermissionDeniedError(error) || errorMessage.includes('Missing or insufficient permissions')) {
      const user = auth.currentUser;
      const baseMsg = i18n.t(
        'common.permission_error',
        'Permissão insuficiente. Inicie sessão como administrador autorizado.'
      );
      const diagnosticSuffix = !user
        ? ''
        : ` (${user.email || user.uid}${path ? ` · ${path}` : ''})`;
      toast.error(`${baseMsg}${diagnosticSuffix}`, { duration: 6000 });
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
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code || '');
  }
  if (err instanceof Error) return err.message;
  return '';
}

function isStorageUnavailableError(code: string): boolean {
  return (
    code === 'storage/unknown' ||
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    code === 'storage/retry-limit-exceeded' ||
    code === 'storage/unauthorized' ||
    code === 'storage/unauthenticated' ||
    code === 'storage/canceled'
  );
}

function isPermanentBucketUnavailable(code: string): boolean {
  return (
    code === 'storage/unknown' ||
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    code === 'storage/retry-limit-exceeded'
  );
}

export async function uploadFileToStorage(
  folder: 'library/pdfs' | 'library/covers' | 'media/images' | 'finance/receipts',
  file: Blob,
  originalName: string,
  contentType: string,
  onProgress?: (percent: number) => void
): Promise<{ url: string; storagePath: string }> {
  if (isStorageCooldownActive()) {
    const unavailableErr = new Error(lastStorageErrorCode || 'storage/bucket-not-found');
    (unavailableErr as Error & { code?: string }).code =
      lastStorageErrorCode || 'storage/bucket-not-found';
    throw unavailableErr;
  }

  await ensureFreshAdminToken(false);

  const safeName = originalName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 80);
  const uniquePrefix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 10)
      : `${Date.now()}`;
  const storagePath = `${folder}/${uniquePrefix}_${safeName || 'file'}`;
  const storageRef = ref(storage, storagePath);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, { contentType });
    const timeoutId = setTimeout(() => {
      try {
        task.cancel();
      } catch {
        // Ignore cancel failure
      }
      lastStorageErrorCode = 'storage/retry-limit-exceeded';
      storageBucketUnavailableUntil = Date.now() + STORAGE_COOLDOWN_MS;
      const timeoutErr = new Error('storage/retry-limit-exceeded');
      (timeoutErr as Error & { code?: string }).code = 'storage/retry-limit-exceeded';
      reject(timeoutErr);
    }, 10000);

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0 && onProgress) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (err) => {
        clearTimeout(timeoutId);
        const code = getStorageErrorCode(err);
        if (isPermanentBucketUnavailable(code)) {
          lastStorageErrorCode = code;
          storageBucketUnavailableUntil = Date.now() + STORAGE_COOLDOWN_MS;
        }
        reject(err);
      },
      async () => {
        clearTimeout(timeoutId);
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          lastStorageErrorCode = null;
          storageBucketUnavailableUntil = 0;
          resolve({ url, storagePath });
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const step = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, i + step);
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

function makeBookFileId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  return `pdf_${randomPart}`;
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

export async function uploadPdfToFirestoreChunks(
  file: File,
  isPublished: boolean,
  onProgress?: (percent: number) => void
): Promise<{ url: string; storagePath: string }> {
  if (file.size <= 0) {
    throw new Error('pdf/empty');
  }
  if (file.size > MAX_FIRESTORE_PDF_BYTES) {
    const err = new Error('pdf/too-large');
    (err as Error & { code?: string }).code = 'pdf/too-large';
    throw err;
  }

  onProgress?.(5);
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += RAW_CHUNK_BYTES) {
    const slice = bytes.subarray(offset, Math.min(offset + RAW_CHUNK_BYTES, bytes.length));
    chunks.push(uint8ArrayToBase64(slice));
  }

  const fileId = makeBookFileId();
  const fileDocRef = doc(db, 'book_files', fileId);

  await runWithFreshAuthRetry(() =>
    setDoc(fileDocRef, {
      id: fileId,
      fileName: (file.name.trim() || 'livro.pdf').slice(0, 240),
      contentType: 'application/pdf',
      fileSizeBytes: file.size,
      chunkCount: chunks.length,
      isPublished: Boolean(isPublished),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  onProgress?.(15);

  try {
    const BATCH_LIMIT = 8;
    for (let start = 0; start < chunks.length; start += BATCH_LIMIT) {
      const end = Math.min(start + BATCH_LIMIT, chunks.length);
      await runWithFreshAuthRetry(async () => {
        const batch = writeBatch(db);
        for (let i = start; i < end; i++) {
          const chunkId = `c_${String(i).padStart(4, '0')}`;
          batch.set(doc(db, 'book_files', fileId, 'chunks', chunkId), {
            index: i,
            data: chunks[i],
          });
        }
        await batch.commit();
      });
      onProgress?.(15 + Math.round((end / chunks.length) * 85));
    }
  } catch (err) {
    await deleteFirestoreBookFile(fileId).catch(() => undefined);
    throw err;
  }

  const url = `${FIRESTORE_PDF_PREFIX}${fileId}`;
  const blobUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  resolvedPdfUrlCache.set(url, blobUrl);

  return {
    url,
    storagePath: `book_files/${fileId}`,
  };
}

export async function uploadPdfBookFile(
  file: File,
  isPublished: boolean,
  onProgress?: (percent: number) => void
): Promise<{ url: string; storagePath: string }> {
  if (!isStorageCooldownActive()) {
    try {
      return await uploadFileToStorage(
        'library/pdfs',
        file,
        file.name,
        'application/pdf',
        onProgress
      );
    } catch (err) {
      const code = getStorageErrorCode(err);
      if (!isStorageUnavailableError(code)) {
        throw err;
      }
    }
  }

  return uploadPdfToFirestoreChunks(file, isPublished, onProgress);
}

export async function syncFirestoreBookFilePublished(
  fileId: string,
  isPublished: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'book_files', fileId), {
      isPublished: Boolean(isPublished),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore if book uses external URL or metadata doc was removed
  }
}

export async function deleteFirestoreBookFile(fileId: string): Promise<void> {
  if (!fileId) return;
  try {
    const chunksSnap = await getDocs(
      query(collection(db, 'book_files', fileId, 'chunks'), limit(120))
    );
    const docs = chunksSnap.docs;
    for (let i = 0; i < docs.length; i += 25) {
      const batch = writeBatch(db);
      for (const d of docs.slice(i, i + 25)) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }
    await deleteDoc(doc(db, 'book_files', fileId));
  } catch {
    // Ignore missing or already-removed docs
  }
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
    const snap = await getDocs(query(collection(db, 'book_files', fileId, 'chunks'), limit(120)));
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

export async function deleteStorageFile(storagePath?: string): Promise<void> {
  if (!storagePath || !storagePath.trim()) return;
  const firestoreFileId = extractFirestoreBookFileId(undefined, storagePath);
  if (firestoreFileId) {
    await deleteFirestoreBookFile(firestoreFileId);
    return;
  }
  const firestoreMediaId = extractFirestoreMediaAssetId(undefined, storagePath);
  if (firestoreMediaId) {
    await deleteFirestoreMediaAsset(firestoreMediaId);
    return;
  }
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Ignore missing or already-removed storage objects
  }
}

function makeMediaAssetId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  return `img_${randomPart}`;
}

async function deleteMediaChunksOnly(assetId: string): Promise<void> {
  const chunksSnap = await getDocs(
    query(collection(db, 'media_assets', assetId, 'chunks'), limit(120))
  );
  const docs = chunksSnap.docs;
  for (let i = 0; i < docs.length; i += 25) {
    const batch = writeBatch(db);
    for (const d of docs.slice(i, i + 25)) {
      batch.delete(d.ref);
    }
    await batch.commit();
  }
}

export async function deleteFirestoreMediaAsset(assetId: string): Promise<void> {
  if (!assetId) return;
  invalidateMediaAssetCache(assetId);
  try {
    await deleteMediaChunksOnly(assetId);
    await deleteDoc(doc(db, 'media_assets', assetId));
  } catch {
    // Ignore missing or already-removed docs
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
  const publishedBool = resolvedStatus === 'published';

  const contentType = validateImageFile(file);
  const { width, height } = await readImageDimensions(file);
  onProgress?.(10);

  const safeTitle = (
    options.titlePt?.trim() ||
    file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() ||
    'Imagem do Ministério'
  ).slice(0, 200);
  const titleEn = resolveEnglishFromPortuguese(safeTitle).slice(0, 200);
  const descriptionPt = (options.descriptionPt || '').trim().slice(0, 2000);
  const descriptionEn = descriptionPt
    ? resolveEnglishFromPortuguese(descriptionPt).slice(0, 2000)
    : '';

  const activeUser = await ensureFreshAdminToken(false);
  const uploadedByUid = activeUser?.uid || auth.currentUser?.uid || 'admin';
  const uploadedByEmail = activeUser?.email || auth.currentUser?.email || BOOTSTRAP_ADMIN_EMAIL;
  const cleanFileName = (file.name.trim() || 'imagem.jpg').slice(0, 240);
  const assetId = existingAssetId || makeMediaAssetId();

  const upsertMediaMetadata = async (
    metaPayload: Record<string, unknown>,
    newStoragePath?: string
  ) => {
    const assetRef = doc(db, 'media_assets', assetId);
    let previousStoragePath: string | undefined;
    await runWithFreshAuthRetry(async () => {
      if (existingAssetId) {
        await deleteMediaChunksOnly(assetId).catch(() => undefined);
        const existingSnap = await getDoc(assetRef).catch(() => null);
        const existingData = existingSnap?.exists() ? existingSnap.data() : undefined;
        const existingCreatedAt = existingData?.createdAt;
        const existingPublishedAt = existingData?.publishedAt;
        if (typeof existingData?.storagePath === 'string') {
          previousStoragePath = existingData.storagePath;
        }
        const finalPayload: Record<string, unknown> = {
          ...metaPayload,
          createdAt: existingCreatedAt || serverTimestamp(),
        };
        if (publishedBool) {
          finalPayload.publishedAt = existingPublishedAt || serverTimestamp();
        } else if (existingPublishedAt) {
          finalPayload.publishedAt = existingPublishedAt;
        }
        await setDoc(assetRef, finalPayload);
      } else {
        const finalPayload: Record<string, unknown> = {
          ...metaPayload,
          createdAt: serverTimestamp(),
        };
        if (publishedBool) {
          finalPayload.publishedAt = serverTimestamp();
        }
        await setDoc(assetRef, finalPayload);
      }
    });

    if (
      previousStoragePath &&
      previousStoragePath !== newStoragePath &&
      !previousStoragePath.startsWith('media_assets/')
    ) {
      await deleteStorageFile(previousStoragePath).catch(() => undefined);
    }
  };

  if (!isStorageCooldownActive()) {
    try {
      const storageRes = await uploadFileToStorage(
        'media/images',
        file,
        cleanFileName,
        contentType,
        (pct) => onProgress?.(10 + Math.round(pct * 0.85))
      );
      const metaPayload = {
        id: assetId,
        titlePt: safeTitle,
        titleEn,
        descriptionPt,
        descriptionEn,
        section,
        fileName: cleanFileName,
        contentType,
        fileSizeBytes: file.size,
        width,
        height,
        chunkCount: 0,
        url: storageRes.url,
        storagePath: storageRes.storagePath,
        uploadedByUid,
        uploadedByEmail,
        status: resolvedStatus,
        isPublished: publishedBool,
        updatedAt: serverTimestamp(),
      };
      await upsertMediaMetadata(metaPayload, storageRes.storagePath);
      notifyMediaAssetUpdated(assetId);
      onProgress?.(100);
      return {
        id: assetId,
        titlePt: safeTitle,
        titleEn,
        descriptionPt,
        descriptionEn,
        section,
        fileName: cleanFileName,
        contentType,
        fileSizeBytes: file.size,
        width,
        height,
        chunkCount: 0,
        url: storageRes.url,
        storagePath: storageRes.storagePath,
        uploadedByUid,
        uploadedByEmail,
        status: resolvedStatus,
        isPublished: publishedBool,
        publishedAt: publishedBool ? new Date().toISOString() : undefined,
        updatedAt: new Date().toISOString(),
      };
    } catch (err) {
      const code = getStorageErrorCode(err);
      if (!isStorageUnavailableError(code)) {
        throw err;
      }
    }
  }

  // Fallback to lossless original-byte Firestore chunks subcollection
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += RAW_CHUNK_BYTES) {
    const slice = bytes.subarray(offset, Math.min(offset + RAW_CHUNK_BYTES, bytes.length));
    chunks.push(uint8ArrayToBase64(slice));
  }
  onProgress?.(20);

  const url = `${FIRESTORE_MEDIA_PREFIX}${assetId}`;
  const storagePath = `media_assets/${assetId}`;

  const metaPayload = {
    id: assetId,
    titlePt: safeTitle,
    titleEn,
    descriptionPt,
    descriptionEn,
    section,
    fileName: cleanFileName,
    contentType,
    fileSizeBytes: file.size,
    width,
    height,
    chunkCount: chunks.length,
    url,
    storagePath,
    uploadedByUid,
    uploadedByEmail,
    status: resolvedStatus,
    isPublished: publishedBool,
    updatedAt: serverTimestamp(),
  };

  await upsertMediaMetadata(metaPayload, storagePath);

  try {
    const BATCH_LIMIT = 8;
    for (let start = 0; start < chunks.length; start += BATCH_LIMIT) {
      const end = Math.min(start + BATCH_LIMIT, chunks.length);
      await runWithFreshAuthRetry(async () => {
        const batch = writeBatch(db);
        for (let i = start; i < end; i++) {
          const chunkId = `c_${String(i).padStart(4, '0')}`;
          batch.set(doc(db, 'media_assets', assetId, 'chunks', chunkId), {
            index: i,
            data: chunks[i],
          });
        }
        await batch.commit();
      });
      onProgress?.(20 + Math.round((end / chunks.length) * 80));
    }
  } catch (err) {
    if (!existingAssetId) {
      await deleteFirestoreMediaAsset(assetId).catch(() => undefined);
    }
    throw err;
  }

  const oldCached = resolvedMediaUrlCache.get(url);
  if (oldCached) {
    try {
      URL.revokeObjectURL(oldCached);
    } catch {
      // Ignore revoke error
    }
  }
  const freshBlobUrl = URL.createObjectURL(new Blob([bytes], { type: contentType }));
  resolvedMediaUrlCache.set(url, freshBlobUrl);
  mediaMetaCache.set(url, { contentType, width, height });
  notifyMediaAssetUpdated(url);

  return {
    id: assetId,
    titlePt: safeTitle,
    titleEn,
    descriptionPt,
    descriptionEn,
    section,
    fileName: cleanFileName,
    contentType,
    fileSizeBytes: file.size,
    width,
    height,
    chunkCount: chunks.length,
    url,
    storagePath,
    uploadedByUid,
    uploadedByEmail,
    status: resolvedStatus,
    isPublished: publishedBool,
    publishedAt: publishedBool ? new Date().toISOString() : undefined,
    updatedAt: new Date().toISOString(),
  };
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
      getDocs(query(collection(db, 'media_assets', assetId, 'chunks'), limit(120))),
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
    if (metaData?.width && metaData?.height) {
      mediaMetaCache.set(trimmed, {
        contentType,
        width: metaData.width,
        height: metaData.height,
      });
    }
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

export async function deleteFirestoreFinanceFile(fileId: string): Promise<void> {
  if (!fileId) return;
  const cacheKey = `${FIRESTORE_FINANCE_PREFIX}${fileId}`;
  const prevUrl = resolvedFinanceFileCache.get(cacheKey);
  if (prevUrl) {
    try {
      URL.revokeObjectURL(prevUrl);
    } catch {
      // Ignore
    }
    resolvedFinanceFileCache.delete(cacheKey);
  }
  try {
    const chunksSnap = await getDocs(
      query(collection(db, 'finance_files', fileId, 'chunks'), limit(80))
    );
    const docs = chunksSnap.docs;
    for (let i = 0; i < docs.length; i += 25) {
      const batch = writeBatch(db);
      for (const d of docs.slice(i, i + 25)) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }
    await deleteDoc(doc(db, 'finance_files', fileId));
  } catch {
    // Ignore missing docs
  }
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

  if (!isStorageCooldownActive()) {
    try {
      const res = await uploadFileToStorage(
        'finance/receipts',
        file,
        cleanName,
        contentType,
        onProgress
      );
      return {
        url: res.url,
        storagePath: res.storagePath,
        fileName: cleanName,
        contentType,
      };
    } catch (err) {
      const code = getStorageErrorCode(err);
      if (!isStorageUnavailableError(code)) {
        throw err;
      }
    }
  }

  onProgress?.(10);
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += RAW_CHUNK_BYTES) {
    const slice = bytes.subarray(offset, Math.min(offset + RAW_CHUNK_BYTES, bytes.length));
    chunks.push(uint8ArrayToBase64(slice));
  }

  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const fileId = `finf_${randomPart}`;
  const activeUser = await ensureFreshAdminToken(false);
  const uploadedByUid = activeUser?.uid || auth.currentUser?.uid || 'admin';

  await runWithFreshAuthRetry(() =>
    setDoc(doc(db, 'finance_files', fileId), {
      id: fileId,
      fileName: cleanName,
      contentType,
      fileSizeBytes: file.size,
      chunkCount: chunks.length,
      uploadedByUid,
      createdAt: serverTimestamp(),
    })
  );

  onProgress?.(25);
  try {
    const BATCH_LIMIT = 8;
    for (let start = 0; start < chunks.length; start += BATCH_LIMIT) {
      const end = Math.min(start + BATCH_LIMIT, chunks.length);
      await runWithFreshAuthRetry(async () => {
        const batch = writeBatch(db);
        for (let i = start; i < end; i++) {
          const chunkId = `c_${String(i).padStart(4, '0')}`;
          batch.set(doc(db, 'finance_files', fileId, 'chunks', chunkId), {
            index: i,
            data: chunks[i],
          });
        }
        await batch.commit();
      });
      onProgress?.(25 + Math.round((end / chunks.length) * 75));
    }
  } catch (err) {
    await deleteFirestoreFinanceFile(fileId).catch(() => undefined);
    throw err;
  }

  const url = `${FIRESTORE_FINANCE_PREFIX}${fileId}`;
  const blobUrl = URL.createObjectURL(new Blob([bytes], { type: contentType }));
  resolvedFinanceFileCache.set(url, blobUrl);

  return {
    url,
    storagePath: `finance_files/${fileId}`,
    fileName: cleanName,
    contentType,
  };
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
      getDocs(query(collection(db, 'finance_files', fileId, 'chunks'), limit(80))),
    ]);
    const metaType = metaSnap?.exists()
      ? (metaSnap.data()?.contentType as string | undefined)
      : undefined;
    const contentType = metaType || contentTypeHint || 'application/pdf';
    const sorted = chunksSnap.docs
      .map((d) => d.data() as { index: number; data: string })
      .sort((a, b) => a.index - b.index);
    if (sorted.length === 0) {
      throw new Error('finance_file/not-found');
    }
    const byteParts = sorted.map((c) => base64ToUint8Array(c.data));
    const blobUrl = URL.createObjectURL(new Blob(byteParts, { type: contentType }));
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
  if (firestoreId) {
    await deleteFirestoreFinanceFile(firestoreId);
    return;
  }
  if (storagePath && !storagePath.startsWith('finance_files/')) {
    await deleteStorageFile(storagePath);
  }
}

testConnection();
