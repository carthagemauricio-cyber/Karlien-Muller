import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, HeartHandshake, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { useChurchStore } from '../store';
import { PublicSection } from '../types';

interface PrayerRequestPageProps {
  onNavigate?: (section: PublicSection) => void;
}

export const PrayerRequestPage: React.FC<PrayerRequestPageProps> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const { submitPrayerRequest, currentUser } = useChurchStore();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [requestText, setRequestText] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const submittingRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setErrorMsg('');

    if (fullName.trim().length < 2) {
      setErrorMsg(t('prayer.validationName'));
      return;
    }
    if (requestText.trim().length < 5) {
      setErrorMsg(t('prayer.validationRequest'));
      return;
    }
    if (!consentAccepted) {
      setErrorMsg(t('prayer.validationConsent'));
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await submitPrayerRequest({
        fullName,
        phone,
        requestText,
        consentAccepted,
      });
      setSubmitted(true);
      setFullName('');
      setPhone('');
      setRequestText('');
      setConsentAccepted(false);
      toast.success(t('prayer.successTitle'));
    } catch {
      setErrorMsg(t('prayer.submitErrorRetry'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-4 py-1.5 min-h-[38px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[13px] sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A]';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-3.5 lg:px-4 py-4 sm:py-5 space-y-3.5">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#075B46] dark:text-[#57C99E]">
          {t('prayer.eyebrow')}
        </p>
        <h1 className="font-display text-lg sm:text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5] leading-tight">
          {t('prayer.title')}
        </h1>
        <p className="text-[13px] sm:text-[14px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
          {t('prayer.subtitle')}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        <div className="lg:col-span-7 sacred-surface rounded-xl p-3 sm:p-4 space-y-2 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#075B46] to-[#0B7659]" />

          {currentUser ? (
            <div className="rounded-xl bg-[#DCECE5] dark:bg-[#11241C] border border-[#16805E]/30 px-4 py-1.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#243B32] dark:text-[#F4F8F5] min-w-0">
                <UserCheck size={17} className="text-[#075B46] dark:text-[#57C99E] shrink-0" />
                <span className="truncate font-medium">
                  {t('prayer.signedInTrackBanner', {
                    email: currentUser.email || currentUser.displayName || '',
                  })}
                </span>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('member')}
                  className="px-4 min-h-[36px] rounded-xl bg-white dark:bg-[#193328] border border-[#075B46]/30 dark:border-[#16805E]/40 text-xs font-bold text-[#075B46] dark:text-[#57C99E] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] shrink-0"
                >
                  {t('nav.member')}
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-[#DCECE5] dark:bg-[#11241C] border border-[#0B7659]/20 px-4 py-1.5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
                {t('prayer.optionalSignInHint')}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (onNavigate) {
                    onNavigate('member');
                  } else if (typeof window !== 'undefined') {
                    window.location.hash = '#member';
                  }
                }}
                className="px-4 min-h-[36px] rounded-xl border border-[#0B7659]/30 dark:border-[#16805E]/40 bg-white dark:bg-[#193328] text-xs font-bold text-[#0B7659] dark:text-[#6CD0A9] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] shrink-0"
              >
                {t('member.signInBtn')}
              </button>
            </div>
          )}

          {submitted ? (
            <div className="py-3.5 text-center space-y-2">
              <div className="w-16 h-16 rounded-full bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center mx-auto">
                <CheckCircle2 size={34} />
              </div>
              <h2 className="font-display text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
                {t('prayer.successTitle')}
              </h2>
              <p className="text-[13px] text-[#243B32] dark:text-[#F4F8F5] max-w-md mx-auto leading-relaxed">
                {t('prayer.successBody')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="px-3.5 min-h-[38px] rounded-xl brand-gradient-primary text-white text-sm font-semibold transition-all shadow-sm"
                >
                  {t('prayer.sendAnother')}
                </button>
                {currentUser && onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('member')}
                    className="px-3.5 min-h-[38px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] text-sm font-semibold hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] transition-colors"
                  >
                    {t('nav.member')}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-2.5" noValidate>
              <div className="flex items-center gap-3 pb-4 border-b border-[#D6E5DC] dark:border-[#294638]">
                <div className="w-10 h-10 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center shrink-0">
                  <HeartHandshake size={20} />
                </div>
                <h2 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('prayer.formTitle')}
                </h2>
              </div>

              {errorMsg && (
                <div className="p-4 rounded-xl bg-red-50 dark:bg-[#D64545]/15 border border-red-200 dark:border-[#D64545]/35 text-sm text-[#9B2C2C] dark:text-red-200 font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('prayer.fullName')} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t('prayer.fullNamePlaceholder')}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('prayer.phone')}
                </label>
                <input
                  type="tel"
                  maxLength={60}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t('prayer.phonePlaceholder')}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('prayer.requestText')} *
                </label>
                <textarea
                  required
                  rows={5}
                  maxLength={3000}
                  value={requestText}
                  onChange={(e) => setRequestText(e.target.value)}
                  placeholder={t('prayer.requestPlaceholder')}
                  className="w-full px-4 py-1.5 rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[13px] sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A]"
                />
              </div>

              <label className="flex items-start gap-3 cursor-pointer p-4 rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] min-h-[38px]">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-1 w-5 h-5 accent-[#075B46] shrink-0"
                />
                <span className="text-xs sm:text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
                  {t('prayer.consentLabel')}
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-4 min-h-[38px] py-2 rounded-xl brand-gradient-primary text-white font-semibold text-sm disabled:opacity-60 transition-all shadow-sm"
              >
                {submitting ? t('prayer.submitting') : t('prayer.submit')}
              </button>
            </form>
          )}
        </div>

        {/* Pastoral Privacy Assurance */}
        <aside className="lg:col-span-5 space-y-2.5">
          <div className="sacred-surface rounded-xl p-3.5 space-y-2 bg-[#EAF3EF] dark:bg-[#11241C] border-t-4 border-t-[#C9A227]">
            <div className="flex items-center gap-3 text-[#0B7659] dark:text-[#6CD0A9]">
              <Lock size={20} />
              <h3 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                {t('prayer.promiseTitle')}
              </h3>
            </div>
            <ul className="space-y-3.5 text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
              <li className="flex items-start gap-2.5">
                <ShieldCheck size={17} className="text-[#075B46] dark:text-[#57C99E] shrink-0 mt-0.5" />
                <span>{t('prayer.promise1')}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck size={17} className="text-[#075B46] dark:text-[#57C99E] shrink-0 mt-0.5" />
                <span>{t('prayer.promise2')}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck size={17} className="text-[#075B46] dark:text-[#57C99E] shrink-0 mt-0.5" />
                <span>{t('prayer.promise3')}</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
};
