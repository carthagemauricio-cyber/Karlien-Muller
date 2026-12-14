import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, HeartHandshake, Lock, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { useChurchStore } from '../store';

export const PrayerRequestPage: React.FC = () => {
  const { t } = useTranslation();
  const { submitPrayerRequest } = useChurchStore();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [requestText, setRequestText] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      // Toast already surfaced by handleFirestoreError
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-champagne-700">
          {t('prayer.eyebrow')}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-espresso-900">
          {t('prayer.title')}
        </h1>
        <p className="text-base sm:text-lg text-espresso-700 leading-relaxed">
          {t('prayer.subtitle')}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 sacred-surface rounded-3xl p-7 sm:p-10">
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
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="px-6 py-3 rounded-xl bg-espresso-900 text-ivory-50 text-sm font-semibold hover:bg-espresso-800 transition-colors"
              >
                {t('prayer.sendAnother')}
              </button>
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
                  className="w-full px-4 py-3 rounded-xl border border-ivory-200 bg-ivory-50 text-sm text-espresso-900 focus:outline-none focus:border-champagne-500"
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
                  className="w-full px-4 py-3 rounded-xl border border-ivory-200 bg-ivory-50 text-sm text-espresso-900 focus:outline-none focus:border-champagne-500"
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
                  className="w-full px-4 py-3 rounded-xl border border-ivory-200 bg-ivory-50 text-sm text-espresso-900 focus:outline-none focus:border-champagne-500"
                />
              </div>

              <label className="flex items-start gap-3 cursor-pointer p-4 rounded-xl bg-ivory-100/70 border border-ivory-200">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-espresso-900 shrink-0"
                />
                <span className="text-xs sm:text-sm text-espresso-700 leading-relaxed">
                  {t('prayer.consentLabel')}
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-espresso-900 text-ivory-50 font-semibold text-sm hover:bg-espresso-800 disabled:opacity-60 transition-colors shadow-sm"
              >
                {submitting ? t('prayer.submitting') : t('prayer.submit')}
              </button>
            </form>
          )}
        </div>

        {/* Pastoral Privacy Assurance */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="sacred-surface rounded-3xl p-7 sm:p-8 space-y-5 bg-ivory-100/60">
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
