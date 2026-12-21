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
    'w-full px-4 py-3 min-h-[48px] rounded-xl border border-slate-200 bg-slate-50/70 text-base sm:text-sm text-[#102A43] focus:outline-none focus:bg-white focus:border-[#0756B8]';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10 sm:space-y-12">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#087F5B]">
          {t('prayer.eyebrow')}
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#102A43] leading-tight">
          {t('prayer.title')}
        </h1>
        <p className="text-base sm:text-lg text-[#334E68] leading-relaxed">
          {t('prayer.subtitle')}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 sacred-surface rounded-3xl p-5 sm:p-10 space-y-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#087F5B] to-[#0756B8]" />

          {currentUser ? (
            <div className="rounded-2xl bg-[#E6F5F0] border border-[#13B981]/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#102A43] min-w-0">
                <UserCheck size={17} className="text-[#087F5B] shrink-0" />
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
                  className="px-4 min-h-[44px] rounded-xl bg-white border border-[#087F5B]/30 text-xs font-bold text-[#087F5B] hover:bg-slate-50 shrink-0"
                >
                  {t('nav.member')}
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#EBF3FD] border border-[#0756B8]/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-[#102A43] leading-relaxed">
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
                className="px-4 min-h-[44px] rounded-xl border border-[#0756B8]/30 bg-white text-xs font-bold text-[#0756B8] hover:bg-slate-50 shrink-0"
              >
                {t('member.signInBtn')}
              </button>
            </div>
          )}

          {submitted ? (
            <div className="py-8 text-center space-y-5">
              <div className="w-16 h-16 rounded-full bg-[#E6F5F0] text-[#087F5B] flex items-center justify-center mx-auto">
                <CheckCircle2 size={34} />
              </div>
              <h2 className="font-display text-3xl font-bold text-[#102A43]">
                {t('prayer.successTitle')}
              </h2>
              <p className="text-base text-[#334E68] max-w-md mx-auto leading-relaxed">
                {t('prayer.successBody')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="px-6 min-h-[48px] rounded-xl brand-gradient-primary text-white text-sm font-semibold transition-all shadow-sm"
                >
                  {t('prayer.sendAnother')}
                </button>
                {currentUser && onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('member')}
                    className="px-6 min-h-[48px] rounded-xl border border-slate-200 bg-white text-[#102A43] text-sm font-semibold hover:bg-slate-50 transition-colors"
                  >
                    {t('nav.member')}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
                <div className="w-10 h-10 rounded-xl bg-[#E6F5F0] text-[#087F5B] flex items-center justify-center shrink-0">
                  <HeartHandshake size={20} />
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
                  {t('prayer.formTitle')}
                </h2>
              </div>

              {errorMsg && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#102A43]">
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
                <label className="block text-sm font-semibold text-[#102A43]">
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
                <label className="block text-sm font-semibold text-[#102A43]">
                  {t('prayer.requestText')} *
                </label>
                <textarea
                  required
                  rows={5}
                  maxLength={3000}
                  value={requestText}
                  onChange={(e) => setRequestText(e.target.value)}
                  placeholder={t('prayer.requestPlaceholder')}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/70 text-base sm:text-sm text-[#102A43] focus:outline-none focus:bg-white focus:border-[#0756B8]"
                />
              </div>

              <label className="flex items-start gap-3 cursor-pointer p-4 rounded-xl bg-slate-50 border border-slate-200 min-h-[48px]">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-1 w-5 h-5 accent-[#087F5B] shrink-0"
                />
                <span className="text-xs sm:text-sm text-[#334E68] leading-relaxed">
                  {t('prayer.consentLabel')}
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-8 min-h-[48px] py-3.5 rounded-xl brand-gradient-primary text-white font-semibold text-sm disabled:opacity-60 transition-all shadow-sm"
              >
                {submitting ? t('prayer.submitting') : t('prayer.submit')}
              </button>
            </form>
          )}
        </div>

        {/* Pastoral Privacy Assurance */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="sacred-surface rounded-3xl p-6 sm:p-8 space-y-5 bg-slate-50/70 border-t-4 border-t-[#D6A84F]">
            <div className="flex items-center gap-3 text-[#0756B8]">
              <Lock size={20} />
              <h3 className="font-display text-2xl font-bold text-[#102A43]">
                {t('prayer.promiseTitle')}
              </h3>
            </div>
            <ul className="space-y-3.5 text-sm text-[#334E68] leading-relaxed">
              <li className="flex items-start gap-2.5">
                <ShieldCheck size={17} className="text-[#087F5B] shrink-0 mt-0.5" />
                <span>{t('prayer.promise1')}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck size={17} className="text-[#087F5B] shrink-0 mt-0.5" />
                <span>{t('prayer.promise2')}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck size={17} className="text-[#087F5B] shrink-0 mt-0.5" />
                <span>{t('prayer.promise3')}</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
};
