import { ArrowUpRight } from 'lucide-react';
import type { PublicPageId, SiteConfig } from '../../../shared/types.ts';
import {
  FLICK_FOUNDER_NAME,
  FLICK_OFFICIAL_REPO_URL,
  FLICK_OFFICIAL_WEB_URL,
  FLICK_SHARK_LOGO_URL,
} from '../../data/repoAuditData.ts';
import { BrandLogo, isValidSafeHref } from '../ui/BrandLogo.tsx';
import { useToast } from '../ui/ToastProvider.tsx';

interface SiteFooterProps {
  config: SiteConfig;
  onNavigate: (page: PublicPageId) => void;
  onOpenLegal: (type: 'privacy' | 'terms') => void;
  onOpenMenu: () => void;
}

export function SiteFooter({ config, onNavigate, onOpenLegal, onOpenMenu }: SiteFooterProps) {
  const { notify } = useToast();
  const discordReady = isValidSafeHref(config.discord.inviteUrl);

  const handleDiscordMissing = () => {
    notify(
      'Discord invite not configured',
      'info',
      'Set your official Discord invite URL in Owner Panel → Discord Settings.'
    );
  };

  return (
    <footer
      className="relative z-10 mt-auto px-4 pt-4 sm:px-8"
      style={{ paddingBottom: 'calc(6.25rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="mx-auto max-w-6xl rounded-[32px] border border-white/14 bg-[#070709]/95 p-7 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)] backdrop-blur-md sm:p-9">
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-4">
            <div className="rounded-[20px] border border-white/18 bg-black p-1">
              <BrandLogo
                src={config.logoUrl || FLICK_SHARK_LOGO_URL}
                alt={config.logoAlt || 'FLICK CHAT official Shark logo'}
                className="h-11 w-11 border-0"
                roundedClass="rounded-[16px]"
              />
            </div>
            <div>
              <p className="font-display text-base font-semibold tracking-[0.06em] text-white">
                {config.siteName || 'FLICK CHAT'}
              </p>
              <p className="mt-1 text-xs text-neutral-400">
                Founded by <span className="text-neutral-200">{FLICK_FOUNDER_NAME}</span> · ANDROID • WEB
              </p>
            </div>
          </div>

          <nav
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium tracking-[0.08em] text-neutral-400 uppercase"
            aria-label="Footer navigation"
          >
            <button type="button" onClick={() => onNavigate('home')} className="transition-colors hover:text-white">
              Home
            </button>
            <button type="button" onClick={() => onNavigate('updates')} className="transition-colors hover:text-white">
              Updates
            </button>
            <button type="button" onClick={() => onNavigate('features')} className="transition-colors hover:text-white">
              Features
            </button>
            <button type="button" onClick={() => onNavigate('download')} className="transition-colors hover:text-white">
              Download
            </button>
            <button type="button" onClick={() => onNavigate('compare')} className="transition-colors hover:text-white">
              Compare
            </button>
            <button type="button" onClick={onOpenMenu} className="transition-colors hover:text-white">
              Menu
            </button>
            <a
              href={FLICK_OFFICIAL_WEB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-white"
            >
              <span>Web App</span>
              <ArrowUpRight className="h-3 w-3" />
            </a>
            <a
              href={FLICK_OFFICIAL_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-white"
            >
              <span>GitHub</span>
              <ArrowUpRight className="h-3 w-3" />
            </a>
            {config.discord.enabled &&
              (discordReady ? (
                <a
                  href={config.discord.inviteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  Discord
                </a>
              ) : (
                <button type="button" onClick={handleDiscordMissing} className="transition-colors hover:text-white">
                  Discord
                </button>
              ))}
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-white/10 pt-5 text-xs text-neutral-500 sm:flex-row sm:items-center sm:justify-between">
          <p>{config.legal.copyrightText}</p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="transition-colors hover:text-neutral-200"
            >
              {config.legal.privacyTitle}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="transition-colors hover:text-neutral-200"
            >
              {config.legal.termsTitle}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
