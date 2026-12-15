export const OFFICIAL_LOGO_PATH = '/assets/aistudio/igreja_8261cc90.jpg';

export const FIRESTORE_MEDIA_PREFIX = 'firestore://media_assets/';
export const MAX_IMAGE_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB original image ceiling

export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export function isFirestoreMediaUrl(url?: string): boolean {
  if (!url) return false;
  return /^firestore:\/\/media_assets\/[a-zA-Z0-9_-]+$/.test(url.trim());
}

export function extractFirestoreMediaAssetId(
  url?: string,
  storagePath?: string
): string | null {
  const urlMatch = url?.trim().match(/^firestore:\/\/media_assets\/([a-zA-Z0-9_-]+)$/);
  if (urlMatch?.[1]) return urlMatch[1];
  const pathMatch = storagePath?.trim().match(/^media_assets\/([a-zA-Z0-9_-]+)$/);
  if (pathMatch?.[1]) return pathMatch[1];
  return null;
}

export function isSafeUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (isFirestoreMediaUrl(trimmed)) return true;
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.startsWith('blob:')) return true;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafePdfUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/^firestore:\/\/book_files\/[a-zA-Z0-9_-]+$/.test(trimmed)) return true;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function resolveMediaUrl(url: string | undefined, fallback: string): string {
  if (!url) return fallback;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('/src/assets/')) return fallback;
  return isSafeUrl(trimmed) ? trimmed : fallback;
}

export function validateImageFile(file: File): SupportedImageMime {
  if (file.size <= 0) {
    const err = new Error('image/empty');
    (err as Error & { code?: string }).code = 'image/empty';
    throw err;
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    const err = new Error('image/too-large');
    (err as Error & { code?: string }).code = 'image/too-large';
    throw err;
  }

  const mime = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();

  if (mime === 'image/jpeg' || mime === 'image/jpg' || /\.(jpe?g)$/.test(name)) {
    return 'image/jpeg';
  }
  if (mime === 'image/png' || /\.png$/.test(name)) {
    return 'image/png';
  }
  if (mime === 'image/webp' || /\.webp$/.test(name)) {
    return 'image/webp';
  }

  const err = new Error('image/invalid-type');
  (err as Error & { code?: string }).code = 'image/invalid-type';
  throw err;
}

export function readImageDimensions(
  blob: Blob
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width || 1;
      const height = img.naturalHeight || img.height || 1;
      URL.revokeObjectURL(objectUrl);
      resolve({ width, height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('image/decode-failed'));
    };
    img.src = objectUrl;
  });
}

export function formatBytes(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatAspectRatio(width?: number, height?: number): string {
  if (!width || !height || width <= 0 || height <= 0) return '';
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(Math.round(width), Math.round(height));
  const rw = Math.round(width / divisor);
  const rh = Math.round(height / divisor);
  if (rw <= 24 && rh <= 24) {
    return `${rw}:${rh}`;
  }
  return `${(width / height).toFixed(2)}:1`;
}

export async function compressImageFile(
  file: File,
  maxDimension = 720,
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 240000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.52);
        }
        if (dataUrl.length > 240000) {
          const smallCanvas = document.createElement('canvas');
          smallCanvas.width = Math.max(1, Math.round(width * 0.65));
          smallCanvas.height = Math.max(1, Math.round(height * 0.65));
          const smallCtx = smallCanvas.getContext('2d');
          if (smallCtx) {
            smallCtx.drawImage(img, 0, 0, smallCanvas.width, smallCanvas.height);
            dataUrl = smallCanvas.toDataURL('image/jpeg', 0.5);
          }
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
