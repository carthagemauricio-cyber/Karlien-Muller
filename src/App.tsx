import React, { useEffect, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { ChurchProvider, useChurchStore } from './store';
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

const AppShell: React.FC = () => {
  const { t, i18n } = useTranslation();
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
    <div className="min-h-screen flex flex-col bg-slate-50/70 text-[#102A43]">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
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
            <div className="w-8 h-8 rounded-full border-2 border-[#087F5B]/25 border-t-[#087F5B] animate-spin" />
            <p className="text-sm font-medium text-[#486581]">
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
      <ChurchProvider>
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
              background: '#102A43',
              color: '#FFFFFF',
              borderRadius: '14px',
              border: '1px solid rgba(214, 168, 79, 0.45)',
              boxShadow: '0 14px 32px -10px rgba(10, 29, 48, 0.35)',
              fontSize: '13px',
              maxWidth: 'calc(100vw - 24px)',
              padding: '10px 14px',
            },
          }}
        />
        <AppShell />
      </ChurchProvider>
    </ErrorBoundary>
  );
}

export default App;
