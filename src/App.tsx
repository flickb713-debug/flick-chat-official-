import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AuthStatus,
  PublicApkInfo,
  PublicPageId,
  PublicSitePayload,
  SiteConfig,
} from '../shared/types.ts';
import { DownloadModal } from './components/DownloadModal.tsx';
import { IntroSplash } from './components/IntroSplash.tsx';
import { LegalModal } from './components/LegalModal.tsx';
import { NavigationDrawer } from './components/NavigationDrawer.tsx';
import { OwnerAuthGate } from './components/owner/OwnerAuthGate.tsx';
import { OwnerPanel } from './components/owner/OwnerPanel.tsx';
import { ComparePage } from './components/public/ComparePage.tsx';
import { DownloadPage } from './components/public/DownloadPage.tsx';
import { FeaturesPage } from './components/public/FeaturesPage.tsx';
import { HomePage } from './components/public/HomePage.tsx';
import { SiteFooter } from './components/public/SiteFooter.tsx';
import { UpdatesPage } from './components/public/UpdatesPage.tsx';
import { AmbientBackdrop } from './components/showcase/AmbientBackdrop.tsx';
import { BrandLogo } from './components/ui/BrandLogo.tsx';
import { ToastProvider, useToast } from './components/ui/ToastProvider.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { FLICK_SHARK_LOGO_URL } from './data/repoAuditData.ts';
import { fetchAuthStatus, fetchPublicSite, trackPublicEvent } from './lib/api.ts';

const INTRO_SESSION_KEY = 'flick_chat_intro_seen_v1';

const FLOATING_NAV_ITEMS: Array<{ id: PublicPageId; label: string }> = [
  { id: 'home', label: 'HOME' },
  { id: 'updates', label: 'UPDATES' },
  { id: 'features', label: 'FEATURES' },
];

function setMetaContent(selector: string, content: string): void {
  const el = document.querySelector(selector);
  if (el) el.setAttribute('content', content);
}

