import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Quote, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { useChurchStore } from '../store';
import { getLocalizedField } from '../lib/autoTranslate';

export const TestimoniesPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { approvedTestimonies, submitTestimony } = useChurchStore();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';

  const [authorName, setAuthorName] = useState('');
  const [location, setLocation] = useState('');
  const [titlePt, setTitlePt] = useState('');
  const [storyPt, setStoryPt] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const submittingRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setErrorMsg('');

    if (authorName.trim().length < 2) {
      setErrorMsg(t('testimonies.validationAuthor'));
      return;
    }
    if (titlePt.trim().length < 2) {
      setErrorMsg(t('testimonies.validationTitle'));
      return;
    }
    if (storyPt.trim().length < 10) {
      setErrorMsg(t('testimonies.validationStory'));
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await submitTestimony({
        authorName,
        location,
        titlePt,
        storyPt,
      });
      setSubmitted(true);
      setAuthorName('');
      setLocation('');
      setTitlePt('');
      setStoryPt('');
      toast.success(t('testimonies.successTitle'));
    } catch {
      setErrorMsg(t('prayer.submitErrorRetry'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-4 py-2.5 min-h-[44px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-base sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A]';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12 sm:space-y-14">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#075B46] dark:text-[#57C99E]">
          {t('testimonies.eyebrow')}
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#243B32] dark:text-[#F4F8F5] leading-tight">
          {t('testimonies.title')}
        </h1>
        <p className="text-base sm:text-lg text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
          {t('testimonies.subtitle')}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Approved Testimony Gallery */}
        <section className="lg:col-span-7 space-y-6">
          <div className="flex items-center gap-2.5">
            <Sparkles size={20} className="text-[#C9A227] dark:text-[#D6B34A]" />
            <h2 className="font-display text-3xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('testimonies.galleryTitle')}
            </h2>
          </div>

          {approvedTestimonies.length === 0 ? (
            <div className="sacred-surface rounded-3xl p-10 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
              {t('testimonies.emptyGallery')}
            </div>
          ) : (
            <div className="space-y-5">
              {approvedTestimonies.map((item) => {
                const title = getLocalizedField(lang, item.titlePt, item.titleEn);
                const story = getLocalizedField(lang, item.storyPt, item.storyEn);

                return (
                  <article
                    key={item.id}
                    className="sacred-surface rounded-3xl p-6 sm:p-7 space-y-4 border-t-2 border-t-[#075B46]/70 hover:border-[#075B46]/40 transition-colors"
                  >
                    <Quote size={24} className="text-[#C9A227] dark:text-[#D6B34A]" />
                    <h3 className="font-display text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
                      {title}
                    </h3>
                    <p className="text-sm sm:text-base text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
                      {story}
                    </p>
                    <div className="pt-3 border-t border-[#D6E5DC] dark:border-[#294638] flex items-center justify-between text-xs text-[#64766D] dark:text-[#B6C9BE]">
                      <span className="font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                        {item.authorName}
                        {item.location ? ` · ${item.location}` : ''}
                      </span>
                      {item.createdAt && (
                        <span className="font-mono-tabular">{item.createdAt.slice(0, 10)}</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Testimony Submission Form */}
        <section className="lg:col-span-5 sacred-surface rounded-3xl p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#075B46] to-[#0B7659]" />

          {submitted ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center mx-auto">
                <CheckCircle2 size={30} />
              </div>
              <h2 className="font-display text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
                {t('testimonies.successTitle')}
              </h2>
              <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
                {t('testimonies.successBody')}
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="px-5 min-h-[44px] py-2.5 rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
              >
                {t('testimonies.submitAnother')}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div className="space-y-1.5 pb-3 border-b border-[#D6E5DC] dark:border-[#294638]">
                <h2 className="font-display text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('testimonies.formTitle')}
                </h2>
                <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                  {t('testimonies.formSubtitle')}
                </p>
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-red-50 dark:bg-[#D64545]/15 border border-red-200 dark:border-[#D64545]/35 text-xs sm:text-sm text-[#9B2C2C] dark:text-red-200 font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('testimonies.authorName')} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder={t('testimonies.authorPlaceholder')}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('testimonies.location')}
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={t('testimonies.locationPlaceholder')}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('testimonies.titleLabel')} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={titlePt}
                  onChange={(e) => setTitlePt(e.target.value)}
                  placeholder={t('testimonies.titlePlaceholder')}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('testimonies.storyLabel')} *
                </label>
                <textarea
                  required
                  rows={5}
                  maxLength={3500}
                  value={storyPt}
                  onChange={(e) => setStoryPt(e.target.value)}
                  placeholder={t('testimonies.storyPlaceholder')}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-base sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] py-3 rounded-xl brand-gradient-primary text-white font-semibold text-sm disabled:opacity-60 transition-all shadow-sm"
              >
                {submitting ? t('testimonies.submitting') : t('testimonies.submit')}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
};
