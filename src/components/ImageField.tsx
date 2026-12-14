import React, { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { compressImageFile, isSafeUrl } from '../lib/imageUtils';

interface ImageFieldProps {
  label: string;
  value: string;
  onChange: (nextVal: string) => void;
  previewHeight?: string;
}

export const ImageField: React.FC<ImageFieldProps> = ({
  label,
  value,
  onChange,
  previewHeight = 'h-32',
}) => {
  const { t } = useTranslation();
  const [compressing, setCompressing] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const dataUrl = await compressImageFile(file);
      onChange(dataUrl);
      toast.success(t('admin.savedSuccess'));
    } catch {
      toast.error('Falha ao processar a imagem seleccionada.');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold uppercase tracking-wider text-espresso-700">
        {label}
      </label>

      <div className="flex flex-col sm:flex-row gap-3 items-start">
        {value && isSafeUrl(value) && (
          <div
            className={`w-full sm:w-40 ${previewHeight} rounded-xl overflow-hidden border border-ivory-200 bg-ivory-100 shrink-0 relative`}
          >
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Clear image"
              className="absolute top-1.5 right-1.5 p-1 rounded-full bg-espresso-900/80 text-white hover:bg-espresso-900"
            >
              <X size={12} />
            </button>
          </div>
        )}

        <div className="flex-1 w-full space-y-2">
          <input
            type="text"
            value={value.startsWith('data:image/') ? '' : value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              value.startsWith('data:image/')
                ? '[Imagem carregada em formato optimizado]'
                : 'https://...'
            }
            className="w-full px-3.5 py-2 rounded-xl border border-ivory-200 bg-ivory-50 text-sm text-espresso-900 focus:outline-none focus:border-champagne-500"
          />

          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-ivory-300 bg-white hover:bg-ivory-100 text-xs font-semibold text-espresso-800 cursor-pointer transition-colors">
            <Upload size={14} />
            <span>{compressing ? t('common.loading') : t('admin.uploadImage')}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
              disabled={compressing}
            />
          </label>
        </div>
      </div>
    </div>
  );
};
