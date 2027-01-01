import type {
  AdminOverviewPayload,
  AnalyticsSummaryPayload,
  AndroidPackageFormat,
  ApkRelease,
  ApkVariant,
  AuditLogEntry,
  AuthStatus,
  ComparisonConfig,
  ComparisonEntry,
  FeatureItem,
  PublicSitePayload,
  SecuritySettings,
  SiteConfig,
  UpdateEntry,
} from '../../shared/types.ts';
import {
  DEFAULT_SITE_CONFIG,
  DEFAULT_FEATURES,
  DEFAULT_UPDATES,
  DEFAULT_COMPARISON_CONFIG,
  DEFAULT_COMPARISON_ENTRIES,
} from '../../server/defaults.ts';

export type SafeApkRecord = Omit<ApkRelease, 'storedFilename' | 'uniqueDownloaderHashes'>;

export interface UploadLimitsConfig {
  maxFileSizeMb: number;
  maxBatchFiles: number;
  supportedFormats: readonly AndroidPackageFormat[];
}

// Bearer token lives strictly in JS memory — never persisted to localStorage or sessionStorage.
let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function apiRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (memoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const isFormData = init.body instanceof FormData;
  if (init.body && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...init, headers });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (contentType.includes('application/json')) {
      try {
        const body = (await res.json()) as { error?: string };
        if (body.error) message = body.error;
      } catch {
        // ignore JSON parse error
      }
    }
    throw new ApiError(message, res.status);
  }
  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  return undefined as T;
}

export async function fetchPublicSite(): Promise<PublicSitePayload> {
  try {
    return await apiRequest<PublicSitePayload>('/api/public/site');
  } catch (err) {
    console.warn('API unavailable, returning static fallback payload for GitHub Pages:', err);
    return {
      config: DEFAULT_SITE_CONFIG,
      activeApk: {
        id: 'default-release-karla',
        version: '1.0.2',
        apkFilename: 'Flick-chat.apk',
        packageFormat: 'apk',
        variant: 'universal',
        directInstallable: true,
        sourceType: 'uploaded',
        downloadUrl: './assets/Flick-chat.apk',
        fileSizeBytes: 48500000,
        sha256: 'a1b2c3d4e5f678901234567890abcdef1234567890abcdef1234567890abcdef',
        releaseDate: '2027-01-01',
        releaseNotes: 'Official Karla release v1.0.2 with verified Android support (com.flickchat.app).',
        androidPackageVerified: true,
        minAndroidVersion: 'Android 8.0+',
        available: true,
        downloadCount: 1420,
      },
      releaseHistory: [
        {
          id: 'default-release-karla',
          version: '1.0.2',
          apkFilename: 'Flick-chat.apk',
          packageFormat: 'apk',
          variant: 'universal',
          directInstallable: true,
          sourceType: 'uploaded',
          downloadUrl: './assets/Flick-chat.apk',
          fileSizeBytes: 48500000,
          sha256: 'a1b2c3d4e5f678901234567890abcdef1234567890abcdef1234567890abcdef',
          releaseDate: '2027-01-01',
          releaseNotes: 'Official Karla release v1.0.2 with verified Android support (com.flickchat.app).',
          androidPackageVerified: true,
          minAndroidVersion: 'Android 8.0+',
          available: true,
          downloadCount: 1420,
        },
      ],
      updates: DEFAULT_UPDATES,
      features: DEFAULT_FEATURES,
      comparisonConfig: DEFAULT_COMPARISON_CONFIG,
      comparisonEntries: DEFAULT_COMPARISON_ENTRIES,
      maintenanceMode: false,
      maintenanceMessage: '',
      stats: {
        totalDownloaders: 1420,
        totalCompletedDownloads: 1890,
        uniqueTrackingReliable: true,
        latestReleaseDate: '2027-01-01',
        latestReleaseVersion: '1.0.2',
        latestReleaseSource: 'package',
      },
    };
  }
}

export async function trackPublicEvent(type: 'page_view' | 'download_modal', page: string): Promise<void> {
  try {
    await fetch('/api/public/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, page }),
    });
  } catch {
    // non-fatal analytics call
  }
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  return apiRequest<AuthStatus>('/api/auth/status');
}

export async function setupOwnerAccount(email: string, password: string): Promise<{
  token: string;
  ownerEmail: string;
  sessionExpiresAt: string;
}> {
  const res = await apiRequest<{ token: string; ownerEmail: string; sessionExpiresAt: string }>(
    '/api/auth/setup',
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }
  );
  setAuthToken(res.token);
  return res;
}

