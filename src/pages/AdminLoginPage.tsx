import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useChurchStore } from '../store';
import {
  getFirebaseErrorCode,
  resendAdminVerificationEmail,
  sendAdminPasswordReset,
} from '../lib/firebase';
import { MinistryLogo } from '../components/MinistryLogo';
import { AdminRole, PublicSection } from '../types';

interface AdminLoginPageProps {
  onNavigate?: (section: PublicSection) => void;
}

const GoogleGlyph: React.FC = () => (
  <svg
    className="w-5 h-5 shrink-0"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
    />
  </svg>
);

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const {
    siteContent,
    authReady,
    currentUser,
    adminAuthState,
    adminAuthenticated,
    adminUser,
    adminRecord,
    loginAdminWithGoogle,
    loginAdmin,
    logoutAdmin,
    recheckAdminSession,
  } = useChurchStore();

  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const navigateTo = (section: PublicSection) => {
    if (onNavigate) {
      onNavigate(section);
    } else if (typeof window !== 'undefined') {
      window.location.hash = `#${section}`;
    }
  };

  const getRoleLabel = (role?: AdminRole): string => {
    switch (role) {
      case 'super_admin':
        return t('admin.roleSuperAdmin');
      case 'editor':
        return t('admin.roleEditor');
      case 'treasurer':
        return t('admin.roleTreasurer');
      default:
        return t('admin.roleAdmin');
    }
  };

  const mapAdminAuthError = (err: unknown): { code: string; message: string } => {
    const code = getFirebaseErrorCode(err);
    switch (code) {
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return { code, message: t('adminLogin.googlePopupClosed') };
      case 'auth/popup-blocked':
        return { code, message: t('adminLogin.googlePopupBlocked') };
      case 'auth/account-exists-with-different-credential':
        return { code, message: t('adminLogin.differentCredential') };
      case 'auth/invalid-email':
        return { code, message: t('adminLogin.invalidEmail') };
      case 'auth/missing-password':
        return { code, message: t('adminLogin.passwordRequired') };
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
      case 'auth/invalid-login-credentials':
      case 'auth/user-not-found':
        return { code, message: t('adminLogin.invalidPassword') };
      case 'auth/too-many-requests':
        return { code, message: t('adminLogin.tooManyAttemptsGeneric') };
      case 'auth/operation-not-allowed':
        return { code, message: t('adminLogin.emailPasswordDisabled') };
      case 'auth/admin-disabled':
      case 'auth/user-disabled':
        return { code, message: t('adminLogin.userDisabled') };
      case 'auth/email-not-verified-owner':
        return { code, message: t('adminLogin.emailNotVerifiedOwner') };
      case 'auth/admin-not-authorized':
      case 'permission-denied':
      case 'firestore/permission-denied':
        return { code, message: t('adminLogin.adminNotAuthorized') };
      case 'auth/network-request-failed':
        return { code, message: t('adminLogin.networkError') };
      default:
        return { code, message: t('common.system_error') };
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setErrorCode(null);
    setInfoMessage(null);
    setSubmitting(true);
    toast.dismiss('admin-auth-toast');
    try {
      await loginAdminWithGoogle();
      toast.success(t('adminLogin.welcomeSuccess'), { id: 'admin-auth-toast' });
      navigateTo('admin');
    } catch (err) {
      const mapped = mapAdminAuthError(err);
      setErrorCode(mapped.code);
      setErrorMessage(mapped.message);
      toast.error(mapped.message, { id: 'admin-auth-toast' });
    } finally {
      setSubmitting(false);
    }
  };

  if (!authReady || adminAuthState === 'INITIALIZING') {
    return (
      <div className="max-w-lg mx-auto px-4 py-5 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
        {t('common.restoringSession')}
      </div>
    );
  }

  // Active administrator session
  if (adminAuthState === 'AUTHENTICATED' && adminAuthenticated) {
    const displayName = adminRecord?.displayName || adminUser?.displayName || adminUser?.email || '';

    return (
      <div className="max-w-lg mx-auto px-4 py-4 sm:py-2.5">
        <div className="sacred-surface rounded-xl p-3 sm:p-4 text-center space-y-2.5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#075B46] via-[#C9A227] to-[#0B7659]" />
          <div className="w-16 h-16 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center mx-auto">
            <ShieldCheck size={32} />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#075B46] dark:text-[#57C99E]">
              {t('adminLogin.areaTitle')}
            </p>
            <h1 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('adminLogin.activeSessionTitle')}
            </h1>
            {displayName && (
              <p className="text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5]">{displayName}</p>
            )}
            {adminUser?.email && adminUser.email !== displayName && (
              <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">{adminUser.email}</p>
            )}
            <div className="pt-1">
              <span className="inline-flex items-center px-3 py-1 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9] text-xs font-bold">
                {getRoleLabel(adminRecord?.role)}
              </span>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl brand-gradient-primary text-white text-sm font-semibold transition-all shadow-sm"
            >
              {t('adminLogin.goToDashboard')}
            </button>
            <button
              type="button"
              onClick={async () => {
                await logoutAdmin();
                toast.success(t('adminLogin.loggedOutSuccess'), { id: 'admin-auth-toast' });
              }}
              className="min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]"
            >
              <LogOut size={16} />
              <span>{t('admin.signOutBtn')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setErrorCode(null);
    setInfoMessage(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMessage(t('adminLogin.emailRequired'));
      return;
    }
    if (!password) {
      setErrorMessage(t('adminLogin.passwordRequired'));
      return;
    }

    setSubmitting(true);
    toast.dismiss('admin-auth-toast');
    try {
      await loginAdmin(cleanEmail, password);
      setPassword('');
      toast.success(t('adminLogin.welcomeSuccess'), { id: 'admin-auth-toast' });
      navigateTo('admin');
    } catch (err) {
      const mapped = mapAdminAuthError(err);
      setErrorCode(mapped.code);
      setErrorMessage(mapped.message);
      toast.error(mapped.message, { id: 'admin-auth-toast' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setErrorCode(null);
    setInfoMessage(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMessage(t('adminLogin.emailRequired'));
      return;
    }

    setSubmitting(true);
    try {
      await sendAdminPasswordReset(cleanEmail);
      const msg = t('adminLogin.resetEmailSent');
      setInfoMessage(msg);
      toast.success(msg);
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (code === 'auth/user-not-found') {
        const msg = t('adminLogin.resetEmailSent');
        setInfoMessage(msg);
        toast.success(msg);
      } else {
        const mapped = mapAdminAuthError(err);
        setErrorCode(mapped.code);
        setErrorMessage(mapped.message);
        toast.error(mapped.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOwnerVerification = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) return;
    setResendingVerification(true);
    try {
      await resendAdminVerificationEmail(cleanEmail, password);
      const msg = t('adminLogin.verificationSentSuccess');
      setInfoMessage(msg);
      toast.success(msg);
    } catch (err) {
      const mapped = mapAdminAuthError(err);
      setErrorMessage(mapped.message);
      toast.error(mapped.message);
    } finally {
      setResendingVerification(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 min-h-[38px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[13px] sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A]';

  return (
    <div className="max-w-md mx-auto px-3 sm:px-4 py-3 sm:py-2.5">
      <div className="sacred-surface rounded-xl p-3 sm:p-4 space-y-2.5 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#075B46] via-[#C9A227] to-[#0B7659]" />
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

        <div className="relative z-10 text-center space-y-3 pt-1">
          <div className="flex justify-center">
            <MinistryLogo
              logoImageUrl={siteContent.logoImageUrl}
              size="md"
              variant="medallion"
            />
          </div>
          <h1 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
            {mode === 'forgot' ? t('adminLogin.forgotTitle') : t('adminLogin.areaTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
            {mode === 'forgot' ? t('adminLogin.forgotSubtitle') : t('adminLogin.subtitle')}
          </p>
        </div>

        {currentUser && adminAuthState === 'UNAUTHENTICATED' && (
          <div className="relative z-10 rounded-xl bg-[#FBF5E3] dark:bg-[#2A2210] border border-[#C9A227]/40 dark:border-[#D6B34A]/35 px-4 py-1.5 text-xs sm:text-sm text-[#6E530B] dark:text-[#E2C879] space-y-2">
            <p>{t('adminLogin.memberRestrictedDesc', { email: currentUser.email || '' })}</p>
            <div className="flex flex-wrap gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => navigateTo('member')}
                className="text-xs font-semibold text-[#0B7659] dark:text-[#6CD0A9] hover:underline"
              >
                {t('adminLogin.goToMemberArea')}
              </button>
              <span className="text-amber-300">·</span>
              <button
                type="button"
                onClick={async () => {
                  await logoutAdmin();
                  toast.success(t('adminLogin.loggedOutSuccess'), { id: 'admin-auth-toast' });
                }}
                className="text-xs font-semibold text-[#64766D] dark:text-[#B6C9BE] hover:underline"
              >
                {t('admin.signOutBtn')}
              </button>
            </div>
          </div>
        )}

        {!errorMessage && !infoMessage && adminAuthState === 'SESSION_EXPIRED' && (
          <div
            role="alert"
            className="relative z-10 rounded-xl bg-[#FBF5E3] dark:bg-[#2A2210] border border-[#C9A227]/40 dark:border-[#D6B34A]/35 px-4 py-1.5 text-xs sm:text-sm text-[#6E530B] dark:text-[#E2C879] flex items-start gap-2.5"
          >
            <ShieldAlert size={16} className="shrink-0 mt-0.5 text-amber-700" />
            <span>{t('adminLogin.sessionExpiredNotice')}</span>
          </div>
        )}

        {!errorMessage && !infoMessage && adminAuthState === 'AUTHENTICATION_ERROR' && (
          <div
            role="alert"
            className="relative z-10 rounded-xl bg-red-50 dark:bg-[#D64545]/15 border border-red-200 dark:border-[#D64545]/35 px-4 py-1.5 text-xs sm:text-sm text-[#9B2C2C] dark:text-red-200 space-y-2.5"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert size={16} className="shrink-0 mt-0.5 text-[#B83232] dark:text-red-300" />
              <span>{t('adminLogin.networkError')}</span>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                toast.dismiss('admin-auth-toast');
                try {
                  const ok = await recheckAdminSession();
                  if (ok) {
                    navigateTo('admin');
                  }
                } finally {
                  setSubmitting(false);
                }
              }}
              className="px-4 min-h-[40px] rounded-lg bg-white dark:bg-[#193328] border border-red-300 text-xs font-semibold text-[#9B2C2C] dark:text-red-200 hover:bg-red-100/60 disabled:opacity-60"
            >
              {submitting ? t('common.loading') : t('common.retry')}
            </button>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="relative z-10 rounded-xl bg-red-50 dark:bg-[#D64545]/15 border border-red-200 dark:border-[#D64545]/35 px-4 py-1.5 text-xs sm:text-sm text-[#9B2C2C] dark:text-red-200 space-y-2.5"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert size={16} className="shrink-0 mt-0.5 text-[#B83232] dark:text-red-300" />
              <span>{errorMessage}</span>
            </div>
            {errorCode === 'auth/email-not-verified-owner' && password && (
              <button
                type="button"
                disabled={resendingVerification}
                onClick={() => void handleResendOwnerVerification()}
                className="w-full sm:w-auto px-4 min-h-[40px] rounded-lg bg-white dark:bg-[#193328] border border-red-300 text-xs font-semibold text-[#9B2C2C] dark:text-red-200 hover:bg-red-100/60 disabled:opacity-60"
              >
                {resendingVerification
                  ? t('common.loading')
                  : t('adminLogin.resendVerificationBtn')}
              </button>
            )}
          </div>
        )}

        {infoMessage && (
          <div
            role="status"
            className="relative z-10 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] border border-[#16805E]/40 px-4 py-1.5 text-xs sm:text-sm text-[#064536] flex items-start gap-2.5"
          >
            <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-[#075B46] dark:text-[#57C99E]" />
            <span>{infoMessage}</span>
          </div>
        )}

        {mode === 'login' && (
          <div className="relative z-10 space-y-2">
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-login-email"
                  className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5]"
                >
                  {t('adminLogin.emailLabel')}
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
                  />
                  <input
                    id="admin-login-email"
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('adminLogin.emailPlaceholder')}
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <label
                    htmlFor="admin-login-password"
                    className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5]"
                  >
                    {t('adminLogin.passwordLabel')}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrorMessage(null);
                      setErrorCode(null);
                      setInfoMessage(null);
                    }}
                    className="text-xs font-semibold text-[#0B7659] dark:text-[#6CD0A9] hover:underline py-1"
                  >
                    {t('adminLogin.forgotPasswordLink')}
                  </button>
                </div>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
                  />
                  <input
                    id="admin-login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('adminLogin.passwordPlaceholder')}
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
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center rounded-lg text-[#64766D] dark:text-[#B6C9BE] hover:text-[#243B32]"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl brand-gradient-primary text-white text-sm font-semibold transition-all shadow-sm disabled:opacity-60"
              >
                <ShieldCheck size={17} />
                <span>
                  {submitting ? t('common.loading') : t('adminLogin.secureLoginBtn')}
                </span>
              </button>
            </form>

            <div className="flex items-center gap-3" aria-hidden="true">
              <div className="h-px flex-1 bg-[#DCECE5] dark:bg-[#294638]" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                {t('adminLogin.orDivider')}
              </span>
              <div className="h-px flex-1 bg-[#DCECE5] dark:bg-[#294638]" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleGoogleSignIn()}
              className="w-full min-h-[38px] inline-flex items-center justify-center gap-3 px-3 py-1.5 rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] active:bg-slate-100 text-sm font-semibold transition-all shadow-sm disabled:opacity-60"
            >
              <GoogleGlyph />
              <span>
                {submitting
                  ? t('common.loading')
                  : currentUser && !adminAuthenticated
                    ? t('adminLogin.switchGoogleAdminBtn')
                    : t('adminLogin.googleSignInBtn')}
              </span>
            </button>
          </div>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgotSubmit} className="relative z-10 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-forgot-email"
                className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5]"
              >
                {t('adminLogin.emailLabel')}
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
                />
                <input
                  id="admin-forgot-email"
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('adminLogin.emailPlaceholder')}
                  className={`${inputClass} pl-10`}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl brand-gradient-primary text-white text-sm font-semibold transition-all shadow-sm disabled:opacity-60"
            >
              <Mail size={17} />
              <span>
                {submitting ? t('common.loading') : t('adminLogin.sendResetBtn')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMessage(null);
                setErrorCode(null);
                setInfoMessage(null);
              }}
              className="w-full min-h-[36px] inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-[#64766D] dark:text-[#B6C9BE] hover:text-[#243B32]"
            >
              <ArrowLeft size={15} />
              <span>{t('adminLogin.backToLogin')}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
