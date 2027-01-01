import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Check, CheckCircle2, Copy, Download, ExternalLink, Loader2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  PACKAGE_FORMAT_META,
  formatBytes,
  type DownloadSettings,
  type PublicApkInfo,
} from '../../shared/types.ts';
import { FLICK_OFFICIAL_WEB_URL } from '../data/repoAuditData.ts';
import { triggerVerifiedApkDownload } from '../lib/api.ts';
import { BrandLogo } from './ui/BrandLogo.tsx';
import { useToast } from './ui/ToastProvider.tsx';

interface DownloadModalProps {
  open: boolean;
  onClose: () => void;
  logoUrl: string;
  logoAlt: string;
  release: PublicApkInfo | null;
  downloadSettings: DownloadSettings;
  onOpenOwnerPanel?: () => void;
  onDownloadCompleted?: () => void;
}

type DownloadPhase = 'idle' | 'downloading' | 'started' | 'error';

export function DownloadModal({
  open,
  onClose,
  logoUrl,
  logoAlt,
  release,
  downloadSettings,
  onOpenOwnerPanel,
  onDownloadCompleted,
}: DownloadModalProps) {
  const { notify } = useToast();
  const [phase, setPhase] = useState<DownloadPhase>('idle');
  const [progress, setProgress] = useState<{ loaded: number; total: number; percent: number | null }>({
    loaded: 0,
    total: 0,
    percent: null,
  });
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedHash, setCopiedHash] = useState(false);

  useEffect(() => {
    if (!open) {
      setPhase('idle');
      setProgress({ loaded: 0, total: 0, percent: null });
      setErrorMessage('');
      setCopiedHash(false);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const canDownload = Boolean(release && release.available && downloadSettings.downloadsEnabled);

  const handleStartDownload = async () => {
    if (!release || !canDownload) {
      setPhase('error');
      setErrorMessage(downloadSettings.unavailableMessage);
      return;
    }
    setPhase('downloading');
    setErrorMessage('');
    setProgress({ loaded: 0, total: release.fileSizeBytes || 0, percent: 0 });
    try {
      const result = await triggerVerifiedApkDownload(
        release.downloadUrl,
        release.apkFilename,
        release.sourceType,
        (info) => setProgress(info)
      );
      if (!result.started) {
        setPhase('error');
        setErrorMessage(result.error || 'The APK file could not be downloaded.');
        notify('Download failed', 'error', result.error);
        return;
      }
      setPhase('started');
      if (result.method === 'stream') {
        // Give server finish event a moment to persist before refreshing live hero counts
        window.setTimeout(() => onDownloadCompleted?.(), 350);
      }
      notify(
        result.method === 'external' ? 'External download opened' : 'Download started',
        'success',
        release.apkFilename
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach the download server.';
      setPhase('error');
      setErrorMessage(message);
      notify('Download failed', 'error', message);
    }
  };

  const handleCopyChecksum = async () => {
    if (!release?.sha256) return;
    try {
      await navigator.clipboard.writeText(release.sha256);
      setCopiedHash(true);
      notify('SHA-256 digest copied', 'info');
      window.setTimeout(() => setCopiedHash(false), 2000);
    } catch {
      notify('Unable to copy digest', 'error');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Download FLICK CHAT APK"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md overflow-hidden rounded-[32px] border border-white/18 bg-[#050506] p-6 text-white shadow-[0_32px_90px_-20px_rgba(0,0,0,0.95),inset_0_1px_0_0_rgba(255,255,255,0.16)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="rounded-[18px] border border-white/18 bg-black p-1">
                  <BrandLogo src={logoUrl} alt={logoAlt} className="h-11 w-11 border-0" roundedClass="rounded-[14px]" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    {downloadSettings.appDisplayName || 'FLICK CHAT'}
                  </h2>
                  <p className="text-xs text-neutral-400">
                    {release
                      ? `Version ${release.version} · ${release.packageFormat.toUpperCase()} (${release.variant})`
                      : 'Official Android Package'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.03] text-neutral-400 transition-colors hover:border-white/30 hover:bg-white/10 hover:text-white"
                aria-label="Close download modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {release ? (
              <div className="mt-6 space-y-4">
                <div className="divide-y divide-white/10 rounded-2xl border border-white/12 bg-[#0A0A0C]">
                  <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                    <span className="text-neutral-400">Package file</span>
                    <span className="truncate font-mono text-xs text-white">{release.apkFilename}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                    <span className="text-neutral-400">Format</span>
                    <span className="font-mono text-xs text-white">
                      .{release.packageFormat.toUpperCase()} · {release.variant}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                    <span className="text-neutral-400">File size</span>
                    <span className="font-mono text-xs tabular-nums text-white">
                      {formatBytes(release.fileSizeBytes)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                    <span className="text-neutral-400">Release date</span>
                    <span className="font-mono text-xs tabular-nums text-white">{release.releaseDate}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                    <span className="text-neutral-400">Verification</span>
                    <span className="text-xs text-white">
                      {release.androidPackageVerified
                        ? `${release.packageFormat.toUpperCase()} archive verified`
                        : release.sourceType === 'external'
                          ? 'External official host'
                          : 'Unverified'}
                    </span>
                  </div>
                </div>

                {!release.directInstallable && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-white/15 bg-white/[0.04] p-3.5 text-xs leading-relaxed text-neutral-300">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                    <span>{PACKAGE_FORMAT_META[release.packageFormat].installNote}</span>
                  </div>
                )}

                {downloadSettings.showChecksum && release.sha256 && (
                  <div className="rounded-xl border border-white/10 bg-[#0A0A0A] px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-neutral-400">SHA-256 Digest</span>
                      <button
                        type="button"
                        onClick={handleCopyChecksum}
                        className="inline-flex items-center gap-1 text-xs text-neutral-300 transition-colors hover:text-white"
                      >
                        {copiedHash ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedHash ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <p className="mt-1.5 break-all font-mono text-[11px] leading-relaxed text-neutral-300">
                      {release.sha256}
                    </p>
                  </div>
                )}

                {phase === 'downloading' && (
                  <div className="rounded-xl border border-white/15 bg-[#111111] p-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-neutral-300">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                        Downloading APK...
                      </span>
                      <span className="font-mono tabular-nums text-white">
                        {progress.percent !== null ? `${progress.percent}%` : formatBytes(progress.loaded)}
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-white transition-all duration-150"
                        style={{
                          width: `${progress.percent !== null ? progress.percent : 35}%`,
                        }}
                      />
                    </div>
                    {progress.total > 0 && (
                      <p className="mt-2 font-mono text-[11px] tabular-nums text-neutral-400">
                        {formatBytes(progress.loaded)} / {formatBytes(progress.total)}
                      </p>
                    )}
                  </div>
                )}

                {phase === 'started' && (
                  <div className="flex items-start gap-3 rounded-xl border border-white/20 bg-[#111111] p-4 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                    <div className="text-xs leading-relaxed text-neutral-300">
                      <p className="font-medium text-white">Your browser has started the download.</p>
                      <p className="mt-1">
                        {release.directInstallable ? (
                          <>
                            Open <span className="font-mono text-white">{release.apkFilename}</span> after it finishes
                            to install FLICK CHAT on your Android device.
                          </>
                        ) : (
                          <>
                            Saved <span className="font-mono text-white">{release.apkFilename}</span>.{' '}
                            {PACKAGE_FORMAT_META[release.packageFormat].installNote}
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                )}

                {(phase === 'error' || !canDownload) && (
                  <div className="flex items-start gap-3 rounded-2xl border border-white/18 bg-white/[0.04] p-4 text-sm">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                    <p className="text-xs leading-relaxed text-neutral-300">
                      {errorMessage || downloadSettings.unavailableMessage}
                    </p>
                  </div>
                )}

                {downloadSettings.modalNotice && (
                  <p className="text-xs leading-relaxed text-neutral-400">{downloadSettings.modalNotice}</p>
                )}

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={!canDownload || phase === 'downloading'}
                    onClick={handleStartDownload}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition-all hover:bg-neutral-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-neutral-400"
                  >
                    {phase === 'downloading' ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Downloading...</span>
                      </>
                    ) : release.sourceType === 'external' ? (
                      <>
                        <ExternalLink className="h-4 w-4" />
                        <span>Download Now</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        <span>Download Now</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-white/18 bg-white/[0.03] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/35 hover:bg-white/[0.08]"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                <div className="flex items-start gap-3 rounded-2xl border border-white/18 bg-white/[0.04] p-4">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-white" />
                  <div className="text-sm leading-relaxed text-neutral-300">
                    <p className="font-medium text-white">APK file not yet published</p>
                    <p className="mt-1 text-xs text-neutral-400">{downloadSettings.unavailableMessage}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href={FLICK_OFFICIAL_WEB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-neutral-200 whitespace-nowrap"
                  >
                    <span>Open Web App</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  {onOpenOwnerPanel && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenOwnerPanel();
                      }}
                      className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-full border border-white/18 bg-white/[0.03] px-4 py-2 text-xs font-medium text-white transition-colors hover:border-white/35 hover:bg-white/[0.08] whitespace-nowrap"
                    >
                      Owner Panel
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-white/15 px-5 py-2 text-xs font-medium text-neutral-300 transition-colors hover:border-white/30 hover:bg-white/[0.06] hover:text-white"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
