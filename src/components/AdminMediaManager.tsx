import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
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
  MediaAssetStatus,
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
import { useTranslationEngine } from '../lib/translationProvider';
import { SmartImage } from './SmartImage';
import { ImagePreviewModal, PreviewImagePayload } from './ImagePreviewModal';
import { cn } from '../lib/utils';

type MediaFilter =
  | 'all'
  | 'published'
  | 'draft'
  | 'archived'
  | 'gallery'
  | 'sections'
  | 'broken';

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

const SECTION_LABELS_MAP: Record<MediaAssetSection, { pt: string; en: string }> = {
  gallery: { pt: 'Galeria do Ministério', en: 'Ministry Gallery' },
  event: { pt: 'Eventos e Cartazes', en: 'Events & Posters' },
  ministry: { pt: 'Actividades da Igreja', en: 'Church Activities' },
  library: { pt: 'Capas da Biblioteca', en: 'Library Covers' },
  institutional: { pt: 'Institucional / Logo / Liderança', en: 'Institutional / Logo / Leadership' },
};

function getSectionLabel(section: MediaAssetSection, lang: 'pt' | 'en'): string {
  return SECTION_LABELS_MAP[section]?.[lang] || section;
}

function formatMediaDate(iso: string | undefined, lang: 'pt' | 'en'): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'pt-MZ', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export const AdminMediaManager: React.FC = () => {
  const { t } = useTranslation();
  const { lang } = useTranslationEngine();
  const isEn = lang === 'en';
  const {
    siteContent,
    events,
    books,
    mediaAssets,
    saveSiteContent,
    saveEvent,
    saveBook,
    uploadMediaAsset,
    updateMediaAssetMeta,
    setMediaAssetStatus,
    deleteMediaAsset,
    hasSectionAccess,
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
  const [newStatus, setNewStatus] = useState<MediaAssetStatus>('published');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Editing existing media asset metadata
  const [editingAsset, setEditingAsset] = useState<{
    id: string;
    titlePt: string;
    descriptionPt: string;
    section: MediaAssetSection;
    status: MediaAssetStatus;
  } | null>(null);
  const [savingMeta, setSavingMeta] = useState(false);

  // Replacement & deletion tracking
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Image health check map
  const [healthMap, setHealthMap] = useState<Record<string, HealthStatus>>({});
  const [scanningAll, setScanningAll] = useState(false);

  const canManageInstitutionalSlots = hasSectionAccess('content');
  const canManageEventSlots = hasSectionAccess('events');
  const canManageLibrarySlots = hasSectionAccess('library');

  const sectionSlots = useMemo<SectionImageSlot[]>(() => {
    const slots: SectionImageSlot[] = [];

    if (canManageInstitutionalSlots) {
      slots.push(
        {
          key: 'site_logo',
          sectionLabel: isEn ? 'Institutional' : 'Institucional',
          recordTitle: isEn ? 'Official Ministry Logo' : 'Logo Oficial do Ministério',
          url: siteContent.logoImageUrl || '',
          isPublished: true,
          sectionType: 'institutional',
          onReplaceUrl: async (nextUrl) => {
            await saveSiteContent({ ...siteContent, logoImageUrl: nextUrl });
          },
        },
        {
          key: 'site_hero',
          sectionLabel: isEn ? 'Institutional' : 'Institucional',
          recordTitle: isEn ? 'Main Hero Image' : 'Imagem Principal (Hero)',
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
          sectionLabel: isEn ? 'Institutional' : 'Institucional',
          recordTitle: isEn ? 'Pastoral Leadership Photo' : 'Foto da Liderança Pastoral',
          url: siteContent.leadershipImageUrl || '',
          isPublished: true,
          sectionType: 'institutional',
          onReplaceUrl: async (nextUrl) => {
            await saveSiteContent({ ...siteContent, leadershipImageUrl: nextUrl });
          },
          onClearUrl: async () => {
            await saveSiteContent({ ...siteContent, leadershipImageUrl: '' });
          },
        }
      );
    }

    if (canManageEventSlots) {
      events.forEach((ev: ChurchEvent) => {
        slots.push({
          key: `ev_${ev.id}`,
          sectionLabel: isEn ? 'Event' : 'Evento',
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
    }

    if (canManageLibrarySlots) {
      books.forEach((b: DigitalBook) => {
        slots.push({
          key: `book_${b.id}`,
          sectionLabel: isEn ? 'Book Cover' : 'Capa de Livro',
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
    }

    return slots;
  }, [
    canManageInstitutionalSlots,
    canManageEventSlots,
    canManageLibrarySlots,
    siteContent,
    events,
    books,
    lang,
    isEn,
    saveSiteContent,
    saveEvent,
    saveBook,
  ]);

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
    setNewStatus('published');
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
        toast.error(
          isEn
            ? 'Unsupported format. Please use JPG, JPEG, PNG, or WebP only.'
            : 'Formato não suportado. Utilize apenas JPG, JPEG, PNG ou WebP.'
        );
      } else if (code === 'image/too-large') {
        toast.error(isEn ? 'Image exceeds the 15 MB limit.' : 'A imagem excede o limite de 15 MB.');
      } else {
        toast.error(
          isEn
            ? 'Could not read the selected image.'
            : 'Não foi possível ler a imagem seleccionada.'
        );
      }
    }
  };

  const handleConfirmUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingFile) {
      toast.error(
        isEn
          ? 'Please select a JPG, PNG, or WebP image first.'
          : 'Seleccione uma imagem JPG, PNG ou WebP primeiro.'
      );
      return;
    }
    if (!newTitle.trim()) {
      toast.error(isEn ? 'Please enter an image title.' : 'Indique o título da imagem.');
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
        status: newStatus,
        isPublished: newStatus === 'published',
        onProgress: setUploadProgress,
      });
      toast.success(t('admin.savedSuccess'));
      clearPendingUpload();
      setShowUploader(false);
    } catch (err) {
      const code = getStorageErrorCode(err);
      if (code === 'image/invalid-type') {
        toast.error(
          isEn
            ? 'Unsupported format. Please use JPG, JPEG, PNG, or WebP.'
            : 'Formato não suportado. Utilize JPG, JPEG, PNG ou WebP.'
        );
      } else if (code === 'image/too-large') {
        toast.error(isEn ? 'Image exceeds the 15 MB limit.' : 'A imagem excede o limite de 15 MB.');
      } else if (code === 'image/empty' || code === 'image/decode-failed') {
        toast.error(
          isEn
            ? 'Could not read the selected image.'
            : 'Não foi possível ler a imagem seleccionada.'
        );
      }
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
        status: asset.status,
        isPublished: asset.isPublished,
        existingAssetId: asset.id,
      });
      setHealthMap((prev) => {
        const copy = { ...prev };
        delete copy[`asset_${asset.id}`];
        return copy;
      });
      toast.success(
        isEn
          ? 'Image replaced successfully at original resolution!'
          : 'Imagem substituída com sucesso na resolução original!'
      );
    } catch (err) {
      const code = getStorageErrorCode(err);
      if (code === 'image/invalid-type') {
        toast.error(
          isEn
            ? 'Unsupported format. Please use JPG, JPEG, PNG, or WebP.'
            : 'Formato não suportado. Utilize JPG, JPEG, PNG ou WebP.'
        );
      } else if (code === 'image/too-large') {
        toast.error(isEn ? 'Image exceeds the 15 MB limit.' : 'A imagem excede o limite de 15 MB.');
      } else if (code === 'image/empty' || code === 'image/decode-failed') {
        toast.error(
          isEn
            ? 'Could not read the selected image.'
            : 'Não foi possível ler a imagem seleccionada.'
        );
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
      toast.success(
        isEn
          ? 'Section image replaced successfully!'
          : 'Imagem da secção substituída com sucesso!'
      );
    } catch (err) {
      const code = getStorageErrorCode(err);
      if (code === 'image/invalid-type') {
        toast.error(
          isEn
            ? 'Unsupported format. Please use JPG, JPEG, PNG, or WebP.'
            : 'Formato não suportado. Utilize JPG, JPEG, PNG ou WebP.'
        );
      } else if (code === 'image/too-large') {
        toast.error(isEn ? 'Image exceeds the 15 MB limit.' : 'A imagem excede o limite de 15 MB.');
      } else if (code === 'image/empty' || code === 'image/decode-failed') {
        toast.error(
          isEn
            ? 'Could not read the selected image.'
            : 'Não foi possível ler a imagem seleccionada.'
        );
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
      toast.success(
        isEn
          ? 'Image integrity verification complete.'
          : 'Verificação de integridade das imagens concluída.'
      );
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

  const publishedAssetCount = mediaAssets.filter((a) => a.status === 'published').length;
  const draftAssetCount = mediaAssets.filter((a) => a.status === 'draft').length;
  const archivedAssetCount = mediaAssets.filter((a) => a.status === 'archived').length;

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mediaAssets.filter((a) => {
      if (filter === 'published' && a.status !== 'published') return false;
      if (filter === 'draft' && a.status !== 'draft') return false;
      if (filter === 'archived' && a.status !== 'archived') return false;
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
      if (filter === 'draft' || filter === 'archived') return false;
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
    'w-full px-3.5 py-2.5 min-h-[36px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[13px] sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A]';
  const labelClass = 'block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1';

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
            {t('admin.tabMedia')}
          </h2>
          <p className="text-xs sm:text-sm text-[#64766D] dark:text-[#B6C9BE] mt-1">
            {t('admin.mediaSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={scanningAll}
            onClick={runHealthScan}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] text-xs sm:text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5] disabled:opacity-60"
          >
            <Activity size={16} className={scanningAll ? 'animate-pulse text-[#0B7659] dark:text-[#6CD0A9]' : 'text-[#0B7659] dark:text-[#6CD0A9]'} />
            <span>
              {scanningAll
                ? isEn
                  ? 'Checking images...'
                  : 'A verificar imagens...'
                : isEn
                  ? 'Check Broken Images'
                  : 'Verificar Imagens Quebradas'}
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
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[36px] rounded-xl brand-gradient-primary text-white shadow-sm hover:opacity-95 text-xs sm:text-sm font-semibold"
          >
            <Plus size={16} />
            <span>{t('admin.mediaUploadBtn')}</span>
          </button>
        </div>
      </div>

      {/* Summary Diagnostics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sacred-surface rounded-xl p-4 space-y-1 border-t-4 border-t-[#0B7659]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
            {isEn ? 'Images in Cloud' : 'Imagens na Nuvem'}
          </p>
          <p className="font-display text-lg font-bold text-[#243B32] dark:text-[#F4F8F5] font-mono-tabular">
            {mediaAssets.length}
          </p>
        </div>
        <div className="sacred-surface rounded-xl p-4 space-y-1 border-t-4 border-t-[#075B46]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
            {t('common.published')}
          </p>
          <p className="font-display text-lg font-bold text-[#075B46] dark:text-[#57C99E] font-mono-tabular">
            {publishedAssetCount}
          </p>
        </div>
        <div className="sacred-surface rounded-xl p-4 space-y-1 border-t-4 border-t-[#C9A227]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
            {t('common.draft')} / {t('admin.statusArchived')}
          </p>
          <p className="font-display text-lg font-bold text-[#243B32] dark:text-[#F4F8F5] font-mono-tabular">
            {draftAssetCount} / {archivedAssetCount}
          </p>
        </div>
        <div className="sacred-surface rounded-xl p-4 space-y-1 border-t-4 border-t-[#243B32]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
            {isEn ? `Section Slots (${sectionSlots.length})` : `Espaços nas Secções (${sectionSlots.length})`}
          </p>
          <p
            className={cn(
              'font-display text-[16px] font-bold font-mono-tabular',
              brokenAssetCount + brokenSlotCount > 0 ? 'text-[#B83232] dark:text-red-300' : 'text-[#0B7659] dark:text-[#6CD0A9]'
            )}
          >
            {brokenAssetCount + brokenSlotCount} / {missingSlotCount} {isEn ? 'empty' : 'vazias'}
          </p>
        </div>
      </div>

      {/* Pre-Publish Upload & Inspection Panel */}
      {showUploader && (
        <form
          onSubmit={handleConfirmUpload}
          className="sacred-surface rounded-xl p-3.5 space-y-2 border-[#0B7659]/40"
        >
          <div className="flex items-center justify-between border-b border-[#D6E5DC] dark:border-[#294638] pb-3">
            <div>
              <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                {isEn
                  ? 'Upload & Preview Image Before Publishing'
                  : 'Carregar e Pré-visualizar Imagem Antes de Publicar'}
              </h3>
              <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] mt-0.5">
                {isEn
                  ? 'Accepted formats: JPG, JPEG, PNG, and WebP (up to 15 MB). Stored at original resolution without cropping.'
                  : 'Formatos aceites: JPG, JPEG, PNG e WebP (até 15 MB). A imagem é guardada na resolução original sem cortes.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                clearPendingUpload();
                setShowUploader(false);
              }}
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
              aria-label={t('common.cancel')}
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
            {/* File & Live Uncropped Preview */}
            <div className="lg:col-span-5 space-y-3">
              <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-1.5 min-h-[36px] rounded-xl brand-gradient-primary hover:opacity-95 text-white text-xs sm:text-sm font-bold cursor-pointer transition-opacity shadow-sm">
                <Upload size={16} />
                <span>
                  {pendingFile
                    ? isEn
                      ? 'Choose Another Image'
                      : 'Escolher Outra Imagem'
                    : isEn
                      ? 'Select File (JPG, PNG, WebP)'
                      : 'Seleccionar Ficheiro (JPG, PNG, WebP)'}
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
                <div className="rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] overflow-hidden">
                  <img
                    src={pendingPreviewUrl}
                    alt={newTitle || (isEn ? 'Preview' : 'Pré-visualização')}
                    className="w-full h-auto max-h-52 object-contain block mx-auto"
                  />
                  <div className="p-3 bg-white dark:bg-[#193328] border-t border-[#D6E5DC] dark:border-[#294638] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="text-[#243B32] dark:text-[#F4F8F5] font-mono-tabular">
                      {pendingDims && (
                        <span>
                          {pendingDims.width} × {pendingDims.height} px ·{' '}
                          {formatAspectRatio(pendingDims.width, pendingDims.height)}
                        </span>
                      )}
                      {pendingFile && (
                        <span className="text-[#64766D] dark:text-[#B6C9BE]">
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
                          title: newTitle.trim() || pendingFile?.name || (isEn ? 'Preview' : 'Pré-visualização'),
                          description: newDesc.trim(),
                          fileName: pendingFile?.name,
                          contentType: pendingFile?.type,
                          fileSizeBytes: pendingFile?.size,
                          width: pendingDims?.width,
                          height: pendingDims?.height,
                          sectionLabel: getSectionLabel(newSection, lang),
                        })
                      }
                      className="inline-flex items-center gap-1.5 font-semibold text-[#0B7659] dark:text-[#6CD0A9] hover:text-[#243B32]"
                    >
                      <Maximize2 size={14} />
                      <span>{isEn ? 'Zoom & Verify' : 'Zoom & Verificação'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#C2D7CC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] p-3.5 text-center text-xs text-[#64766D] dark:text-[#B6C9BE] space-y-2">
                  <ImageIcon size={28} className="mx-auto text-[#0B7659] dark:text-[#6CD0A9]" />
                  <p>
                    {isEn
                      ? 'Select an image to preview the complete uncropped result before publishing.'
                      : 'Seleccione uma imagem para pré-visualizar o resultado final completo antes de publicar.'}
                  </p>
                </div>
              )}
            </div>

            {/* Metadata Fields */}
            <div className="lg:col-span-7 space-y-4">
              <div>
                <label className={labelClass}>{isEn ? 'Image Title *' : 'Título da Imagem *'}</label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={
                    isEn
                      ? 'e.g., Revival Conference Poster'
                      : 'Ex.: Cartaz da Conferência de Avivamento'
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>{isEn ? 'Section / Destination' : 'Secção / Destino'}</label>
                <select
                  value={newSection}
                  onChange={(e) => setNewSection(e.target.value as MediaAssetSection)}
                  className={inputClass}
                >
                  <option value="gallery">
                    {getSectionLabel('gallery', lang)}{' '}
                    {isEn ? '(Shown in Events & News)' : '(Exibida em Eventos & Notícias)'}
                  </option>
                  <option value="event">{getSectionLabel('event', lang)}</option>
                  <option value="library">{getSectionLabel('library', lang)}</option>
                  <option value="institutional">{getSectionLabel('institutional', lang)}</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>{isEn ? 'Description (Optional)' : 'Descrição (Opcional)'}</label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Description or caption visible to visitors...'
                      : 'Descrição ou legenda visível para os visitantes...'
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>{t('admin.mediaStatusLabel')}</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as MediaAssetStatus)}
                  className={inputClass}
                >
                  <option value="published">{t('admin.mediaStatusPublishedHint')}</option>
                  <option value="draft">{t('admin.mediaStatusDraftHint')}</option>
                  <option value="archived">{t('admin.mediaStatusArchivedHint')}</option>
                </select>
              </div>

              {uploading && (
                <div className="w-full h-2 rounded-full bg-[#DCECE5] dark:bg-[#294638] overflow-hidden">
                  <div
                    className="h-full bg-[#075B46] transition-all"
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
                  className="px-4 py-2.5 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] text-sm font-semibold"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={uploading || !pendingFile}
                  className="px-3.5 py-2.5 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 shadow-sm"
                >
                  {uploading
                    ? isEn
                      ? `Saving (${uploadProgress}%)...`
                      : `A guardar (${uploadProgress}%)...`
                    : newStatus === 'published'
                      ? isEn
                        ? 'Save & Publish Image'
                        : 'Guardar e Publicar Imagem'
                      : newStatus === 'draft'
                        ? isEn
                          ? 'Save as Draft'
                          : 'Guardar como Rascunho'
                        : isEn
                          ? 'Save to Archive'
                          : 'Guardar no Arquivo'}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Search & Filter Controls */}
      <div className="sacred-surface rounded-xl p-4 flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: isEn ? `All (${mediaAssets.length})` : `Todas (${mediaAssets.length})` },
              { id: 'published', label: isEn ? `Published (${publishedAssetCount})` : `Publicadas (${publishedAssetCount})` },
              { id: 'draft', label: isEn ? `Drafts (${draftAssetCount})` : `Rascunhos (${draftAssetCount})` },
              { id: 'archived', label: isEn ? `Archived (${archivedAssetCount})` : `Arquivadas (${archivedAssetCount})` },
              { id: 'gallery', label: isEn ? 'Ministry Gallery' : 'Galeria do Ministério' },
              { id: 'sections', label: isEn ? 'Site Sections' : 'Secções do Site' },
              { id: 'broken', label: isEn ? 'Broken / Unavailable' : 'Quebradas / Indisponíveis' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                'px-3.5 py-2 min-h-[36px] rounded-xl text-xs font-semibold transition-colors',
                filter === tab.id
                  ? 'brand-gradient-primary text-white shadow-sm'
                  : 'bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] text-[#243B32] dark:text-[#F4F8F5] hover:border-[#0B7659]/50'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE]"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isEn
                ? 'Search by title, file, or author...'
                : 'Pesquisar por título, ficheiro ou autor...'
            }
            className="w-full pl-9 pr-3.5 py-2 min-h-[36px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[13px] sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A]"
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
          className="sacred-surface rounded-xl p-3 space-y-4 border-[#0B7659]/40"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {isEn ? 'Edit Image Information' : 'Editar Informações da Imagem'}
            </h3>
            <button
              type="button"
              onClick={() => setEditingAsset(null)}
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
            >
              <X size={18} />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>{isEn ? 'Title *' : 'Título *'}</label>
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
              <label className={labelClass}>{isEn ? 'Section' : 'Secção'}</label>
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
                <option value="gallery">{getSectionLabel('gallery', lang)}</option>
                <option value="event">{getSectionLabel('event', lang)}</option>
                <option value="library">{getSectionLabel('library', lang)}</option>
                <option value="institutional">{getSectionLabel('institutional', lang)}</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>{isEn ? 'Description' : 'Descrição'}</label>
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
            <div className="w-full sm:w-auto sm:min-w-[240px]">
              <label className={labelClass}>{t('admin.mediaStatusLabel')}</label>
              <select
                value={editingAsset.status}
                onChange={(e) =>
                  setEditingAsset({
                    ...editingAsset,
                    status: e.target.value as MediaAssetStatus,
                  })
                }
                className={inputClass}
              >
                <option value="published">{t('common.published')}</option>
                <option value="draft">{t('common.draft')}</option>
                <option value="archived">{t('admin.statusArchived')}</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingAsset(null)}
                className="px-4 py-2 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] text-sm font-semibold"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={savingMeta}
                className="px-3 py-2 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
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
          <h3 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
            {isEn
              ? `Original Images Repository (${filteredAssets.length})`
              : `Repositório de Imagens Originais (${filteredAssets.length})`}
          </h3>

          {filteredAssets.length === 0 ? (
            <div className="sacred-surface rounded-xl p-3.5 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
              {isEn
                ? 'No images found in this view. Upload an image above or add images in the dashboard sections.'
                : 'Nenhuma imagem encontrada nesta vista. Carregue uma imagem acima ou carregue imagens nas secções do painel.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 items-start">
              {filteredAssets.map((asset) => {
                const health = healthMap[`asset_${asset.id}`];
                const isReplacing = replacingId === asset.id;
                const ratioLabel = formatAspectRatio(asset.width, asset.height);
                const publishedDateLabel = formatMediaDate(
                  asset.publishedAt || asset.createdAt,
                  lang
                );
                return (
                  <article
                    key={asset.id}
                    className="sacred-surface rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="w-full bg-[#DCECE5] dark:bg-[#11241C] border-b border-[#D6E5DC] dark:border-[#294638] overflow-hidden">
                      <SmartImage
                        src={asset.url}
                        alt={getLocalizedField(lang, asset.titlePt, asset.titleEn)}
                        disableFallback
                        cacheVersion={asset.updatedAt}
                        imgClassName="max-h-[200px]"
                        onOpenFull={() =>
                          setPreviewPayload({
                            url: asset.url,
                            title: getLocalizedField(lang, asset.titlePt, asset.titleEn),
                            description: getLocalizedField(
                              lang,
                              asset.descriptionPt,
                              asset.descriptionEn
                            ),
                            fileName: asset.fileName,
                            contentType: asset.contentType,
                            fileSizeBytes: asset.fileSizeBytes,
                            width: asset.width,
                            height: asset.height,
                            sectionLabel: getSectionLabel(asset.section, lang),
                            uploadedByEmail: asset.uploadedByEmail,
                          })
                        }
                      />
                    </div>

                    <div className="p-3 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                          <span className="uppercase tracking-wider text-[#0B7659] dark:text-[#6CD0A9]">
                            {getSectionLabel(asset.section, lang)}
                          </span>
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-md',
                              asset.status === 'published'
                                ? 'bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E]'
                                : asset.status === 'archived'
                                  ? 'bg-[#DCECE5] dark:bg-[#294638] text-[#243B32] dark:text-[#F4F8F5]'
                                  : 'bg-[#FBF5E3] dark:bg-[#2A2210] text-[#8B6C12] dark:text-[#E2C879]'
                            )}
                          >
                            {asset.status === 'published'
                              ? t('common.published')
                              : asset.status === 'archived'
                                ? t('admin.statusArchived')
                                : t('common.draft')}
                          </span>
                          {health && !health.checking && (
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 px-2 py-0.5 rounded-md',
                                health.ok
                                  ? 'bg-[#DCECE5] dark:bg-[#16805E]/20 text-[#075B46] dark:text-[#6CD0A9]'
                                  : 'bg-red-50 dark:bg-[#D64545]/15 text-[#B83232] dark:text-red-300'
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
                                  <span>{health.error || (isEn ? 'Broken' : 'Quebrada')}</span>
                                </>
                              )}
                            </span>
                          )}
                        </div>

                        <h4 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5] leading-snug">
                          {getLocalizedField(lang, asset.titlePt, asset.titleEn)}
                        </h4>
                        {(asset.descriptionPt || asset.descriptionEn) && (
                          <p className="text-xs text-[#243B32] dark:text-[#F4F8F5] leading-relaxed line-clamp-3">
                            {getLocalizedField(lang, asset.descriptionPt, asset.descriptionEn)}
                          </p>
                        )}

                        <div className="text-[11px] text-[#64766D] dark:text-[#B6C9BE] space-y-0.5 pt-1 font-mono-tabular">
                          <p className="truncate">
                            {asset.fileName} · {asset.contentType.replace('image/', '').toUpperCase()}
                          </p>
                          <p>
                            {asset.width} × {asset.height} px ({ratioLabel}) ·{' '}
                            {formatBytes(asset.fileSizeBytes)}
                          </p>
                          {publishedDateLabel && (
                            <p className="font-sans">
                              {asset.status === 'published'
                                ? isEn
                                  ? 'Published: '
                                  : 'Publicada em: '
                                : isEn
                                  ? 'Recorded: '
                                  : 'Registada em: '}
                              <span className="text-[#243B32] dark:text-[#F4F8F5] font-medium">{publishedDateLabel}</span>
                            </p>
                          )}
                          <p className="font-sans truncate">
                            {isEn ? 'Uploaded by: ' : 'Carregada por: '}
                            <span className="text-[#243B32] dark:text-[#F4F8F5] font-medium">{asset.uploadedByEmail}</span>
                          </p>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="pt-3 border-t border-[#D6E5DC] dark:border-[#294638] space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewPayload({
                                url: asset.url,
                                title: getLocalizedField(lang, asset.titlePt, asset.titleEn),
                                description: getLocalizedField(
                                  lang,
                                  asset.descriptionPt,
                                  asset.descriptionEn
                                ),
                                fileName: asset.fileName,
                                contentType: asset.contentType,
                                fileSizeBytes: asset.fileSizeBytes,
                                width: asset.width,
                                height: asset.height,
                                sectionLabel: getSectionLabel(asset.section, lang),
                                uploadedByEmail: asset.uploadedByEmail,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5]"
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
                                status: asset.status,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5]"
                          >
                            <Edit3 size={13} />
                            <span>{t('common.edit')}</span>
                          </button>

                          <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5] cursor-pointer">
                            <RefreshCw size={13} className={isReplacing ? 'animate-spin' : ''} />
                            <span>
                              {isReplacing
                                ? isEn
                                  ? 'Replacing...'
                                  : 'A substituir...'
                                : isEn
                                  ? 'Replace'
                                  : 'Substituir'}
                            </span>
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

                          {asset.status !== 'published' ? (
                            <button
                              type="button"
                              disabled={busyActionId === `status_${asset.id}`}
                              onClick={async () => {
                                setBusyActionId(`status_${asset.id}`);
                                try {
                                  await setMediaAssetStatus(asset.id, 'published');
                                  toast.success(t('admin.savedSuccess'));
                                } catch {
                                  // Handled via handleFirestoreError
                                } finally {
                                  setBusyActionId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#075B46]/15 text-xs font-semibold text-[#075B46] dark:text-[#57C99E] disabled:opacity-60"
                            >
                              <Eye size={13} />
                              <span>{isEn ? 'Publish' : 'Publicar'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyActionId === `status_${asset.id}`}
                              onClick={async () => {
                                setBusyActionId(`status_${asset.id}`);
                                try {
                                  await setMediaAssetStatus(asset.id, 'draft');
                                  toast.success(t('admin.savedSuccess'));
                                } catch {
                                  // Handled via handleFirestoreError
                                } finally {
                                  setBusyActionId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] dark:hover:bg-[#294638] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5] disabled:opacity-60"
                            >
                              <EyeOff size={13} />
                              <span>{isEn ? 'Unpublish' : 'Despublicar'}</span>
                            </button>
                          )}

                          {asset.status !== 'archived' ? (
                            <button
                              type="button"
                              disabled={busyActionId === `archive_${asset.id}`}
                              onClick={async () => {
                                setBusyActionId(`archive_${asset.id}`);
                                try {
                                  await setMediaAssetStatus(asset.id, 'archived');
                                  toast.success(t('admin.savedSuccess'));
                                } catch {
                                  // Handled via handleFirestoreError
                                } finally {
                                  setBusyActionId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] dark:hover:bg-[#294638] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5] disabled:opacity-60"
                            >
                              <Archive size={13} />
                              <span>{t('admin.archive')}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyActionId === `draft_${asset.id}`}
                              onClick={async () => {
                                setBusyActionId(`draft_${asset.id}`);
                                try {
                                  await setMediaAssetStatus(asset.id, 'draft');
                                  toast.success(t('admin.savedSuccess'));
                                } catch {
                                  // Handled via handleFirestoreError
                                } finally {
                                  setBusyActionId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FBF5E3] dark:bg-[#2A2210] hover:bg-[#C9A227]/20 text-xs font-semibold text-[#8B6C12] dark:text-[#E2C879] disabled:opacity-60"
                            >
                              <span>{isEn ? 'Move to Draft' : 'Mover para Rascunho'}</span>
                            </button>
                          )}
                        </div>

                        {confirmDeleteId === asset.id ? (
                          <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-red-50 dark:bg-[#D64545]/15 border border-red-200 dark:border-[#D64545]/35 text-xs">
                            <span className="font-semibold text-[#9B2C2C] dark:text-red-200">
                              {isEn ? 'Delete image?' : 'Eliminar imagem?'}
                            </span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded-lg bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] font-semibold"
                              >
                                {isEn ? 'No' : 'Não'}
                              </button>
                              <button
                                type="button"
                                disabled={busyActionId === `del_${asset.id}`}
                                onClick={async () => {
                                  setBusyActionId(`del_${asset.id}`);
                                  try {
                                    await deleteMediaAsset(asset);
                                    setConfirmDeleteId(null);
                                    toast.success(t('admin.deletedSuccess'));
                                  } catch {
                                    // Handled via handleFirestoreError
                                  } finally {
                                    setBusyActionId(null);
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-red-700 text-white font-semibold disabled:opacity-60"
                              >
                                {isEn ? 'Confirm' : 'Confirmar'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(asset.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B83232] dark:text-red-300 hover:underline pt-1"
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
      {sectionSlots.length > 0 &&
        (filter === 'all' || filter === 'sections' || filter === 'broken' || filter === 'published') && (
        <section className="space-y-4 pt-4 border-t border-[#D6E5DC] dark:border-[#294638]">
          <div>
            <h3 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {isEn
                ? `Images Linked to Site Sections (${filteredSlots.length})`
                : `Imagens Vinculadas às Secções do Site (${filteredSlots.length})`}
            </h3>
            <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] mt-0.5">
              {isEn
                ? 'Directly replace or verify any image for the Logo, Hero, Leadership, Events, or Library Covers.'
                : 'Substitua ou verifique directamente qualquer imagem do Logo, Hero, Liderança, Eventos ou Capas da Biblioteca.'}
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
                  className="sacred-surface rounded-xl p-4 flex flex-col sm:flex-row gap-4 items-start"
                >
                  <div className="w-full sm:w-36 rounded-xl overflow-hidden border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] shrink-0">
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
                      <div className="h-24 flex flex-col items-center justify-center text-[11px] text-[#64766D] dark:text-[#B6C9BE] p-2 text-center">
                        <ImageIcon size={18} className="mb-1 text-[#64766D] dark:text-[#B6C9BE]" />
                        <span>{isEn ? 'No image set' : 'Sem imagem definida'}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      <span className="uppercase tracking-wider text-[#0B7659] dark:text-[#6CD0A9]">
                        {slot.sectionLabel}
                      </span>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-md',
                          slot.isPublished
                            ? 'bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E]'
                            : 'bg-[#DCECE5] dark:bg-[#294638] text-[#243B32] dark:text-[#F4F8F5]'
                        )}
                      >
                        {slot.isPublished ? t('common.published') : t('common.draft')}
                      </span>
                      {health && !health.checking && (
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 px-2 py-0.5 rounded-md',
                            health.ok
                              ? 'bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E]'
                              : 'bg-red-50 dark:bg-[#D64545]/15 text-[#B83232] dark:text-red-300'
                          )}
                        >
                          {health.ok
                            ? `OK · ${health.width}×${health.height}`
                            : health.error || (isEn ? 'Unavailable' : 'Indisponível')}
                        </span>
                      )}
                    </div>

                    <h4 className="font-display text-[14px] font-bold text-[#243B32] dark:text-[#F4F8F5] truncate">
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
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5]"
                        >
                          <Maximize2 size={13} />
                          <span>{isEn ? 'Resolution / Zoom' : 'Resolução / Zoom'}</span>
                        </button>
                      )}

                      <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#075B46] dark:bg-[#16805E] text-white hover:bg-[#0B7659] text-xs font-semibold cursor-pointer transition-colors">
                        <Upload size={13} />
                        <span>
                          {isReplacing
                            ? isEn
                              ? 'Replacing...'
                              : 'A substituir...'
                            : isEn
                              ? 'Replace Image'
                              : 'Substituir Imagem'}
                        </span>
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
                          disabled={busyActionId === `clear_${slot.key}`}
                          onClick={async () => {
                            setBusyActionId(`clear_${slot.key}`);
                            try {
                              await slot.onClearUrl?.();
                              toast.success(
                                isEn
                                  ? 'Image removed from this section.'
                                  : 'Imagem removida desta secção.'
                              );
                            } catch {
                              // Handled via handleFirestoreError
                            } finally {
                              setBusyActionId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[#B83232] dark:text-red-300 hover:bg-red-50 dark:hover:bg-[#D64545]/20 text-xs font-semibold disabled:opacity-60"
                        >
                          <Trash2 size={13} />
                          <span>{isEn ? 'Clear' : 'Limpar'}</span>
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
