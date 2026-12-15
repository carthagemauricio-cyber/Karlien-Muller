import { initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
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
import { MediaAsset, MediaAssetSection } from '../types';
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
const firestoreDb = getFirestoreInstance();

function getFirestoreInstance() {
  return getFirestoreWithDb(app, firebaseConfig.firestoreDatabaseId);
}

import { getFirestore as getFirestoreWithDb } from 'firebase/firestore';

export const db = firestoreDb;
export const auth = getAuth(app);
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

let storageBucketUnavailable = false;
const resolvedPdfUrlCache = new Map<string, string>();
const inFlightPdfLoads = new Map<string, Promise<string>>();
const resolvedMediaUrlCache = new Map<string, string>();
const inFlightMediaLoads = new Map<string, Promise<string>>();
const mediaMetaCache = new Map<string, { contentType: string; width: number; height: number }>();

export async function signInAdminWithGoogle() {
  try {
    return await signInWithPopup(auth, googleProvider);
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
    if (errorMessage.includes('Missing or insufficient permissions')) {
      toast.error(
        i18n.t(
          'common.permission_error',
          'Permissão insuficiente. Inicie sessão como administrador autorizado.'
        ),
        { duration: 5000 }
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
    code === 'storage/unauthenticated'
  );
}

export async function uploadFileToStorage(
  folder: 'library/pdfs' | 'library/covers' | 'media/images',
  file: Blob,
  originalName: string,
  contentType: string,
  onProgress?: (percent: number) => void
): Promise<{ url: string; storagePath: string }> {
  if (storageBucketUnavailable) {
    const unavailableErr = new Error('storage/bucket-not-found');
    (unavailableErr as Error & { code?: string }).code = 'storage/bucket-not-found';
    throw unavailableErr;
  }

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
      storageBucketUnavailable = true;
      const timeoutErr = new Error('storage/retry-limit-exceeded');
      (timeoutErr as Error & { code?: string }).code = 'storage/retry-limit-exceeded';
      reject(timeoutErr);
    }, 12000);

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
        if (isStorageUnavailableError(code)) {
          storageBucketUnavailable = true;
        }
        reject(err);
      },
      async () => {
        clearTimeout(timeoutId);
        try {
          const url = await getDownloadURL(task.snapshot.ref);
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

  await setDoc(fileDocRef, {
    id: fileId,
    fileName: (file.name.trim() || 'livro.pdf').slice(0, 240),
    contentType: 'application/pdf',
    fileSizeBytes: file.size,
    chunkCount: chunks.length,
    isPublished: Boolean(isPublished),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  onProgress?.(15);

  try {
    const BATCH_LIMIT = 8;
    for (let start = 0; start < chunks.length; start += BATCH_LIMIT) {
      const batch = writeBatch(db);
      const end = Math.min(start + BATCH_LIMIT, chunks.length);
      for (let i = start; i < end; i++) {
        const chunkId = `c_${String(i).padStart(4, '0')}`;
        batch.set(doc(db, 'book_files', fileId, 'chunks', chunkId), {
          index: i,
          data: chunks[i],
        });
      }
      await batch.commit();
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
  if (!storageBucketUnavailable) {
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
  const cacheKey = `${FIRESTORE_MEDIA_PREFIX}${assetId}`;
  const prevUrl = resolvedMediaUrlCache.get(cacheKey);
  if (prevUrl) {
    try {
      URL.revokeObjectURL(prevUrl);
    } catch {
      // Ignore revoke error
    }
    resolvedMediaUrlCache.delete(cacheKey);
  }
  mediaMetaCache.delete(cacheKey);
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
  isPublished: boolean;
  existingAssetId?: string;
  onProgress?: (percent: number) => void;
}): Promise<MediaAsset> {
  const { file, section, isPublished, existingAssetId, onProgress } = options;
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

  const uploadedByUid = auth.currentUser?.uid || 'admin';
  const uploadedByEmail = auth.currentUser?.email || BOOTSTRAP_ADMIN_EMAIL;
  const cleanFileName = (file.name.trim() || 'imagem.jpg').slice(0, 240);
  const assetId = existingAssetId || makeMediaAssetId();

  if (!storageBucketUnavailable) {
    try {
      const storageRes = await uploadFileToStorage(
        'media/images',
        file,
        cleanFileName,
        contentType,
        (pct) => onProgress?.(10 + Math.round(pct * 0.85))
      );
      const assetRef = doc(db, 'media_assets', assetId);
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
        isPublished: Boolean(isPublished),
        updatedAt: serverTimestamp(),
      };
      if (existingAssetId) {
        await deleteMediaChunksOnly(assetId).catch(() => undefined);
        await updateDoc(assetRef, metaPayload);
      } else {
        await setDoc(assetRef, { ...metaPayload, createdAt: serverTimestamp() });
      }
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
        isPublished: Boolean(isPublished),
        updatedAt: new Date().toISOString(),
      };
    } catch (err) {
      const code = getStorageErrorCode(err);
      if (!isStorageUnavailableError(code)) {
        throw err;
      }
    }
  }

  // Fallback to lossless original-byte Firestore chunks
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
  const assetRef = doc(db, 'media_assets', assetId);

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
    isPublished: Boolean(isPublished),
    updatedAt: serverTimestamp(),
  };

  if (existingAssetId) {
    await deleteMediaChunksOnly(assetId).catch(() => undefined);
    await updateDoc(assetRef, metaPayload);
  } else {
    await setDoc(assetRef, { ...metaPayload, createdAt: serverTimestamp() });
  }

  try {
    const BATCH_LIMIT = 8;
    for (let start = 0; start < chunks.length; start += BATCH_LIMIT) {
      const batch = writeBatch(db);
      const end = Math.min(start + BATCH_LIMIT, chunks.length);
      for (let i = start; i < end; i++) {
        const chunkId = `c_${String(i).padStart(4, '0')}`;
        batch.set(doc(db, 'media_assets', assetId, 'chunks', chunkId), {
          index: i,
          data: chunks[i],
        });
      }
      await batch.commit();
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
    isPublished: Boolean(isPublished),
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

testConnection();