function FlickChatApp() {
  const { notify } = useToast();
  const isPreviewMode =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('preview') === '1';

  const [siteData, setSiteData] = useState<PublicSitePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [activeView, setActiveView] = useState<PublicPageId | 'owner'>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const [introChecked, setIntroChecked] = useState(false);
  const [navVisible, setNavVisible] = useState(true);
  const scrollTimerRef = useRef<number | null>(null);
  const navHiddenRef = useRef(false);
  const lastScrollYRef = useRef(0);

  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [downloadTarget, setDownloadTarget] = useState<PublicApkInfo | null>(null);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    setupRequired: false,
    authenticated: false,
    envManaged: false,
  });
  const [authLoading, setAuthLoading] = useState(false);

  const loadSite = useCallback(async () => {
    try {
      const data = await fetchPublicSite();
      setSiteData(data);
      setLoadError('');
      document.title = data.config.seo.metaTitle || data.config.siteName;
      setMetaContent('meta[name="description"]', data.config.seo.metaDescription);
      setMetaContent('meta[property="og:title"]', data.config.seo.ogTitle);
      setMetaContent('meta[property="og:description"]', data.config.seo.ogDescription);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load FLICK CHAT.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSite();
  }, [loadSite]);

  // Floating bottom navigation: visible while idle, hides during active scroll, reappears 500ms after stopping
  useEffect(() => {
    if (activeView === 'owner') return;

    lastScrollYRef.current = window.scrollY;
    navHiddenRef.current = false;
    setNavVisible(true);

    const handleScroll = () => {
      const currentY = window.scrollY;
      if (Math.abs(currentY - lastScrollYRef.current) < 2) {
        return;
      }
      lastScrollYRef.current = currentY;

      if (!navHiddenRef.current) {
        navHiddenRef.current = true;
        setNavVisible(false);
      }

      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
      scrollTimerRef.current = window.setTimeout(() => {
        navHiddenRef.current = false;
        setNavVisible(true);
        scrollTimerRef.current = null;
      }, 500);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
    };
  }, [activeView]);

  // Decide whether to show intro animation once site config arrives
  useEffect(() => {
    if (!siteData || introChecked) return;
    setIntroChecked(true);
    if (isPreviewMode || !siteData.config.animation.introEnabled) {
      setShowIntro(false);
      return;
    }
    if (siteData.config.animation.introOncePerSession) {
      const seen = sessionStorage.getItem(INTRO_SESSION_KEY);
      if (seen === '1') {
        setShowIntro(false);
        return;
      }
      sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    }
    setShowIntro(true);
  }, [siteData, introChecked, isPreviewMode]);

  // Track real page views (never inside preview iframe)
  useEffect(() => {
    if (!siteData || isPreviewMode || activeView === 'owner') return;
    void trackPublicEvent('page_view', activeView);
  }, [siteData?.config.siteName, activeView, isPreviewMode]);

  const navigatePublic = useCallback((page: PublicPageId) => {
    setActiveView(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateOwner = useCallback(async () => {
    setActiveView('owner');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setAuthLoading(true);
    try {
      const status = await fetchAuthStatus();
      setAuthStatus(status);
    } catch (err) {
      notify('Unable to verify session', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setAuthLoading(false);
    }
  }, [notify]);

  const handleOpenDownload = useCallback(
    (release?: PublicApkInfo | null) => {
      setDownloadTarget(release ?? siteData?.activeApk ?? null);
      setDownloadModalOpen(true);
      if (!isPreviewMode) {
        void trackPublicEvent('download_modal', activeView === 'owner' ? 'home' : activeView);
      }
    },
    [siteData, isPreviewMode, activeView]
  );

  const handleConfigSaved = useCallback((nextConfig: SiteConfig) => {
    setSiteData((prev) => (prev ? { ...prev, config: nextConfig } : prev));
    document.title = nextConfig.seo.metaTitle || nextConfig.siteName;
    setMetaContent('meta[name="description"]', nextConfig.seo.metaDescription);
    setMetaContent('meta[property="og:title"]', nextConfig.seo.ogTitle);
    setMetaContent('meta[property="og:description"]', nextConfig.seo.ogDescription);
  }, []);

  const handleReplayIntro = useCallback(() => {
    setActiveView('home');
    setShowIntro(true);
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] text-white">
        <div className="flex flex-col items-center gap-4">
          <BrandLogo
            src={FLICK_SHARK_LOGO_URL}
            alt="FLICK CHAT official Shark logo"
            className="h-14 w-14 animate-pulse"
            roundedClass="rounded-2xl"
          />
          <p className="font-display text-xs tracking-[0.22em] text-neutral-400">FLICK CHAT</p>
        </div>
      </div>
    );
  }

  if (loadError || !siteData) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] px-5 text-white">
        <div className="max-w-md rounded-[28px] border border-white/15 bg-[#08080A] p-7 text-center shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]">
          <AlertTriangle className="mx-auto h-7 w-7 text-neutral-300" />
          <h1 className="mt-4 font-display text-lg font-semibold">Unable to connect</h1>
          <p className="mt-2 text-sm text-neutral-400">{loadError || 'Server response was empty.'}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadSite();
            }}
            className="mt-6 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-black hover:bg-neutral-200"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const { config, activeApk, releaseHistory, updates, features, comparisonConfig, comparisonEntries } = siteData;
  const latestUpdate = updates.find((u) => u.isLatest) ?? updates[0] ?? null;

  // Owner Panel view
  if (activeView === 'owner') {
    if (authLoading) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#000000] text-sm text-neutral-400">
          Verifying owner authorization...
        </div>
      );
    }

    if (!authStatus.authenticated) {
      return (
        <OwnerAuthGate
          logoUrl={config.logoUrl}
          logoAlt={config.logoAlt}
          setupRequired={authStatus.setupRequired}
          envManaged={authStatus.envManaged}
          onAuthenticated={(email, expiresAt) =>
            setAuthStatus({
              setupRequired: false,
              authenticated: true,
              ownerEmail: email,
              sessionExpiresAt: expiresAt,
              envManaged: authStatus.envManaged,
            })
          }
          onBackToSite={() => navigatePublic('home')}
        />
      );
    }

    return (
      <>
        <OwnerPanel
          config={config}
          ownerEmail={authStatus.ownerEmail || 'Owner'}
          onConfigSaved={handleConfigSaved}
          onDataChanged={() => void loadSite()}
          onExitToSite={() => {
            void loadSite();
            navigatePublic('home');
          }}
          onSignedOut={() => {
            setAuthStatus({ ...authStatus, authenticated: false, ownerEmail: undefined });
            navigatePublic('home');
          }}
          onReplayIntro={handleReplayIntro}
        />
        <IntroSplash
          logoUrl={config.logoUrl}
          logoAlt={config.logoAlt}
          animation={config.animation}
          visible={showIntro}
          onComplete={() => setShowIntro(false)}
        />
      </>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-[#000000] text-white">
      {/* Pure Black Ambient Background */}
      <AmbientBackdrop />

      {/* Cinematic Intro Overlay */}
      <IntroSplash
        logoUrl={config.logoUrl}
        logoAlt={config.logoAlt}
        animation={config.animation}
        visible={showIntro}
        onComplete={() => setShowIntro(false)}
      />

      {/* Maintenance mode banner when enabled */}
      {siteData.maintenanceMode && (
        <div className="relative z-10 mx-auto mt-4 w-[calc(100%-2rem)] max-w-5xl rounded-2xl border border-white/20 bg-[#0D0D10] px-4 py-3 text-center text-xs text-neutral-200">
          {siteData.maintenanceMessage}
        </div>
      )}

      {/* Main Content View */}
      <main className="relative z-10 flex-1 pt-4 sm:pt-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={config.animation.pageTransitionsEnabled ? { opacity: 0, y: 10 } : false}
            animate={{ opacity: 1, y: 0 }}
            exit={config.animation.pageTransitionsEnabled ? { opacity: 0, y: -8 } : undefined}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeView === 'home' && (
              <HomePage
                config={config}
                activeApk={activeApk}
                features={features}
                latestUpdate={latestUpdate}
                stats={siteData.stats}
                onNavigate={navigatePublic}
                onOpenDownload={handleOpenDownload}
                onOpenMenu={() => setDrawerOpen(true)}
              />
            )}
            {activeView === 'download' && (
              <DownloadPage
                config={config}
                activeApk={activeApk}
                releaseHistory={releaseHistory}
                onOpenDownload={handleOpenDownload}
              />
            )}
            {activeView === 'updates' && <UpdatesPage config={config} updates={updates} />}
            {activeView === 'features' && <FeaturesPage config={config} features={features} />}
            {activeView === 'compare' && (
              <ComparePage
                config={config}
                comparisonConfig={comparisonConfig}
                entries={comparisonEntries}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <SiteFooter
        config={config}
        onNavigate={navigatePublic}
        onOpenLegal={(type) => setLegalModal(type)}
        onOpenMenu={() => setDrawerOpen(true)}
      />

      {/* Fixed Floating Bottom Pill Navigation (idle = visible, scrolling = hidden, stops 500ms = visible) */}
      <div
        className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4"
        style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <motion.nav
          aria-label="Bottom navigation"
          initial={false}
          animate={
            navVisible
              ? { opacity: 1, y: 0, scale: 1 }
              : { opacity: 0, y: 28, scale: 0.96 }
          }
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className={`flex items-center gap-1 rounded-full border border-white/18 bg-[#050506]/88 p-1.5 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.95),0_0_24px_-12px_rgba(255,255,255,0.22),inset_0_1px_0_0_rgba(255,255,255,0.16)] backdrop-blur-xl will-change-transform ${
            navVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
          aria-hidden={!navVisible}
        >
          {FLOATING_NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                tabIndex={navVisible ? 0 : -1}
                onClick={() => navigatePublic(item.id)}
                className={`relative rounded-full px-5 py-2.5 text-[11px] font-semibold tracking-[0.14em] transition-colors whitespace-nowrap active:scale-[0.97] sm:px-7 sm:text-xs ${
                  isActive ? 'text-black' : 'text-neutral-300 hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="floating-bottom-pill-active"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-white shadow-[0_2px_14px_rgba(255,255,255,0.3)]"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </motion.nav>
      </div>

      {/* Slide-In Navigation Drawer */}
      <NavigationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeView={activeView}
        siteName={config.siteName}
        logoUrl={config.logoUrl}
        logoAlt={config.logoAlt}
        navItems={config.navigation}
        discord={config.discord}
        onNavigatePublic={navigatePublic}
        onNavigateOwner={() => void navigateOwner()}
      />

      {/* Animated Download Modal */}
      <DownloadModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        logoUrl={config.logoUrl}
        logoAlt={config.logoAlt}
        release={downloadTarget}
        downloadSettings={config.downloadSettings}
        onOpenOwnerPanel={() => void navigateOwner()}
        onDownloadCompleted={() => void loadSite()}
      />

      {/* Legal Modals */}
      <LegalModal
        open={legalModal === 'privacy'}
        title={config.legal.privacyTitle}
        content={config.legal.privacyContent}
        onClose={() => setLegalModal(null)}
      />
      <LegalModal
        open={legalModal === 'terms'}
        title={config.legal.termsTitle}
        content={config.legal.termsContent}
        onClose={() => setLegalModal(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <FlickChatApp />
        </ToastProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
