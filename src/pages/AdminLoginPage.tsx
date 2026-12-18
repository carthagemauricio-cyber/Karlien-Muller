import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useChurchStore } from '../store';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  mapAdminAuthErrorMessage,
  resendAdminVerificationEmail,
  sendAdminPasswordReset,
  signInAdminWithEmailPassword,
  signInAdminWithGoogle,
  signOutAdmin,
} from '../lib/firebase';
import { MinistryLogo } from '../components/MinistryLogo';
import { PublicSection } from '../types';

interface AdminLoginPageProps {
  onNavigate?: (section: PublicSection) => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({ onNavigate }) => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';
  const {
    siteContent,
    authReady,
    currentUser,
    isAdmin,
    hasFinanceAccess,
    isAccountDisabled,
    adminRole,
    recheckAdminSession,
  } = useChurchStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSentEmail, setResetSentEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const navigateTo = (section: PublicSection) => {
    if (onNavigate) {
      onNavigate(section);
    } else if (typeof window !== 'undefined') {
      window.location.hash = `#${section}`;
    }
  };

  const roleLabel =
    adminRole === 'super_admin'
      ? t('admin.roleSuperAdmin')
      : adminRole === 'editor'
        ? t('admin.roleEditor')
        : adminRole === 'treasurer'
          ? t('admin.roleTreasurer')
          : t('admin.roleAdmin');

