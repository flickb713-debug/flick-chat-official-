import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  Info,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  APK_VARIANT_OPTIONS,
  PACKAGE_FORMAT_META,
  SUPPORTED_PACKAGE_FORMATS,
  formatBytes,
  type AndroidPackageFormat,
  type ApkVariant,
  type SiteConfig,
} from '../../../shared/types.ts';
import {
  createExternalApk,
  deleteApkRelease,
  downloadAdminPackage,
  fetchAdminApks,
  publishApkRelease,
  saveUploadLimits,
  updateApkMetadata,
  uploadApkWithProgress,
  type SafeApkRecord,
  type UploadLimitsConfig,
} from '../../lib/api.ts';
import { BrandLogo } from '../ui/BrandLogo.tsx';
import { useToast } from '../ui/ToastProvider.tsx';
import { Field, OwnerSectionHeader, inputCls, textareaCls } from './OwnerFieldKit.tsx';

interface ApkManagerSectionProps {
  config: SiteConfig;
  onDataChanged: () => void;
}

interface QueuedPackageItem {
  id: string;
  file: File;
  format: AndroidPackageFormat | null;
  customFilename: string;
  variant: ApkVariant;
  status: 'queued' | 'uploading' | 'done' | 'error';
  progress: number;
  error?: string;
}

const PACKAGE_ACCEPT = '.apk,.xapk,.apks,.apkm,.aab,application/vnd.android.package-archive';

function detectFormatClient(name: string): AndroidPackageFormat | null {
  const lower = (name || '').toLowerCase();
  if (lower.endsWith('.apk')) return 'apk';
  if (lower.endsWith('.xapk')) return 'xapk';
  if (lower.endsWith('.apks')) return 'apks';
  if (lower.endsWith('.apkm')) return 'apkm';
  if (lower.endsWith('.aab')) return 'aab';
  return null;
}

function detectVariantClient(name: string, format: AndroidPackageFormat | null): ApkVariant {
  if (format === 'aab') return 'bundle';
  const lower = (name || '').toLowerCase();
  if (lower.includes('arm64-v8a') || lower.includes('arm64')) return 'arm64-v8a';
  if (lower.includes('armeabi-v7a') || lower.includes('armv7') || lower.includes('arm32')) return 'armeabi-v7a';
  if (lower.includes('x86_64') || lower.includes('amd64')) return 'x86_64';
  if (/(^|[^a-z0-9])x86([^a-z0-9]|$)/.test(lower)) return 'x86';
  if (format === 'xapk' || format === 'apks' || format === 'apkm' || lower.includes('split')) return 'split';
  return 'universal';
}

