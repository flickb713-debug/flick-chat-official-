import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Download,
  ExternalLink,
  Globe,
  Menu,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  formatBytes,
  type FeatureItem,
  type PublicApkInfo,
  type PublicPageId,
  type PublicSiteStats,
  type SiteConfig,
  type UpdateEntry,
} from '../../../shared/types.ts';
import {
  FLICK_ANDROID_PACKAGE_ID,
  FLICK_FOUNDER_NAME,
  FLICK_OFFICIAL_REPO_URL,
  FLICK_OFFICIAL_WEB_URL,
  FLICK_SHARK_LOGO_URL,
  FLICK_VERIFIED_VERSION_CODE,
  FLICK_VERIFIED_VERSION_NAME,
  VERIFIED_APP_FEATURES,
  VERIFIED_SHOP_DECORATIONS,
} from '../../data/repoAuditData.ts';
import { FlickAppShowcase, SHOWCASE_TABS } from '../showcase/FlickAppShowcase.tsx';
import { BrandLogo, FeatureIcon } from '../ui/BrandLogo.tsx';

interface HomePageProps {
  config: SiteConfig;
  activeApk: PublicApkInfo | null;
  features: FeatureItem[];
  latestUpdate: UpdateEntry | null;
  stats: PublicSiteStats;
  onNavigate: (page: PublicPageId) => void;
  onOpenDownload: (release?: PublicApkInfo | null) => void;
  onOpenMenu: () => void;
}

const fadeUp = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.15 as const },
  transition: { duration: 0.48, ease: [0.16, 1, 0.3, 1] as const },
};

