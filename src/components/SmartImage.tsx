import React, { useEffect, useState } from 'react';
import { ImageOff, Maximize2 } from 'lucide-react';
import { resolveMediaAssetUrl } from '../lib/firebase';
import { isSafeUrl, resolveMediaUrl } from '../lib/imageUtils';
import { cn } from '../lib/utils';
import { useTranslationEngine } from '../lib/translationProvider';

export interface SmartImageInfo {
  resolvedUrl: string;
  width: number;
  height: number;
}

interface SmartImageProps {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  mode?: 'contain' | 'decorative-bg';
  className?: string;
  imgClassName?: string;
  style?: React.CSSProperties;
  disableFallback?: boolean;
  cacheVersion?: string;
  onImageLoaded?: (info: SmartImageInfo) => void;
  onImageError?: () => void;
  onOpenFull?: (info: SmartImageInfo) => void;
  errorLabel?: string;
}

export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  fallbackSrc,
  alt,
  mode = 'contain',
  className = '',
  imgClassName = '',
  style,
  disableFallback = false,
  cacheVersion,
  onImageLoaded,
  onImageError,
  onOpenFull,
  errorLabel,
}) => {
  const { lang } = useTranslationEngine();
  const isEn = lang === 'en';
  const resolvedErrorLabel = errorLabel || (isEn ? 'Image unavailable' : 'Imagem indisponível');
  const fullViewLabel = isEn
    ? 'View full image in high resolution'
    : 'Ver imagem completa em alta resolução';
  const effectiveRawSrc =
    disableFallback || !fallbackSrc
      ? (src || '').trim()
      : resolveMediaUrl(src, fallbackSrc);

  const [resolvedUrl, setResolvedUrl] = useState<string>('');
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [dims, setDims] = useState<{ width: number; height: number } | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const onMediaUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ url?: string; assetId?: string }>).detail;
      if (!detail) return;
      if (
        (detail.url && effectiveRawSrc === detail.url) ||
        (detail.assetId && effectiveRawSrc.includes(detail.assetId))
      ) {
        setRefreshTick((t) => t + 1);
      }
    };
    window.addEventListener('church-media-updated', onMediaUpdated);
    return () => window.removeEventListener('church-media-updated', onMediaUpdated);
  }, [effectiveRawSrc]);

  useEffect(() => {
    let active = true;
    setUsedFallback(false);
    setDims(null);

    const target = effectiveRawSrc;
    if (!target || !isSafeUrl(target)) {
      if (!disableFallback && fallbackSrc && target !== fallbackSrc) {
        setUsedFallback(true);
        setResolvedUrl(fallbackSrc);
        setStatus('loading');
      } else {
        setResolvedUrl('');
        setStatus('error');
        onImageError?.();
      }
      return;
    }

    setStatus('loading');
    resolveMediaAssetUrl(target)
      .then((finalUrl) => {
        if (!active) return;
        setResolvedUrl(finalUrl);
      })
      .catch(() => {
        if (!active) return;
        if (!disableFallback && fallbackSrc && target !== fallbackSrc) {
          setUsedFallback(true);
          setResolvedUrl(fallbackSrc);
        } else {
          setResolvedUrl('');
          setStatus('error');
          onImageError?.();
        }
      });

    return () => {
      active = false;
    };
  }, [effectiveRawSrc, fallbackSrc, disableFallback, cacheVersion, refreshTick]);

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const width = img.naturalWidth || img.width || 0;
    const height = img.naturalHeight || img.height || 0;
    if (width <= 0 || height <= 0) {
      handleError();
      return;
    }
    setDims({ width, height });
    setStatus('loaded');
    onImageLoaded?.({ resolvedUrl, width, height });
  };

  const handleError = () => {
    if (!disableFallback && !usedFallback && fallbackSrc && resolvedUrl !== fallbackSrc) {
      setUsedFallback(true);
      setResolvedUrl(fallbackSrc);
      setStatus('loading');
      return;
    }
    setStatus('error');
    onImageError?.();
  };

  if (mode === 'decorative-bg') {
    if (!resolvedUrl || status === 'error') {
      return null;
    }
    return (
      <img
        src={resolvedUrl}
        alt={alt}
        loading="eager"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={handleLoad}
        onError={handleError}
        style={style}
        className={cn(
          'w-full h-full object-cover transition-opacity duration-300',
          status === 'loaded' ? 'opacity-100' : 'opacity-0',
          className,
          imgClassName
        )}
      />
    );
  }

  return (
    <div
      className={cn(
        'relative w-full flex items-center justify-center overflow-hidden bg-[#EAF3EF] dark:bg-[#11241C]',
        className
      )}
    >
      {status === 'loading' && (
        <div
          className="w-full min-h-[140px] flex items-center justify-center bg-[#EAF3EF] dark:bg-[#11241C] animate-pulse"
          aria-hidden="true"
        >
          <div className="w-8 h-8 rounded-full border-2 border-[#075B46] border-t-transparent animate-spin" />
        </div>
      )}

      {status === 'error' && (
        <div className="w-full min-h-[140px] px-4 py-3 flex flex-col items-center justify-center text-center gap-2 text-xs text-[#64766D] dark:text-[#B6C9BE] bg-[#EAF3EF] dark:bg-[#11241C]">
          <ImageOff size={22} className="text-[#64766D] dark:text-[#B6C9BE]" />
          <span>{resolvedErrorLabel}</span>
        </div>
      )}

      {resolvedUrl && status !== 'error' && (
        <img
          src={resolvedUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={handleLoad}
          onError={handleError}
          style={style}
          className={cn(
            'w-full h-auto max-w-full object-contain block mx-auto transition-opacity duration-300',
            status === 'loaded' ? 'opacity-100' : 'opacity-0 absolute inset-0 pointer-events-none',
            imgClassName
          )}
        />
      )}

      {onOpenFull && status === 'loaded' && dims && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenFull({ resolvedUrl, width: dims.width, height: dims.height });
          }}
          title={fullViewLabel}
          aria-label={fullViewLabel}
          className="absolute bottom-2.5 right-2.5 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl bg-[#064536]/80 dark:bg-[#0B1713]/80 hover:bg-[#075B46] dark:bg-[#16805E] text-white shadow-md backdrop-blur-sm transition-colors"
        >
          <Maximize2 size={16} />
        </button>
      )}
    </div>
  );
};
