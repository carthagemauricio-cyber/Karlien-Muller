import React, { useState } from 'react';
import { Eye, Upload, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { MediaAssetSection } from '../types';
import { useChurchStore } from '../store';
import { getStorageErrorCode } from '../lib/firebase';
import { isFirestoreMediaUrl, isSafeUrl } from '../lib/imageUtils';
import { SmartImage } from './SmartImage';
import { ImagePreviewModal, PreviewImagePayload } from './ImagePreviewModal';

interface ImageFieldProps {
  label: string;
  value: string;
  onChange: (nextVal: string) => void;
  section?: MediaAssetSection;
  assetTitle?: string;
}

export const ImageField: React.FC<ImageFieldProps> = ({
  label,
  value,
  onChange,
  section = 'institutional',
  assetTitle,
}) => {
  const { t } = useTranslation();
  const { uploadMediaAsset, mediaAssets } = useChurchStore();
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewPayload, setPreviewPayload] = useState<PreviewImagePayload | null>(null);

  const matchedAsset = mediaAssets.find((a) => a.url === value);
  const isStoredRef = value.startsWith('data:image/') || isFirestoreMediaUrl(value);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setProgress(0);
    try {
      const uploaded = await uploadMediaAsset({
        file,
        section,
        titlePt: assetTitle?.trim() || label,
        isPublished: true,
        onProgress: setProgress,
      });
      onChange(uploaded.url);
      toast.success(t('admin.savedSuccess'));
    } catch (err) {
      const code = getStorageErrorCode(err);
      if (code === 'image/invalid-type') {
        toast.error('Formato não suportado. Utilize JPG, JPEG, PNG ou WebP.');
      } else if (code === 'image/too-large') {
        toast.error('A imagem excede o limite de 15 MB. Comprima ligeiramente ou forneça um link HTTPS.');
      } else if (code === 'image/empty' || code === 'image/decode-failed') {
        toast.error('Não foi possível ler o ficheiro de imagem seleccionado.');
      }
    } finally {
      setUploading(false);
    }
  };

  const openModalPreview = () => {
    if (!value || !isSafeUrl(value)) return;
    setPreviewPayload({
      url: value,
      title: matchedAsset?.titlePt || assetTitle || label,
      description: matchedAsset?.descriptionPt,
      fileName: matchedAsset?.fileName,
      contentType: matchedAsset?.contentType,
      fileSizeBytes: matchedAsset?.fileSizeBytes,
      width: matchedAsset?.width,
      height: matchedAsset?.height,
      sectionLabel: label,
      uploadedByEmail: matchedAsset?.uploadedByEmail,
    });
  };

  return (
    <div className="space-y-2.5">
      <label className="block text-xs font-semibold uppercase tracking-wider text-espresso-700">
        {label}
      </label>

      <div className="flex flex-col sm:flex-row gap-3 items-start">
        {value && isSafeUrl(value) && (
          <div className="w-full sm:w-52 rounded-xl overflow-hidden border border-ivory-200 bg-ivory-100 shrink-0 relative">
            <SmartImage
              src={value}
              alt={label}
              disableFallback
              cacheVersion={matchedAsset?.updatedAt}
              imgClassName="max-h-44"
              errorLabel="Imagem indisponível"
            />
            <div className="flex items-center justify-between gap-1 px-2.5 py-1.5 bg-white border-t border-ivory-200">
              <button
                type="button"
                onClick={openModalPreview}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-champagne-800 hover:text-espresso-900"
              >
                <Eye size={13} />
                <span>Pré-visualizar</span>
              </button>
              <button
                type="button"
                onClick={() => onChange('')}
                aria-label="Remover imagem"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 hover:underline"
              >
                <X size={13} />
                <span>Limpar</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 w-full space-y-2">
          <input
            type="text"
            value={isStoredRef ? '' : value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              isStoredRef
                ? '[Imagem original guardada sem cortes]'
                : 'https://...'
            }
            className="w-full px-3.5 py-2 rounded-xl border border-ivory-200 bg-ivory-50 text-sm text-espresso-900 focus:outline-none focus:border-champagne-500"
          />

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-ivory-300 bg-white hover:bg-ivory-100 text-xs font-semibold text-espresso-800 cursor-pointer transition-colors">
              <Upload size={14} />
              <span>
                {uploading ? `${t('common.loading')} ${progress}%` : t('admin.uploadImage')}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                onChange={handleFileChange}
                className="hidden"
                disabled={uploading}
              />
            </label>

            {value && isSafeUrl(value) && (
              <button
                type="button"
                onClick={openModalPreview}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-champagne-300 bg-champagne-50 hover:bg-champagne-100 text-xs font-semibold text-espresso-900 transition-colors"
              >
                <Eye size={14} />
                <span>Inspeccionar Resolução / Zoom</span>
              </button>
            )}
          </div>

          {uploading && (
            <div className="w-full h-1.5 rounded-full bg-ivory-200 overflow-hidden">
              <div
                className="h-full bg-champagne-600 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          <p className="text-[11px] text-espresso-500">
            JPG, JPEG, PNG ou WebP até 15 MB. Resolução e proporção originais preservadas sem cortes.
          </p>
        </div>
      </div>

      <ImagePreviewModal
        image={previewPayload}
        onClose={() => setPreviewPayload(null)}
      />
    </div>
  );
};