export function HomePage({
  config,
  activeApk,
  features,
  latestUpdate,
  stats,
  onNavigate,
  onOpenDownload,
  onOpenMenu,
}: HomePageProps) {
  const logoSrc = config.logoUrl || FLICK_SHARK_LOGO_URL;
  const featured = features.filter((f) => f.published && f.featured).slice(0, 6);
  const downloaderLabel = stats.uniqueTrackingReliable ? 'Total Downloaders' : 'Total Downloads';
  const downloaderCount = stats.uniqueTrackingReliable
    ? stats.totalDownloaders
    : stats.totalCompletedDownloads;
  const latestUpdateDisplayDate = (() => {
    const raw = stats.latestReleaseDate ?? latestUpdate?.releaseDate ?? null;
    if (!raw) return 'Pending';
    const parsed = new Date(`${raw}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) return raw;
    return parsed.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
  })();

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 sm:px-8 sm:pb-24">
      {/* PREMIUM REBUILT HERO BRAND BANNER */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="relative overflow-hidden rounded-[32px] border border-white/18 bg-gradient-to-b from-[#0E0E10] via-[#060607] to-[#000000] p-6 shadow-[0_32px_90px_-34px_rgba(255,255,255,0.16),inset_0_1px_0_0_rgba(255,255,255,0.2)] sm:p-10 lg:p-12"
      >
        {/* Subtle controlled white overhead lighting reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 h-64 w-[520px] -translate-x-1/2 rounded-full bg-white/[0.08] blur-[100px]"
        />

        {/* Banner Top Row: Platform Label & Minimal Menu/Web Controls */}
        <div className="relative flex items-center justify-between gap-4">
          <p className="font-mono text-[11px] font-medium tracking-[0.22em] text-neutral-300 uppercase">
            ANDROID • WEB
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenMenu}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/14 bg-white/[0.04] text-neutral-200 transition-all hover:border-white/30 hover:bg-white/[0.1] hover:text-white active:scale-95"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" strokeWidth={1.9} />
            </button>
          </div>
        </div>

        {/* Center Brand Banner Lockup */}
        <div className="relative mx-auto mt-8 flex max-w-2xl flex-col items-center text-center sm:mt-10">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="relative rounded-[30px] border border-white/22 bg-black p-1.5 shadow-[0_0_60px_-10px_rgba(255,255,255,0.22),inset_0_1px_0_0_rgba(255,255,255,0.25)]"
          >
            <BrandLogo
              src={logoSrc}
              alt={config.logoAlt || 'FLICK CHAT official Shark logo'}
              className="h-24 w-24 border-0 sm:h-28 sm:w-28"
              roundedClass="rounded-[24px]"
            />
          </motion.div>

          <h1 className="mt-7 font-display text-4xl font-semibold tracking-[0.06em] text-white sm:text-6xl">
            FLICK CHAT
          </h1>

          <p className="mt-3 text-base font-medium tracking-[-0.01em] text-neutral-200 sm:text-xl">
            {config.homepage.title || 'Your Space. Your People. Your FLICK.'}
          </p>

          <p className="mt-3 max-w-lg text-sm leading-relaxed text-neutral-400">
            {config.homepage.tagline}
          </p>

          {/* Primary CTA (unchanged) + Live Hero Info Cards */}
          <div className="mt-8 flex w-full flex-col items-center gap-5">
            <button
              type="button"
              onClick={() => onOpenDownload(activeApk)}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-white px-8 py-3.5 text-sm font-semibold tracking-[0.06em] text-black shadow-[0_12px_36px_-10px_rgba(255,255,255,0.4)] transition-all hover:bg-neutral-200 active:scale-[0.98] sm:w-auto"
            >
              <Download className="h-4 w-4" strokeWidth={2.2} />
              <span>DOWNLOAD NOW</span>
            </button>

            <div className="grid w-full max-w-lg grid-cols-2 gap-3 sm:gap-4">
              <div className="rounded-[24px] border border-white/16 bg-white/[0.04] px-4 py-4 text-left shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)] backdrop-blur-sm sm:px-5">
                <div className="flex items-center gap-2 text-neutral-400">
                  <Users className="h-3.5 w-3.5 shrink-0 text-white" strokeWidth={1.9} />
                  <span className="truncate text-[11px] font-medium tracking-[0.04em]">
                    {downloaderLabel}
                  </span>
                </div>
                <p className="mt-2 font-display text-xl font-semibold tabular-nums text-white sm:text-2xl">
                  {downloaderCount.toLocaleString()}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                  {stats.totalCompletedDownloads === 1
                    ? '1 completed download'
                    : `${stats.totalCompletedDownloads.toLocaleString()} completed`}
                </p>
              </div>

              <div className="rounded-[24px] border border-white/16 bg-white/[0.04] px-4 py-4 text-left shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)] backdrop-blur-sm sm:px-5">
                <div className="flex items-center gap-2 text-neutral-400">
                  <CalendarDays className="h-3.5 w-3.5 shrink-0 text-white" strokeWidth={1.9} />
                  <span className="truncate text-[11px] font-medium tracking-[0.04em]">
                    Latest Update
                  </span>
                </div>
                <p className="mt-2 font-display text-lg font-semibold tabular-nums text-white sm:text-xl">
                  {latestUpdateDisplayDate}
                </p>
                <p className="mt-0.5 truncate font-mono text-[11px] text-neutral-500">
                  {stats.latestReleaseVersion
                    ? stats.latestReleaseVersion.startsWith('v') ||
                      stats.latestReleaseVersion.toLowerCase().startsWith('commit')
                      ? stats.latestReleaseVersion
                      : `v${stats.latestReleaseVersion}`
                    : 'No release yet'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Unobtrusive Banner Footer Anchors */}
        <div className="relative mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5 text-xs text-neutral-400">
          <span className="font-mono tabular-nums text-neutral-300">
            {FLICK_ANDROID_PACKAGE_ID} · v{FLICK_VERIFIED_VERSION_NAME} (code {FLICK_VERIFIED_VERSION_CODE})
          </span>
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2" aria-label="Quick section links">
            <button
              type="button"
              onClick={() => onNavigate('updates')}
              className="font-medium tracking-[0.08em] text-neutral-300 uppercase transition-colors hover:text-white"
            >
              Updates
            </button>
            <button
              type="button"
              onClick={() => onNavigate('features')}
              className="font-medium tracking-[0.08em] text-neutral-300 uppercase transition-colors hover:text-white"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => onNavigate('compare')}
              className="font-medium tracking-[0.08em] text-neutral-300 uppercase transition-colors hover:text-white"
            >
              Compare
            </button>
            <button
              type="button"
              onClick={() => onNavigate('download')}
              className="font-medium tracking-[0.08em] text-neutral-300 uppercase transition-colors hover:text-white"
            >
              Download
            </button>
          </nav>
        </div>
      </motion.section>

      {/* Authentic Interactive App Showcase */}
      <motion.section {...fadeUp} className="mt-8 sm:mt-10">
        <div className="rounded-[32px] border border-white/15 bg-[#070709] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)] sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-neutral-400 uppercase">
                Authentic App UI
              </p>
              <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-white sm:text-4xl">
                Built inside the real FLICK CHAT interface.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-neutral-400">
                Inspect {SHOWCASE_TABS.length} real screens reproduced directly from the repository source
                code — covering Home Workspace, Chat Threads, Channels, Profile, Notifications, Shop,
                Voice &amp; Video Calls, and Group Admin.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('features')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-black transition-all hover:bg-neutral-200 active:scale-[0.98]"
                >
                  <span>Explore all {VERIFIED_APP_FEATURES.length} features</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <a
                  href={FLICK_OFFICIAL_REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.03] px-5 py-2.5 text-xs font-medium text-neutral-300 transition-colors hover:border-white/30 hover:text-white"
                >
                  <span>View source</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7">
              <FlickAppShowcase initialScreen="home" showTabs />
            </div>
          </div>
        </div>
      </motion.section>

      {/* Latest Verified Update Banner */}
      {config.homepage.showLatestUpdateBanner && latestUpdate && (
        <motion.section {...fadeUp} className="mt-8 sm:mt-10">
          <div className="flex flex-col gap-4 rounded-[28px] border border-white/14 bg-[#070709] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="min-w-0">
              <p className="font-mono text-xs tabular-nums text-neutral-400">
                Latest update · {latestUpdate.version} · {latestUpdate.releaseDate}
              </p>
              <p className="mt-1.5 font-display text-lg font-semibold text-white">
                {latestUpdate.title}
              </p>
              <p className="mt-1 text-sm text-neutral-400">{latestUpdate.summary}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('updates')}
              className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-white/20 bg-white/[0.04] px-5 py-2.5 text-xs font-semibold text-white transition-all hover:border-white/40 hover:bg-white/[0.1] sm:self-center"
            >
              <span>View updates</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </motion.section>
      )}

      {/* Platform Facts Card (Verified Data Only) */}
      {config.homepage.showInfoCards && (
        <motion.section {...fadeUp} className="mt-8 sm:mt-10">
          <div className="grid grid-cols-1 divide-y divide-white/10 overflow-hidden rounded-[28px] border border-white/14 bg-[#070709] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            <div className="p-6">
              <Smartphone className="h-4 w-4 text-neutral-300" strokeWidth={1.75} />
              <p className="mt-3 text-xs text-neutral-500">Android Package</p>
              <p className="mt-1 font-mono text-sm font-medium text-white">{FLICK_ANDROID_PACKAGE_ID}</p>
            </div>
            <div className="p-6">
              <Sparkles className="h-4 w-4 text-neutral-300" strokeWidth={1.75} />
              <p className="mt-3 text-xs text-neutral-500">Latest Version</p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-white">
                {activeApk
                  ? `v${activeApk.version}`
                  : `v${FLICK_VERIFIED_VERSION_NAME} (code ${FLICK_VERIFIED_VERSION_CODE})`}
              </p>
            </div>
            <div className="p-6">
              <Download className="h-4 w-4 text-neutral-300" strokeWidth={1.75} />
              <p className="mt-3 text-xs text-neutral-500">APK Status</p>
              <p className="mt-1 text-sm font-medium text-white">
                {activeApk && activeApk.available
                  ? `${formatBytes(activeApk.fileSizeBytes)} · Available`
                  : 'CI artifacts · Upload pending'}
              </p>
            </div>
            <div className="p-6">
              <Globe className="h-4 w-4 text-neutral-300" strokeWidth={1.75} />
              <p className="mt-3 text-xs text-neutral-500">Web App</p>
              <a
                href={FLICK_OFFICIAL_WEB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-white transition-colors hover:text-neutral-300"
              >
                <span>flick-chat.ethiodeploy.app</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </motion.section>
      )}

      {/* Authentic Shop Avatar Decorations */}
      <motion.section {...fadeUp} className="mt-16">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-neutral-400 uppercase">
              FLICK Shop Assets
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Real avatar decorations from the app.
            </h2>
          </div>
          <p className="text-xs text-neutral-400">
            Pricing verified from <span className="font-mono text-neutral-200">shopCatalog.ts</span>
          </p>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
          {VERIFIED_SHOP_DECORATIONS.map((item) => (
            <div
              key={item.id}
              className="group flex flex-col items-center rounded-[24px] border border-white/12 bg-[#070709] p-5 text-center shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] transition-all hover:border-white/30 hover:bg-[#0D0D10]"
            >
              <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-white/15 bg-[#121215]">
                <img
                  src={logoSrc}
                  alt=""
                  aria-hidden="true"
                  className="h-11 w-11 rounded-full object-cover opacity-85"
                />
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="pointer-events-none absolute -inset-2 h-24 w-24 max-w-none object-contain transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <p className="mt-4 text-xs font-medium text-white">{item.name}</p>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-neutral-400">
                {item.priceCoins.toLocaleString()} Coins
              </p>
            </div>
          ))}
        </div>
      </motion.section>

      {/* Verified Feature Preview */}
      {config.homepage.showFeaturePreview && featured.length > 0 && (
        <motion.section {...fadeUp} className="mt-16">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-neutral-400 uppercase">
                Verified Capabilities
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Messaging, voice, and community control.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('features')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.03] px-4 py-2 text-xs font-medium text-white transition-colors hover:border-white/35 hover:bg-white/[0.08]"
            >
              <span>All {VERIFIED_APP_FEATURES.length} features</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((feat) => (
              <div
                key={feat.id}
                className="flex flex-col justify-between rounded-[28px] border border-white/12 bg-[#070709] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09)] transition-all hover:border-white/30 hover:bg-[#0C0C0F]"
              >
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/18 bg-white/[0.05] text-white">
                    <FeatureIcon iconKey={feat.iconKey} className="h-[18px] w-[18px]" />
                  </div>
                  <h3 className="mt-5 font-display text-base font-semibold text-white">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-400">{feat.description}</p>
                </div>
                {feat.detail && (
                  <p className="mt-5 truncate border-t border-white/10 pt-3 font-mono text-[11px] text-neutral-500">
                    {feat.detail}
                  </p>
                )}
              </div>
            ))}
          </div>
        </motion.section>
      )}

      {/* About FLICK CHAT & Founder Identity Card */}
      {config.homepage.showAboutSection && (
        <motion.section {...fadeUp} className="mt-16">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-[32px] border border-white/14 bg-[#070709] p-7 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] sm:p-9 lg:col-span-7">
              <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-neutral-400 uppercase">
                About FLICK CHAT
              </p>
              <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                {config.about.heading}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-neutral-200">{config.about.lead}</p>
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-neutral-400">
                {config.about.paragraphs.map((paragraph, i) => (
                  <p key={i}>{paragraph}</p>
                ))}
              </div>
              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('compare')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-black transition-all hover:bg-neutral-200 active:scale-[0.98]"
                >
                  <span>Compare platforms</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('download')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/18 bg-white/[0.03] px-5 py-2.5 text-xs font-medium text-neutral-200 transition-colors hover:border-white/35 hover:text-white"
                >
                  <span>Download page</span>
                </button>
              </div>
            </div>

            {/* Founder Identity Card — Strictly verified facts only */}
            <div className="lg:col-span-5">
              <div className="flex h-full flex-col justify-between rounded-[32px] border border-white/18 bg-gradient-to-b from-white/[0.07] via-[#09090B] to-[#030304] p-7 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)] sm:p-9">
                <div>
                  <div className="flex items-center gap-4">
                    <div className="rounded-[22px] border border-white/20 bg-black p-1">
                      <BrandLogo
                        src={logoSrc}
                        alt="FLICK CHAT official Shark logo"
                        className="h-14 w-14 border-0"
                        roundedClass="rounded-[18px]"
                      />
                    </div>
                    <div>
                      <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-neutral-400 uppercase">
                        Founder
                      </p>
                      <h3 className="mt-1 font-display text-2xl font-semibold tracking-tight text-white">
                        {FLICK_FOUNDER_NAME}
                      </h3>
                      <p className="mt-0.5 text-xs text-neutral-400">Creator of FLICK CHAT</p>
                    </div>
                  </div>

                  <div className="mt-7 divide-y divide-white/10 border-t border-white/10 text-sm">
                    <div className="flex items-center justify-between gap-4 py-3.5">
                      <span className="text-neutral-400">Brand</span>
                      <span className="font-medium text-white">FLICK CHAT</span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3.5">
                      <span className="text-neutral-400">Platform</span>
                      <span className="text-white">{config.about.platformLabel}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3.5">
                      <span className="text-neutral-400">Android ID</span>
                      <span className="font-mono text-xs text-white">{FLICK_ANDROID_PACKAGE_ID}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3.5">
                      <span className="text-neutral-400">Official Web</span>
                      <a
                        href={FLICK_OFFICIAL_WEB_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-white underline-offset-4 hover:underline"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-2 border-t border-white/10 pt-4 text-xs text-neutral-400">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-white" />
                  <span>Verified against official repository source.</span>
                </div>
              </div>
            </div>
          </div>
        </motion.section>
      )}
    </div>
  );
}
