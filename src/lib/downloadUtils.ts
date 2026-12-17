import { useEffect, useState } from 'react';

export function isAndroidOrMobileBrowser(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|SamsungBrowser/i.test(ua)) {
    return true;
  }
  return Boolean(window.matchMedia?.('(pointer: coarse)')?.matches && window.innerWidth < 1024);
}

export function useIsMobileBrowser(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => isAndroidOrMobileBrowser());

  useEffect(() => {
    const update = () => setIsMobile(isAndroidOrMobileBrowser());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return isMobile;
}

export function sanitizeDownloadFilename(rawName: string, fallbackExt = ''): string {
  const clean = rawName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 100);
  if (!clean) {
    return fallbackExt ? `documento.${fallbackExt.replace(/^\./, '')}` : 'documento';
  }
  if (fallbackExt && !clean.toLowerCase().endsWith(`.${fallbackExt.replace(/^\./, '').toLowerCase()}`)) {
    return `${clean}.${fallbackExt.replace(/^\./, '')}`;
  }
  return clean;
}

function clickDownloadLink(href: string, fileName: string, openInNewTab = false): void {
  const link = document.createElement('a');
  link.href = href;
  if (!openInNewTab) {
    link.download = fileName;
  } else {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.download = fileName;
  }
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    try {
      document.body.removeChild(link);
    } catch {
      // Ignore if already removed
    }
  }, 250);
}

/**
 * Triggers a cross-platform file download for Blobs with a 60s URL lifetime
 * so Android Chrome / Samsung Internet DownloadManager can read the payload safely.
 */
export function saveBlobCrossPlatform(blob: Blob, fileName: string): void {
  const blobUrl = URL.createObjectURL(blob);
  clickDownloadLink(blobUrl, fileName, false);
  setTimeout(() => {
    try {
      URL.revokeObjectURL(blobUrl);
    } catch {
      // Ignore revoke errors
    }
  }, 60_000);
}

/**
 * Reliable file download across Android Chrome, Samsung Internet, iOS Safari, Firefox, and Desktop.
 * Converts CORS-accessible remote HTTPS URLs into local Blobs so Chrome honors the filename
 * instead of silently ignoring the `download` attribute or failing on cross-origin links.
 */
export async function downloadFileCrossPlatform(
  resolvedUrl: string,
  fileName: string,
  mimeTypeHint?: string
): Promise<'downloaded' | 'opened'> {
  const trimmed = resolvedUrl.trim();
  if (!trimmed) {
    throw new Error('download/empty-url');
  }

  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    clickDownloadLink(trimmed, fileName, false);
    return 'downloaded';
  }

  let sameOrigin = false;
  try {
    sameOrigin = new URL(trimmed, window.location.href).origin === window.location.origin;
  } catch {
    sameOrigin = false;
  }

  try {
    const response = await fetch(trimmed, {
      mode: sameOrigin ? 'same-origin' : 'cors',
      credentials: sameOrigin ? 'same-origin' : 'omit',
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const rawBlob = await response.blob();
    const typedBlob =
      !rawBlob.type && mimeTypeHint
        ? new Blob([rawBlob], { type: mimeTypeHint })
        : rawBlob;
    saveBlobCrossPlatform(typedBlob, fileName);
    return 'downloaded';
  } catch {
    // External host does not allow CORS blob fetch; open cleanly in new tab/viewer for OS download handling
    clickDownloadLink(trimmed, fileName, true);
    return 'opened';
  }
}
