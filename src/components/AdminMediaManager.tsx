import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Maximize2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  ChurchEvent,
  DigitalBook,
  MediaAsset,
  MediaAssetSection,
  Ministry,
} from '../types';
import { useChurchStore } from '../store';
import { getStorageErrorCode, verifyImageLoadable } from '../lib/firebase';
import {
  formatAspectRatio,
  formatBytes,
  isSafeUrl,
  readImageDimensions,
  validateImageFile,
} from '../lib/imageUtils';
import { getLocalizedField } from '../lib/autoTranslate';
import { SmartImage } from './SmartImage';
import { ImagePreviewModal, PreviewImagePayload } from './ImagePreviewModal';
import { cn } from '../lib/utils';

type MediaFilter = 'all' | 'published' | 'gallery' | 'sections' | 'broken';

interface HealthStatus {
  checking: boolean;
  ok?: boolean;
  width?: number;
  height?: number;
  error?: string;
}

interface SectionImageSlot {
  key: string;
  sectionLabel: string;
  recordTitle: string;
  url: string;
  isPublished: boolean;
  sectionType: MediaAssetSection;
  onReplaceUrl: (nextUrl: string) => Promise<void>;
  onClearUrl?: () => Promise<void>;
}

const SECTION_LABELS: Record<MediaAssetSection, string> = {
  gallery: 'Galeria do Ministério',
  event: 'Eventos e Cartazes',
  ministry: 'Ministérios',
  library: 'Capas da Biblioteca',
  institutional: 'Institucional / Logo / Liderança',
};