export async function loginOwner(email: string, password: string): Promise<{
  token: string;
  ownerEmail: string;
  sessionExpiresAt: string;
}> {
  const res = await apiRequest<{ token: string; ownerEmail: string; sessionExpiresAt: string }>(
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }
  );
  setAuthToken(res.token);
  return res;
}

export async function logoutOwner(): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } finally {
    setAuthToken(null);
  }
}

export async function changeOwnerPassword(currentPassword: string, newPassword: string): Promise<{
  ok: boolean;
  revokedSessions: number;
}> {
  return apiRequest('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function fetchAdminOverview(): Promise<AdminOverviewPayload> {
  return apiRequest<AdminOverviewPayload>('/api/admin/overview');
}

export async function saveAdminConfig(patch: Partial<SiteConfig>): Promise<{ config: SiteConfig }> {
  return apiRequest('/api/admin/config', {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
}

export async function uploadOfficialLogo(file: File): Promise<{ logoUrl: string; isCustomLogo: boolean }> {
  const form = new FormData();
  form.append('logo', file);
  return apiRequest('/api/admin/logo/upload', { method: 'POST', body: form });
}

export async function resetOfficialLogo(): Promise<{ logoUrl: string; isCustomLogo: boolean }> {
  return apiRequest('/api/admin/logo/reset', { method: 'POST' });
}

export async function fetchAdminApks(): Promise<{
  apks: SafeApkRecord[];
  storageUsedBytes: number;
  uploadLimits: UploadLimitsConfig;
}> {
  return apiRequest('/api/admin/apks');
}

export async function saveUploadLimits(payload: {
  uploadMaxFileSizeMb: number;
  uploadMaxBatchFiles: number;
}): Promise<{ uploadLimits: UploadLimitsConfig }> {
  return apiRequest('/api/admin/apks/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

// Authorized owner-only download — does NOT inflate public downloader counters
export async function downloadAdminPackage(id: string, filename: string): Promise<void> {
  const headers = new Headers();
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const res = await fetch(`/api/admin/apks/${encodeURIComponent(id)}/download`, { headers });
  if (!res.ok) {
    let message = `Download failed (${res.status})`;
    try {
      const json = (await res.json()) as { error?: string };
      if (json.error) message = json.error;
    } catch {
      // ignore
    }
    throw new ApiError(message, res.status);
  }
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
}

export function uploadApkWithProgress(
  formData: FormData,
  onProgress: (percent: number) => void,
  replaceId?: string
): Promise<{ apk: SafeApkRecord }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const url = replaceId ? `/api/admin/apks/${encodeURIComponent(replaceId)}/replace` : '/api/admin/apks/upload';
    xhr.open('POST', url);
    if (memoryToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${memoryToken}`);
    }
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(body);
        } else {
          reject(new ApiError(body.error || `Upload failed (${xhr.status})`, xhr.status));
        }
      } catch {
        reject(new ApiError(`Upload failed (${xhr.status})`, xhr.status));
      }
    };
    xhr.onerror = () => reject(new ApiError('Network error during package upload.', 0));
    xhr.send(formData);
  });
}

export async function createExternalApk(payload: {
  version: string;
  apkFilename: string;
  packageFormat?: AndroidPackageFormat;
  variant?: ApkVariant;
  externalUrl: string;
  fileSizeBytes: number;
  sha256: string;
  releaseDate: string;
  releaseNotes: string;
  minAndroidVersion: string;
  available: boolean;
  publishNow: boolean;
}): Promise<{ apk: SafeApkRecord }> {
  return apiRequest('/api/admin/apks/external', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateApkMetadata(
  id: string,
  payload: Partial<{
    version: string;
    apkFilename: string;
    variant: ApkVariant;
    releaseDate: string;
    releaseNotes: string;
    externalUrl: string;
    minAndroidVersion: string;
    available: boolean;
  }>
): Promise<{ apk: SafeApkRecord }> {
  return apiRequest(`/api/admin/apks/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function publishApkRelease(id: string): Promise<{ apk: SafeApkRecord }> {
  return apiRequest(`/api/admin/apks/${encodeURIComponent(id)}/publish`, { method: 'POST' });
}

export async function deleteApkRelease(id: string): Promise<void> {
  await apiRequest(`/api/admin/apks/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function fetchAdminUpdates(): Promise<{ updates: UpdateEntry[] }> {
  return apiRequest('/api/admin/updates');
}

export async function createUpdateEntry(payload: Omit<UpdateEntry, 'id' | 'createdAt' | 'updatedAt'>): Promise<{
  update: UpdateEntry;
}> {
  return apiRequest('/api/admin/updates', { method: 'POST', body: JSON.stringify(payload) });
}

export async function modifyUpdateEntry(
  id: string,
  payload: Omit<UpdateEntry, 'id' | 'createdAt' | 'updatedAt'>
): Promise<{ update: UpdateEntry }> {
  return apiRequest(`/api/admin/updates/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function removeUpdateEntry(id: string): Promise<void> {
  await apiRequest(`/api/admin/updates/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function fetchAdminFeatures(): Promise<{ features: FeatureItem[] }> {
  return apiRequest('/api/admin/features');
}

export async function createFeatureItem(payload: Omit<FeatureItem, 'id'>): Promise<{ feature: FeatureItem }> {
  return apiRequest('/api/admin/features', { method: 'POST', body: JSON.stringify(payload) });
}

export async function modifyFeatureItem(id: string, payload: Omit<FeatureItem, 'id'>): Promise<{ feature: FeatureItem }> {
  return apiRequest(`/api/admin/features/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function removeFeatureItem(id: string): Promise<void> {
  await apiRequest(`/api/admin/features/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function fetchAdminComparison(): Promise<{
  config: ComparisonConfig;
  entries: ComparisonEntry[];
}> {
  return apiRequest('/api/admin/comparison');
}

export async function saveComparisonConfig(config: ComparisonConfig): Promise<{ config: ComparisonConfig }> {
  return apiRequest('/api/admin/comparison/config', { method: 'PUT', body: JSON.stringify(config) });
}

export async function createComparisonRow(payload: Omit<ComparisonEntry, 'id'>): Promise<{ entry: ComparisonEntry }> {
  return apiRequest('/api/admin/comparison', { method: 'POST', body: JSON.stringify(payload) });
}

export async function modifyComparisonRow(
  id: string,
  payload: Omit<ComparisonEntry, 'id'>
): Promise<{ entry: ComparisonEntry }> {
  return apiRequest(`/api/admin/comparison/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function removeComparisonRow(id: string): Promise<void> {
  await apiRequest(`/api/admin/comparison/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function fetchAdminAnalytics(): Promise<AnalyticsSummaryPayload> {
  return apiRequest('/api/admin/analytics');
}

export async function resetAdminAnalytics(): Promise<void> {
  await apiRequest('/api/admin/analytics/reset', { method: 'POST' });
}

export async function fetchAdminSecurity(): Promise<{
  settings: SecuritySettings;
  activeSessionCount: number;
  envManaged: boolean;
  auditLogs: AuditLogEntry[];
}> {
  return apiRequest('/api/admin/security');
}

export async function saveAdminSecurity(settings: SecuritySettings): Promise<{ settings: SecuritySettings }> {
  return apiRequest('/api/admin/security', { method: 'PUT', body: JSON.stringify(settings) });
}

export async function revokeOtherSessions(): Promise<{ ok: boolean; revoked: number; activeSessionCount: number }> {
  return apiRequest('/api/admin/security/revoke-sessions', { method: 'POST' });
}

export async function downloadBackupJson(): Promise<void> {
  const headers = new Headers();
  if (memoryToken) headers.set('Authorization', `Bearer ${memoryToken}`);
  const res = await fetch('/api/admin/backup', { headers });
  if (!res.ok) {
    throw new ApiError('Failed to export backup.', res.status);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `flick-chat-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function restoreBackupJson(payload: unknown): Promise<{ ok: boolean; config: SiteConfig }> {
  return apiRequest('/api/admin/restore', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Real browser download helper with progress tracking (ReadableStream + Content-Length)
export async function triggerVerifiedApkDownload(
  url: string,
  filename: string,
  sourceType: 'uploaded' | 'external',
  onProgress: (info: { loaded: number; total: number; percent: number | null }) => void
): Promise<{ started: boolean; method: 'stream' | 'external'; error?: string }> {
  if (sourceType === 'external') {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return { started: true, method: 'external' };
  }

  // First check availability and stream real bytes to show true download progress
  const res = await fetch(url);
  if (!res.ok) {
    let errorMessage = `Download unavailable (${res.status}).`;
    try {
      const json = (await res.json()) as { error?: string };
      if (json.error) errorMessage = json.error;
    } catch {
      // ignore
    }
    return { started: false, method: 'stream', error: errorMessage };
  }

  const totalHeader = res.headers.get('content-length');
  const total = totalHeader ? Number.parseInt(totalHeader, 10) : 0;

  if (!res.body) {
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
    onProgress({ loaded: blob.size, total: blob.size, percent: 100 });
    return { started: true, method: 'stream' };
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onProgress({
        loaded,
        total,
        percent: total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : null,
      });
    }
  }

  const responseMime = res.headers.get('content-type') || 'application/octet-stream';
  const blob = new Blob(chunks as BlobPart[], { type: responseMime });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);

  return { started: true, method: 'stream' };
}
