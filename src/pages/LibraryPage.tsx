import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Search,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { BookCategory, DigitalBook } from '../types';
import { useChurchStore } from '../store';
import { isSafePdfUrl, isSafeUrl } from '../lib/imageUtils';
import { resolvePdfBlobUrl } from '../lib/firebase';
import {
  downloadFileCrossPlatform,
  sanitizeDownloadFilename,
  useIsMobileBrowser,
} from '../lib/downloadUtils';
import { BUNDLED_IMAGES } from '../data/defaults';
import { getLocalizedField } from '../lib/autoTranslate';
import { SmartImage } from '../components/SmartImage';
import { ImagePreviewModal, PreviewImagePayload } from '../components/ImagePreviewModal';
import { cn } from '../lib/utils';

function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function triggerPdfDownload(
  book: DigitalBook,
  fallbackTitle: string,
  preResolvedUrl?: string
): Promise<'downloaded' | 'opened'> {
  if (!isSafePdfUrl(book.pdfUrl)) {
    throw new Error('download/invalid-url');
  }
  const downloadName = sanitizeDownloadFilename(
    book.fileName?.trim() || fallbackTitle || 'livro',
    'pdf'
  );
  const resolvedUrl = preResolvedUrl || (await resolvePdfBlobUrl(book.pdfUrl));
  return downloadFileCrossPlatform(resolvedUrl, downloadName, 'application/pdf');
}

