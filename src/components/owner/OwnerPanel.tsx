import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  DatabaseBackup,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  LayoutTemplate,
  List,
  LogOut,
  Menu,
  MessageCircle,
  Palette,
  Search,
  Shield,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { OwnerSectionId, SiteConfig } from '../../../shared/types.ts';
import { logoutOwner } from '../../lib/api.ts';
import { BrandLogo } from '../ui/BrandLogo.tsx';
import { useToast } from '../ui/ToastProvider.tsx';
import { ApkManagerSection } from './ApkManagerSection.tsx';
import {
  AboutEditorSection,
  AnimationSettingsSection,
  AppearanceEditorSection,
  DiscordSettingsSection,
  DownloadSettingsSection,
  HomepageEditorSection,
  LogoManagementSection,
  NavigationEditorSection,
  SeoSettingsSection,
} from './ConfigEditors.tsx';
import { ComparisonEditorSection, FeaturesManagerSection, UpdatesManagerSection } from './ContentManagers.tsx';
import {
  AnalyticsSection,
  BackupRestoreSection,
  DashboardOverviewSection,
  SecuritySettingsSection,
  WebsitePreviewSection,
} from './InsightsAndOps.tsx';

interface OwnerPanelProps {
  config: SiteConfig;
  ownerEmail: string;
  onConfigSaved: (next: SiteConfig) => void;
  onDataChanged: () => void;
  onExitToSite: () => void;
  onSignedOut: () => void;
  onReplayIntro: () => void;
}

const OWNER_MENU: Array<{ id: OwnerSectionId; label: string; icon: ReactNode }> = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'appearance', label: 'Website Appearance', icon: <Palette className="h-4 w-4" /> },
  { id: 'logo', label: 'Logo Management', icon: <ImageIcon className="h-4 w-4" /> },
  { id: 'apk', label: 'APK Management', icon: <Download className="h-4 w-4" /> },
  { id: 'download-settings', label: 'Download Settings', icon: <FileText className="h-4 w-4" /> },
  { id: 'homepage', label: 'Homepage Editor', icon: <LayoutTemplate className="h-4 w-4" /> },
  { id: 'navigation', label: 'Navigation Editor', icon: <List className="h-4 w-4" /> },
  { id: 'updates', label: 'Updates Manager', icon: <History className="h-4 w-4" /> },
  { id: 'features', label: 'Features Manager', icon: <LayoutGrid className="h-4 w-4" /> },
  { id: 'about', label: 'About Editor', icon: <FileText className="h-4 w-4" /> },
  { id: 'discord', label: 'Discord Settings', icon: <MessageCircle className="h-4 w-4" /> },
  { id: 'comparison', label: 'Comparison Editor', icon: <Table2 className="h-4 w-4" /> },
  { id: 'animation', label: 'Animation Settings', icon: <Sparkles className="h-4 w-4" /> },
  { id: 'seo', label: 'SEO Settings', icon: <Search className="h-4 w-4" /> },
  { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="h-4 w-4" /> },
  { id: 'security', label: 'Security Settings', icon: <Shield className="h-4 w-4" /> },
  { id: 'backup', label: 'Backup & Restore', icon: <DatabaseBackup className="h-4 w-4" /> },
  { id: 'preview', label: 'Website Preview', icon: <Eye className="h-4 w-4" /> },
];

