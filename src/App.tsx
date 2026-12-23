import React, { useEffect, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { ChurchProvider, useChurchStore } from './store';
import { ThemeProvider, useTheme } from './lib/theme';
import { TranslationProvider, useTranslationEngine } from './lib/translationProvider';
import { PublicSection } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MinistryLogo } from './components/MinistryLogo';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { ServicesSchedulePage } from './pages/ServicesSchedulePage';
import { SermonsPage } from './pages/SermonsPage';
import { PrayerRequestPage } from './pages/PrayerRequestPage';
import { TestimoniesPage } from './pages/TestimoniesPage';
import { EventsPage } from './pages/EventsPage';
import { LibraryPage } from './pages/LibraryPage';
import { FinancialTransparencyPage } from './pages/FinancialTransparencyPage';
import { ContactPage } from './pages/ContactPage';
import { MemberDashboardPage } from './pages/MemberDashboardPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminLoginPage } from './pages/AdminLoginPage';

const VALID_SECTIONS: PublicSection[] = [
  'home',
  'about',
  'services',
  'sermons',
  'library',
  'transparency',
  'prayer',
  'testimonies',
  'events',
  'contact',
  'member',
  'admin',
  'admin-login',
];

function getInitialSection(): PublicSection {
  if (typeof window === 'undefined') return 'home';
  const hash = window.location.hash.replace('#', '') as PublicSection;
  return VALID_SECTIONS.includes(hash) ? hash : 'home';
}

const ThemedToaster: React.FC = () => {
  const { isDark } = useTheme();
  return (
    <Toaster
      position="top-center"
      gutter={8}
      containerStyle={{
        top: 'max(12px, env(safe-area-inset-top))',
        left: 12,
        right: 12,
      }}
      toastOptions={{
        duration: 3000,
        style: {
          background: isDark ? '#193328' : '#064536',
          color: '#F4F8F5',
          borderRadius: '14px',
          border: isDark
            ? '1px solid rgba(214, 179, 74, 0.5)'
            : '1px solid rgba(201, 162, 39, 0.55)',
          boxShadow: isDark
            ? '0 14px 32px -10px rgba(0, 0, 0, 0.6)'
            : '0 14px 32px -10px rgba(6, 69, 54, 0.35)',
          fontSize: '13px',
          maxWidth: 'calc(100vw - 24px)',
          padding: '10px 14px',
        },
        success: {
          iconTheme: {
            primary: '#16805E',
            secondary: '#F4F8F5',
          },
        },
        error: {
          iconTheme: {
            primary: '#D64545',
            secondary: '#F4F8F5',
          },
        },
      }}
    />
  );
};

const AppShell: React.FC = () => {
  const { t, i18n } = useTranslation();
  // Subscribe to dynamic translation updates so all getLocalizedField() calls refresh live
  useTranslationEngine();
  const { authReady, adminAuthState, siteContent } = useChurchStore();
  const [activeSection, setActiveSection] = useState<PublicSection>(getInitialSection);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const isProtectedSection =
    activeSection === 'member' || activeSection === 'admin' || activeSection === 'admin-login';
  const isRestoringSession =
    isProtectedSection && (!authReady || adminAuthState === 'INITIALIZING');

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    const syncSectionFromHash = () => {
      const hash = (window.location.hash.replace('#', '') || 'home') as PublicSection;
      if (VALID_SECTIONS.includes(hash)) {
        setActiveSection(hash);
      }
    };
    window.addEventListener('hashchange', syncSectionFromHash);
    window.addEventListener('popstate', syncSectionFromHash);
    return () => {
      window.removeEventListener('hashchange', syncSectionFromHash);
      window.removeEventListener('popstate', syncSectionFromHash);
    };
  }, []);

  useEffect(() => {
    const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';
    document.documentElement.lang = lang;

    const sectionTitleMap: Record<PublicSection, string> = {
      home: t('brand.name'),
      about: `${t('nav.about')} | ${t('brand.shortName')}`,
      services: `${t('nav.services')} | ${t('brand.shortName')}`,
      sermons: `${t('nav.sermons')} | ${t('brand.shortName')}`,
      library: `${t('nav.library')} | ${t('brand.shortName')}`,
      transparency: `${t('nav.transparency')} | ${t('brand.shortName')}`,
      prayer: `${t('nav.prayer')} | ${t('brand.shortName')}`,
      testimonies: `${t('nav.testimonies')} | ${t('brand.shortName')}`,
      events: `${t('nav.events')} | ${t('brand.shortName')}`,
      contact: `${t('nav.contact')} | ${t('brand.shortName')}`,
      member: `${t('nav.member')} | ${t('brand.shortName')}`,
      admin: `${t('nav.admin')} | ${t('brand.shortName')}`,
      'admin-login': `${t('adminLogin.areaTitle')} | ${t('brand.shortName')}`,
    };
    document.title = sectionTitleMap[activeSection] || t('brand.name');
  }, [activeSection, i18n.language, t]);

  const handleNavigate = (section: PublicSection) => {
    setActiveSection(section);
    if (window.location.hash !== `#${section}`) {
      window.history.pushState(null, '', `#${section}`);
    }
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#EAF3EF] dark:bg-[#0B1713] text-[#243B32] dark:text-[#F4F8F5] transition-colors">
      {gmpQuotaExceeded && (
        <div className="bg-[#FBF5E3] dark:bg-[#2A2210] border-b border-[#C9A227]/40 text-[#5C4408] dark:text-[#E2C879] px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold hover:opacity-80"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar activeSection={activeSection} onNavigate={handleNavigate} />

      <main className="flex-1 min-w-0">
        {isRestoringSession ? (
          <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 py-16 text-center space-y-5">
            <MinistryLogo
              logoImageUrl={siteContent.logoImageUrl}
              size="md"
              variant="medallion"
            />
            <div className="w-8 h-8 rounded-full border-2 border-[#075B46]/25 dark:border-[#D6B34A]/25 border-t-[#075B46] dark:border-t-[#D6B34A] animate-spin" />
            <p className="text-sm font-medium text-[#64766D] dark:text-[#B6C9BE]">
              {t('common.restoringSession')}
            </p>
          </div>
        ) : (
          <div key={activeSection} className="page-enter">
            {activeSection === 'home' && <HomePage onNavigate={handleNavigate} />}
            {activeSection === 'about' && <AboutPage />}
            {activeSection === 'services' && (
              <ServicesSchedulePage onNavigate={handleNavigate} />
            )}
            {activeSection === 'sermons' && <SermonsPage />}
            {activeSection === 'library' && <LibraryPage />}
            {activeSection === 'transparency' && <FinancialTransparencyPage />}
            {activeSection === 'prayer' && (
              <PrayerRequestPage onNavigate={handleNavigate} />
            )}
            {activeSection === 'testimonies' && <TestimoniesPage />}
            {activeSection === 'events' && <EventsPage />}
            {activeSection === 'contact' && (
              <ContactPage quotaExceeded={gmpQuotaExceeded} />
            )}
            {activeSection === 'member' && (
              <MemberDashboardPage onNavigate={handleNavigate} />
            )}
            {activeSection === 'admin' && <AdminDashboard onNavigate={handleNavigate} />}
            {activeSection === 'admin-login' && <AdminLoginPage onNavigate={handleNavigate} />}
          </div>
        )}
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <TranslationProvider>
          <ChurchProvider>
            <ThemedToaster />
            <AppShell />
          </ChurchProvider>
        </TranslationProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