export const LibraryPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { books, loadingPublic } = useChurchStore();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';

  const isMobileBrowser = useIsMobileBrowser();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | BookCategory>('all');
  const [previewBook, setPreviewBook] = useState<DigitalBook | null>(null);
  const [resolvedPreviewUrl, setResolvedPreviewUrl] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [previewCover, setPreviewCover] = useState<PreviewImagePayload | null>(null);

  const categoryLabels: Record<BookCategory, string> = {
    revival: t('library.catRevival'),
    healing: t('library.catHealing'),
    deliverance: t('library.catDeliverance'),
    bible_study: t('library.catBibleStudy'),
    devotional: t('library.catDevotional'),
    leadership: t('library.catLeadership'),
    family: t('library.catFamily'),
  };

  useEffect(() => {
    if (!previewBook) {
      setResolvedPreviewUrl('');
      setLoadingPreview(false);
      return;
    }
    let active = true;
    setLoadingPreview(true);
    resolvePdfBlobUrl(previewBook.pdfUrl)
      .then((url) => {
        if (active) setResolvedPreviewUrl(url);
      })
      .catch(() => {
        if (active) setResolvedPreviewUrl('');
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewBook(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [previewBook]);

  const publishedBooks = useMemo(
    () => books.filter((b) => b.isPublished && isSafePdfUrl(b.pdfUrl)),
    [books]
  );

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedBooks.filter((book) => {
      if (categoryFilter !== 'all' && book.category !== categoryFilter) return false;
      if (!q) return true;
      const titlePt = (book.titlePt || '').toLowerCase();
      const titleEn = (book.titleEn || '').toLowerCase();
      const author = (book.author || '').toLowerCase();
      return titlePt.includes(q) || titleEn.includes(q) || author.includes(q);
    });
  }, [publishedBooks, categoryFilter, searchQuery]);

  const getBookTitle = (book: DigitalBook) =>
    getLocalizedField(lang, book.titlePt, book.titleEn);

  const getBookDescription = (book: DigitalBook) =>
    getLocalizedField(lang, book.descriptionPt, book.descriptionEn);

  const handleDownload = async (book: DigitalBook, preResolved?: string) => {
    setDownloadingId(book.id);
    try {
      const outcome = await triggerPdfDownload(book, getBookTitle(book), preResolved);
      toast.success(
        outcome === 'downloaded'
          ? t('library.downloadStarted')
          : t('library.openedExternal')
      );
    } catch {
      toast.error(t('common.system_error'));
    } finally {
      setDownloadingId(null);
    }
  };

  const fieldClass =
    'w-full px-3.5 py-2.5 min-h-[36px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[13px] sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A]';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-3.5 lg:px-4 py-4 sm:py-5 space-y-3.5">
      <header className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-7 space-y-3">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#075B46] dark:text-[#57C99E]">
            {t('library.eyebrow')}
          </p>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5] leading-tight">
            {t('library.title')}
          </h1>
          <p className="text-[13px] sm:text-[14px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
            {t('library.subtitle')}
          </p>
        </div>
        <div className="lg:col-span-5">
          <div className="rounded-xl overflow-hidden border border-[#D6E5DC] dark:border-[#294638] shadow-md bg-[#EAF3EF] dark:bg-[#11241C]">
            <SmartImage
              src={BUNDLED_IMAGES.bibleTeaching}
              alt={t('library.title')}
              imgClassName="max-h-[340px]"
            />
          </div>
        </div>
      </header>

      {/* Search & Category Controls */}
      <div className="sacred-surface rounded-xl p-3 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-6 relative">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('library.searchPlaceholder')}
              className={`${fieldClass} pl-10`}
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | BookCategory)}
              aria-label={t('library.allCategories')}
              className={fieldClass}
            >
              <option value="all">{t('library.allCategories')}</option>
              {(Object.keys(categoryLabels) as BookCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {categoryLabels[cat]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 md:text-right text-xs font-bold text-[#075B46] dark:text-[#57C99E] font-mono-tabular">
            {t('library.booksCount', { count: filteredBooks.length })}
          </div>
        </div>
      </div>

      {/* Empty or Filtered States */}
      {loadingPublic && publishedBooks.length === 0 ? (
        <div className="sacred-surface rounded-xl p-4 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
          {t('common.loading')}
        </div>
      ) : publishedBooks.length === 0 ? (
        <div className="sacred-surface rounded-xl p-4 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center mx-auto">
            <BookOpen size={24} />
          </div>
          <p className="text-sm text-[#64766D] dark:text-[#B6C9BE] max-w-lg mx-auto leading-relaxed">
            {t('library.emptyState')}
          </p>
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="sacred-surface rounded-xl p-4 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
          {t('library.noResults')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filteredBooks.map((book) => {
            const title = getBookTitle(book);
            const description = getBookDescription(book);
            const sizeLabel = formatFileSize(book.fileSizeBytes);
            const showImage =
              Boolean(book.coverImageUrl) &&
              isSafeUrl(book.coverImageUrl) &&
              !failedCovers[book.id];

            return (
              <article
                key={book.id}
                className={cn(
                  'sacred-surface rounded-xl overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-lg',
                  book.isFeatured && 'border-t-4 border-t-[#C9A227]'
                )}
              >
                <div>
                  {/* Cover */}
                  <div className="w-full bg-[#EAF3EF] dark:bg-[#11241C] relative overflow-hidden border-b border-[#D6E5DC] dark:border-[#294638]">
                    {showImage ? (
                      <SmartImage
                        src={book.coverImageUrl}
                        alt={title}
                        disableFallback
                        imgClassName="max-h-[240px]"
                        onImageError={() =>
                          setFailedCovers((prev) => ({ ...prev, [book.id]: true }))
                        }
                        onOpenFull={() =>
                          setPreviewCover({
                            url: book.coverImageUrl!,
                            title,
                            description,
                            sectionLabel: t('library.title'),
                          })
                        }
                      />
                    ) : (
                      <div className="w-full aspect-[3/4] brand-gradient-hero p-3.5 flex flex-col justify-between text-white">
                        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-[#C9A227] dark:text-[#D6B34A] font-semibold">
                          <span>{categoryLabels[book.category]}</span>
                          <BookOpen size={16} className="text-[#C9A227] dark:text-[#D6B34A]" />
                        </div>
                        <div className="space-y-3 border-t border-b border-[#C9A227]/40 py-3">
                          <h3 className="font-display text-[16px] font-bold leading-snug text-white line-clamp-4">
                            {title}
                          </h3>
                          <p className="text-xs uppercase tracking-[0.16em] text-[#C9A227] dark:text-[#D6B34A] font-medium">
                            {book.author}
                          </p>
                        </div>
                        <p className="text-[11px] uppercase tracking-[0.22em] text-white/75">
                          {t('brand.shortName')}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Metadata & Description */}
                  <div className="p-3 space-y-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[#075B46] dark:text-[#57C99E]">
                      <span className="uppercase tracking-wider">
                        {categoryLabels[book.category]}
                      </span>
                      {book.publishedYear && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular text-[#64766D] dark:text-[#B6C9BE]">
                            {book.publishedYear}
                          </span>
                        </>
                      )}
                      {sizeLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular text-[#64766D] dark:text-[#B6C9BE]">
                            PDF {sizeLabel}
                          </span>
                        </>
                      )}
                      {book.isFeatured && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#8B6C12] dark:text-[#E2C879]">{t('common.featured')}</span>
                        </>
                      )}
                    </div>

                    <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5] leading-snug">
                      {title}
                    </h2>

                    <p className="text-xs font-medium text-[#64766D] dark:text-[#B6C9BE]">
                      <span>{t('library.byAuthor')}</span>{' '}
                      <span className="text-[#243B32] dark:text-[#F4F8F5] font-semibold">{book.author}</span>
                    </p>

                    <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed line-clamp-3">
                      {description}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="px-3.5 pb-3 pt-4 border-t border-[#D6E5DC] dark:border-[#294638] flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPreviewBook(book)}
                    className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#dceafb] text-[#0B7659] dark:text-[#6CD0A9] text-xs font-bold transition-colors"
                  >
                    <Eye size={15} />
                    <span>{t('library.previewBtn')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={downloadingId === book.id}
                    onClick={() => handleDownload(book)}
                    className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl brand-gradient-primary text-white text-xs font-semibold transition-all disabled:opacity-60 shadow-sm"
                  >
                    <Download size={15} />
                    <span>{t('library.downloadBtn')}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* PDF Preview Modal */}
      {previewBook && (
        <div
          className="fixed inset-0 z-50 bg-[#064536]/70 dark:bg-[#0B1713]/80 backdrop-blur-sm flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          aria-labelledby="library-preview-title"
        >
          <div className="bg-white dark:bg-[#193328] rounded-xl border border-[#D6E5DC] dark:border-[#294638] max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="px-3.5 py-2.5 border-b border-[#D6E5DC] dark:border-[#294638] flex items-start justify-between gap-4 bg-[#EAF3EF] dark:bg-[#11241C]">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-widest text-[#075B46] dark:text-[#57C99E] flex items-center gap-1.5">
                  <FileText size={13} />
                  <span>{categoryLabels[previewBook.category]}</span>
                  {previewBook.publishedYear && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{previewBook.publishedYear}</span>
                    </>
                  )}
                </p>
                <h2
                  id="library-preview-title"
                  className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5] leading-tight"
                >
                  {getBookTitle(previewBook)}
                </h2>
                <p className="text-xs sm:text-sm text-[#64766D] dark:text-[#B6C9BE]">
                  {t('library.byAuthor')}{' '}
                  <strong className="text-[#243B32] dark:text-[#F4F8F5]">{previewBook.author}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewBook(null)}
                aria-label={t('library.closePreview')}
                className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-xl hover:bg-slate-200/70 text-[#243B32] dark:text-[#F4F8F5] shrink-0"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-3.5 overflow-y-auto space-y-4 flex-1">
              <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
                {getBookDescription(previewBook)}
              </p>

              <div className="rounded-xl overflow-hidden border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C]">
                {loadingPreview ? (
                  <div className="w-full h-[40vh] sm:h-[58vh] flex flex-col items-center justify-center gap-3 text-sm text-[#64766D] dark:text-[#B6C9BE] px-3.5 text-center">
                    <div className="w-7 h-7 rounded-full border-2 border-[#075B46] border-t-transparent animate-spin" />
                    <span>{t('common.loading')}</span>
                  </div>
                ) : resolvedPreviewUrl ? (
                  isMobileBrowser ? (
                    <div className="p-3.5 flex flex-col items-center justify-center text-center space-y-2 bg-white dark:bg-[#193328]">
                      <div className="w-14 h-14 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center">
                        <FileText size={28} />
                      </div>
                      <div className="space-y-1.5 max-w-md">
                        <p className="font-semibold text-[13px] text-[#243B32] dark:text-[#F4F8F5] break-words">
                          {previewBook.fileName || getBookTitle(previewBook)}
                        </p>
                        {formatFileSize(previewBook.fileSizeBytes) && (
                          <p className="text-xs font-mono-tabular text-[#64766D] dark:text-[#B6C9BE]">
                            PDF · {formatFileSize(previewBook.fileSizeBytes)}
                          </p>
                        )}
                        <p className="text-xs sm:text-sm text-[#64766D] dark:text-[#B6C9BE] leading-relaxed pt-1">
                          {t('library.mobilePdfViewerNote')}
                        </p>
                      </div>
                      <div className="w-full max-w-sm flex flex-col sm:flex-row gap-3">
                        <a
                          href={resolvedPreviewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-1.5 rounded-xl bg-[#075B46] dark:bg-[#16805E] text-white hover:bg-[#064536] dark:hover:bg-[#0B7659] text-sm font-semibold transition-colors"
                        >
                          <ExternalLink size={16} />
                          <span>{t('library.openNewTab')}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDownload(previewBook, resolvedPreviewUrl)}
                          disabled={downloadingId === previewBook.id}
                          className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-1.5 rounded-xl brand-gradient-primary text-white text-sm font-semibold transition-all disabled:opacity-60"
                        >
                          <Download size={16} />
                          <span>
                            {downloadingId === previewBook.id
                              ? t('common.loading')
                              : t('library.downloadBtn')}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <iframe
                      src={resolvedPreviewUrl}
                      title={getBookTitle(previewBook)}
                      className="w-full h-[50vh] sm:h-[58vh]"
                    />
                  )
                ) : (
                  <div className="w-full h-[30vh] flex items-center justify-center px-3.5 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
                    {t('library.previewFallbackHint')}
                  </div>
                )}
              </div>

              <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
                {t('library.previewFallbackHint')}
              </p>
            </div>

            {/* Modal Footer */}
            <div className="px-3.5 py-2 border-t border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] flex flex-wrap items-center justify-end gap-3 pb-safe">
              {resolvedPreviewUrl && (
                <a
                  href={resolvedPreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[36px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] text-xs sm:text-sm font-semibold transition-colors"
                >
                  <ExternalLink size={15} />
                  <span>{t('library.openNewTab')}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => handleDownload(previewBook, resolvedPreviewUrl || undefined)}
                disabled={downloadingId === previewBook.id}
                className="min-h-[36px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl brand-gradient-primary text-white text-xs sm:text-sm font-semibold transition-all disabled:opacity-60"
              >
                <Download size={15} />
                <span>
                  {downloadingId === previewBook.id
                    ? t('common.loading')
                    : t('library.downloadBtn')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewBook(null)}
                className="min-h-[36px] px-3 py-2.5 rounded-xl bg-[#075B46] dark:bg-[#16805E] text-white hover:bg-[#064536] dark:hover:bg-[#0B7659] text-xs sm:text-sm font-semibold transition-colors"
              >
                {t('library.closePreview')}
              </button>
            </div>
          </div>
        </div>
      )}

      <ImagePreviewModal
        image={previewCover}
        onClose={() => setPreviewCover(null)}
        showPublishCheck={false}
      />
    </div>
  );
};