export function OwnerPanel({
  config,
  ownerEmail,
  onConfigSaved,
  onDataChanged,
  onExitToSite,
  onSignedOut,
  onReplayIntro,
}: OwnerPanelProps) {
  const { notify } = useToast();
  const [activeSection, setActiveSection] = useState<OwnerSectionId>('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logoutOwner();
    notify('Signed out of Owner Panel', 'info');
    onSignedOut();
  };

  const renderSection = () => {
    const openPreview = () => setActiveSection('preview');
    switch (activeSection) {
      case 'dashboard':
        return <DashboardOverviewSection onJump={setActiveSection} />;
      case 'appearance':
        return <AppearanceEditorSection config={config} onConfigSaved={onConfigSaved} onPreview={openPreview} />;
      case 'logo':
        return <LogoManagementSection config={config} onConfigSaved={onConfigSaved} onPreview={openPreview} />;
      case 'apk':
        return <ApkManagerSection config={config} onDataChanged={onDataChanged} />;
      case 'download-settings':
        return <DownloadSettingsSection config={config} onConfigSaved={onConfigSaved} onPreview={openPreview} />;
      case 'homepage':
        return <HomepageEditorSection config={config} onConfigSaved={onConfigSaved} onPreview={openPreview} />;
      case 'navigation':
        return <NavigationEditorSection config={config} onConfigSaved={onConfigSaved} onPreview={openPreview} />;
      case 'updates':
        return <UpdatesManagerSection onDataChanged={onDataChanged} onPreview={openPreview} />;
      case 'features':
        return <FeaturesManagerSection onDataChanged={onDataChanged} onPreview={openPreview} />;
      case 'about':
        return <AboutEditorSection config={config} onConfigSaved={onConfigSaved} onPreview={openPreview} />;
      case 'discord':
        return <DiscordSettingsSection config={config} onConfigSaved={onConfigSaved} onPreview={openPreview} />;
      case 'comparison':
        return <ComparisonEditorSection onDataChanged={onDataChanged} onPreview={openPreview} />;
      case 'animation':
        return (
          <AnimationSettingsSection
            config={config}
            onConfigSaved={onConfigSaved}
            onPreview={openPreview}
            onReplayIntro={onReplayIntro}
          />
        );
      case 'seo':
        return <SeoSettingsSection config={config} onConfigSaved={onConfigSaved} onPreview={openPreview} />;
      case 'analytics':
        return <AnalyticsSection />;
      case 'security':
        return <SecuritySettingsSection />;
      case 'backup':
        return <BackupRestoreSection onConfigSaved={onConfigSaved} />;
      case 'preview':
        return <WebsitePreviewSection onOpenFullSite={onExitToSite} />;
      default:
        return <DashboardOverviewSection onJump={setActiveSection} />;
    }
  };

  const currentLabel = OWNER_MENU.find((m) => m.id === activeSection)?.label || 'Dashboard';

  const renderMenuList = (onPick?: () => void) => (
    <div className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-3">
      {OWNER_MENU.map((item) => {
        const active = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setActiveSection(item.id);
              onPick?.();
            }}
            className={`flex min-h-[38px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium transition-colors ${
              active ? 'bg-white text-black' : 'text-neutral-300 hover:bg-white/[0.08] hover:text-white'
            }`}
          >
            <span className={active ? 'text-black' : 'text-neutral-400'}>{item.icon}</span>
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
      <div className="my-2 h-px bg-white/10" role="separator" />
      <button
        type="button"
        onClick={() => void handleLogout()}
        className="flex min-h-[38px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-red-400 transition-colors hover:bg-red-950/35"
      >
        <LogOut className="h-4 w-4 shrink-0" />
        <span>Logout</span>
      </button>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-black text-white">
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#0A0A0A] lg:flex">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <BrandLogo src={config.logoUrl} alt={config.logoAlt} className="h-8 w-8" roundedClass="rounded-lg" />
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold text-white">Owner Panel</p>
            <p className="truncate text-[11px] text-neutral-500">{ownerEmail}</p>
          </div>
        </div>
        {renderMenuList()}
      </aside>

      {/* Mobile slide-in three-line drawer */}
      <AnimatePresence>
        {menuOpen && (
          <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Owner menu">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex h-full w-[min(86vw,300px)] flex-col border-r border-white/10 bg-[#0A0A0A]"
            >
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
                <div className="flex items-center gap-3 min-w-0">
                  <BrandLogo src={config.logoUrl} alt={config.logoAlt} className="h-8 w-8" roundedClass="rounded-lg" />
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-semibold text-white">Owner Panel</p>
                    <p className="truncate text-[11px] text-neutral-500">{ownerEmail}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-neutral-400 hover:bg-white/10 hover:text-white"
                  aria-label="Close owner menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderMenuList(() => setMenuOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-white/10 bg-black/90 px-4 py-3.5 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 text-white hover:bg-white/10 lg:hidden"
              aria-label="Open owner menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate font-display text-sm font-semibold text-white">
              Owner Panel <span className="text-neutral-500">/</span> {currentLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExitToSite}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:border-white/35 hover:text-white whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">View live site</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {renderSection()}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
