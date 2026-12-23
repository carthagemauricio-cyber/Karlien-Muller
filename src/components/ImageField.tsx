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
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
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
        toast.error(
          isEn
            ? 'Unsupported format. Please use JPG, JPEG, PNG, or WebP.'
            : 'Formato não suportado. Utilize JPG, JPEG, PNG ou WebP.'
        );
      } else if (code === 'image/too-large') {
        toast.error(
          isEn
            ? 'Image exceeds the 15 MB limit. Compress slightly or provide an HTTPS link.'
            : 'A imagem excede o limite de 15 MB. Comprima ligeiramente ou forneça um link HTTPS.'
        );
      } else if (code === 'image/empty' || code === 'image/decode-failed') {
        toast.error(
          isEn
            ? 'Could not read the selected image file.'
            : 'Não foi possível ler o ficheiro de imagem seleccionado.'
        );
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
      <label className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5]">
        {label}
      </label>

      <div className="flex flex-col sm:flex-row gap-3 items-start">
        {value && isSafeUrl(value) && (
          <div className="w-full sm:w-52 rounded-xl overflow-hidden border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] shrink-0 relative">
            <SmartImage
              src={value}
              alt={label}
              disableFallback
              cacheVersion={matchedAsset?.updatedAt}
              imgClassName="max-h-44"
              errorLabel={isEn ? 'Image unavailable' : 'Imagem indisponível'}
            />
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-white dark:bg-[#193328] border-t border-[#D6E5DC] dark:border-[#294638]">
              <button
                type="button"
                onClick={openModalPreview}
                className="inline-flex items-center gap-1 min-h-[36px] px-2 text-xs font-bold text-[#0B7659] dark:text-[#6CD0A9] hover:text-[#075B46]"
              >
                <Eye size={14} />
                <span>{isEn ? 'Preview' : 'Pré-visualizar'}</span>
              </button>
              <button
                type="button"
                onClick={() => onChange('')}
                aria-label={isEn ? 'Remove image' : 'Remover imagem'}
                className="inline-flex items-center gap-1 min-h-[36px] px-2 text-xs font-semibold text-[#B83232] dark:text-red-300 hover:underline"
              >
                <X size={14} />
                <span>{isEn ? 'Clear' : 'Limpar'}</span>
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
                ? isEn
                  ? '[Original uncropped image saved]'
                  : '[Imagem original guardada sem cortes]'
                : 'https://...'
            }
            className="w-full px-3.5 py-2.5 min-h-[36px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[13px] sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A]"
          />

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5] cursor-pointer transition-colors">
              <Upload size={14} className="text-[#075B46] dark:text-[#57C99E]" />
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
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl border border-[#0B7659]/30 dark:border-[#16805E]/40 bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#dceafb] text-xs font-bold text-[#0B7659] dark:text-[#6CD0A9] transition-colors"
              >
                <Eye size={14} />
                <span>
                  {isEn ? 'Inspect Resolution / Zoom' : 'Inspeccionar Resolução / Zoom'}
                </span>
              </button>
            )}
          </div>

          {uploading && (
            <div className="w-full h-1.5 rounded-full bg-[#DCECE5] dark:bg-[#294638] overflow-hidden">
              <div
                className="h-full bg-[#075B46] transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          <p className="text-[11px] text-[#64766D] dark:text-[#B6C9BE]">
            {isEn
              ? 'JPG, JPEG, PNG, or WebP up to 15 MB. Original resolution and aspect ratio preserved without cropping.'
              : 'JPG, JPEG, PNG ou WebP até 15 MB. Resolução e proporção originais preservadas sem cortes.'}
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
