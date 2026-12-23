import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  HeartHandshake,
  Image as ImageIcon,
  KeyRound,
  Landmark,
  Lock,
  LogOut,
  Mail,
  MessageSquareQuote,
  PlayCircle,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  User as UserIcon,
  UserCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useChurchStore } from '../store';
import {
  changeMemberPassword,
  getFirebaseErrorCode,
  registerMemberWithEmail,
  resendMemberVerificationEmail,
  sendMemberPasswordReset,
  signInMemberWithEmail,
  signOutMember,
} from '../lib/firebase';
import { getLocalizedField } from '../lib/autoTranslate';
import { TranslatedText } from '../lib/translationProvider';
import { MediaAsset, PublicSection } from '../types';
import { SmartImage } from '../components/SmartImage';
import { MinistryLogo } from '../components/MinistryLogo';
import { ImagePreviewModal, PreviewImagePayload } from '../components/ImagePreviewModal';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { cn } from '../lib/utils';

type MemberTab = 'overview' | 'prayers' | 'testimonies' | 'community' | 'resources' | 'profile';
type AuthMode = 'login' | 'register' | 'forgot';

interface MemberDashboardPageProps {
  onNavigate: (section: PublicSection) => void;
}

export const MemberDashboardPage: React.FC<MemberDashboardPageProps> = ({ onNavigate }) => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';

  const {
    authReady,
    adminAuthReady,
    isAdmin,
    currentUser,
    memberProfile,
    siteContent,
    myPrayerRequests,
    myTestimonies,
    announcements,
    events,
    schedules,
    mediaAssets,
    books,
    sermons,
    publicFinanceSummary,
    submitPrayerRequest,
    submitTestimony,
    syncOwnMemberProfile,
    refreshCurrentMember,
    updateOwnMemberProfile,
  } = useChurchStore();

  const syncedUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      authReady &&
      adminAuthReady &&
      !isAdmin &&
      currentUser?.uid &&
      syncedUidRef.current !== currentUser.uid
    ) {
      syncedUidRef.current = currentUser.uid;
      void syncOwnMemberProfile(currentUser);
    }
    if (!currentUser) {
      syncedUidRef.current = null;
    }
  }, [authReady, adminAuthReady, isAdmin, currentUser, syncOwnMemberProfile]);

  const [activeTab, setActiveTab] = useState<MemberTab>('overview');
  const [previewImage, setPreviewImage] = useState<PreviewImagePayload | null>(null);

  // Auth card state (Email/Password ONLY)
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [authFullName, setAuthFullName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [showAuthConfirm, setShowAuthConfirm] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Email verification banner actions
  const [resendingVerify, setResendingVerify] = useState(false);
  const [checkingVerify, setCheckingVerify] = useState(false);

  // Profile edit form state
  const [profileFullName, setProfileFullName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileCity, setProfileCity] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setProfileFullName(
        memberProfile?.fullName || currentUser.displayName || ''
      );
      setProfilePhone(memberProfile?.phone || '');
      setProfileCity(memberProfile?.city || '');
    }
  }, [currentUser, memberProfile]);

  // Member password change state
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmNewPwd, setConfirmNewPwd] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmNewPwd, setShowConfirmNewPwd] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [changingPwd, setChangingPwd] = useState(false);

  // Quick inline prayer submission inside Member Area
  const [prayerName, setPrayerName] = useState('');
  const [prayerPhone, setPrayerPhone] = useState('');
  const [prayerText, setPrayerText] = useState('');
  const [prayerConsent, setPrayerConsent] = useState(true);
  const [submittingPrayer, setSubmittingPrayer] = useState(false);
  const prayerLockRef = useRef(false);

  // Quick inline testimony submission inside Member Area
  const [testimonyLocation, setTestimonyLocation] = useState('');
  const [testimonyTitle, setTestimonyTitle] = useState('');
  const [testimonyStory, setTestimonyStory] = useState('');
  const [submittingTestimony, setSubmittingTestimony] = useState(false);
  const testimonyLockRef = useRef(false);

  const publishedGallery = useMemo(
    () =>
      mediaAssets.filter(
        (asset) => asset.status === 'published' || asset.isPublished
      ),
    [mediaAssets]
  );

  const pastoralRepliesCount = useMemo(
    () => myPrayerRequests.filter((req) => Boolean(req.adminResponse?.trim())).length,
    [myPrayerRequests]
  );

  const mapMemberAuthError = (err: unknown): string => {
    const code = getFirebaseErrorCode(err);
    switch (code) {
      case 'auth/invalid-display-name':
        return t('member.invalidDisplayName');
      case 'auth/invalid-email':
        return t('adminLogin.invalidEmail');
      case 'auth/missing-password':
        return t('adminLogin.passwordRequired');
      case 'auth/email-already-in-use':
        return t('adminLogin.emailAlreadyInUse');
      case 'auth/weak-password':
        return t('adminLogin.weakPassword');
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
      case 'auth/invalid-login-credentials':
      case 'auth/user-not-found':
        return t('adminLogin.invalidPassword');
      case 'auth/too-many-requests':
        return t('adminLogin.tooManyAttemptsGeneric');
      case 'auth/operation-not-allowed':
        return t('adminLogin.emailPasswordDisabled');
      case 'auth/user-disabled':
        return t('adminLogin.userDisabled');
      case 'auth/requires-recent-login':
        return t('adminLogin.requiresRecentLogin');
      case 'auth/network-request-failed':
        return t('adminLogin.networkError');
      default:
        return t('member.googleSignInError');
    }
  };

  const openMediaPreview = (
    asset: MediaAsset,
    resolvedUrl?: string,
    width?: number,
    height?: number
  ) => {
    setPreviewImage({
      url: resolvedUrl || asset.url,
      title: getLocalizedField(lang, asset.titlePt, asset.titleEn),
      description: getLocalizedField(lang, asset.descriptionPt, asset.descriptionEn),
      fileName: asset.fileName,
      contentType: asset.contentType,
      fileSizeBytes: asset.fileSizeBytes,
      width: width || asset.width,
      height: height || asset.height,
      sectionLabel: t('member.galleryBadge'),
    });
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);

    const cleanEmail = authEmail.trim().toLowerCase();
    if (!cleanEmail) {
      setAuthError(t('adminLogin.emailRequired'));
      return;
    }

    if (authMode === 'forgot') {
      setAuthSubmitting(true);
      try {
        await sendMemberPasswordReset(cleanEmail);
        const msg = t('adminLogin.resetEmailSent');
        setAuthNotice(msg);
        toast.success(msg);
      } catch (err) {
        const code = getFirebaseErrorCode(err);
        if (code === 'auth/user-not-found') {
          const msg = t('adminLogin.resetEmailSent');
          setAuthNotice(msg);
          toast.success(msg);
        } else {
          setAuthError(mapMemberAuthError(err));
        }
      } finally {
        setAuthSubmitting(false);
      }
      return;
    }

    if (authMode === 'login') {
      if (!authPassword) {
        setAuthError(t('adminLogin.passwordRequired'));
        return;
      }
      setAuthSubmitting(true);
      try {
        await signInMemberWithEmail(cleanEmail, authPassword);
        setAuthPassword('');
        toast.success(t('member.loginSuccess'));
      } catch (err) {
        const msg = mapMemberAuthError(err);
        setAuthError(msg);
        toast.error(msg);
      } finally {
        setAuthSubmitting(false);
      }
      return;
    }

    // Register mode
    if (authFullName.trim().length < 2) {
      setAuthError(t('member.invalidDisplayName'));
      return;
    }
    if (authPassword.length < 8) {
      setAuthError(t('adminLogin.passwordTooShort'));
      return;
    }
    if (authPassword !== authConfirmPassword) {
      setAuthError(t('adminLogin.passwordsMismatch'));
      return;
    }

    setAuthSubmitting(true);
    try {
      await registerMemberWithEmail(authFullName, cleanEmail, authPassword);
      setAuthPassword('');
      setAuthConfirmPassword('');
      toast.success(t('member.registerSuccess'));
    } catch (err) {
      const msg = mapMemberAuthError(err);
      setAuthError(msg);
      toast.error(msg);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setResendingVerify(true);
    try {
      await resendMemberVerificationEmail();
      toast.success(t('adminLogin.verificationSentSuccess'));
    } catch (err) {
      toast.error(mapMemberAuthError(err));
    } finally {
      setResendingVerify(false);
    }
  };

  const handleCheckVerification = async () => {
    setCheckingVerify(true);
    try {
      const refreshed = await refreshCurrentMember();
      if (refreshed?.emailVerified) {
        toast.success(t('member.emailVerifiedSuccess'));
      } else {
        toast(t('member.emailStillUnverified'));
      }
    } catch (err) {
      toast.error(mapMemberAuthError(err));
    } finally {
      setCheckingVerify(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileFullName.trim().length < 2) {
      toast.error(t('member.invalidDisplayName'));
      return;
    }
    setSavingProfile(true);
    try {
      await updateOwnMemberProfile({
        fullName: profileFullName,
        phone: profilePhone,
        city: profileCity,
      });
      toast.success(t('member.profileSavedSuccess'));
    } catch {
      // Toast handled by store/handleFirestoreError
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangeMemberPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    if (!currentPwd) {
      setPwdError(t('admin.currentPasswordRequired'));
      return;
    }
    if (newPwd.length < 8) {
      setPwdError(t('adminLogin.passwordTooShort'));
      return;
    }
    if (newPwd !== confirmNewPwd) {
      setPwdError(t('adminLogin.passwordsMismatch'));
      return;
    }
    if (currentPwd === newPwd) {
      setPwdError(t('admin.passwordUnchangedError'));
      return;
    }

    setChangingPwd(true);
    try {
      await changeMemberPassword(currentPwd, newPwd);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmNewPwd('');
      toast.success(t('member.passwordUpdatedSuccess'));
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (
        code === 'auth/wrong-password' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/invalid-login-credentials'
      ) {
        setPwdError(t('admin.invalidCurrentPassword'));
      } else {
        setPwdError(mapMemberAuthError(err));
      }
    } finally {
      setChangingPwd(false);
    }
  };

  const authInputClass =
    'w-full px-3.5 py-2.5 min-h-[38px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[13px] sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A]';

  if (!authReady) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-6 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
        {t('common.loading')}
      </div>
    );
  }

  if (!currentUser) {
    const quickResources: {
      id: PublicSection;
      title: string;
      desc: string;
      icon: React.ReactNode;
    }[] = [
      {
        id: 'sermons',
        title: t('nav.sermons'),
        desc: t('member.quickSermonsDesc'),
        icon: <PlayCircle size={20} className="text-[#075B46] dark:text-[#57C99E]" />,
      },
      {
        id: 'library',
        title: t('nav.library'),
        desc: t('member.quickLibraryDesc'),
        icon: <BookOpen size={20} className="text-[#0B7659] dark:text-[#6CD0A9]" />,
      },
      {
        id: 'services',
        title: t('nav.services'),
        desc: t('member.quickServicesDesc'),
        icon: <Clock size={20} className="text-[#8B6C12] dark:text-[#E2C879]" />,
      },
      {
        id: 'prayer',
        title: t('nav.prayer'),
        desc: t('member.quickPrayerDesc'),
        icon: <HeartHandshake size={20} className="text-[#075B46] dark:text-[#57C99E]" />,
      },
    ];

    const switchMode = (next: AuthMode) => {
      setAuthMode(next);
      setAuthError(null);
      setAuthNotice(null);
    };

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-3.5 lg:px-4 py-4 sm:py-5 space-y-3.5">
        <div className="sacred-surface rounded-xl p-3 sm:p-4 max-w-md mx-auto space-y-2.5 relative overflow-hidden">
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

          <div className="relative z-10 text-center space-y-2.5">
            <div className="w-14 h-14 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center mx-auto">
              <UserCheck size={28} />
            </div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#075B46] dark:text-[#57C99E]">
              {t('member.eyebrow')}
            </p>
            <h1 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('member.signInTitle')}
            </h1>
            <p className="text-xs sm:text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
              {t('member.signInDesc')}
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="relative z-10 grid grid-cols-1 min-[360px]:grid-cols-3 gap-1 p-1 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638]">
            {(
              [
                { id: 'login', label: t('member.tabLogin') },
                { id: 'register', label: t('member.tabRegister') },
                { id: 'forgot', label: t('member.tabForgot') },
              ] as { id: AuthMode; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchMode(tab.id)}
                className={cn(
                  'min-h-[34px] px-2 rounded-xl text-xs font-bold transition-all',
                  authMode === tab.id
                    ? 'bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] shadow-sm'
                    : 'text-[#64766D] dark:text-[#B6C9BE] hover:text-[#243B32]'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {authError && (
            <div
              role="alert"
              className="relative z-10 rounded-xl bg-red-50 dark:bg-[#D64545]/15 border border-red-200 dark:border-[#D64545]/35 px-4 py-1.5 text-xs sm:text-sm text-[#9B2C2C] dark:text-red-200 flex items-start gap-2.5"
            >
              <ShieldAlert size={16} className="shrink-0 mt-0.5 text-[#B83232] dark:text-red-300" />
              <span>{authError}</span>
            </div>
          )}

          {authNotice && (
            <div
              role="status"
              className="relative z-10 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] border border-[#16805E]/40 px-4 py-1.5 text-xs sm:text-sm text-[#064536] flex items-start gap-2.5"
            >
              <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-[#075B46] dark:text-[#57C99E]" />
              <span>{authNotice}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="relative z-10 space-y-4">
            {authMode === 'register' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="member-auth-name"
                  className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5]"
                >
                  {t('member.fullNameLabel')} *
                </label>
                <div className="relative">
                  <UserIcon
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
                  />
                  <input
                    id="member-auth-name"
                    type="text"
                    required
                    maxLength={160}
                    autoComplete="name"
                    value={authFullName}
                    onChange={(e) => setAuthFullName(e.target.value)}
                    placeholder={t('member.fullNamePlaceholder')}
                    className={`${authInputClass} pl-10`}
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="member-auth-email"
                className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5]"
              >
                {t('adminLogin.emailLabel')} *
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
                />
                <input
                  id="member-auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder={t('adminLogin.emailPlaceholder')}
                  className={`${authInputClass} pl-10`}
                />
              </div>
            </div>

            {authMode !== 'forgot' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="member-auth-password"
                    className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5]"
                  >
                    {t('adminLogin.passwordLabel')} *
                  </label>
                  {authMode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-semibold text-[#0B7659] dark:text-[#6CD0A9] hover:underline"
                    >
                      {t('adminLogin.forgotPasswordLink')}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
                  />
                  <input
                    id="member-auth-password"
                    type={showAuthPassword ? 'text' : 'password'}
                    required
                    minLength={authMode === 'register' ? 8 : undefined}
                    autoComplete={
                      authMode === 'register' ? 'new-password' : 'current-password'
                    }
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder={
                      authMode === 'register'
                        ? t('adminLogin.minEightPlaceholder')
                        : t('adminLogin.passwordPlaceholder')
                    }
                    className={`${authInputClass} pl-10 pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAuthPassword((prev) => !prev)}
                    aria-label={
                      showAuthPassword
                        ? t('adminLogin.hidePassword')
                        : t('adminLogin.showPassword')
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center rounded-lg text-[#64766D] dark:text-[#B6C9BE] hover:text-[#243B32]"
                  >
                    {showAuthPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            )}

            {authMode === 'register' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="member-auth-confirm"
                  className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5]"
                >
                  {t('adminLogin.confirmPasswordLabel')} *
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
                  />
                  <input
                    id="member-auth-confirm"
                    type={showAuthConfirm ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={authConfirmPassword}
                    onChange={(e) => setAuthConfirmPassword(e.target.value)}
                    placeholder={t('adminLogin.confirmPasswordPlaceholder')}
                    className={`${authInputClass} pl-10 pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAuthConfirm((prev) => !prev)}
                    aria-label={
                      showAuthConfirm
                        ? t('adminLogin.hidePassword')
                        : t('adminLogin.showPassword')
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center rounded-lg text-[#64766D] dark:text-[#B6C9BE] hover:text-[#243B32]"
                  >
                    {showAuthConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-xl brand-gradient-primary text-white font-semibold text-sm transition-all shadow-sm disabled:opacity-60"
            >
              <span>
                {authSubmitting
                  ? t('common.loading')
                  : authMode === 'login'
                    ? t('member.signInBtn')
                    : authMode === 'register'
                      ? t('member.registerBtn')
                      : t('adminLogin.sendResetBtn')}
              </span>
            </button>
          </form>
        </div>

        <section className="space-y-4">
          <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5] text-center">
            {t('member.publicQuickAccess')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {quickResources.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="sacred-surface rounded-xl p-3 text-left hover:border-[#0B7659]/40 transition-colors space-y-2.5 min-h-[120px]"
              >
                <div className="w-10 h-10 rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] flex items-center justify-center">
                  {item.icon}
                </div>
                <h3 className="font-display text-[14px] font-bold text-[#243B32] dark:text-[#F4F8F5]">{item.title}</h3>
                <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">{item.desc}</p>
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  const displayName =
    memberProfile?.fullName?.trim() ||
    currentUser.displayName?.trim() ||
    currentUser.email?.split('@')[0] ||
    t('member.memberBadge');
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const memberTabs: { id: MemberTab; label: string; badge?: number; icon: React.ReactNode }[] = [
    { id: 'overview', label: t('member.tabOverview'), icon: <Sparkles size={15} /> },
    {
      id: 'prayers',
      label: t('member.tabPrayers'),
      badge: myPrayerRequests.length,
      icon: <HeartHandshake size={15} />,
    },
    {
      id: 'testimonies',
      label: t('member.tabTestimonies'),
      badge: myTestimonies.length,
      icon: <MessageSquareQuote size={15} />,
    },
    {
      id: 'community',
      label: t('member.tabCommunity'),
      badge: announcements.length + events.length,
      icon: <Bell size={15} />,
    },
    { id: 'resources', label: t('member.tabResources'), icon: <BookOpen size={15} /> },
    { id: 'profile', label: t('member.tabProfile'), icon: <UserIcon size={15} /> },
  ];

  const handleMemberPrayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (prayerLockRef.current) return;
    const effectiveName = (prayerName.trim() || displayName).trim();
    if (effectiveName.length < 2) {
      toast.error(t('prayer.validationName'));
      return;
    }
    if (prayerText.trim().length < 5) {
      toast.error(t('prayer.validationRequest'));
      return;
    }
    if (!prayerConsent) {
      toast.error(t('prayer.validationConsent'));
      return;
    }

    prayerLockRef.current = true;
    setSubmittingPrayer(true);
    try {
      await submitPrayerRequest({
        fullName: effectiveName,
        phone: prayerPhone,
        requestText: prayerText,
        consentAccepted: true,
      });
      setPrayerText('');
      toast.success(t('prayer.successTitle'));
    } catch {
      toast.error(t('prayer.submitErrorRetry'));
    } finally {
      prayerLockRef.current = false;
      setSubmittingPrayer(false);
    }
  };

  const handleMemberTestimonySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (testimonyLockRef.current) return;
    if (testimonyTitle.trim().length < 2) {
      toast.error(t('testimonies.validationTitle'));
      return;
    }
    if (testimonyStory.trim().length < 10) {
      toast.error(t('testimonies.validationStory'));
      return;
    }

    testimonyLockRef.current = true;
    setSubmittingTestimony(true);
    try {
      await submitTestimony({
        authorName: displayName,
        location: testimonyLocation,
        titlePt: testimonyTitle,
        storyPt: testimonyStory,
      });
      setTestimonyTitle('');
      setTestimonyStory('');
      toast.success(t('testimonies.successTitle'));
    } catch {
      toast.error(t('prayer.submitErrorRetry'));
    } finally {
      testimonyLockRef.current = false;
      setSubmittingTestimony(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 min-h-[36px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[13px] sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A]';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-3.5 lg:px-4 py-3.5 sm:py-4 space-y-2.5 sm:space-y-3">
      {/* Email Verification Banner */}
      {!currentUser.emailVerified && (
        <div
          role="status"
          className="rounded-xl bg-[#FBF5E3] dark:bg-[#2A2210] border border-[#C9A227]/50 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3 min-w-0">
            <Mail size={19} className="text-[#8B6C12] dark:text-[#E2C879] shrink-0 mt-0.5" />
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-bold text-[#243B32] dark:text-[#F4F8F5]">
                {t('member.verifyEmailBannerTitle')}
              </p>
              <p className="text-xs sm:text-sm text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
                {t('member.verifyEmailBannerDesc', { email: currentUser.email || '' })}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={resendingVerify}
              onClick={() => void handleResendVerification()}
              className="px-4 min-h-[34px] rounded-xl bg-white dark:bg-[#193328] border border-[#C9A227]/60 text-xs font-bold text-[#8B6C12] dark:text-[#E2C879] hover:bg-amber-50 disabled:opacity-60"
            >
              {resendingVerify ? t('common.loading') : t('member.resendVerificationBtn')}
            </button>
            <button
              type="button"
              disabled={checkingVerify}
              onClick={() => void handleCheckVerification()}
              className="inline-flex items-center gap-1.5 px-4 min-h-[34px] rounded-xl brand-gradient-primary text-white text-xs font-bold shadow-sm disabled:opacity-60"
            >
              <RefreshCw size={13} className={checkingVerify ? 'animate-spin' : ''} />
              <span>{t('member.alreadyVerifiedBtn')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Member Profile Header */}
      <header className="sacred-surface rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#075B46] via-[#C9A227] to-[#0B7659]" />
        <div
          className="pointer-events-none select-none absolute -right-8 -bottom-10 flex items-center justify-center"
          aria-hidden="true"
        >
          <MinistryLogo
            logoImageUrl={siteContent.logoImageUrl}
            variant="watermark"
            tone="light-bg"
            className="w-48 h-48 opacity-[0.04]"
          />
        </div>

        <div className="relative z-10 flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl brand-gradient-primary text-white font-display text-[15px] font-bold flex items-center justify-center shrink-0">
            {initials || 'MR'}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9] text-[11px] font-bold uppercase tracking-wider">
                {t('member.memberBadge')}
              </span>
              {currentUser.emailVerified && (
                <span className="inline-flex items-center gap-1 text-xs text-[#075B46] dark:text-[#57C99E] font-semibold">
                  <CheckCircle2 size={13} />
                  {t('member.liveSyncLabel')}
                </span>
              )}
            </div>
            <h1 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5] truncate">
              {t('member.welcomeHeading', { name: displayName })}
            </h1>
            <p className="text-xs sm:text-sm text-[#64766D] dark:text-[#B6C9BE] truncate">
              {currentUser.email}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void signOutMember()}
            className="inline-flex items-center gap-2 px-4 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-xs sm:text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] transition-colors"
          >
            <LogOut size={16} />
            <span>{t('admin.signOutBtn')}</span>
          </button>
        </div>
      </header>

      {/* Scrollable Tabs Strip */}
      <div className="flex overflow-x-auto sm:flex-wrap gap-2 pb-1">
        {memberTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'inline-flex items-center gap-2 px-4 min-h-[36px] shrink-0 rounded-xl text-sm font-semibold transition-all',
              activeTab === tab.id
                ? 'brand-gradient-primary text-white shadow-sm'
                : 'bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] text-[#243B32] dark:text-[#F4F8F5] hover:border-[#0B7659]/40 hover:text-[#243B32]'
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {typeof tab.badge === 'number' && tab.badge > 0 && (
              <span
                className={cn(
                  'px-1.5 py-0.5 rounded-md text-[11px] font-bold font-mono-tabular',
                  activeTab === tab.id
                    ? 'bg-white/20 text-white'
                    : 'bg-[#DCECE5] dark:bg-[#11241C] text-[#243B32] dark:text-[#F4F8F5]'
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: t('member.kpiMyPrayers'),
                value: myPrayerRequests.length,
                accent: 'border-t-[#075B46]',
                onClick: () => setActiveTab('prayers'),
              },
              {
                label: t('member.kpiPastoralReplies'),
                value: pastoralRepliesCount,
                accent: 'border-t-[#C9A227]',
                onClick: () => setActiveTab('prayers'),
              },
              {
                label: t('member.kpiMyTestimonies'),
                value: myTestimonies.length,
                accent: 'border-t-[#0B7659]',
                onClick: () => setActiveTab('testimonies'),
              },
              {
                label: t('member.kpiEventsNotices'),
                value: announcements.length + events.length,
                accent: 'border-t-[#16805E]',
                onClick: () => setActiveTab('community'),
              },
            ].map((stat) => (
              <button
                key={stat.label}
                type="button"
                onClick={stat.onClick}
                className={cn(
                  'sacred-surface rounded-xl p-3 text-left hover:border-[#0B7659]/40 transition-colors space-y-1.5 border-t-4',
                  stat.accent
                )}
              >
                <p className="text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                  {stat.label}
                </p>
                <p className="font-mono-tabular text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {stat.value}
                </p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {/* Latest Pastoral Responses */}
            <section className="sacred-surface rounded-xl p-3 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('member.recentPrayersTitle')}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('prayers')}
                  className="text-xs font-bold text-[#0B7659] dark:text-[#6CD0A9] hover:underline min-h-[36px] px-2"
                >
                  {t('member.viewAll')}
                </button>
              </div>
              {myPrayerRequests.length === 0 ? (
                <div className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-3 text-sm text-[#64766D] dark:text-[#B6C9BE] space-y-3">
                  <p>{t('member.emptyPrayers')}</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('prayers')}
                    className="px-4 min-h-[36px] rounded-xl brand-gradient-primary text-white text-xs font-semibold shadow-sm"
                  >
                    {t('member.submitPrayerBtn')}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {myPrayerRequests.slice(0, 3).map((req) => (
                    <div
                      key={req.id}
                      className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#075B46] dark:text-[#57C99E] uppercase tracking-wider">
                          {req.status === 'pending'
                            ? t('admin.statusPending')
                            : req.status === 'prayed'
                              ? t('admin.statusPrayed')
                              : t('admin.statusArchived')}
                        </span>
                        <span className="font-mono-tabular text-[#64766D] dark:text-[#B6C9BE]">
                          {req.createdAt?.slice(0, 10)}
                        </span>
                      </div>
                      <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] line-clamp-2">
                        <TranslatedText
                          text={req.requestText}
                          context="Confidential Christian prayer request"
                        />
                      </p>
                      {req.adminResponse && (
                        <div className="rounded-xl bg-[#FBF5E3] dark:bg-[#2A2210] border border-[#C9A227]/40 px-3 py-2 text-xs text-[#243B32] dark:text-[#F4F8F5]">
                          <span className="font-bold text-[#8B6C12] dark:text-[#E2C879]">
                            {t('member.pastoralReplyBadge')}:{' '}
                          </span>
                          <TranslatedText
                            text={req.adminResponse}
                            context="Pastoral reply to a prayer request"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Live Announcements */}
            <section className="sacred-surface rounded-xl p-3 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('member.liveNoticesTitle')}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('community')}
                  className="text-xs font-bold text-[#0B7659] dark:text-[#6CD0A9] hover:underline min-h-[36px] px-2"
                >
                  {t('member.viewAll')}
                </button>
              </div>
              {announcements.length === 0 ? (
                <p className="text-sm text-[#64766D] dark:text-[#B6C9BE]">{t('member.noAnnouncements')}</p>
              ) : (
                <div className="space-y-3">
                  {announcements.slice(0, 3).map((ann) => (
                    <div
                      key={ann.id}
                      className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-sm text-[#243B32] dark:text-[#F4F8F5]">
                          {getLocalizedField(lang, ann.titlePt, ann.titleEn)}
                        </h3>
                        {ann.priority === 'important' && (
                          <span className="px-2 py-0.5 rounded bg-[#0B7659] text-white text-[10px] font-bold uppercase">
                            {t('home.importantNotice')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
                        {getLocalizedField(lang, ann.contentPt, ann.contentEn)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB: MY PRAYER REQUESTS & PASTORAL REPLIES */}
      {activeTab === 'prayers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('member.tabPrayers')}
            </h2>
            {myPrayerRequests.length === 0 ? (
              <div className="sacred-surface rounded-xl p-3.5 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
                {t('member.emptyPrayers')}
              </div>
            ) : (
              myPrayerRequests.map((req) => (
                <article key={req.id} className="sacred-surface rounded-xl p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] text-xs font-bold uppercase tracking-wider text-[#075B46] dark:text-[#57C99E]">
                      <CheckCircle2 size={13} />
                      {req.status === 'pending'
                        ? t('admin.statusPending')
                        : req.status === 'prayed'
                          ? t('admin.statusPrayed')
                          : t('admin.statusArchived')}
                    </span>
                    <span className="text-xs font-mono-tabular text-[#64766D] dark:text-[#B6C9BE]">
                      {req.createdAt?.slice(0, 10)}
                    </span>
                  </div>

                  <p className="text-[13px] text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
                    <TranslatedText
                      text={req.requestText}
                      context="Confidential Christian prayer request"
                    />
                  </p>

                  {req.adminResponse && (
                    <div className="rounded-xl bg-[#FBF5E3] dark:bg-[#2A2210] border border-[#C9A227]/40 p-4 space-y-1.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#8B6C12] dark:text-[#E2C879]">
                        {t('member.pastoralReplyBadge')}
                        {req.respondedAt ? ` · ${req.respondedAt.slice(0, 10)}` : ''}
                      </p>
                      <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
                        <TranslatedText
                          text={req.adminResponse}
                          context="Pastoral reply to a prayer request"
                        />
                      </p>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>

          <form
            onSubmit={handleMemberPrayerSubmit}
            className="lg:col-span-5 sacred-surface rounded-xl p-3 space-y-4 border-t-4 border-t-[#075B46]"
          >
            <h3 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('member.submitPrayerBtn')}
            </h3>
            <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
              {t('member.prayerLinkedNote')}
            </p>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1">
                {t('prayer.fullName')}
              </label>
              <input
                type="text"
                maxLength={160}
                value={prayerName || displayName}
                onChange={(e) => setPrayerName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1">
                {t('prayer.phone')}
              </label>
              <input
                type="tel"
                maxLength={60}
                value={prayerPhone}
                onChange={(e) => setPrayerPhone(e.target.value)}
                placeholder={t('prayer.phonePlaceholder')}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1">
                {t('prayer.requestText')} *
              </label>
              <textarea
                required
                rows={4}
                maxLength={3000}
                value={prayerText}
                onChange={(e) => setPrayerText(e.target.value)}
                placeholder={t('prayer.requestPlaceholder')}
                className={inputClass}
              />
            </div>
            <label className="flex items-start gap-2.5 text-xs text-[#243B32] dark:text-[#F4F8F5] cursor-pointer">
              <input
                type="checkbox"
                checked={prayerConsent}
                onChange={(e) => setPrayerConsent(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#075B46] shrink-0"
              />
              <span>{t('prayer.consentLabel')}</span>
            </label>
            <button
              type="submit"
              disabled={submittingPrayer}
              className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl brand-gradient-primary text-white text-sm font-semibold disabled:opacity-60 shadow-sm"
            >
              <Send size={15} />
              <span>{submittingPrayer ? t('prayer.submitting') : t('prayer.submit')}</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB: MY TESTIMONIES */}
      {activeTab === 'testimonies' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('member.tabTestimonies')}
            </h2>
            {myTestimonies.length === 0 ? (
              <div className="sacred-surface rounded-xl p-3.5 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
                {t('member.emptyTestimonies')}
              </div>
            ) : (
              myTestimonies.map((item) => (
                <article
                  key={item.id}
                  className="sacred-surface rounded-xl p-3 space-y-3 border-t-2 border-t-[#0B7659]/70"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                      {getLocalizedField(lang, item.titlePt, item.titleEn)}
                    </h3>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#075B46] dark:text-[#57C99E]">
                      {item.status === 'pending'
                        ? t('admin.statusPending')
                        : item.status === 'approved'
                          ? t('admin.statusApproved')
                          : t('admin.statusRejected')}
                    </span>
                  </div>
                  <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
                    {getLocalizedField(lang, item.storyPt, item.storyEn)}
                  </p>
                  <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] font-mono-tabular">
                    {item.authorName}
                    {item.location ? ` · ${item.location}` : ''}
                    {item.createdAt ? ` · ${item.createdAt.slice(0, 10)}` : ''}
                  </p>
                </article>
              ))
            )}
          </div>

          <form
            onSubmit={handleMemberTestimonySubmit}
            className="lg:col-span-5 sacred-surface rounded-xl p-3 space-y-4 border-t-4 border-t-[#0B7659]"
          >
            <h3 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('testimonies.formTitle')}
            </h3>
            <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">{t('testimonies.formSubtitle')}</p>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1">
                {t('testimonies.location')}
              </label>
              <input
                type="text"
                maxLength={160}
                value={testimonyLocation}
                onChange={(e) => setTestimonyLocation(e.target.value)}
                placeholder={t('testimonies.locationPlaceholder')}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1">
                {t('testimonies.titleLabel')} *
              </label>
              <input
                type="text"
                required
                maxLength={200}
                value={testimonyTitle}
                onChange={(e) => setTestimonyTitle(e.target.value)}
                placeholder={t('testimonies.titlePlaceholder')}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1">
                {t('testimonies.storyLabel')} *
              </label>
              <textarea
                required
                rows={4}
                maxLength={3500}
                value={testimonyStory}
                onChange={(e) => setTestimonyStory(e.target.value)}
                placeholder={t('testimonies.storyPlaceholder')}
                className={inputClass}
              />
            </div>
            <button
              type="submit"
              disabled={submittingTestimony}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-xl brand-gradient-primary text-white text-sm font-semibold disabled:opacity-60 shadow-sm"
            >
              {submittingTestimony ? t('testimonies.submitting') : t('testimonies.submit')}
            </button>
          </form>
        </div>
      )}

      {/* TAB: COMMUNITY (ANNOUNCEMENTS, EVENTS, SCHEDULES) */}
      {activeTab === 'community' && (
        <div className="space-y-3">
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                {t('member.liveNoticesTitle')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('events')}
                className="text-xs font-bold text-[#0B7659] dark:text-[#6CD0A9] hover:underline min-h-[36px] px-2"
              >
                {t('nav.events')}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="sacred-surface rounded-xl p-3 space-y-2 border-t-4 border-t-[#0B7659]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                      {getLocalizedField(lang, ann.titlePt, ann.titleEn)}
                    </h3>
                    {ann.priority === 'important' && (
                      <span className="px-2 py-0.5 rounded bg-[#0B7659] text-white text-[10px] font-bold uppercase">
                        {t('home.importantNotice')}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line">
                    {getLocalizedField(lang, ann.contentPt, ann.contentEn)}
                  </p>
                  <p className="text-xs font-mono-tabular text-[#64766D] dark:text-[#B6C9BE]">{ann.publishedDate}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('nav.events')} & {t('nav.services')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="sacred-surface rounded-xl overflow-hidden flex flex-col"
                >
                  {ev.imageUrl && (
                    <div className="bg-[#EAF3EF] dark:bg-[#11241C] border-b border-[#D6E5DC] dark:border-[#294638]">
                      <SmartImage
                        src={ev.imageUrl}
                        alt={getLocalizedField(lang, ev.titlePt, ev.titleEn)}
                        mode="contain"
                        imgClassName="max-h-48 w-full"
                        onOpenFull={(info) =>
                          setPreviewImage({
                            url: info.resolvedUrl,
                            title: getLocalizedField(lang, ev.titlePt, ev.titleEn),
                            description: getLocalizedField(
                              lang,
                              ev.descriptionPt,
                              ev.descriptionEn
                            ),
                            width: info.width,
                            height: info.height,
                            sectionLabel: t('nav.events'),
                          })
                        }
                      />
                    </div>
                  )}
                  <div className="p-3 space-y-2 flex-1">
                    <p className="text-xs font-bold text-[#075B46] dark:text-[#57C99E] flex items-center gap-1.5">
                      <Calendar size={13} />
                      <span>
                        {ev.dateLabel}
                        {ev.timeLabel ? ` · ${ev.timeLabel}` : ''}
                      </span>
                    </p>
                    <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                      {getLocalizedField(lang, ev.titlePt, ev.titleEn)}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
                      {getLocalizedField(lang, ev.descriptionPt, ev.descriptionEn)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              {schedules.map((sch) => (
                <div
                  key={sch.id}
                  className="sacred-surface rounded-xl p-3 space-y-1.5 border-t-2 border-t-[#075B46]/70"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-[#075B46] dark:text-[#57C99E]">
                    {getLocalizedField(lang, sch.dayPt, sch.dayEn)} · {sch.timeLabel}
                  </p>
                  <h3 className="font-display text-[14px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                    {getLocalizedField(lang, sch.titlePt, sch.titleEn)}
                  </h3>
                  <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                    {getLocalizedField(lang, sch.locationPt, sch.locationEn)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB: SPIRITUAL RESOURCES & GALLERY */}
      {activeTab === 'resources' && (
        <div className="space-y-3">
          <div
            className={cn(
              'grid grid-cols-1 sm:grid-cols-2 gap-4',
              publicFinanceSummary?.isPublished && 'lg:grid-cols-3'
            )}
          >
            <button
              type="button"
              onClick={() => onNavigate('sermons')}
              className="sacred-surface rounded-xl p-3 text-left hover:border-[#0B7659]/40 transition-colors space-y-2"
            >
              <PlayCircle size={22} className="text-[#075B46] dark:text-[#57C99E]" />
              <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                {t('nav.sermons')}
              </h3>
              <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                {sermons.length} {t('member.sermonsAvailable')}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="sacred-surface rounded-xl p-3 text-left hover:border-[#0B7659]/40 transition-colors space-y-2"
            >
              <BookOpen size={22} className="text-[#0B7659] dark:text-[#6CD0A9]" />
              <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                {t('nav.library')}
              </h3>
              <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                {books.length} {t('member.booksAvailable')}
              </p>
            </button>

            {publicFinanceSummary?.isPublished && (
              <button
                type="button"
                onClick={() => onNavigate('transparency')}
                className="sacred-surface rounded-xl p-3 text-left hover:border-[#0B7659]/40 transition-colors space-y-2"
              >
                <Landmark size={22} className="text-[#075B46] dark:text-[#57C99E]" />
                <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('nav.transparency')}
                </h3>
                <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">{t('member.transparencyDesc')}</p>
              </button>
            )}
          </div>

          {publishedGallery.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2.5">
                <ImageIcon size={20} className="text-[#0B7659] dark:text-[#6CD0A9]" />
                <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('member.galleryHeading')}
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {publishedGallery.map((asset) => (
                  <div
                    key={asset.id}
                    className="sacred-surface rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="bg-[#EAF3EF] dark:bg-[#11241C] border-b border-[#D6E5DC] dark:border-[#294638]">
                      <SmartImage
                        src={asset.url}
                        alt={getLocalizedField(lang, asset.titlePt, asset.titleEn)}
                        mode="contain"
                        imgClassName="max-h-52 w-full"
                        onOpenFull={(info) =>
                          openMediaPreview(asset, info.resolvedUrl, info.width, info.height)
                        }
                      />
                    </div>
                    <div className="p-4 space-y-1">
                      <h3 className="font-display text-[14px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                        {getLocalizedField(lang, asset.titlePt, asset.titleEn)}
                      </h3>
                      {(asset.descriptionPt || asset.descriptionEn) && (
                        <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
                          {getLocalizedField(lang, asset.descriptionPt, asset.descriptionEn)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB: MY PROFILE & PASSWORD CHANGE */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 items-start">
          {/* Edit permitted profile fields */}
          <form
            onSubmit={handleSaveProfile}
            className="sacred-surface rounded-xl p-3.5 space-y-2 border-t-4 border-t-[#075B46]"
          >
            <div className="space-y-1">
              <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5] flex items-center gap-2">
                <UserIcon size={20} className="text-[#075B46] dark:text-[#57C99E]" />
                <span>{t('member.profileTitle')}</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
                {t('member.profileSubtitle')}
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1">
                  {t('adminLogin.emailLabel')}
                </label>
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 min-h-[36px] rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#DCECE5] dark:bg-[#11241C] text-sm text-[#64766D] dark:text-[#B6C9BE]">
                  <span className="truncate">{currentUser.email}</span>
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider shrink-0',
                      (memberProfile?.status || 'active') === 'active'
                        ? 'bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E]'
                        : 'bg-red-50 dark:bg-[#D64545]/15 text-[#B83232] dark:text-red-300'
                    )}
                  >
                    {(memberProfile?.status || 'active') === 'active'
                      ? t('admin.adminStatusActive')
                      : t('admin.adminStatusDisabled')}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="member-profile-fullname"
                  className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1"
                >
                  {t('member.fullNameLabel')} *
                </label>
                <input
                  id="member-profile-fullname"
                  type="text"
                  required
                  maxLength={160}
                  value={profileFullName}
                  onChange={(e) => setProfileFullName(e.target.value)}
                  placeholder={t('member.fullNamePlaceholder')}
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="member-profile-phone"
                  className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1"
                >
                  {t('member.profilePhoneLabel')}
                </label>
                <input
                  id="member-profile-phone"
                  type="tel"
                  maxLength={60}
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder={t('prayer.phonePlaceholder')}
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="member-profile-city"
                  className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1"
                >
                  {t('member.profileCityLabel')}
                </label>
                <input
                  id="member-profile-city"
                  type="text"
                  maxLength={120}
                  value={profileCity}
                  onChange={(e) => setProfileCity(e.target.value)}
                  placeholder="Maputo, Matola, Beira..."
                  className={inputClass}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile || memberProfile?.status === 'inactive'}
              className="px-3.5 min-h-[38px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 shadow-sm"
            >
              {savingProfile ? t('common.saving') : t('common.save')}
            </button>
          </form>

          {/* Change own password */}
          <form
            onSubmit={handleChangeMemberPassword}
            className="sacred-surface rounded-xl p-3.5 space-y-2 border-t-4 border-t-[#0B7659]"
          >
            <div className="space-y-1">
              <h2 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5] flex items-center gap-2">
                <KeyRound size={20} className="text-[#0B7659] dark:text-[#6CD0A9]" />
                <span>{t('member.changePasswordTitle')}</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
                {t('member.changePasswordSubtitle')}
              </p>
            </div>

            {pwdError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 dark:bg-[#D64545]/15 border border-red-200 dark:border-[#D64545]/35 px-4 py-1.5 text-xs sm:text-sm text-[#9B2C2C] dark:text-red-200 flex items-start gap-2.5"
              >
                <ShieldAlert size={16} className="shrink-0 mt-0.5 text-[#B83232] dark:text-red-300" />
                <span>{pwdError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="member-change-current-pwd"
                  className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1"
                >
                  {t('admin.currentPasswordLabel')} *
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
                  />
                  <input
                    id="member-change-current-pwd"
                    type={showCurrentPwd ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={currentPwd}
                    onChange={(e) => setCurrentPwd(e.target.value)}
                    placeholder="••••••••"
                    className={`${inputClass} pl-10 pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPwd((prev) => !prev)}
                    aria-label={
                      showCurrentPwd
                        ? t('adminLogin.hidePassword')
                        : t('adminLogin.showPassword')
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#64766D] dark:text-[#B6C9BE]"
                  >
                    {showCurrentPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="member-change-new-pwd"
                  className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1"
                >
                  {t('admin.newPasswordLabel')} *
                </label>
                <div className="relative">
                  <KeyRound
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
                  />
                  <input
                    id="member-change-new-pwd"
                    type={showNewPwd ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    placeholder={t('adminLogin.minEightPlaceholder')}
                    className={`${inputClass} pl-10 pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPwd((prev) => !prev)}
                    aria-label={
                      showNewPwd
                        ? t('adminLogin.hidePassword')
                        : t('adminLogin.showPassword')
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#64766D] dark:text-[#B6C9BE]"
                  >
                    {showNewPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="member-change-confirm-pwd"
                  className="block text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5] mb-1"
                >
                  {t('adminLogin.confirmPasswordLabel')} *
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE] pointer-events-none"
                  />
                  <input
                    id="member-change-confirm-pwd"
                    type={showConfirmNewPwd ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmNewPwd}
                    onChange={(e) => setConfirmNewPwd(e.target.value)}
                    placeholder={t('adminLogin.confirmPasswordPlaceholder')}
                    className={`${inputClass} pl-10 pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmNewPwd((prev) => !prev)}
                    aria-label={
                      showConfirmNewPwd
                        ? t('adminLogin.hidePassword')
                        : t('adminLogin.showPassword')
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#64766D] dark:text-[#B6C9BE]"
                  >
                    {showConfirmNewPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={changingPwd}
              className="px-3.5 min-h-[38px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 shadow-sm"
            >
              {changingPwd ? t('common.saving') : t('member.changePasswordBtn')}
            </button>
          </form>

          <div className="lg:col-span-2 sacred-surface rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                {t('theme.label')}
              </h3>
              <p className="text-xs sm:text-sm text-[#64766D] dark:text-[#B6C9BE]">
                {t('theme.description')}
              </p>
            </div>
            <ThemeSwitcher variant="segmented" />
          </div>
        </div>
      )}

      <ImagePreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
        showPublishCheck={false}
      />
    </div>
  );
};