export const AdminMediaManager: React.FC = () => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';
  const {
    siteContent,
    ministries,
    events,
    books,
    mediaAssets,
    saveSiteContent,
    saveMinistry,
    saveEvent,
    saveBook,
    uploadMediaAsset,
    updateMediaAssetMeta,
    toggleMediaAssetPublished,
    deleteMediaAsset,
  } = useChurchStore();

  const [filter, setFilter] = useState<MediaFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewPayload, setPreviewPayload] = useState<PreviewImagePayload | null>(null);

  // New upload state with local pre-publish preview
  const [showUploader, setShowUploader] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState('');
  const [pendingDims, setPendingDims] = useState<{ width: number; height: number } | null>(
    null
  );
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newSection, setNewSection] = useState<MediaAssetSection>('gallery');
  const [newPublished, setNewPublished] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Editing existing media asset metadata
  const [editingAsset, setEditingAsset] = useState<{
    id: string;
    titlePt: string;
    descriptionPt: string;
    section: MediaAssetSection;
    isPublished: boolean;
  } | null>(null);
  const [savingMeta, setSavingMeta] = useState(false);

  // Replacement & deletion tracking
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Image health check map
  const [healthMap, setHealthMap] = useState<Record<string, HealthStatus>>({});
  const [scanningAll, setScanningAll] = useState(false);

  const sectionSlots = useMemo<SectionImageSlot[]>(() => {
    const slots: SectionImageSlot[] = [
      {
        key: 'site_logo',
        sectionLabel: 'Institucional',
        recordTitle: 'Logo Oficial do Ministério',
        url: siteContent.logoImageUrl || '',
        isPublished: true,
        sectionType: 'institutional',
        onReplaceUrl: async (nextUrl) => {
          await saveSiteContent({ ...siteContent, logoImageUrl: nextUrl });
        },
      },
      {
        key: 'site_hero',
        sectionLabel: 'Institucional',
        recordTitle: 'Imagem Principal (Hero)',
        url: siteContent.heroImageUrl || '',
        isPublished: true,
        sectionType: 'institutional',
        onReplaceUrl: async (nextUrl) => {
          await saveSiteContent({ ...siteContent, heroImageUrl: nextUrl });
        },
        onClearUrl: async () => {
          await saveSiteContent({ ...siteContent, heroImageUrl: '' });
        },
      },
      {
        key: 'site_leadership',
        sectionLabel: 'Institucional',
        recordTitle: 'Foto da Liderança Pastoral',
        url: siteContent.leadershipImageUrl || '',
        isPublished: true,
        sectionType: 'institutional',
        onReplaceUrl: async (nextUrl) => {
          await saveSiteContent({ ...siteContent, leadershipImageUrl: nextUrl });
        },
        onClearUrl: async () => {
          await saveSiteContent({ ...siteContent, leadershipImageUrl: '' });
        },
      },
    ];

    ministries.forEach((m: Ministry) => {
      slots.push({
        key: `min_${m.id}`,
        sectionLabel: 'Ministério',
        recordTitle: getLocalizedField(lang, m.namePt, m.nameEn),
        url: m.imageUrl || '',
        isPublished: m.isPublished,
        sectionType: 'ministry',
        onReplaceUrl: async (nextUrl) => {
          await saveMinistry({ ...m, imageUrl: nextUrl });
        },
        onClearUrl: async () => {
          await saveMinistry({ ...m, imageUrl: '' });
        },
      });
    });

    events.forEach((ev: ChurchEvent) => {
      slots.push({
        key: `ev_${ev.id}`,
        sectionLabel: 'Evento',
        recordTitle: getLocalizedField(lang, ev.titlePt, ev.titleEn),
        url: ev.imageUrl || '',
        isPublished: ev.isPublished,
        sectionType: 'event',
        onReplaceUrl: async (nextUrl) => {
          await saveEvent({ ...ev, imageUrl: nextUrl });
        },
        onClearUrl: async () => {
          await saveEvent({ ...ev, imageUrl: '' });
        },
      });
    });

    books.forEach((b: DigitalBook) => {
      slots.push({
        key: `book_${b.id}`,
        sectionLabel: 'Capa de Livro',
        recordTitle: getLocalizedField(lang, b.titlePt, b.titleEn),
        url: b.coverImageUrl || '',
        isPublished: b.isPublished,
        sectionType: 'library',
        onReplaceUrl: async (nextUrl) => {
          await saveBook({ ...b, coverImageUrl: nextUrl });
        },
        onClearUrl: async () => {
          await saveBook({ ...b, coverImageUrl: '', coverStoragePath: '' });
        },
      });
    });

    return slots;
  }, [siteContent, ministries, events, books, lang]);

  const clearPendingUpload = () => {
    if (pendingPreviewUrl) {
      try {
        URL.revokeObjectURL(pendingPreviewUrl);
      } catch {
        // Ignore revoke errors
      }
    }
    setPendingFile(null);
    setPendingPreviewUrl('');
    setPendingDims(null);
    setNewTitle('');
    setNewDesc('');
    setNewSection('gallery');
    setNewPublished(true);
    setUploadProgress(0);
  };

  const handleSelectNewFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      validateImageFile(file);
      const dims = await readImageDimensions(file);
      if (pendingPreviewUrl) {
        try {
          URL.revokeObjectURL(pendingPreviewUrl);
        } catch {
          // Ignore revoke error
        }
      }
      const objectUrl = URL.createObjectURL(file);
      setPendingFile(file);
      setPendingPreviewUrl(objectUrl);
      setPendingDims(dims);
      if (!newTitle.trim()) {
        setNewTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
      }
    } catch (err) {
      const code = getStorageErrorCode(err);
      if (code === 'image/invalid-type') {
        toast.error('Formato não suportado. Utilize apenas JPG, JPEG, PNG ou WebP.');
      } else if (code === 'image/too-large') {
        toast.error('A imagem excede o limite de 15 MB.');
      } else {
        toast.error('Não foi possível ler a imagem seleccionada.');
      }
    }
  };

  const handleConfirmUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingFile) {
      toast.error('Seleccione uma imagem JPG, PNG ou WebP primeiro.');
      return;
    }
    if (!newTitle.trim()) {
      toast.error('Indique o título da imagem.');
      return;
    }
    setUploading(true);
    setUploadProgress(0);
    try {
      await uploadMediaAsset({
        file: pendingFile,
        section: newSection,
        titlePt: newTitle.trim(),
        descriptionPt: newDesc.trim(),
        isPublished: newPublished,
        onProgress: setUploadProgress,
      });
      toast.success(t('admin.savedSuccess'));
      clearPendingUpload();
      setShowUploader(false);
    } catch (err) {
      const code = getStorageErrorCode(err);
      toast.error(
        code
          ? `Falha ao carregar imagem (${code}).`
          : 'Não foi possível guardar a imagem.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleReplaceAssetFile = async (asset: MediaAsset, file: File) => {
    setReplacingId(asset.id);
    try {
      await uploadMediaAsset({
        file,
        section: asset.section,
        titlePt: asset.titlePt,
        descriptionPt: asset.descriptionPt,
        isPublished: asset.isPublished,
        existingAssetId: asset.id,
      });
      setHealthMap((prev) => {
        const copy = { ...prev };
        delete copy[`asset_${asset.id}`];
        return copy;
      });
      toast.success('Imagem substituída com sucesso na resolução original!');
    } catch (err) {
      const code = getStorageErrorCode(err);
      if (code === 'image/invalid-type') {
        toast.error('Formato não suportado. Utilize JPG, JPEG, PNG ou WebP.');
      } else if (code === 'image/too-large') {
        toast.error('A imagem excede o limite de 15 MB.');
      } else {
        toast.error('Falha ao substituir a imagem.');
      }
    } finally {
      setReplacingId(null);
    }
  };

  const handleReplaceSectionSlot = async (slot: SectionImageSlot, file: File) => {
    setReplacingId(slot.key);
    try {
      const uploaded = await uploadMediaAsset({
        file,
        section: slot.sectionType,
        titlePt: slot.recordTitle,
        isPublished: slot.isPublished,
      });
      await slot.onReplaceUrl(uploaded.url);
      setHealthMap((prev) => ({
        ...prev,
        [slot.key]: {
          checking: false,
          ok: true,
          width: uploaded.width,
          height: uploaded.height,
        },
      }));
      toast.success('Imagem da secção substituída com sucesso!');
    } catch (err) {
      const code = getStorageErrorCode(err);
      if (code === 'image/invalid-type') {
        toast.error('Formato não suportado. Utilize JPG, JPEG, PNG ou WebP.');
      } else if (code === 'image/too-large') {
        toast.error('A imagem excede o limite de 15 MB.');
      } else {
        toast.error('Falha ao actualizar a imagem da secção.');
      }
    } finally {
      setReplacingId(null);
    }
  };

  const runHealthScan = async () => {
    setScanningAll(true);
    try {
      const checks: { id: string; url: string }[] = [
        ...mediaAssets.map((a) => ({ id: `asset_${a.id}`, url: a.url })),
        ...sectionSlots
          .filter((s) => Boolean(s.url.trim()))
          .map((s) => ({ id: s.key, url: s.url })),
      ];

      for (const item of checks) {
        setHealthMap((prev) => ({ ...prev, [item.id]: { checking: true } }));
        const res = await verifyImageLoadable(item.url);
        setHealthMap((prev) => ({
          ...prev,
          [item.id]: {
            checking: false,
            ok: res.ok,
            width: res.width,
            height: res.height,
            error: res.error,
          },
        }));
      }
      toast.success('Verificação de integridade das imagens concluída.');
    } finally {
      setScanningAll(false);
    }
  };

  const brokenAssetCount = mediaAssets.filter(
    (a) => healthMap[`asset_${a.id}`]?.ok === false || !isSafeUrl(a.url)
  ).length;
  const brokenSlotCount = sectionSlots.filter(
    (s) =>
      (s.url.trim() !== '' && healthMap[s.key]?.ok === false) ||
      (s.url.trim() !== '' && !isSafeUrl(s.url))
  ).length;
  const missingSlotCount = sectionSlots.filter((s) => !s.url.trim()).length;

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mediaAssets.filter((a) => {
      if (filter === 'published' && !a.isPublished) return false;
      if (filter === 'gallery' && a.section !== 'gallery') return false;
      if (filter === 'broken') {
        const status = healthMap[`asset_${a.id}`];
        const isBroken = status?.ok === false || !isSafeUrl(a.url);
        if (!isBroken) return false;
      }
      if (!q) return true;
      return (
        a.titlePt.toLowerCase().includes(q) ||
        (a.descriptionPt || '').toLowerCase().includes(q) ||
        a.fileName.toLowerCase().includes(q) ||
        a.uploadedByEmail.toLowerCase().includes(q)
      );
    });
  }, [mediaAssets, filter, searchQuery, healthMap]);

  const filteredSlots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sectionSlots.filter((s) => {
      if (filter === 'published' && (!s.isPublished || !s.url.trim())) return false;
      if (filter === 'broken') {
        const status = healthMap[s.key];
        const isBrokenOrMissing =
          !s.url.trim() || status?.ok === false || !isSafeUrl(s.url);
        if (!isBrokenOrMissing) return false;
      }
      if (!q) return true;
      return (
        s.recordTitle.toLowerCase().includes(q) ||
        s.sectionLabel.toLowerCase().includes(q)
      );
    });
  }, [sectionSlots, filter, searchQuery, healthMap]);

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-ivory-200 bg-ivory-50 text-sm text-espresso-900 focus:outline-none focus:border-champagne-500';
  const labelClass = 'block text-xs font-semibold uppercase tracking-wider text-espresso-700 mb-1';

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-espresso-900">
            {t('admin.tabMedia')}
          </h2>
          <p className="text-xs sm:text-sm text-espresso-600 mt-1">
            {t('admin.mediaSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={scanningAll}
            onClick={runHealthScan}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-ivory-300 bg-white hover:bg-ivory-100 text-xs sm:text-sm font-semibold text-espresso-900 disabled:opacity-60"
          >
            <Activity size={16} className={scanningAll ? 'animate-pulse text-champagne-700' : ''} />
            <span>
              {scanningAll ? 'A verificar imagens...' : 'Verificar Imagens Quebradas'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (showUploader) {
                clearPendingUpload();
              }
              setShowUploader((prev) => !prev);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-espresso-900 text-ivory-50 hover:bg-espresso-800 text-xs sm:text-sm font-semibold"
          >
            <Plus size={16} />
            <span>{t('admin.mediaUploadBtn')}</span>
          </button>
        </div>
      </div>

      {/* Summary Diagnostics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sacred-surface rounded-2xl p-4 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-espresso-500">
            Imagens na Nuvem
          </p>
          <p className="font-display text-3xl font-bold text-espresso-900 font-mono-tabular">
            {mediaAssets.length}
          </p>
        </div>
        <div className="sacred-surface rounded-2xl p-4 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-espresso-500">
            Publicadas
          </p>
          <p className="font-display text-3xl font-bold text-emerald-700 font-mono-tabular">
            {mediaAssets.filter((a) => a.isPublished).length}
          </p>
        </div>
        <div className="sacred-surface rounded-2xl p-4 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-espresso-500">
            Espaços nas Secções
          </p>
          <p className="font-display text-3xl font-bold text-espresso-900 font-mono-tabular">
            {sectionSlots.length}
          </p>
        </div>
        <div className="sacred-surface rounded-2xl p-4 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-espresso-500">
            Indisponíveis / Sem Imagem
          </p>
          <p
            className={cn(
              'font-display text-3xl font-bold font-mono-tabular',
              brokenAssetCount + brokenSlotCount > 0 ? 'text-red-700' : 'text-champagne-700'
            )}
          >
            {brokenAssetCount + brokenSlotCount} / {missingSlotCount} vazias
          </p>
        </div>
      </div>

      {/* Pre-Publish Upload & Inspection Panel */}
      {showUploader && (
        <form
          onSubmit={handleConfirmUpload}
          className="sacred-surface rounded-3xl p-6 sm:p-7 space-y-5 border-champagne-400"
        >
          <div className="flex items-center justify-between border-b border-ivory-200 pb-3">
            <div>
              <h3 className="font-display text-xl font-bold text-espresso-900">
                Carregar e Pré-visualizar Imagem Antes de Publicar
              </h3>
              <p className="text-xs text-espresso-600 mt-0.5">
                Formatos aceites: JPG, JPEG, PNG e WebP (até 15 MB). A imagem é guardada na resolução original sem cortes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                clearPendingUpload();
                setShowUploader(false);
              }}
              className="p-2 rounded-lg hover:bg-ivory-100 text-espresso-700"
              aria-label={t('common.cancel')}
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* File & Live Uncropped Preview */}
            <div className="lg:col-span-5 space-y-3">
              <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-champagne-500 hover:bg-champagne-400 text-espresso-900 text-xs sm:text-sm font-bold cursor-pointer transition-colors">
                <Upload size={16} />
                <span>
                  {pendingFile ? 'Escolher Outra Imagem' : 'Seleccionar Ficheiro (JPG, PNG, WebP)'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  onChange={handleSelectNewFile}
                  className="sr-only"
                  disabled={uploading}
                />
              </label>

              {pendingPreviewUrl ? (
                <div className="rounded-2xl border border-ivory-200 bg-ivory-100 overflow-hidden">
                  <img
                    src={pendingPreviewUrl}
                    alt={newTitle || 'Pré-visualização'}
                    className="w-full h-auto max-h-80 object-contain block mx-auto"
                  />
                  <div className="p-3 bg-white border-t border-ivory-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="text-espresso-700 font-mono-tabular">
                      {pendingDims && (
                        <span>
                          {pendingDims.width} × {pendingDims.height} px ·{' '}
                          {formatAspectRatio(pendingDims.width, pendingDims.height)}
                        </span>
                      )}
                      {pendingFile && (
                        <span className="text-espresso-500">
                          {' '}
                          · {formatBytes(pendingFile.size)}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewPayload({
                          url: pendingPreviewUrl,
                          title: newTitle.trim() || pendingFile?.name || 'Pré-visualização',
                          description: newDesc.trim(),
                          fileName: pendingFile?.name,
                          contentType: pendingFile?.type,
                          fileSizeBytes: pendingFile?.size,
                          width: pendingDims?.width,
                          height: pendingDims?.height,
                          sectionLabel: SECTION_LABELS[newSection],
                        })
                      }
                      className="inline-flex items-center gap-1.5 font-semibold text-champagne-800 hover:text-espresso-900"
                    >
                      <Maximize2 size={14} />
                      <span>Zoom & Verificação</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-ivory-300 bg-ivory-50 p-8 text-center text-xs text-espresso-500 space-y-2">
                  <ImageIcon size={28} className="mx-auto text-champagne-600" />
                  <p>
                    Seleccione uma imagem para pré-visualizar o resultado final completo antes de publicar.
                  </p>
                </div>
              )}
            </div>

            {/* Metadata Fields (Portuguese Only) */}
            <div className="lg:col-span-7 space-y-4">
              <div>
                <label className={labelClass}>Título da Imagem *</label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ex.: Cartaz da Conferência de Avivamento"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Secção / Destino</label>
                <select
                  value={newSection}
                  onChange={(e) => setNewSection(e.target.value as MediaAssetSection)}
                  className={inputClass}
                >
                  <option value="gallery">{SECTION_LABELS.gallery} (Exibida em Eventos & Notícias)</option>
                  <option value="event">{SECTION_LABELS.event}</option>
                  <option value="ministry">{SECTION_LABELS.ministry}</option>
                  <option value="library">{SECTION_LABELS.library}</option>
                  <option value="institutional">{SECTION_LABELS.institutional}</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Descrição (Opcional)</label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Descrição ou legenda visível para os visitantes..."
                  className={inputClass}
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-espresso-800">
                <input
                  type="checkbox"
                  checked={newPublished}
                  onChange={(e) => setNewPublished(e.target.checked)}
                />
                <span>Publicar imediatamente após o carregamento</span>
              </label>

              {uploading && (
                <div className="w-full h-2 rounded-full bg-ivory-200 overflow-hidden">
                  <div
                    className="h-full bg-champagne-600 transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    clearPendingUpload();
                    setShowUploader(false);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-ivory-300 text-sm font-semibold"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={uploading || !pendingFile}
                  className="px-6 py-2.5 rounded-xl bg-espresso-900 text-ivory-50 text-sm font-semibold hover:bg-espresso-800 disabled:opacity-60"
                >
                  {uploading ? `A guardar (${uploadProgress}%)...` : 'Guardar e Publicar Imagem'}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Search & Filter Controls */}
      <div className="sacred-surface rounded-2xl p-4 flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'Todas as Imagens' },
              { id: 'published', label: 'Publicadas' },
              { id: 'gallery', label: 'Galeria do Ministério' },
              { id: 'sections', label: 'Secções do Site' },
              { id: 'broken', label: 'Quebradas / Indisponíveis' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                'px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors',
                filter === tab.id
                  ? 'bg-espresso-900 text-ivory-50'
                  : 'bg-ivory-50 border border-ivory-200 text-espresso-700 hover:border-champagne-400'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-espresso-500"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Pesquisar por título, ficheiro ou autor..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-ivory-200 bg-ivory-50 text-xs sm:text-sm text-espresso-900 focus:outline-none focus:border-champagne-500"
          />
        </div>
      </div>

      {/* Edit Metadata Modal / Inline Form */}
      {editingAsset && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!editingAsset.titlePt.trim()) return;
            setSavingMeta(true);
            try {
              await updateMediaAssetMeta(editingAsset.id, editingAsset);
              setEditingAsset(null);
              toast.success(t('admin.savedSuccess'));
            } catch {
              // Handled via handleFirestoreError
            } finally {
              setSavingMeta(false);
            }
          }}
          className="sacred-surface rounded-3xl p-6 space-y-4 border-champagne-400"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-bold text-espresso-900">
              Editar Informações da Imagem
            </h3>
            <button
              type="button"
              onClick={() => setEditingAsset(null)}
              className="p-1.5 rounded-lg hover:bg-ivory-100"
            >
              <X size={18} />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Título *</label>
              <input
                required
                maxLength={200}
                value={editingAsset.titlePt}
                onChange={(e) =>
                  setEditingAsset({ ...editingAsset, titlePt: e.target.value })
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Secção</label>
              <select
                value={editingAsset.section}
                onChange={(e) =>
                  setEditingAsset({
                    ...editingAsset,
                    section: e.target.value as MediaAssetSection,
                  })
                }
                className={inputClass}
              >
                <option value="gallery">{SECTION_LABELS.gallery}</option>
                <option value="event">{SECTION_LABELS.event}</option>
                <option value="ministry">{SECTION_LABELS.ministry}</option>
                <option value="library">{SECTION_LABELS.library}</option>
                <option value="institutional">{SECTION_LABELS.institutional}</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Descrição</label>
              <textarea
                rows={2}
                maxLength={2000}
                value={editingAsset.descriptionPt}
                onChange={(e) =>
                  setEditingAsset({ ...editingAsset, descriptionPt: e.target.value })
                }
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm text-espresso-800">
              <input
                type="checkbox"
                checked={editingAsset.isPublished}
                onChange={(e) =>
                  setEditingAsset({ ...editingAsset, isPublished: e.target.checked })
                }
              />
              <span>{t('common.published')}</span>
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingAsset(null)}
                className="px-4 py-2 rounded-xl border border-ivory-300 text-sm font-semibold"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={savingMeta}
                className="px-5 py-2 rounded-xl bg-espresso-900 text-ivory-50 text-sm font-semibold"
              >
                {savingMeta ? t('common.saving') : t('common.save')}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Media Assets Library (All Uploaded & Published Images Across Admins) */}
      {filter !== 'sections' && (
        <section className="space-y-4">
          <h3 className="font-display text-2xl font-bold text-espresso-900">
            Repositório de Imagens Originais ({filteredAssets.length})
          </h3>

          {filteredAssets.length === 0 ? (
            <div className="sacred-surface rounded-2xl p-8 text-center text-sm text-espresso-600">
              Nenhuma imagem encontrada nesta vista. Carregue uma imagem acima ou carregue imagens nas secções do painel.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
              {filteredAssets.map((asset) => {
                const health = healthMap[`asset_${asset.id}`];
                const isReplacing = replacingId === asset.id;
                const ratioLabel = formatAspectRatio(asset.width, asset.height);
                return (
                  <article
                    key={asset.id}
                    className="sacred-surface rounded-3xl overflow-hidden flex flex-col"
                  >
                    <div className="w-full bg-ivory-100 border-b border-ivory-200 overflow-hidden">
                      <SmartImage
                        src={asset.url}
                        alt={asset.titlePt}
                        disableFallback
                        imgClassName="max-h-[340px]"
                        onOpenFull={() =>
                          setPreviewPayload({
                            url: asset.url,
                            title: asset.titlePt,
                            description: asset.descriptionPt,
                            fileName: asset.fileName,
                            contentType: asset.contentType,
                            fileSizeBytes: asset.fileSizeBytes,
                            width: asset.width,
                            height: asset.height,
                            sectionLabel: SECTION_LABELS[asset.section],
                            uploadedByEmail: asset.uploadedByEmail,
                          })
                        }
                      />
                    </div>

                    <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                          <span className="uppercase tracking-wider text-champagne-700">
                            {SECTION_LABELS[asset.section]}
                          </span>
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-md',
                              asset.isPublished
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-ivory-200 text-espresso-700'
                            )}
                          >
                            {asset.isPublished ? t('common.published') : t('common.draft')}
                          </span>
                          {health && !health.checking && (
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 px-2 py-0.5 rounded-md',
                                health.ok
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-red-50 text-red-700'
                              )}
                            >
                              {health.ok ? (
                                <>
                                  <CheckCircle2 size={11} />
                                  <span>OK</span>
                                </>
                              ) : (
                                <>
                                  <AlertTriangle size={11} />
                                  <span>{health.error || 'Quebrada'}</span>
                                </>
                              )}
                            </span>
                          )}
                        </div>

                        <h4 className="font-display text-xl font-bold text-espresso-900 leading-snug">
                          {asset.titlePt}
                        </h4>
                        {asset.descriptionPt && (
                          <p className="text-xs text-espresso-700 leading-relaxed line-clamp-3">
                            {asset.descriptionPt}
                          </p>
                        )}

                        <div className="text-[11px] text-espresso-500 space-y-0.5 pt-1 font-mono-tabular">
                          <p className="truncate">
                            {asset.fileName} · {asset.contentType.replace('image/', '').toUpperCase()}
                          </p>
                          <p>
                            {asset.width} × {asset.height} px ({ratioLabel}) ·{' '}
                            {formatBytes(asset.fileSizeBytes)}
                          </p>
                          <p className="font-sans truncate">
                            Carregada por: <span className="text-espresso-700">{asset.uploadedByEmail}</span>
                          </p>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="pt-3 border-t border-ivory-200 space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewPayload({
                                url: asset.url,
                                title: asset.titlePt,
                                description: asset.descriptionPt,
                                fileName: asset.fileName,
                                contentType: asset.contentType,
                                fileSizeBytes: asset.fileSizeBytes,
                                width: asset.width,
                                height: asset.height,
                                sectionLabel: SECTION_LABELS[asset.section],
                                uploadedByEmail: asset.uploadedByEmail,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-ivory-100 hover:bg-champagne-200 text-xs font-semibold text-espresso-900"
                          >
                            <Maximize2 size={13} />
                            <span>Zoom</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setEditingAsset({
                                id: asset.id,
                                titlePt: asset.titlePt,
                                descriptionPt: asset.descriptionPt || '',
                                section: asset.section,
                                isPublished: asset.isPublished,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-ivory-100 hover:bg-champagne-200 text-xs font-semibold text-espresso-900"
                          >
                            <Edit3 size={13} />
                            <span>{t('common.edit')}</span>
                          </button>

                          <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-ivory-100 hover:bg-champagne-200 text-xs font-semibold text-espresso-900 cursor-pointer">
                            <RefreshCw size={13} className={isReplacing ? 'animate-spin' : ''} />
                            <span>{isReplacing ? 'A substituir...' : 'Substituir'}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                              disabled={isReplacing}
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (file) handleReplaceAssetFile(asset, file);
                              }}
                            />
                          </label>

                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await toggleMediaAssetPublished(asset.id, !asset.isPublished);
                                toast.success(t('admin.savedSuccess'));
                              } catch {
                                // Handled via handleFirestoreError
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-ivory-100 hover:bg-champagne-200 text-xs font-semibold text-espresso-900"
                          >
                            {asset.isPublished ? <EyeOff size={13} /> : <Eye size={13} />}
                            <span>{asset.isPublished ? 'Despublicar' : 'Publicar'}</span>
                          </button>
                        </div>

                        {confirmDeleteId === asset.id ? (
                          <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-red-50 border border-red-200 text-xs">
                            <span className="font-semibold text-red-800">Eliminar imagem?</span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded-lg bg-white text-espresso-800 font-semibold"
                              >
                                Não
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await deleteMediaAsset(asset);
                                    setConfirmDeleteId(null);
                                    toast.success(t('admin.deletedSuccess'));
                                  } catch {
                                    // Handled via handleFirestoreError
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-red-700 text-white font-semibold"
                              >
                                Confirmar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(asset.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline pt-1"
                          >
                            <Trash2 size={13} />
                            <span>{t('common.delete')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Section-Linked Images Across Entire Website */}
      {(filter === 'all' || filter === 'sections' || filter === 'broken' || filter === 'published') && (
        <section className="space-y-4 pt-4 border-t border-ivory-200">
          <div>
            <h3 className="font-display text-2xl font-bold text-espresso-900">
              Imagens Vinculadas às Secções do Site ({filteredSlots.length})
            </h3>
            <p className="text-xs text-espresso-600 mt-0.5">
              Substitua ou verifique directamente qualquer imagem do Logo, Hero, Liderança, 7 Ministérios, Eventos ou Capas da Biblioteca.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredSlots.map((slot) => {
              const health = healthMap[slot.key];
              const isReplacing = replacingId === slot.key;
              const hasUrl = Boolean(slot.url.trim()) && isSafeUrl(slot.url);
              return (
                <div
                  key={slot.key}
                  className="sacred-surface rounded-2xl p-4 flex flex-col sm:flex-row gap-4 items-start"
                >
                  <div className="w-full sm:w-36 rounded-xl overflow-hidden border border-ivory-200 bg-ivory-100 shrink-0">
                    {hasUrl ? (
                      <SmartImage
                        src={slot.url}
                        alt={slot.recordTitle}
                        disableFallback
                        imgClassName="max-h-32"
                        onOpenFull={() =>
                          setPreviewPayload({
                            url: slot.url,
                            title: slot.recordTitle,
                            sectionLabel: slot.sectionLabel,
                          })
                        }
                      />
                    ) : (
                      <div className="h-24 flex flex-col items-center justify-center text-[11px] text-espresso-500 p-2 text-center">
                        <ImageIcon size={18} className="mb-1 text-espresso-400" />
                        <span>Sem imagem definida</span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      <span className="uppercase tracking-wider text-champagne-700">
                        {slot.sectionLabel}
                      </span>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-md',
                          slot.isPublished
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-ivory-200 text-espresso-700'
                        )}
                      >
                        {slot.isPublished ? t('common.published') : t('common.draft')}
                      </span>
                      {health && !health.checking && (
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 px-2 py-0.5 rounded-md',
                            health.ok
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-700'
                          )}
                        >
                          {health.ok
                            ? `OK · ${health.width}×${health.height}`
                            : health.error || 'Indisponível'}
                        </span>
                      )}
                    </div>

                    <h4 className="font-display text-lg font-bold text-espresso-900 truncate">
                      {slot.recordTitle}
                    </h4>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {hasUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewPayload({
                              url: slot.url,
                              title: slot.recordTitle,
                              sectionLabel: slot.sectionLabel,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-ivory-100 hover:bg-champagne-200 text-xs font-semibold text-espresso-900"
                        >
                          <Maximize2 size={13} />
                          <span>Resolução / Zoom</span>
                        </button>
                      )}

                      <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-espresso-900 text-ivory-50 hover:bg-espresso-800 text-xs font-semibold cursor-pointer">
                        <Upload size={13} />
                        <span>{isReplacing ? 'A substituir...' : 'Substituir Imagem'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                          disabled={isReplacing}
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (file) handleReplaceSectionSlot(slot, file);
                          }}
                        />
                      </label>

                      {slot.onClearUrl && hasUrl && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await slot.onClearUrl?.();
                              toast.success('Imagem removida desta secção.');
                            } catch {
                              // Handled via handleFirestoreError
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-red-700 hover:bg-red-50 text-xs font-semibold"
                        >
                          <Trash2 size={13} />
                          <span>Limpar</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <ImagePreviewModal
        image={previewPayload}
        onClose={() => setPreviewPayload(null)}
      />
    </div>
  );
};