export function ApkManagerSection({ config, onDataChanged }: ApkManagerSectionProps) {
  const { notify } = useToast();
  const [releases, setReleases] = useState<SafeApkRecord[]>([]);
  const [storageUsed, setStorageUsed] = useState(0);
  const [uploadLimits, setUploadLimits] = useState<UploadLimitsConfig>({
    maxFileSizeMb: 250,
    maxBatchFiles: 8,
    supportedFormats: SUPPORTED_PACKAGE_FORMATS,
  });
  const [limitSizeDraft, setLimitSizeDraft] = useState('250');
  const [limitBatchDraft, setLimitBatchDraft] = useState('8');
  const [savingLimits, setSavingLimits] = useState(false);

  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'upload' | 'external'>('upload');

  // Upload batch queue & shared release metadata
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [queue, setQueue] = useState<QueuedPackageItem[]>([]);
  const [isBatchUploading, setIsBatchUploading] = useState(false);
  const [version, setVersion] = useState('');
  const [extFilename, setExtFilename] = useState('');
  const [extFormat, setExtFormat] = useState<AndroidPackageFormat>('apk');
  const [extVariant, setExtVariant] = useState<ApkVariant>('universal');
  const [releaseDate, setReleaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [minAndroidVersion, setMinAndroidVersion] = useState(
    config.downloadSettings.minAndroidVersion || 'Android 8.0+'
  );
  const [releaseNotes, setReleaseNotes] = useState('');
  const [publishNow, setPublishNow] = useState(true);
  const [replaceProgress, setReplaceProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState('');

  // External URL form
  const [extUrl, setExtUrl] = useState('');
  const [extSizeMb, setExtSizeMb] = useState('');
  const [extSha256, setExtSha256] = useState('');
  const [extSaving, setExtSaving] = useState(false);

  // Edit modal
  const [editing, setEditing] = useState<SafeApkRecord | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  // Downloading indicator (owner download)
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Delete confirm
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadApks = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminApks();
      setReleases(data.apks);
      setStorageUsed(data.storageUsedBytes);
      if (data.uploadLimits) {
        setUploadLimits(data.uploadLimits);
        setLimitSizeDraft(String(data.uploadLimits.maxFileSizeMb));
        setLimitBatchDraft(String(data.uploadLimits.maxBatchFiles));
      }
    } catch (err) {
      notify('Failed to load package releases', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadApks();
  }, [loadApks]);

  const activeRelease = releases.find((r) => r.isActive) ?? null;

  const handleSaveLimits = async (e: FormEvent) => {
    e.preventDefault();
    const maxFileSizeMb = Number.parseInt(limitSizeDraft, 10);
    const maxBatchFiles = Number.parseInt(limitBatchDraft, 10);
    if (!Number.isFinite(maxFileSizeMb) || maxFileSizeMb < 10 || maxFileSizeMb > 1024) {
      notify('Invalid max file size', 'error', 'Enter a value between 10 and 1024 MB.');
      return;
    }
    if (!Number.isFinite(maxBatchFiles) || maxBatchFiles < 1 || maxBatchFiles > 20) {
      notify('Invalid batch limit', 'error', 'Enter a value between 1 and 20 files per batch.');
      return;
    }
    setSavingLimits(true);
    try {
      const res = await saveUploadLimits({
        uploadMaxFileSizeMb: maxFileSizeMb,
        uploadMaxBatchFiles: maxBatchFiles,
      });
      setUploadLimits(res.uploadLimits);
      notify('Upload limits updated', 'success', `${maxFileSizeMb} MB max · ${maxBatchFiles} files/batch`);
    } catch (err) {
      notify('Failed to save limits', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingLimits(false);
    }
  };

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError('');

    const incoming = Array.from(fileList);
    const remainingSlots = Math.max(0, uploadLimits.maxBatchFiles - queue.filter((q) => q.status !== 'done').length);
    if (incoming.length > remainingSlots) {
      setUploadError(
        `Batch limit reached: maximum ${uploadLimits.maxBatchFiles} file(s) per batch. You can add ${remainingSlots} more.`
      );
    }

    const accepted = incoming.slice(0, remainingSlots).map((file): QueuedPackageItem => {
      const format = detectFormatClient(file.name);
      const maxBytes = uploadLimits.maxFileSizeMb * 1024 * 1024;
      let status: QueuedPackageItem['status'] = 'queued';
      let error: string | undefined;

      if (!format) {
        status = 'error';
        error = 'Unsupported extension. Allowed: .apk, .xapk, .apks, .apkm, .aab.';
      } else if (file.size > maxBytes) {
        status = 'error';
        error = `Exceeds ${uploadLimits.maxFileSizeMb} MB limit (${formatBytes(file.size)}).`;
      }

      return {
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        format,
        customFilename: file.name,
        variant: detectVariantClient(file.name, format),
        status,
        progress: 0,
        error,
      };
    });

    setQueue((prev) => [...prev.filter((item) => item.status !== 'done'), ...accepted]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const updateQueueItem = (id: string, patch: Partial<QueuedPackageItem>) => {
    setQueue((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeQueueItem = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const handleBatchUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUploadError('');

    const pendingItems = queue.filter((item) => item.status === 'queued');
    if (pendingItems.length === 0) {
      setUploadError('Select at least one valid package file (.apk, .xapk, .apks, .apkm, or .aab).');
      return;
    }
    if (!version.trim()) {
      setUploadError('Please enter a version number (e.g. 1.0.2).');
      return;
    }

    setIsBatchUploading(true);
    let succeeded = 0;
    let failed = 0;
    let publishedFirst = false;

    for (const item of pendingItems) {
      updateQueueItem(item.id, { status: 'uploading', progress: 0, error: undefined });

      const form = new FormData();
      form.append('apk', item.file);
      form.append('version', version.trim());
      form.append('apkFilename', item.customFilename.trim() || item.file.name);
      form.append('variant', item.variant);
      form.append('releaseDate', releaseDate);
      form.append('minAndroidVersion', minAndroidVersion.trim() || 'Android 8.0+');
      form.append('releaseNotes', releaseNotes.trim());
      const shouldPublish = publishNow && !publishedFirst;
      form.append('publishNow', String(shouldPublish));

      try {
        await uploadApkWithProgress(form, (pct) => {
          updateQueueItem(item.id, { progress: pct });
        });
        if (shouldPublish) publishedFirst = true;
        succeeded += 1;
        updateQueueItem(item.id, { status: 'done', progress: 100 });
      } catch (err) {
        failed += 1;
        const msg = err instanceof Error ? err.message : 'Upload rejected by server.';
        updateQueueItem(item.id, { status: 'error', progress: 0, error: msg });
      }
    }

    setIsBatchUploading(false);
    if (succeeded > 0) {
      notify(
        succeeded === 1 ? 'Package uploaded & verified' : `${succeeded} packages uploaded & verified`,
        failed > 0 ? 'info' : 'success',
        failed > 0 ? `${failed} file(s) rejected.` : `Version ${version.trim()}`
      );
      await loadApks();
      onDataChanged();
      if (failed === 0) {
        setReleaseNotes('');
      }
    } else if (failed > 0) {
      notify('All uploads rejected', 'error', 'Check the error message on each queued file.');
    }
  };

  const handleExternalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUploadError('');
    setExtSaving(true);
    try {
      const parsedMb = Number.parseFloat(extSizeMb);
      const sizeBytes = Number.isFinite(parsedMb) && parsedMb > 0 ? Math.round(parsedMb * 1024 * 1024) : 0;
      const defaultName = `FLICK_CHAT_v${version.trim()}${PACKAGE_FORMAT_META[extFormat].ext}`;
      await createExternalApk({
        version: version.trim(),
        apkFilename: extFilename.trim() || defaultName,
        packageFormat: extFormat,
        variant: extVariant,
        externalUrl: extUrl.trim(),
        fileSizeBytes: sizeBytes,
        sha256: extSha256.trim(),
        releaseDate,
        releaseNotes: releaseNotes.trim(),
        minAndroidVersion: minAndroidVersion.trim() || 'Android 8.0+',
        available: true,
        publishNow,
      });
      notify('External package release saved', 'success', `Version ${version.trim()}`);
      setVersion('');
      setExtFilename('');
      setExtUrl('');
      setExtSizeMb('');
      setExtSha256('');
      setReleaseNotes('');
      await loadApks();
      onDataChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save external package URL.';
      setUploadError(msg);
      notify('Failed to save release', 'error', msg);
    } finally {
      setExtSaving(false);
    }
  };

  const handleReplaceFileSelected = async (file: File | undefined) => {
    if (!file || !replacingId) return;
    const format = detectFormatClient(file.name);
    if (!format) {
      const msg = 'Unsupported format. Allowed: .apk, .xapk, .apks, .apkm, .aab.';
      setUploadError(msg);
      notify('Replacement rejected', 'error', msg);
      setReplacingId(null);
      if (replaceInputRef.current) replaceInputRef.current.value = '';
      return;
    }

    const form = new FormData();
    form.append('apk', file);
    form.append('apkFilename', file.name);
    form.append('variant', detectVariantClient(file.name, format));
    setReplaceProgress(0);
    setUploadError('');
    try {
      await uploadApkWithProgress(form, (pct) => setReplaceProgress(pct), replacingId);
      notify('Package binary replaced', 'success', file.name);
      await loadApks();
      onDataChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Replacement rejected.';
      setUploadError(msg);
      notify('Replacement failed', 'error', msg);
    } finally {
      setReplaceProgress(null);
      setReplacingId(null);
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const handleOwnerDownload = async (record: SafeApkRecord) => {
    setDownloadingId(record.id);
    try {
      await downloadAdminPackage(record.id, record.apkFilename);
      notify('Authorized owner download started', 'success', record.apkFilename);
    } catch (err) {
      notify('Download failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setDownloadingId(null);
    }
  };

  const handlePublish = async (id: string) => {
    try {
      await publishApkRelease(id);
      notify('Release published live', 'success');
      await loadApks();
      onDataChanged();
    } catch (err) {
      notify('Publish failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleToggleAvailable = async (record: SafeApkRecord) => {
    try {
      await updateApkMetadata(record.id, { available: !record.available });
      notify(record.available ? 'Download disabled' : 'Download enabled', 'info');
      await loadApks();
      onDataChanged();
    } catch (err) {
      notify('Update failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setEditSaving(true);
    try {
      await updateApkMetadata(editing.id, {
        version: editing.version,
        apkFilename: editing.apkFilename,
        variant: editing.variant,
        releaseDate: editing.releaseDate,
        minAndroidVersion: editing.minAndroidVersion,
        releaseNotes: editing.releaseNotes,
        ...(editing.sourceType === 'external' && editing.externalUrl ? { externalUrl: editing.externalUrl } : {}),
        available: editing.available,
      });
      notify('Release metadata updated', 'success');
      setEditing(null);
      await loadApks();
      onDataChanged();
    } catch (err) {
      notify('Save failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteApkRelease(id);
      notify('Package release deleted', 'success');
      setDeletingId(null);
      await loadApks();
      onDataChanged();
    } catch (err) {
      notify('Delete failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const pendingValidCount = queue.filter((item) => item.status === 'queued').length;

  return (
    <div className="space-y-8">
      <OwnerSectionHeader
        title="Android Package Manager"
        description={`Batch upload, validate, replace, download, and publish .apk, .xapk, .apks, .apkm, and .aab builds. Disk usage: ${formatBytes(storageUsed)}.`}
      />

      {/* Hidden replacement file input */}
      <input
        ref={replaceInputRef}
        type="file"
        accept={PACKAGE_ACCEPT}
        className="hidden"
        onChange={(e) => void handleReplaceFileSelected(e.target.files?.[0])}
      />

      {/* Configurable Upload Limits Bar */}
      <form
        onSubmit={handleSaveLimits}
        className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#111111] p-5 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="grid flex-1 gap-4 sm:grid-cols-2 lg:max-w-lg">
          <Field label="Max file size (MB)" hint="Range: 10 – 1024 MB">
            <input
              type="number"
              min={10}
              max={1024}
              value={limitSizeDraft}
              onChange={(e) => setLimitSizeDraft(e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Max files per batch" hint="Range: 1 – 20 files">
            <input
              type="number"
              min={1}
              max={20}
              value={limitBatchDraft}
              onChange={(e) => setLimitBatchDraft(e.target.value)}
              className={inputCls}
            />
          </Field>
        </div>
        <button
          type="submit"
          disabled={savingLimits}
          className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/[0.12] disabled:opacity-60"
        >
          {savingLimits ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          <span>Save upload limits</span>
        </button>
      </form>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Batch Upload / External Release Form */}
        <div className="rounded-2xl border border-white/10 bg-[#111111] p-6 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <h3 className="font-display text-base font-semibold text-white">Add package release(s)</h3>
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('upload');
                  setUploadError('');
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === 'upload' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
                }`}
              >
                Batch Upload
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('external');
                  setUploadError('');
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === 'external' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
                }`}
              >
                External URL
              </button>
            </div>
          </div>

          <form
            onSubmit={mode === 'upload' ? handleBatchUploadSubmit : handleExternalSubmit}
            className="mt-5 space-y-4"
          >
            {mode === 'upload' ? (
              <div className="space-y-3">
                <div className="flex flex-col gap-3 rounded-xl border border-dashed border-white/20 bg-black p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white">
                      Select one or multiple Android packages
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      Formats: .apk, .xapk, .apks, .apkm, .aab · Max {uploadLimits.maxFileSizeMb} MB each · Up to{' '}
                      {uploadLimits.maxBatchFiles} files per batch
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isBatchUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-xs font-medium text-white hover:bg-white/10 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Add files</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept={PACKAGE_ACCEPT}
                    className="hidden"
                    onChange={(e) => handleFilesSelected(e.target.files)}
                  />
                </div>

                {/* Upload Batch Queue */}
                {queue.length > 0 && (
                  <div className="divide-y divide-white/10 rounded-xl border border-white/12 bg-black">
                    {queue.map((item) => (
                      <div key={item.id} className="space-y-2.5 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate font-mono text-xs font-medium text-white">
                                {item.file.name}
                              </span>
                              <span className="font-mono text-[11px] uppercase text-neutral-400">
                                {item.format ? `.${item.format}` : 'Unsupported'}
                              </span>
                              <span className="font-mono text-[11px] tabular-nums text-neutral-500">
                                {formatBytes(item.file.size)}
                              </span>
                            </div>
                            {item.format && !PACKAGE_FORMAT_META[item.format].directInstallable && (
                              <p className="mt-1 flex items-start gap-1.5 text-[11px] text-neutral-400">
                                <Info className="mt-0.5 h-3 w-3 shrink-0" />
                                <span>
                                  {item.format === 'aab'
                                    ? 'App Bundle — not directly installable on phones.'
                                    : 'Split package — requires a compatible installer app.'}
                                </span>
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {item.status === 'done' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Uploaded
                              </span>
                            )}
                            {item.status === 'uploading' && (
                              <span className="font-mono text-[11px] tabular-nums text-white">
                                {item.progress}%
                              </span>
                            )}
                            {item.status !== 'uploading' && (
                              <button
                                type="button"
                                onClick={() => removeQueueItem(item.id)}
                                className="rounded-lg p-1 text-neutral-500 hover:bg-white/10 hover:text-white"
                                aria-label={`Remove ${item.file.name}`}
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {item.status === 'queued' && item.format && (
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            <input
                              type="text"
                              value={item.customFilename}
                              onChange={(e) => updateQueueItem(item.id, { customFilename: e.target.value })}
                              aria-label="Download filename"
                              className="min-h-[36px] w-full rounded-lg border border-white/12 bg-[#0A0A0A] px-3 py-1.5 font-mono text-xs text-white focus:border-white/40 focus:outline-none"
                            />
                            <select
                              value={item.variant}
                              onChange={(e) =>
                                updateQueueItem(item.id, { variant: e.target.value as ApkVariant })
                              }
                              aria-label="Package variant"
                              className="min-h-[36px] w-full rounded-lg border border-white/12 bg-[#0A0A0A] px-3 py-1.5 text-xs text-white focus:border-white/40 focus:outline-none"
                            >
                              {APK_VARIANT_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {item.status === 'uploading' && (
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-white transition-all duration-150"
                              style={{ width: `${item.progress}%` }}
                            />
                          </div>
                        )}

                        {item.status === 'error' && item.error && (
                          <p className="flex items-start gap-1.5 text-[11px] text-red-400">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{item.error}</span>
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <Field
                  label="Official external package URL"
                  hint="Must use https:// or http:// (private/local hosts blocked)."
                >
                  <input
                    type="url"
                    required
                    value={extUrl}
                    onChange={(e) => setExtUrl(e.target.value)}
                    placeholder="https://releases.example.com/FLICK_CHAT_v1.0.2.apk"
                    className={inputCls}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Format">
                    <select
                      value={extFormat}
                      onChange={(e) => setExtFormat(e.target.value as AndroidPackageFormat)}
                      className={inputCls}
                    >
                      {SUPPORTED_PACKAGE_FORMATS.map((fmt) => (
                        <option key={fmt} value={fmt}>
                          .{fmt.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Variant">
                    <select
                      value={extVariant}
                      onChange={(e) => setExtVariant(e.target.value as ApkVariant)}
                      className={inputCls}
                    >
                      {APK_VARIANT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Size (MB)">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={extSizeMb}
                      onChange={(e) => setExtSizeMb(e.target.value)}
                      placeholder="48.2"
                      className={inputCls}
                    />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Download filename">
                    <input
                      type="text"
                      value={extFilename}
                      onChange={(e) => setExtFilename(e.target.value)}
                      placeholder={`FLICK_CHAT_v1.0.2${PACKAGE_FORMAT_META[extFormat].ext}`}
                      className={`${inputCls} font-mono text-xs`}
                    />
                  </Field>
                  <Field label="SHA-256 digest (optional)">
                    <input
                      type="text"
                      value={extSha256}
                      onChange={(e) => setExtSha256(e.target.value)}
                      placeholder="Optional hex checksum"
                      className={`${inputCls} font-mono text-xs`}
                    />
                  </Field>
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Version number">
                <input
                  type="text"
                  required
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="1.0.2"
                  className={inputCls}
                />
              </Field>
              <Field label="Release date">
                <input
                  type="date"
                  value={releaseDate}
                  onChange={(e) => setReleaseDate(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Field label="Minimum Android">
                <input
                  type="text"
                  value={minAndroidVersion}
                  onChange={(e) => setMinAndroidVersion(e.target.value)}
                  placeholder="Android 8.0+"
                  className={inputCls}
                />
              </Field>
            </div>

            <Field label="Release notes">
              <textarea
                rows={3}
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value)}
                placeholder="Summarize what changed in this build..."
                className={textareaCls}
              />
            </Field>

            <label className="flex items-center gap-2.5 text-sm text-neutral-300">
              <input
                type="checkbox"
                checked={publishNow}
                onChange={(e) => setPublishNow(e.target.checked)}
                className="h-4 w-4 rounded border-white/25 bg-black accent-white"
              />
              <span>Publish the first uploaded package as the live public download</span>
            </label>

            {replaceProgress !== null && (
              <div className="rounded-xl border border-white/15 bg-black p-4">
                <div className="flex items-center justify-between text-xs text-neutral-300">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                    Replacing & validating package...
                  </span>
                  <span className="font-mono tabular-nums text-white">{replaceProgress}%</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-white transition-all duration-150"
                    style={{ width: `${replaceProgress}%` }}
                  />
                </div>
              </div>
            )}

            {uploadError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-950/30 p-3.5 text-xs text-red-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{uploadError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isBatchUploading || extSaving || replaceProgress !== null}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black transition-all hover:bg-neutral-200 disabled:opacity-60"
            >
              {isBatchUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === 'upload' ? (
                <Upload className="h-4 w-4" />
              ) : (
                <ExternalLink className="h-4 w-4" />
              )}
              <span>
                {mode === 'upload'
                  ? pendingValidCount > 1
                    ? `Upload & Verify ${pendingValidCount} Packages`
                    : 'Upload & Verify Package'
                  : 'Save External Release'}
              </span>
            </button>
          </form>
        </div>

        {/* Live Download Card Preview */}
        <div className="rounded-2xl border border-white/10 bg-[#111111] p-6 xl:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-4">
            <h3 className="font-display text-base font-semibold text-white">Active release preview</h3>
            <Eye className="h-4 w-4 text-neutral-400" />
          </div>
          <div className="mt-5 rounded-xl border border-white/10 bg-black p-5">
            <div className="flex items-center gap-3.5">
              <BrandLogo src={config.logoUrl} alt={config.logoAlt} className="h-12 w-12" roundedClass="rounded-xl" />
              <div className="min-w-0">
                <p className="truncate font-display text-base font-semibold text-white">
                  {config.downloadSettings.appDisplayName}
                </p>
                <p className="truncate text-xs text-neutral-400">
                  {activeRelease
                    ? `Version ${activeRelease.version} · .${activeRelease.packageFormat.toUpperCase()}`
                    : 'No published package'}
                </p>
              </div>
            </div>

            <div className="mt-4 divide-y divide-white/10 rounded-lg border border-white/10 bg-[#0A0A0A] text-xs">
              <div className="flex justify-between gap-3 px-3 py-2">
                <span className="text-neutral-500">Filename</span>
                <span className="truncate font-mono text-white">{activeRelease?.apkFilename || '—'}</span>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2">
                <span className="text-neutral-500">Format / Variant</span>
                <span className="font-mono text-white">
                  {activeRelease
                    ? `${activeRelease.packageFormat.toUpperCase()} · ${activeRelease.variant}`
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2">
                <span className="text-neutral-500">Install type</span>
                <span className="text-white">
                  {activeRelease
                    ? activeRelease.directInstallable
                      ? 'Direct APK install'
                      : 'Split / bundle'
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2">
                <span className="text-neutral-500">Size</span>
                <span className="font-mono tabular-nums text-white">
                  {activeRelease ? formatBytes(activeRelease.fileSizeBytes) : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2">
                <span className="text-neutral-500">Status</span>
                <span className={activeRelease?.available ? 'text-white' : 'text-red-400'}>
                  {activeRelease?.available ? 'Available' : 'Unavailable'}
                </span>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2">
                <span className="text-neutral-500">Completed / Unique</span>
                <span className="font-mono tabular-nums text-white">
                  {activeRelease
                    ? `${activeRelease.downloadCount.toLocaleString()} / ${(activeRelease.uniqueDownloaders ?? 0).toLocaleString()}`
                    : '0 / 0'}
                </span>
              </div>
            </div>

            {activeRelease?.androidPackageVerified && (
              <div className="mt-3 flex items-center gap-1.5 text-xs text-neutral-300">
                <ShieldCheck className="h-3.5 w-3.5 text-white" />
                <span>
                  Verified {activeRelease.packageFormat.toUpperCase()} archive ({activeRelease.archiveEntriesCount}{' '}
                  entries)
                </span>
              </div>
            )}
            {activeRelease && !activeRelease.directInstallable && (
              <p className="mt-2.5 text-[11px] leading-relaxed text-neutral-400">
                {PACKAGE_FORMAT_META[activeRelease.packageFormat].installNote}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Release Inventory */}
      <div className="rounded-2xl border border-white/10 bg-[#111111]">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h3 className="font-display text-base font-semibold text-white">
            All package releases ({releases.length})
          </h3>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-neutral-400">Loading releases...</div>
        ) : releases.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-400">
            No packages uploaded yet. Upload your first .apk, .xapk, .apks, .apkm, or .aab above.
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {releases.map((rel) => (
              <div key={rel.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-semibold text-white">v{rel.version}</span>
                    <span className="font-mono text-xs text-neutral-300">
                      .{rel.packageFormat.toUpperCase()}
                    </span>
                    <span className="text-xs text-neutral-500">·</span>
                    <span className="text-xs text-neutral-400">{rel.variant}</span>
                    <span className="text-xs text-neutral-500">·</span>
                    <span className="text-xs text-neutral-400">
                      {rel.directInstallable ? 'Direct APK' : 'Split / Bundle'}
                    </span>
                    <span className="text-xs text-neutral-500">·</span>
                    <span className={rel.isActive ? 'text-xs font-medium text-white' : 'text-xs text-neutral-500'}>
                      {rel.isActive ? 'Live active release' : 'Archived'}
                    </span>
                    <span className="text-xs text-neutral-500">·</span>
                    <span className={rel.available ? 'text-xs text-neutral-300' : 'text-xs text-red-400'}>
                      {rel.available ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-mono text-xs text-neutral-400">
                    {rel.apkFilename} · {formatBytes(rel.fileSizeBytes)} · {rel.releaseDate} ·{' '}
                    {rel.downloadCount.toLocaleString()} completed ({(rel.uniqueDownloaders ?? 0).toLocaleString()}{' '}
                    unique)
                  </p>
                  {rel.sha256 && (
                    <p className="mt-1 truncate font-mono text-[11px] text-neutral-600">
                      SHA-256: {rel.sha256}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {!rel.isActive && (
                    <button
                      type="button"
                      onClick={() => void handlePublish(rel.id)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Publish</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleToggleAvailable(rel)}
                    className="inline-flex min-h-[36px] items-center rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-white/35 hover:text-white"
                  >
                    {rel.available ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReplacingId(rel.id);
                      replaceInputRef.current?.click();
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-white/35 hover:text-white"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Replace</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(rel)}
                    className="inline-flex min-h-[36px] items-center rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-white/35 hover:text-white"
                  >
                    Edit
                  </button>
                  {rel.sourceType === 'uploaded' && (
                    <button
                      type="button"
                      disabled={downloadingId === rel.id}
                      onClick={() => void handleOwnerDownload(rel)}
                      title="Download package (owner-only, does not count as public download)"
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-white/35 hover:text-white disabled:opacity-50"
                      aria-label={`Download ${rel.apkFilename}`}
                    >
                      {downloadingId === rel.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                  {deletingId === rel.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDelete(rel.id)}
                        className="inline-flex min-h-[36px] items-center rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingId(null)}
                        className="inline-flex min-h-[36px] items-center rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-neutral-300"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDeletingId(rel.id)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-500/35 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-950/40"
                      aria-label={`Delete version ${rel.version}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Metadata Modal */}
      {editing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-white/15 bg-[#0A0A0A] p-6"
          >
            <h3 className="font-display text-lg font-semibold text-white">
              Edit release v{editing.version} (.{editing.packageFormat.toUpperCase()})
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Version">
                <input
                  className={inputCls}
                  value={editing.version}
                  onChange={(e) => setEditing({ ...editing, version: e.target.value })}
                />
              </Field>
              <Field label="Variant">
                <select
                  className={inputCls}
                  value={editing.variant}
                  onChange={(e) => setEditing({ ...editing, variant: e.target.value as ApkVariant })}
                >
                  {APK_VARIANT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Filename">
              <input
                className={`${inputCls} font-mono text-xs`}
                value={editing.apkFilename}
                onChange={(e) => setEditing({ ...editing, apkFilename: e.target.value })}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Release date">
                <input
                  type="date"
                  className={inputCls}
                  value={editing.releaseDate}
                  onChange={(e) => setEditing({ ...editing, releaseDate: e.target.value })}
                />
              </Field>
              <Field label="Minimum Android">
                <input
                  className={inputCls}
                  value={editing.minAndroidVersion}
                  onChange={(e) => setEditing({ ...editing, minAndroidVersion: e.target.value })}
                />
              </Field>
            </div>
            {editing.sourceType === 'external' && (
              <Field label="External URL">
                <input
                  type="url"
                  className={inputCls}
                  value={editing.externalUrl || ''}
                  onChange={(e) => setEditing({ ...editing, externalUrl: e.target.value })}
                />
              </Field>
            )}
            <Field label="Release notes">
              <textarea
                rows={4}
                className={textareaCls}
                value={editing.releaseNotes}
                onChange={(e) => setEditing({ ...editing, releaseNotes: e.target.value })}
              />
            </Field>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-neutral-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="rounded-xl bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-neutral-200 disabled:opacity-60"
              >
                {editSaving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
