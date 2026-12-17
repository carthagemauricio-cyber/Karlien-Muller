import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, HeartHandshake, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { useChurchStore } from '../store';
import { signInAdminWithGoogle } from '../lib/firebase';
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10 sm:space-y-12">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-champagne-700">
          {t('prayer.eyebrow')}
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-espresso-900">
          {t('prayer.title')}
        </h1>
        <p className="text-base sm:text-lg text-espresso-700 leading-relaxed">
          {t('prayer.subtitle')}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 sacred-surface rounded-3xl p-5 sm:p-10 space-y-5">
          {currentUser ? (
            <div className="rounded-2xl bg-champagne-100/70 border border-champagne-300 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-espresso-800 min-w-0">
                <UserCheck size={17} className="text-champagne-700 shrink-0" />
                <span className="truncate">
                  {t('prayer.signedInTrackBanner', {
                    email: currentUser.email || currentUser.displayName || '',
                  })}
                </span>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('member')}
                  className="px-3.5 min-h-[40px] rounded-xl bg-white border border-champagne-400 text-xs font-semibold text-espresso-900 hover:bg-champagne-50 shrink-0"
                >
                  {t('nav.member')}
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-ivory-100/80 border border-ivory-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-espresso-700 leading-relaxed">
                {t('prayer.optionalSignInHint')}
              </p>
              <button
                type="button"
                onClick={() => void signInAdminWithGoogle()}
                className="px-3.5 min-h-[40px] rounded-xl border border-ivory-300 bg-white text-xs font-semibold text-espresso-900 hover:bg-ivory-50 shrink-0"
              >
                {t('member.signInBtn')}
              </button>
            </div>
          )}

          {submitted ? (
            <div className="py-8 text-center space-y-5">
              <div className="w-16 h-16 rounded-full bg-champagne-100 text-champagne-700 flex items-center justify-center mx-auto">
                <CheckCircle2 size={34} />
              </div>
              <h2 className="font-display text-3xl font-bold text-espresso-900">
                {t('prayer.successTitle')}
              </h2>
              <p className="text-base text-espresso-700 max-w-md mx-auto leading-relaxed">
                {t('prayer.successBody')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="px-6 min-h-[48px] rounded-xl bg-espresso-900 text-ivory-50 text-sm font-semibold hover:bg-espresso-800 transition-colors"
                >
                  {t('prayer.sendAnother')}
                </button>
                {currentUser && onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('member')}
                    className="px-6 min-h-[48px] rounded-xl border border-ivory-300 bg-white text-espresso-900 text-sm font-semibold hover:bg-ivory-100 transition-colors"
                  >
                    {t('nav.member')}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              <div className="flex items-center gap-3 pb-4 border-b border-ivory-200">
                <HeartHandshake size={22} className="text-champagne-700" />
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900">
                  {t('prayer.formTitle')}
                </h2>
              </div>

              {errorMsg && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-espresso-900">
                  {t('prayer.fullName')} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t('prayer.fullNamePlaceholder')}
                  className="w-full px-4 py-3 min-h-[48px] rounded-xl border border-ivory-200 bg-ivory-50 text-base sm:text-sm text-espresso-900 focus:outline-none focus:border-champagne-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-espresso-900">
                  {t('prayer.phone')}
                </label>
                <input
                  type="tel"
                  maxLength={60}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t('prayer.phonePlaceholder')}
                  className="w-full px-4 py-3 min-h-[48px] rounded-xl border border-ivory-200 bg-ivory-50 text-base sm:text-sm text-espresso-900 focus:outline-none focus:border-champagne-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-espresso-900">
                  {t('prayer.requestText')} *
                </label>
                <textarea
                  required
                  rows={5}
                  maxLength={3000}
                  value={requestText}
                  onChange={(e) => setRequestText(e.target.value)}
                  placeholder={t('prayer.requestPlaceholder')}
                  className="w-full px-4 py-3 rounded-xl border border-ivory-200 bg-ivory-50 text-base sm:text-sm text-espresso-900 focus:outline-none focus:border-champagne-500"
                />
              </div>

              <label className="flex items-start gap-3 cursor-pointer p-4 rounded-xl bg-ivory-100/70 border border-ivory-200 min-h-[48px]">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-1 w-5 h-5 accent-espresso-900 shrink-0"
                />
                <span className="text-xs sm:text-sm text-espresso-700 leading-relaxed">
                  {t('prayer.consentLabel')}
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-8 min-h-[48px] py-3.5 rounded-xl bg-espresso-900 text-ivory-50 font-semibold text-sm hover:bg-espresso-800 disabled:opacity-60 transition-colors shadow-sm"
              >
                {submitting ? t('prayer.submitting') : t('prayer.submit')}
              </button>
            </form>
          )}
        </div>

        {/* Pastoral Privacy Assurance */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="sacred-surface rounded-3xl p-6 sm:p-8 space-y-5 bg-ivory-100/60">
            <div className="flex items-center gap-3 text-champagne-700">
              <Lock size={20} />
              <h3 className="font-display text-2xl font-bold text-espresso-900">
                {t('prayer.promiseTitle')}
              </h3>
            </div>
            <ul className="space-y-3.5 text-sm text-espresso-700 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <ShieldCheck size={17} className="text-champagne-700 shrink-0 mt-0.5" />
                <span>{t('prayer.promise1')}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck size={17} className="text-champagne-700 shrink-0 mt-0.5" />
                <span>{t('prayer.promise2')}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck size={17} className="text-champagne-700 shrink-0 mt-0.5" />
                <span>{t('prayer.promise3')}</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
};
