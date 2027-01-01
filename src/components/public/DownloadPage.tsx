import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Globe,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useState } from 'react';
import {
  PACKAGE_FORMAT_META,
  formatBytes,
  type PublicApkInfo,
  type SiteConfig,
} from '../../../shared/types.ts';
import {
  FLICK_ANDROID_PACKAGE_ID,
  FLICK_OFFICIAL_REPO_URL,
  FLICK_OFFICIAL_WEB_URL,
  FLICK_SHARK_LOGO_URL,
  FLICK_VERIFIED_VERSION_CODE,
  FLICK_VERIFIED_VERSION_NAME,
} from '../../data/repoAuditData.ts';
import { BrandLogo } from '../ui/BrandLogo.tsx';
import { useToast } from '../ui/ToastProvider.tsx';

interface DownloadPageProps {
  config: SiteConfig;
  activeApk: PublicApkInfo | null;
  releaseHistory: PublicApkInfo[];
  onOpenDownload: (release?: PublicApkInfo | null) => void;
}

export function DownloadPage({ config, activeApk, releaseHistory, onOpenDownload }: DownloadPageProps) {
  const { notify } = useToast();
  const { downloadSettings } = config;
  const [copiedSha, setCopiedSha] = useState(false);

  const canDownload = Boolean(activeApk && activeApk.available && downloadSettings.downloadsEnabled);
  const logoSrc = config.logoUrl || FLICK_SHARK_LOGO_URL;

  const copyChecksum = async () => {
    if (!activeApk?.sha256) return;
    try {
      await navigator.clipboard.writeText(activeApk.sha256);
      setCopiedSha(true);
      notify('SHA-256 digest copied', 'info');
      window.setTimeout(() => setCopiedSha(false), 2000);
    } catch {
      notify('Unable to copy checksum', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 sm:px-8 sm:pb-24">
      <section className="rounded-[32px] border border-white/15 bg-gradient-to-b from-[#0E0E10] to-[#050506] p-7 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)] sm:p-10">
        <p className="font-mono text-[11px] font-medium tracking-[0.2em] text-neutral-400 uppercase">
          Official Distribution · ANDROID • WEB
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white sm:text-5xl">
          Download FLICK CHAT
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-neutral-400 sm:text-base">
          {downloadSettings.appShortDescription}
        </p>
      </section>

      {/* Primary Download & Web App Cards */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-[32px] border border-white/16 bg-[#070709] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14)] sm:p-8 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-[22px] border border-white/20 bg-black p-1">
              <BrandLogo
                src={logoSrc}
                alt={config.logoAlt || 'FLICK CHAT official Shark logo'}
                className="h-14 w-14 border-0"
                roundedClass="rounded-[18px]"
              />
            </div>
            <div>
              <h2 className="font-display text-2xl font-semibold text-white">
                {downloadSettings.appDisplayName || 'FLICK CHAT'}
              </h2>
              <p className="mt-0.5 font-mono text-xs text-neutral-400">
                {FLICK_ANDROID_PACKAGE_ID} · Verified source v{FLICK_VERIFIED_VERSION_NAME} (code{' '}
                {FLICK_VERIFIED_VERSION_CODE})
              </p>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-4 border-y border-white/10 py-5 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-neutral-500">Version</p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-white">
                {activeApk ? activeApk.version : FLICK_VERIFIED_VERSION_NAME}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-500">Package</p>
              <p className="mt-1 truncate font-mono text-xs font-medium text-white">
                {activeApk ? activeApk.apkFilename : 'Flick-chat.apk'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-500">File size</p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-white">
                {activeApk ? formatBytes(activeApk.fileSizeBytes) : 'Pending upload'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-500">Format</p>
              <p className="mt-1 font-mono text-sm font-medium text-white">
                {activeApk ? `${activeApk.packageFormat.toUpperCase()} · ${activeApk.variant}` : 'APK'}
              </p>
            </div>
          </div>

          {activeApk && !activeApk.directInstallable && (
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-white/18 bg-white/[0.04] p-4">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-white" />
              <div className="text-xs leading-relaxed text-neutral-300">
                <p className="font-medium text-white">
                  Not a directly installable standard APK (.{activeApk.packageFormat})
                </p>
                <p className="mt-1 text-neutral-400">
                  {PACKAGE_FORMAT_META[activeApk.packageFormat].installNote}
                </p>
              </div>
            </div>
          )}

          {!canDownload && (
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-white/18 bg-white/[0.04] p-4">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-white" />
              <div className="text-xs leading-relaxed text-neutral-300">
                <p className="font-medium text-white">No public package release is published yet</p>
                <p className="mt-1 text-neutral-400">{downloadSettings.unavailableMessage}</p>
              </div>
            </div>
          )}

          {downloadSettings.showChecksum && activeApk?.sha256 && (
            <div className="mt-6 rounded-2xl border border-white/12 bg-[#000000] p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs text-neutral-400">
                  <ShieldCheck className="h-3.5 w-3.5 text-white" />
                  <span>SHA-256 Digest</span>
                </span>
                <button
                  type="button"
                  onClick={() => void copyChecksum()}
                  className="inline-flex items-center gap-1 text-xs text-neutral-300 transition-colors hover:text-white"
                >
                  {copiedSha ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedSha ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <p className="mt-2 break-all font-mono text-[11px] text-neutral-300">{activeApk.sha256}</p>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenDownload(activeApk)}
              className="inline-flex min-h-[50px] items-center gap-2.5 rounded-full bg-white px-7 py-3 text-sm font-semibold tracking-[0.04em] text-black shadow-[0_10px_30px_-10px_rgba(255,255,255,0.35)] transition-all hover:bg-neutral-200 active:scale-[0.98]"
            >
              <Download className="h-4 w-4" />
              <span>DOWNLOAD NOW</span>
            </button>

            <a
              href={FLICK_OFFICIAL_WEB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[50px] items-center gap-2 rounded-full border border-white/18 bg-white/[0.04] px-6 py-3 text-sm font-medium text-white transition-colors hover:border-white/38 hover:bg-white/[0.1]"
            >
              <Globe className="h-4 w-4" />
              <span>Open Web App</span>
              <ArrowUpRight className="h-4 w-4 text-neutral-400" />
            </a>
          </div>
        </div>

        {/* Web App Instant Access Card */}
        <div className="flex flex-col justify-between rounded-[32px] border border-white/16 bg-gradient-to-b from-white/[0.06] to-[#050506] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)] lg:col-span-4">
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/18 bg-white/[0.05] text-white">
              <Smartphone className="h-5 w-5" />
            </div>
            <h3 className="mt-5 font-display text-xl font-semibold text-white">
              Use on Web right now
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-neutral-400">
              FLICK CHAT runs live on the web with the same real-time workspace, communities, voice rooms,
              shop, and profile customization.
            </p>
          </div>
          <div className="mt-6 space-y-2.5">
            <a
              href={FLICK_OFFICIAL_WEB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-semibold text-black transition-colors hover:bg-neutral-200"
            >
              <span>Launch Web App</span>
              <ArrowUpRight className="h-4 w-4" />
            </a>
            <a
              href={`${FLICK_OFFICIAL_REPO_URL}/releases`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-white/16 bg-white/[0.03] px-4 py-2 text-xs font-medium text-neutral-300 transition-colors hover:border-white/35 hover:text-white"
            >
              <span>Check GitHub Releases</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>

      {/* Android Installation Steps */}
      <section className="mt-8 rounded-[32px] border border-white/14 bg-[#070709] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] sm:p-8">
        <h2 className="font-display text-lg font-semibold text-white">Android installation steps</h2>
        <ol className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {downloadSettings.installSteps.map((step, index) => (
            <li
              key={index}
              className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-sm text-neutral-300"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/18 bg-white/[0.06] font-mono text-xs tabular-nums text-white">
                {index + 1}
              </span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Release History */}
      {downloadSettings.showReleaseHistory && releaseHistory.length > 0 && (
        <section className="mt-8">
          <div className="overflow-hidden rounded-[32px] border border-white/14 bg-[#070709] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)]">
            <div className="border-b border-white/10 px-6 py-4">
              <h2 className="font-display text-base font-semibold text-white">Published APK history</h2>
            </div>
            <div className="divide-y divide-white/10">
              {releaseHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-mono text-sm font-medium text-white">
                      v{item.version} · {item.apkFilename}
                    </p>
                    <p className="mt-1 font-mono text-xs tabular-nums text-neutral-500">
                      {item.packageFormat.toUpperCase()} ({item.variant}) · {item.releaseDate} ·{' '}
                      {formatBytes(item.fileSizeBytes)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenDownload(item)}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/18 bg-white/[0.03] px-5 py-2 text-xs font-medium text-white transition-colors hover:border-white/38 hover:bg-white/[0.08]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
