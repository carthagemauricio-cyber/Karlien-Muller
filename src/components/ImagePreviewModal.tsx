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
      className="fixed inset-0 z-50 bg-[#102A43]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-preview-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl border border-slate-200 max-w-5xl w-full max-h-[94vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-slate-50">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#087F5B]">
              <Maximize2 size={13} />
              <span>{image.sectionLabel || 'Pré-visualização em Resolução Completa'}</span>
              {formatLabel && (
                <span className="px-2 py-0.5 rounded-md bg-[#EBF3FD] text-[#0756B8]">
                  {formatLabel}
                </span>
              )}
              {width && height && (
                <span className="font-mono-tabular text-[#486581]">
                  {width} × {height} px {aspectLabel ? `(${aspectLabel})` : ''}
                </span>
              )}
              {sizeLabel && (
                <span className="font-mono-tabular text-[#627D98]">· {sizeLabel}</span>
              )}
            </div>
            <h2
              id="image-preview-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-[#102A43] truncate"
            >
              {image.title}
            </h2>
            {image.uploadedByEmail && (
              <p className="text-xs text-[#627D98]">
                Carregada por: <strong className="text-[#102A43]">{image.uploadedByEmail}</strong>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar pré-visualização"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl hover:bg-slate-200 text-[#334E68] shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        {/* Zoom & View Mode Toolbar */}
        <div className="px-5 sm:px-7 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewMode('full')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                previewMode === 'full'
                  ? 'brand-gradient-primary text-white'
                  : 'bg-slate-100 text-[#334E68] hover:bg-slate-200'
              }`}
            >
              Imagem Completa (Original)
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
                  : 'bg-slate-100 text-[#334E68] hover:bg-slate-200'
              }`}
            >
              Simular Cartão Publicado
            </button>
          </div>

          {previewMode === 'full' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(50, z - 25))}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100 text-[#102A43]"
                aria-label="Diminuir zoom"
              >
                <ZoomOut size={15} />
              </button>
              <span className="text-xs font-mono-tabular font-semibold text-[#102A43] w-12 text-center">
                {zoom}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(300, z + 25))}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100 text-[#102A43]"
                aria-label="Aumentar zoom"
              >
                <ZoomIn size={15} />
              </button>
              <button
                type="button"
                onClick={() => setZoom(100)}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100 text-[#102A43]"
                aria-label="Repor zoom a 100%"
              >
                <RotateCcw size={15} />
              </button>
            </div>
          )}
        </div>

        {/* Viewport */}
        <div className="flex-1 overflow-auto bg-slate-100 p-4 sm:p-6 flex items-center justify-center min-h-[320px]">
          {loading ? (
            <div className="flex flex-col items-center gap-3 text-sm text-[#486581]">
              <div className="w-8 h-8 rounded-full border-2 border-[#087F5B] border-t-transparent animate-spin" />
              <span>A carregar imagem em resolução completa...</span>
            </div>
          ) : failed || !resolvedUrl ? (
            <div className="text-center space-y-2 p-6">
              <p className="text-sm font-semibold text-red-700">
                Não foi possível carregar esta imagem.
              </p>
              <p className="text-xs text-[#486581]">
                Verifique se o ficheiro ou URL existe ou substitua a imagem no painel.
              </p>
            </div>
          ) : previewMode === 'published-card' ? (
            <div className="max-w-md w-full sacred-surface rounded-3xl overflow-hidden shadow-lg bg-white">
              <div className="w-full bg-slate-50 border-b border-slate-200">
                <img
                  src={resolvedUrl}
                  alt={image.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto max-w-full object-contain block mx-auto"
                />
              </div>
              <div className="p-5 space-y-1.5">
                <h3 className="font-display text-xl font-bold text-[#102A43]">
                  {image.title}
                </h3>
                {image.description && (
                  <p className="text-sm text-[#334E68] leading-relaxed">
                    {image.description}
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
                className="h-auto object-contain rounded-xl shadow-md bg-white"
              />
            </div>
          )}
        </div>

        {/* Description & Aspect-Ratio Verification Footer */}
        <div className="px-5 sm:px-7 py-4 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            {image.description && (
              <p className="text-xs sm:text-sm text-[#334E68] leading-relaxed">
                {image.description}
              </p>
            )}
            {showPublishCheck && !failed && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F5B]">
                <CheckCircle2 size={14} />
                <span>
                  Proporção original preservada ({aspectLabel || 'automática'}) — imagem 100% visível sem cortes ao publicar.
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
                      toast.error('Não foi possível transferir a imagem.');
                    } finally {
                      setDownloading(false);
                    }
                  }}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-[#102A43] disabled:opacity-60"
                >
                  <Download size={14} />
                  <span>{downloading ? 'A transferir...' : 'Transferir Original'}</span>
                </button>
                <a
                  href={resolvedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-[#102A43]"
                >
                  <ExternalLink size={14} />
                  <span>Abrir Original</span>
                </a>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#102A43] text-white text-xs font-semibold hover:bg-[#1B3B5A]"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
