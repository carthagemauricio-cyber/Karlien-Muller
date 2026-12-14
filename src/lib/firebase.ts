import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  getDocFromServer,
  doc,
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

const app = initializeApp(firebaseConfig);
const firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export const db = firestoreDb;
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export const BOOTSTRAP_ADMIN_EMAIL = 'carthagemauricio@gmail.com';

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

export async function uploadFileToStorage(
  folder: 'library/pdfs' | 'library/covers',
  file: Blob,
  originalName: string,
  contentType: string,
  onProgress?: (percent: number) => void
): Promise<{ url: string; storagePath: string }> {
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
      const timeoutErr = new Error('storage/retry-limit-exceeded');
      (timeoutErr as Error & { code?: string }).code = 'storage/retry-limit-exceeded';
      reject(timeoutErr);
    }, 45000);

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0 && onProgress) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (err) => {
        clearTimeout(timeoutId);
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

export function getStorageErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code || '');
  }
  if (err instanceof Error) return err.message;
  return '';
}

export async function deleteStorageFile(storagePath?: string): Promise<void> {
  if (!storagePath || !storagePath.trim()) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Ignore missing or already-removed storage objects
  }
}

testConnection();