  if (!authReady) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center text-sm text-[#486581]">
        {t('common.loading')}
      </div>
    );
  }

  // Signed in & Authorized
  if (currentUser && (isAdmin || hasFinanceAccess)) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 sm:py-16">
        <div className="sacred-surface rounded-3xl p-6 sm:p-10 text-center space-y-6 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#087F5B] via-[#13B981] to-[#0756B8]" />
          <div className="w-16 h-16 rounded-2xl bg-[#E6F5F0] text-[#087F5B] flex items-center justify-center mx-auto">
            <ShieldCheck size={32} />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#087F5B]">
              {roleLabel}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
              {t('adminLogin.activeSessionTitle')}
            </h1>
            <p className="text-sm text-[#486581] break-all">{currentUser.email}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className="flex-1 min-h-[48px] px-5 py-3 rounded-xl brand-gradient-primary text-white text-sm font-semibold transition-all shadow-sm"
            >
              {t('adminLogin.goToDashboard')}
            </button>
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#102A43] hover:bg-slate-50"
            >
              <LogOut size={16} />
              <span>{t('admin.signOutBtn')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Signed in, but email not yet verified
  if (currentUser && !currentUser.emailVerified) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 sm:py-16">
        <div className="sacred-surface rounded-3xl p-6 sm:p-10 text-center space-y-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#087F5B] to-[#0756B8]" />
          <div className="w-16 h-16 rounded-2xl bg-[#FBF6EA] text-[#93691C] flex items-center justify-center mx-auto">
            <MailCheck size={30} />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
              {t('adminLogin.verifyEmailTitle')}
            </h1>
            <p className="text-sm text-[#334E68] leading-relaxed">
              {t('adminLogin.verifyEmailDesc', { email: currentUser.email || '' })}
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              disabled={rechecking}
              onClick={async () => {
                setRechecking(true);
                try {
                  const ok = await recheckAdminSession();
                  if (ok) {
                    toast.success(t('admin.savedSuccess'));
                    navigateTo('admin');
                  } else {
                    toast.error(t('adminLogin.verifyStillPending'));
                  }
                } finally {
                  setRechecking(false);
                }
              }}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl brand-gradient-primary text-white text-sm font-semibold disabled:opacity-60"
            >
              <RefreshCw size={16} className={rechecking ? 'animate-spin' : ''} />
              <span>{t('adminLogin.verifyRefreshBtn')}</span>
            </button>
            <button
              type="button"
              disabled={resendingVerify}
              onClick={async () => {
                setResendingVerify(true);
                try {
                  await resendAdminVerificationEmail();
                  toast.success(t('adminLogin.verifyEmailSent'));
                } catch (err) {
                  toast.error(mapAdminAuthErrorMessage(err, lang));
                } finally {
                  setResendingVerify(false);
                }
              }}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl border border-[#D6A84F] bg-[#FBF6EA] text-sm font-semibold text-[#102A43] hover:bg-[#f5ebd2] disabled:opacity-60"
            >
              {t('adminLogin.resendVerificationBtn')}
            </button>
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#102A43] hover:bg-slate-50"
            >
              <LogOut size={16} />
              <span>{t('admin.signOutBtn')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Signed in, verified email, but disabled or not authorized
  if (currentUser) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 sm:py-16">
        <div className="sacred-surface rounded-3xl p-6 sm:p-10 text-center space-y-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#087F5B] to-[#0756B8]" />
          <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center mx-auto">
            <ShieldAlert size={30} />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
            {isAccountDisabled ? t('adminLogin.disabledTitle') : t('admin.unauthorizedTitle')}
          </h1>
          <p className="text-sm text-[#486581] leading-relaxed">
            {isAccountDisabled
              ? t('adminLogin.disabledDesc', {
                  email: currentUser.email || '',
                  bootstrapEmail: BOOTSTRAP_ADMIN_EMAIL,
                })
              : t('admin.unauthorizedDesc', {
                  email: currentUser.email || '',
                  bootstrapEmail: BOOTSTRAP_ADMIN_EMAIL,
                })}
          </p>
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-left text-xs text-[#334E68] space-y-1.5">
            <p className="break-all">
              <span className="font-semibold">Email:</span> {currentUser.email || '—'}
            </p>
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono-tabular break-all">
                <span className="font-semibold font-sans">UID:</span> {currentUser.uid}
              </p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(currentUser.uid);
                    toast.success(t('adminLogin.uidCopied'));
                  } catch {
                    // Clipboard unavailable
                  }
                }}
                className="shrink-0 inline-flex items-center gap-1 px-3 min-h-[44px] rounded-lg bg-white border border-slate-300 text-xs font-semibold text-[#102A43]"
              >
                <Copy size={13} />
                <span>{t('adminLogin.copyUid')}</span>
              </button>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              disabled={rechecking}
              onClick={async () => {
                setRechecking(true);
                try {
                  const ok = await recheckAdminSession();
                  if (ok) {
                    toast.success(t('admin.savedSuccess'));
                    navigateTo('admin');
                  } else {
                    toast.error(t('common.permission_error'));
                  }
                } finally {
                  setRechecking(false);
                }
              }}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl brand-gradient-primary text-white text-sm font-semibold disabled:opacity-60"
            >
              <RefreshCw size={16} className={rechecking ? 'animate-spin' : ''} />
              <span>{rechecking ? t('common.loading') : t('adminLogin.checkPermissionsBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#102A43] hover:bg-slate-50"
            >
              <LogOut size={16} />
              <span>{t('admin.signOutBtn')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!email.trim() || !password) {
      setErrorMessage(t('adminLogin.fillCredentials'));
      return;
    }
    setSubmitting(true);
    try {
      await signInAdminWithEmailPassword(email, password);
      const authorized = await recheckAdminSession();
      if (authorized) {
        toast.success(t('adminLogin.welcomeSuccess'));
        navigateTo('admin');
      }
    } catch (err) {
      setErrorMessage(mapAdminAuthErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMessage(t('adminLogin.enterValidEmail'));
      return;
    }
    setSubmitting(true);
    try {
      await sendAdminPasswordReset(cleanEmail);
      setResetSentEmail(cleanEmail);
      toast.success(t('adminLogin.resetSentToast'));
    } catch (err) {
      setErrorMessage(mapAdminAuthErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 min-h-[48px] rounded-xl border border-slate-200 bg-slate-50/70 text-base sm:text-sm text-[#102A43] focus:outline-none focus:bg-white focus:border-[#0756B8]';

  return (
    <div className="max-w-lg mx-auto px-4 py-10 sm:py-16">
      <div className="sacred-surface rounded-3xl p-6 sm:p-9 space-y-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#087F5B] via-[#13B981] to-[#0756B8]" />
        <div
          className="pointer-events-none select-none absolute -right-10 -bottom-10 flex items-center justify-center"
          aria-hidden="true"
        >
          <MinistryLogo
            logoImageUrl={siteContent.logoImageUrl}
            variant="watermark"
            tone="light-bg"
            className="w-52 h-52 opacity-[0.045]"
          />
        </div>

        {/* Header with Official Crest */}
        <div className="relative z-10 text-center space-y-3 pt-1">
          <div className="flex justify-center">
            <MinistryLogo
              logoImageUrl={siteContent.logoImageUrl}
              size="md"
              variant="medallion"
            />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#087F5B]">
              {t('brand.shortName')}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
              {forgotMode ? t('adminLogin.recoveryTitle') : t('adminLogin.pageTitle')}
            </h1>
            <p className="text-sm text-[#486581] leading-relaxed">
              {forgotMode ? t('adminLogin.recoveryDesc') : t('adminLogin.pageSubtitle')}
            </p>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-800 flex items-start gap-2.5"
          >
            <ShieldAlert size={16} className="shrink-0 mt-0.5 text-red-700" />
            <span>{errorMessage}</span>
          </div>
        )}

        {forgotMode ? (
          <form onSubmit={handlePasswordReset} className="space-y-4">
            {resetSentEmail && (
              <div className="rounded-xl bg-[#E6F5F0] border border-[#13B981]/30 px-4 py-3 text-xs sm:text-sm text-[#066346] flex items-start gap-2.5">
                <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-[#087F5B]" />
                <span>{t('adminLogin.resetSentNotice', { email: resetSentEmail })}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="admin-reset-email"
                className="block text-xs font-bold uppercase tracking-wider text-[#334E68] mb-1.5"
              >
                {t('adminLogin.emailLabel')}
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#627D98] pointer-events-none"
                />
                <input
                  id="admin-reset-email"
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@igreja.org"
                  className={`${inputClass} pl-10`}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl brand-gradient-primary text-white text-sm font-semibold transition-all disabled:opacity-60 shadow-sm"
            >
              <KeyRound size={16} />
              <span>
                {submitting ? t('common.loading') : t('adminLogin.sendResetBtn')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setForgotMode(false);
                setErrorMessage(null);
              }}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-[#334E68] hover:text-[#102A43]"
            >
              <ArrowLeft size={15} />
              <span>{t('adminLogin.backToLogin')}</span>
            </button>
          </form>
        ) : (
          <div className="space-y-5">
            <form onSubmit={handleEmailPasswordLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-login-email"
                  className="block text-xs font-bold uppercase tracking-wider text-[#334E68] mb-1.5"
                >
                  {t('adminLogin.emailLabel')}
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#627D98] pointer-events-none"
                  />
                  <input
                    id="admin-login-email"
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@igreja.org"
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="admin-login-password"
                    className="block text-xs font-bold uppercase tracking-wider text-[#334E68]"
                  >
                    {t('adminLogin.passwordLabel')}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setErrorMessage(null);
                      setResetSentEmail(null);
                    }}
                    className="text-xs font-bold text-[#0756B8] hover:text-[#087F5B] hover:underline py-1"
                  >
                    {t('adminLogin.forgotPassword')}
                  </button>
                </div>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#627D98] pointer-events-none"
                  />
                  <input
                    id="admin-login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`${inputClass} pl-10 pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? t('adminLogin.hidePassword')
                        : t('adminLogin.showPassword')
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center rounded-lg text-[#486581] hover:text-[#102A43]"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || googleBusy}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl brand-gradient-primary text-white text-sm font-semibold transition-all shadow-sm disabled:opacity-60"
              >
                <ShieldCheck size={17} />
                <span>
                  {submitting ? t('common.loading') : t('adminLogin.signInEmailBtn')}
                </span>
              </button>
            </form>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-200 w-full" />
              <span className="px-3 bg-white text-[11px] font-bold uppercase tracking-wider text-[#627D98] shrink-0">
                {t('adminLogin.orDivider')}
              </span>
              <div className="border-t border-slate-200 w-full" />
            </div>

            <button
              type="button"
              disabled={submitting || googleBusy}
              onClick={async () => {
                setErrorMessage(null);
                setGoogleBusy(true);
                try {
                  const res = await signInAdminWithGoogle();
                  if (res?.user) {
                    const authorized = await recheckAdminSession();
                    if (authorized) {
                      toast.success(t('adminLogin.welcomeSuccess'));
                      navigateTo('admin');
                    }
                  }
                } finally {
                  setGoogleBusy(false);
                }
              }}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl border border-slate-300 bg-white text-[#102A43] text-sm font-semibold hover:bg-slate-50 transition-colors disabled:opacity-60"
            >
              <span>{googleBusy ? t('common.loading') : t('admin.signInBtn')}</span>
            </button>
          </div>
        )}

        <div className="relative z-10 pt-3 border-t border-slate-200 flex items-center justify-between gap-3 text-xs text-[#486581]">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="inline-flex items-center gap-1.5 min-h-[44px] font-semibold hover:text-[#102A43]"
          >
            <ArrowLeft size={14} />
            <span>{t('common.backHome')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('member')}
            className="min-h-[44px] font-bold text-[#0756B8] hover:text-[#087F5B]"
          >
            {t('nav.member')}
          </button>
        </div>
      </div>
    </div>
  );
};
