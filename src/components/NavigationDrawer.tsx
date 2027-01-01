import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  Download,
  ExternalLink,
  Globe,
  History,
  Home,
  LayoutGrid,
  MessageCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import type { DiscordSettings, NavItemConfig, PublicPageId } from '../../shared/types.ts';
import { FLICK_OFFICIAL_WEB_URL, FLICK_SHARK_LOGO_URL } from '../data/repoAuditData.ts';
import { BrandLogo, isValidSafeHref } from './ui/BrandLogo.tsx';
import { useToast } from './ui/ToastProvider.tsx';

interface NavigationDrawerProps {
  open: boolean;
  onClose: () => void;
  activeView: PublicPageId | 'owner';
  siteName: string;
  logoUrl: string;
  logoAlt: string;
  navItems: NavItemConfig[];
  discord: DiscordSettings;
  onNavigatePublic: (page: PublicPageId) => void;
  onNavigateOwner: () => void;
}

function getNavIcon(pageId?: PublicPageId) {
  switch (pageId) {
    case 'home':
      return <Home className="h-[18px] w-[18px]" strokeWidth={1.75} />;
    case 'download':
      return <Download className="h-[18px] w-[18px]" strokeWidth={1.75} />;
    case 'updates':
      return <History className="h-[18px] w-[18px]" strokeWidth={1.75} />;
    case 'features':
      return <LayoutGrid className="h-[18px] w-[18px]" strokeWidth={1.75} />;
    case 'compare':
      return <ArrowLeftRight className="h-[18px] w-[18px]" strokeWidth={1.75} />;
    default:
      return <ExternalLink className="h-[18px] w-[18px]" strokeWidth={1.75} />;
  }
}

export function NavigationDrawer({
  open,
  onClose,
  activeView,
  siteName,
  logoUrl,
  logoAlt,
  navItems,
  discord,
  onNavigatePublic,
  onNavigateOwner,
}: NavigationDrawerProps) {
  const { notify } = useToast();

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  const orderedItems = [...navItems].filter((item) => item.enabled).sort((a, b) => a.order - b.order);
  const discordReady = isValidSafeHref(discord.inviteUrl);

  const handleDiscordMissing = () => {
    onClose();
    notify(
      'Discord invite not configured',
      'info',
      'The site owner can set the official Discord URL inside Owner Panel → Discord Settings.'
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Site navigation menu">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative m-3 flex h-[calc(100%-1.5rem)] w-[min(86vw,320px)] flex-col rounded-[32px] border border-white/16 bg-[#070709]/95 p-5 shadow-[0_30px_80px_rgba(0,0,0,0.95),inset_0_1px_0_0_rgba(255,255,255,0.14)] backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-3 px-1 py-1">
              <button
                type="button"
                onClick={() => {
                  onNavigatePublic('home');
                  onClose();
                }}
                className="flex min-w-0 items-center gap-3 text-left"
              >
                <BrandLogo
                  src={logoUrl || FLICK_SHARK_LOGO_URL}
                  alt={logoAlt || 'FLICK CHAT official Shark logo'}
                  className="h-9 w-9"
                  roundedClass="rounded-xl"
                />
                <span className="truncate font-display text-sm font-semibold tracking-[0.06em] text-white">
                  {siteName || 'FLICK CHAT'}
                </span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.03] text-neutral-400 transition-colors hover:border-white/30 hover:bg-white/10 hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="mt-4 flex flex-1 flex-col gap-1 overflow-y-auto" aria-label="Primary menu">
              {orderedItems.map((item) => {
                const isActive = item.pageId && activeView === item.pageId;
                if (!item.pageId && isValidSafeHref(item.externalUrl)) {
                  return (
                    <a
                      key={item.id}
                      href={item.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={onClose}
                      className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-full px-4 py-2.5 text-left text-sm font-medium text-neutral-200 transition-all hover:bg-white/[0.08] hover:text-white active:scale-[0.99]"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="text-white">{getNavIcon(undefined)}</span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                    </a>
                  );
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.pageId) {
                        onNavigatePublic(item.pageId);
                      }
                      onClose();
                    }}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-full px-4 py-2.5 text-left text-sm font-medium transition-all active:scale-[0.99] ${
                      isActive
                        ? 'bg-white text-black'
                        : 'text-neutral-200 hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    <span className={isActive ? 'text-black' : 'text-white'}>{getNavIcon(item.pageId)}</span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}

              <a
                href={FLICK_OFFICIAL_WEB_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-full px-4 py-2.5 text-left text-sm font-medium text-neutral-200 transition-all hover:bg-white/[0.08] hover:text-white active:scale-[0.99]"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Globe className="h-[18px] w-[18px] shrink-0 text-white" strokeWidth={1.75} />
                  <span className="truncate">Open Web App</span>
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
              </a>

              {discord.enabled &&
                (discordReady ? (
                  <a
                    href={discord.inviteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onClose}
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-full px-4 py-2.5 text-left text-sm font-medium text-neutral-200 transition-all hover:bg-white/[0.08] hover:text-white active:scale-[0.99]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <MessageCircle className="h-[18px] w-[18px] shrink-0 text-white" strokeWidth={1.75} />
                      <span className="truncate">{discord.label || 'Join Discord'}</span>
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={handleDiscordMissing}
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-full px-4 py-2.5 text-left text-sm font-medium text-neutral-200 transition-all hover:bg-white/[0.08] hover:text-white active:scale-[0.99]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <MessageCircle className="h-[18px] w-[18px] shrink-0 text-white" strokeWidth={1.75} />
                      <span className="truncate">{discord.label || 'Join Discord'}</span>
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                  </button>
                ))}

              <div className="my-4 h-px bg-white/10" role="separator" />

              <button
                type="button"
                onClick={() => {
                  onNavigateOwner();
                  onClose();
                }}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-full px-4 py-2.5 text-left text-sm font-medium transition-all active:scale-[0.99] ${
                  activeView === 'owner'
                    ? 'bg-white text-black'
                    : 'text-neutral-200 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <ShieldCheck
                  className={`h-[18px] w-[18px] shrink-0 ${activeView === 'owner' ? 'text-black' : 'text-white'}`}
                  strokeWidth={1.75}
                />
                <span>Owner Panel</span>
              </button>
            </nav>

            <div className="mt-4 border-t border-white/10 px-2 pt-3 text-xs text-neutral-500">
              Official Android &amp; Web platform
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
