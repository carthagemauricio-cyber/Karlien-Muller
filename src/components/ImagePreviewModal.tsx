import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Maximize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { resolveMediaAssetUrl } from '../lib/firebase';
import { formatAspectRatio, formatBytes, isSafeUrl } from '../lib/imageUtils';
import { downloadFileCrossPlatform, sanitizeDownloadFilename } from '../lib/downloadUtils';
import { TranslatedText, useTranslationEngine } from '../lib/translationProvider';

export interface PreviewImagePayload {
  url: string;
  title: string;
  description?: string;
  fileName?: string;
  contentType?: string;
  fileSizeBytes?: number;
  width?: number;
  height?: number;
  sectionLabel?: string;
  uploadedByEmail?: string;
}

interface ImagePreviewModalProps {
  image: PreviewImagePayload | null;
  onClose: () => void;
  showPublishCheck?: boolean;
}

export const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({
  image,
  onClose,
  showPublishCheck = true,
}) => {
  const { lang } = useTranslationEngine();
  const isEn = lang === 'en';
  const [resolvedUrl, setResolvedUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [downloading, setDownloading] = useState(false);
  const [naturalDims, setNaturalDims] = useState<{ width: number; height: number } | null>(
    null
  );
  const [previewMode, setPreviewMode] = useState<'full' | 'published-card'>('full');

  useEffect(() => {
    if (!image) {
      setResolvedUrl('');
      setNaturalDims(null);
      setZoom(100);
      setFailed(false);
      setPreviewMode('full');
      return;
    }

    let active = true;
    setLoading(true);
    setFailed(false);
    setZoom(100);
    setNaturalDims(
      image.width && image.height ? { width: image.width, height: image.height } : null
    );

    if (!isSafeUrl(image.url)) {
      setLoading(false);
      setFailed(true);
      return;
    }

    resolveMediaAssetUrl(image.url)
      .then((url) => {
        if (active) setResolvedUrl(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [image, onClose]);

  if (!image) return null;

  const width = naturalDims?.width || image.width;
  const height = naturalDims?.height || image.height;
  const aspectLabel = formatAspectRatio(width, height);
  const sizeLabel = formatBytes(image.fileSizeBytes);
  const formatLabel = image.contentType
    ? image.contentType.replace('image/', '').toUpperCase()
    : '';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#064536]/80 dark:bg-[#0B1713]/80 backdrop-blur-sm flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-preview-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#193328] rounded-xl border border-[#D6E5DC] dark:border-[#294638] max-w-5xl w-full max-h-[94vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-3.5 py-2 border-b border-[#D6E5DC] dark:border-[#294638] flex items-start justify-between gap-4 bg-[#EAF3EF] dark:bg-[#11241C]">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#075B46] dark:text-[#57C99E]">
              <Maximize2 size={13} />
              <span>
                {image.sectionLabel ? (
                  <TranslatedText text={image.sectionLabel} context="Website section label" />
                ) : isEn ? (
                  'Full-Resolution Preview'
                ) : (
                  'Pré-visualização em Resolução Completa'
                )}
              </span>
              {formatLabel && (
                <span className="px-2 py-0.5 rounded-md bg-[#DCECE5] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9]">
                  {formatLabel}
                </span>
              )}
              {width && height && (
                <span className="font-mono-tabular text-[#64766D] dark:text-[#B6C9BE]">
                  {width} × {height} px {aspectLabel ? `(${aspectLabel})` : ''}
                </span>
              )}
              {sizeLabel && (
                <span className="font-mono-tabular text-[#64766D] dark:text-[#B6C9BE]">· {sizeLabel}</span>
              )}
            </div>
            <h2
              id="image-preview-modal-title"
              className="font-display text-[15px] sm:text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5] truncate"
            >
              <TranslatedText text={image.title} context="Image title" />
            </h2>
            {image.uploadedByEmail && (
              <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                {isEn ? 'Uploaded by: ' : 'Carregada por: '}
                <strong className="text-[#243B32] dark:text-[#F4F8F5]">{image.uploadedByEmail}</strong>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close preview' : 'Fechar pré-visualização'}
            className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-xl hover:bg-[#DCECE5] dark:hover:bg-[#294638] text-[#243B32] dark:text-[#F4F8F5] shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        {/* Zoom & View Mode Toolbar */}
        <div className="px-3.5 py-2.5 border-b border-[#D6E5DC] dark:border-[#294638] bg-white dark:bg-[#193328] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewMode('full')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                previewMode === 'full'
                  ? 'brand-gradient-primary text-white'
                  : 'bg-[#DCECE5] dark:bg-[#11241C] text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#DCECE5] dark:hover:bg-[#294638]'
              }`}
            >
              {isEn ? 'Full Image (Original)' : 'Imagem Completa (Original)'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewMode('published-card');
                setZoom(100);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                previewMode === 'published-card'
                  ? 'brand-gradient-primary text-white'
                  : 'bg-[#DCECE5] dark:bg-[#11241C] text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#DCECE5] dark:hover:bg-[#294638]'
              }`}
            >
              {isEn ? 'Simulate Published Card' : 'Simular Cartão Publicado'}
            </button>
          </div>

          {previewMode === 'full' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(50, z - 25))}
                className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg border border-[#D6E5DC] dark:border-[#294638] hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
                aria-label={isEn ? 'Zoom out' : 'Diminuir zoom'}
              >
                <ZoomOut size={15} />
              </button>
              <span className="text-xs font-mono-tabular font-semibold text-[#243B32] dark:text-[#F4F8F5] w-12 text-center">
                {zoom}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(300, z + 25))}
                className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg border border-[#D6E5DC] dark:border-[#294638] hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
                aria-label={isEn ? 'Zoom in' : 'Aumentar zoom'}
              >
                <ZoomIn size={15} />
              </button>
              <button
                type="button"
                onClick={() => setZoom(100)}
                className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg border border-[#D6E5DC] dark:border-[#294638] hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
                aria-label={isEn ? 'Reset zoom to 100%' : 'Repor zoom a 100%'}
              >
                <RotateCcw size={15} />
              </button>
            </div>
          )}
        </div>

        {/* Viewport */}
        <div className="flex-1 overflow-auto bg-[#DCECE5] dark:bg-[#11241C] p-4 sm:p-3 flex items-center justify-center min-h-[320px]">
          {loading ? (
            <div className="flex flex-col items-center gap-3 text-sm text-[#64766D] dark:text-[#B6C9BE]">
              <div className="w-8 h-8 rounded-full border-2 border-[#075B46] border-t-transparent animate-spin" />
              <span>
                {isEn
                  ? 'Loading full-resolution image...'
                  : 'A carregar imagem em resolução completa...'}
              </span>
            </div>
          ) : failed || !resolvedUrl ? (
            <div className="text-center space-y-2 p-3">
              <p className="text-sm font-semibold text-[#B83232] dark:text-red-300">
                {isEn
                  ? 'Could not load this image.'
                  : 'Não foi possível carregar esta imagem.'}
              </p>
              <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                {isEn
                  ? 'Verify that the file or URL exists, or replace the image in the dashboard.'
                  : 'Verifique se o ficheiro ou URL existe ou substitua a imagem no painel.'}
              </p>
            </div>
          ) : previewMode === 'published-card' ? (
            <div className="max-w-md w-full sacred-surface rounded-xl overflow-hidden shadow-lg bg-white dark:bg-[#193328]">
              <div className="w-full bg-[#EAF3EF] dark:bg-[#11241C] border-b border-[#D6E5DC] dark:border-[#294638]">
                <img
                  src={resolvedUrl}
                  alt={image.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto max-w-full object-contain block mx-auto"
                />
              </div>
              <div className="p-3 space-y-1.5">
                <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  <TranslatedText text={image.title} context="Image title" />
                </h3>
                {image.description && (
                  <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
                    <TranslatedText text={image.description} context="Image description" />
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="overflow-auto max-w-full max-h-full flex items-center justify-center">
              <img
                src={resolvedUrl}
                alt={image.title}
                referrerPolicy="no-referrer"
                onLoad={(e) => {
                  const el = e.currentTarget;
                  if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                    setNaturalDims({ width: el.naturalWidth, height: el.naturalHeight });
                  }
                }}
                onError={() => setFailed(true)}
                style={{
                  width: zoom === 100 ? 'auto' : `${zoom}%`,
                  maxWidth: zoom <= 100 ? '100%' : 'none',
                  maxHeight: zoom === 100 ? '62vh' : 'none',
                }}
                className="h-auto object-contain rounded-xl shadow-md bg-white dark:bg-[#193328]"
              />
            </div>
          )}
        </div>

        {/* Description & Aspect-Ratio Verification Footer */}
        <div className="px-3.5 py-2 border-t border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            {image.description && (
              <p className="text-xs sm:text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
                <TranslatedText text={image.description} context="Image description" />
              </p>
            )}
            {showPublishCheck && !failed && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#075B46] dark:text-[#57C99E]">
                <CheckCircle2 size={14} />
                <span>
                  {isEn
                    ? `Original aspect ratio preserved (${aspectLabel || 'auto'}) — image 100% visible without cropping.`
                    : `Proporção original preservada (${aspectLabel || 'automática'}) — imagem 100% visível sem cortes ao publicar.`}
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {resolvedUrl && !failed && (
              <>
                <button
                  type="button"
                  disabled={downloading}
                  onClick={async () => {
                    setDownloading(true);
                    try {
                      const ext = image.contentType?.split('/')[1] || 'jpg';
                      const targetName = sanitizeDownloadFilename(
                        image.fileName || image.title || 'imagem-ministerio',
                        ext
                      );
                      await downloadFileCrossPlatform(resolvedUrl, targetName, image.contentType);
                    } catch {
                      toast.error(
                        isEn
                          ? 'Could not download the image.'
                          : 'Não foi possível transferir a imagem.'
                      );
                    } finally {
                      setDownloading(false);
                    }
                  }}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5] disabled:opacity-60"
                >
                  <Download size={14} />
                  <span>
                    {downloading
                      ? isEn
                        ? 'Downloading...'
                        : 'A transferir...'
                      : isEn
                        ? 'Download Original'
                        : 'Transferir Original'}
                  </span>
                </button>
                <a
                  href={resolvedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5]"
                >
                  <ExternalLink size={14} />
                  <span>{isEn ? 'Open Original' : 'Abrir Original'}</span>
                </a>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] px-4 py-2 rounded-xl bg-[#075B46] dark:bg-[#16805E] text-white text-xs font-semibold hover:bg-[#064536] dark:hover:bg-[#0B7659]"
            >
              {isEn ? 'Close' : 'Fechar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
