import AdmZip from 'adm-zip';
import crypto from 'crypto';
import fs from 'fs';
import net from 'net';
import path from 'path';
import {
  PACKAGE_FORMAT_META,
  type AnalyticsEvent,
  type AndroidPackageFormat,
  type ApkRelease,
  type ApkVariant,
  type AuditLogEntry,
  type ComparisonConfig,
  type ComparisonEntry,
  type FeatureItem,
  type SecuritySettings,
  type SiteConfig,
  type UpdateEntry,
} from '../shared/types.ts';
import {
  DEFAULT_COMPARISON_CONFIG,
  DEFAULT_COMPARISON_ENTRIES,
  DEFAULT_FEATURES,
  DEFAULT_SECURITY_SETTINGS,
  DEFAULT_SITE_CONFIG,
  DEFAULT_UPDATES,
} from './defaults.ts';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const STORAGE_DIR = path.resolve(process.cwd(), 'storage');
export const APK_STORAGE_DIR = path.resolve(STORAGE_DIR, 'apks');
export const LOGO_STORAGE_DIR = path.resolve(STORAGE_DIR, 'logos');
export const STORE_FILE = path.resolve(DATA_DIR, 'store.json');

export interface OwnerAuthRecord {
  email: string;
  passwordSalt: string;
  passwordHash: string;
  claimedAt: string;
}

export interface PersistentStore {
  schemaVersion: number;
  ownerAuth: OwnerAuthRecord | null;
  analyticsSalt: string;
  uniqueDownloaderHashes: string[];
  completedDownloadCount: number;
  config: SiteConfig;
  apks: ApkRelease[];
  updates: UpdateEntry[];
  features: FeatureItem[];
  comparisonConfig: ComparisonConfig;
  comparisonEntries: ComparisonEntry[];
  analyticsEvents: AnalyticsEvent[];
  security: SecuritySettings;
  auditLogs: AuditLogEntry[];
}

export interface ActiveSession {
  tokenHash: string;
  email: string;
  role: 'owner';
  createdAt: number;
  expiresAt: number;
}

export function ensureDirectories(): void {
  for (const dir of [DATA_DIR, STORAGE_DIR, APK_STORAGE_DIR, LOGO_STORAGE_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

export function resolveSafeChildPath(baseDir: string, filename: string): string {
  const sanitized = path.basename(filename);
  if (!sanitized || sanitized === '.' || sanitized === '..' || sanitized !== filename) {
    throw new Error('Invalid filename.');
  }
  const resolved = path.resolve(baseDir, sanitized);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Path traversal denied.');
  }
  return resolved;
}

function createInitialStore(): PersistentStore {
  return {
    schemaVersion: 2,
    ownerAuth: null,
    analyticsSalt: crypto.randomBytes(32).toString('hex'),
    uniqueDownloaderHashes: [],
    completedDownloadCount: 0,
    config: structuredClone(DEFAULT_SITE_CONFIG),
    apks: [],
    updates: structuredClone(DEFAULT_UPDATES),
    features: structuredClone(DEFAULT_FEATURES),
    comparisonConfig: structuredClone(DEFAULT_COMPARISON_CONFIG),
    comparisonEntries: structuredClone(DEFAULT_COMPARISON_ENTRIES),
    analyticsEvents: [],
    security: structuredClone(DEFAULT_SECURITY_SETTINGS),
    auditLogs: [],
  };
}

let cachedStore: PersistentStore | null = null;
const activeSessions = new Map<string, ActiveSession>();
const rateBuckets = new Map<string, number[]>();
const loginFailures = new Map<string, { count: number; lockedUntil: number }>();

const MAX_UNIQUE_HASHES = 50000;

export function getStore(): PersistentStore {
  ensureDirectories();
  if (cachedStore) return cachedStore;
  if (fs.existsSync(STORE_FILE)) {
    try {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistentStore>;
      let needsMigrationSave = false;
      const analyticsSalt =
        typeof parsed.analyticsSalt === 'string' && parsed.analyticsSalt.length >= 32
          ? parsed.analyticsSalt
          : (() => {
              needsMigrationSave = true;
              return crypto.randomBytes(32).toString('hex');
            })();

      const rawApks = Array.isArray(parsed.apks) ? parsed.apks : [];
      const migratedApks: ApkRelease[] = rawApks.map((apk) => {
        const format =
          apk.packageFormat ?? getPackageFormatFromFilename(apk.apkFilename || '') ?? 'apk';
        const variant = apk.variant ?? detectVariantFromFilename(apk.apkFilename || '', format);
        const directInstallable =
          typeof apk.directInstallable === 'boolean'
            ? apk.directInstallable
            : PACKAGE_FORMAT_META[format].directInstallable;
        const uniqueDownloaderHashes = Array.isArray(apk.uniqueDownloaderHashes)
          ? apk.uniqueDownloaderHashes
          : [];
        return {
          ...apk,
          packageFormat: format,
          variant,
          directInstallable,
          mimeType: apk.mimeType || PACKAGE_FORMAT_META[format].mimeType,
          uniqueDownloaderHashes,
          uniqueDownloaders:
            typeof apk.uniqueDownloaders === 'number'
              ? apk.uniqueDownloaders
              : uniqueDownloaderHashes.length,
        };
      });

      const security: SecuritySettings = {
        ...DEFAULT_SECURITY_SETTINGS,
        ...(parsed.security ?? {}),
        uploadMaxFileSizeMb:
          typeof parsed.security?.uploadMaxFileSizeMb === 'number'
            ? parsed.security.uploadMaxFileSizeMb
            : DEFAULT_SECURITY_SETTINGS.uploadMaxFileSizeMb,
        uploadMaxBatchFiles:
          typeof parsed.security?.uploadMaxBatchFiles === 'number'
            ? parsed.security.uploadMaxBatchFiles
            : DEFAULT_SECURITY_SETTINGS.uploadMaxBatchFiles,
      };

      const uniqueDownloaderHashes = Array.isArray(parsed.uniqueDownloaderHashes)
        ? parsed.uniqueDownloaderHashes
        : [];
      const completedDownloadCount =
        typeof parsed.completedDownloadCount === 'number'
          ? parsed.completedDownloadCount
          : migratedApks.reduce((sum, r) => sum + (Number(r.downloadCount) || 0), 0);

      cachedStore = {
        ...createInitialStore(),
        ...parsed,
        schemaVersion: 2,
        analyticsSalt,
        uniqueDownloaderHashes,
        completedDownloadCount,
        apks: migratedApks,
        config: {
          ...structuredClone(DEFAULT_SITE_CONFIG),
          ...(parsed.config ?? {}),
          appearance: {
            ...DEFAULT_SITE_CONFIG.appearance,
            ...(parsed.config?.appearance ?? {}),
          },
          homepage: {
            ...DEFAULT_SITE_CONFIG.homepage,
            ...(parsed.config?.homepage ?? {}),
          },
          about: {
            ...DEFAULT_SITE_CONFIG.about,
            ...(parsed.config?.about ?? {}),
          },
          discord: {
            ...DEFAULT_SITE_CONFIG.discord,
            ...(parsed.config?.discord ?? {}),
          },
          animation: {
            ...DEFAULT_SITE_CONFIG.animation,
            ...(parsed.config?.animation ?? {}),
          },
          seo: {
            ...DEFAULT_SITE_CONFIG.seo,
            ...(parsed.config?.seo ?? {}),
          },
          downloadSettings: {
            ...DEFAULT_SITE_CONFIG.downloadSettings,
            ...(parsed.config?.downloadSettings ?? {}),
          },
          legal: {
            ...DEFAULT_SITE_CONFIG.legal,
            ...(parsed.config?.legal ?? {}),
          },
        },
        security,
        comparisonConfig: {
          ...DEFAULT_COMPARISON_CONFIG,
          ...(parsed.comparisonConfig ?? {}),
        },
      };
      if (needsMigrationSave) {
        saveStore();
      }
      return cachedStore;
    } catch (err) {
      console.error('Failed to read store.json, initializing fresh store:', err);
    }
  }
  cachedStore = createInitialStore();
  saveStore();
  return cachedStore;
}

export function saveStore(): void {
  ensureDirectories();
  if (!cachedStore) return;
  // Cap logs and hash sets to prevent unbounded file growth
  if (cachedStore.analyticsEvents.length > 10000) {
    cachedStore.analyticsEvents = cachedStore.analyticsEvents.slice(-10000);
  }
  if (cachedStore.auditLogs.length > 500) {
    cachedStore.auditLogs = cachedStore.auditLogs.slice(-500);
  }
  if (cachedStore.uniqueDownloaderHashes.length > MAX_UNIQUE_HASHES) {
    cachedStore.uniqueDownloaderHashes = cachedStore.uniqueDownloaderHashes.slice(-MAX_UNIQUE_HASHES);
  }
  for (const apk of cachedStore.apks) {
    if (apk.uniqueDownloaderHashes && apk.uniqueDownloaderHashes.length > MAX_UNIQUE_HASHES) {
      apk.uniqueDownloaderHashes = apk.uniqueDownloaderHashes.slice(-MAX_UNIQUE_HASHES);
    }
  }
  const tmpFile = `${STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(cachedStore, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
}

export function addAuditLog(
  action: string,
  actor: string,
  detail: string,
  status: 'ok' | 'warning' | 'blocked' = 'ok'
): void {
  const store = getStore();
  store.auditLogs.push({
    id: crypto.randomUUID(),
    action,
    actor,
    detail,
    status,
    timestamp: new Date().toISOString(),
  });
  saveStore();
}

// ---------- Password Hashing & Timing-Safe Verification ----------

export function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function safeEqualHex(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export function safeEqualText(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function isEnvOwnerConfigured(): boolean {
  return Boolean(process.env.OWNER_PASSWORD && process.env.OWNER_PASSWORD.trim().length > 0);
}

export function verifyOwnerCredentials(email: string, password: string): boolean {
  const normalizedEmail = email.trim().toLowerCase();
  const envPass = process.env.OWNER_PASSWORD?.trim();
  const envEmail = (process.env.OWNER_EMAIL?.trim() || '').toLowerCase();

  // Configured environment passcode always overrides any claimed fallback hash
  if (envPass) {
    const emailMatches = envEmail ? safeEqualText(normalizedEmail, envEmail) : normalizedEmail.length > 0;
    return emailMatches && safeEqualText(password, envPass);
  }

  const store = getStore();
  if (!store.ownerAuth) return false;
  const emailMatches = safeEqualText(normalizedEmail, store.ownerAuth.email.trim().toLowerCase());
  const { hash } = hashPassword(password, store.ownerAuth.passwordSalt);
  return emailMatches && safeEqualHex(hash, store.ownerAuth.passwordHash);
}

export function isSetupRequired(): boolean {
  if (isEnvOwnerConfigured()) return false;
  const store = getStore();
  return store.ownerAuth === null;
}

// ---------- Sessions (Bearer Token Held in Client Memory) ----------

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function createSession(email: string): { token: string; expiresAt: string } {
  const store = getStore();
  const ttlMs = Math.max(1, store.security.sessionTtlHours) * 60 * 60 * 1000;
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  const expiresAt = now + ttlMs;
  activeSessions.set(tokenHash, {
    tokenHash,
    email,
    role: 'owner',
    createdAt: now,
    expiresAt,
  });
  return { token: rawToken, expiresAt: new Date(expiresAt).toISOString() };
}

export function verifySessionToken(rawToken: string | undefined): ActiveSession | null {
  if (!rawToken || rawToken.length < 20) return null;
  const tokenHash = hashToken(rawToken);
  const session = activeSessions.get(tokenHash);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(tokenHash);
    return null;
  }
  return session;
}

export function revokeSessionToken(rawToken: string | undefined): void {
  if (!rawToken) return;
  activeSessions.delete(hashToken(rawToken));
}

export function revokeAllSessions(keepToken?: string): number {
  const keepHash = keepToken ? hashToken(keepToken) : null;
  let removed = 0;
  for (const key of activeSessions.keys()) {
    if (keepHash && key === keepHash) continue;
    activeSessions.delete(key);
    removed += 1;
  }
  return removed;
}

export function countActiveSessions(): number {
  const now = Date.now();
  for (const [k, s] of activeSessions.entries()) {
    if (now > s.expiresAt) activeSessions.delete(k);
  }
  return activeSessions.size;
}

// ---------- Rate Limiting & Login Lockout ----------

export function checkRateLimit(bucketKey: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  const arr = (rateBuckets.get(bucketKey) ?? []).filter((ts) => ts > cutoff);
  if (arr.length >= limit) {
    rateBuckets.set(bucketKey, arr);
    return false;
  }
  arr.push(now);
  rateBuckets.set(bucketKey, arr);
  return true;
}

export function checkLoginLockout(clientKey: string): { locked: boolean; retryAfterSec: number } {
  const entry = loginFailures.get(clientKey);
  if (!entry) return { locked: false, retryAfterSec: 0 };
  if (entry.lockedUntil > Date.now()) {
    return { locked: true, retryAfterSec: Math.ceil((entry.lockedUntil - Date.now()) / 1000) };
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= Date.now()) {
    loginFailures.delete(clientKey);
  }
  return { locked: false, retryAfterSec: 0 };
}

export function recordLoginFailure(clientKey: string): { lockedNow: boolean; remainingAttempts: number } {
  const store = getStore();
  const maxAttempts = store.security.maxLoginAttempts;
  const lockoutMs = store.security.lockoutMinutes * 60 * 1000;
  const current = loginFailures.get(clientKey) ?? { count: 0, lockedUntil: 0 };
  current.count += 1;
  if (current.count >= maxAttempts) {
    current.lockedUntil = Date.now() + lockoutMs;
    loginFailures.set(clientKey, current);
    return { lockedNow: true, remainingAttempts: 0 };
  }
  loginFailures.set(clientKey, current);
  return { lockedNow: false, remainingAttempts: Math.max(0, maxAttempts - current.count) };
}

export function clearLoginFailures(clientKey: string): void {
  loginFailures.delete(clientKey);
}

// ---------- File & URL Security Validation ----------

export function validateExternalUrlForSSRF(rawUrl: string): { ok: boolean; error?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, error: 'Invalid URL format.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed.' };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname === '::1' ||
    hostname === '[::1]' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    return { ok: false, error: 'Private or loopback hostnames are not permitted.' };
  }
  if (net.isIPv4(hostname)) {
    const parts = hostname.split('.').map(Number);
    if (
      parts[0] === 10 ||
      parts[0] === 127 ||
      (parts[0] === 169 && parts[1] === 254) ||
      (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
      (parts[0] === 192 && parts[1] === 168)
    ) {
      return { ok: false, error: 'Private network IP addresses are not permitted.' };
    }
  }
  return { ok: true };
}

export function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

export function getPackageFormatFromFilename(name: string): AndroidPackageFormat | null {
  const lower = path.basename(name || '').toLowerCase();
  if (lower.endsWith('.apk')) return 'apk';
  if (lower.endsWith('.xapk')) return 'xapk';
  if (lower.endsWith('.apks')) return 'apks';
  if (lower.endsWith('.apkm')) return 'apkm';
  if (lower.endsWith('.aab')) return 'aab';
  return null;
}

export function getPackageMimeType(format: AndroidPackageFormat): string {
  return PACKAGE_FORMAT_META[format]?.mimeType || 'application/octet-stream';
}

export function detectVariantFromFilename(name: string, format: AndroidPackageFormat): ApkVariant {
  if (format === 'aab') return 'bundle';
  const lower = (name || '').toLowerCase();
  if (lower.includes('arm64-v8a') || lower.includes('arm64')) return 'arm64-v8a';
  if (lower.includes('armeabi-v7a') || lower.includes('armv7') || lower.includes('arm32')) return 'armeabi-v7a';
  if (lower.includes('x86_64') || lower.includes('amd64')) return 'x86_64';
  if (/(^|[^a-z0-9])x86([^a-z0-9]|$)/.test(lower)) return 'x86';
  if (format === 'xapk' || format === 'apks' || format === 'apkm' || lower.includes('split')) return 'split';
  return 'universal';
}

export function sanitizePackageFilename(name: string, format?: AndroidPackageFormat): string {
  const base = path.basename(name || '').replace(/[^a-zA-Z0-9._-]/g, '_');
  const trimmed = base.replace(/^\.+/, '');
  const detected = getPackageFormatFromFilename(trimmed);
  const targetFormat = detected ?? format ?? 'apk';
  const targetExt = PACKAGE_FORMAT_META[targetFormat].ext;
  if (!trimmed) return `FLICK_CHAT${targetExt}`;
  if (detected) {
    // Normalize extension casing while preserving exact filename stem
    const stem = trimmed.slice(0, trimmed.length - detected.length - 1).slice(0, 140) || 'FLICK_CHAT';
    return `${stem}${targetExt}`;
  }
  return `${trimmed.slice(0, 140)}${targetExt}`;
}

export function sanitizeDownloadFilename(name: string, format?: AndroidPackageFormat): string {
  return sanitizePackageFilename(name, format);
}

export interface PackageValidationResult {
  valid: boolean;
  error?: string;
  format: AndroidPackageFormat | null;
  directInstallable: boolean;
  entriesCount: number;
  hasManifest: boolean;
  hasDex: boolean;
  hasResources: boolean;
  detectedVariant: ApkVariant;
}

const MAX_ARCHIVE_ENTRIES = 50000;

export function validateAndroidPackage(filePath: string, originalName: string): PackageValidationResult {
  const format = getPackageFormatFromFilename(originalName);
  if (!format) {
    return {
      valid: false,
      error: 'Unsupported file extension. Allowed formats: .apk, .xapk, .apks, .apkm, .aab.',
      format: null,
      directInstallable: false,
      entriesCount: 0,
      hasManifest: false,
      hasDex: false,
      hasResources: false,
      detectedVariant: 'other',
    };
  }

  const baseVariant = detectVariantFromFilename(originalName, format);
  let fd: number | null = null;
  try {
    const stat = fs.statSync(filePath);
    if (stat.size < 22) {
      return {
        valid: false,
        error: `File is too small to be a valid .${format} Android package archive.`,
        format,
        directInstallable: false,
        entriesCount: 0,
        hasManifest: false,
        hasDex: false,
        hasResources: false,
        detectedVariant: baseVariant,
      };
    }

    // Verify ZIP magic bytes (PK\x03\x04 or PK\x05\x06)
    const header = Buffer.alloc(4);
    fd = fs.openSync(filePath, 'r');
    fs.readSync(fd, header, 0, 4, 0);
    fs.closeSync(fd);
    fd = null;

    const isZipMagic =
      header[0] === 0x50 &&
      header[1] === 0x4b &&
      ((header[2] === 0x03 && header[3] === 0x04) || (header[2] === 0x05 && header[3] === 0x06));

    if (!isZipMagic) {
      return {
        valid: false,
        error: `Invalid .${format} file contents. Expected a valid ZIP-based Android package archive (missing PK header).`,
        format,
        directInstallable: false,
        entriesCount: 0,
        hasManifest: false,
        hasDex: false,
        hasResources: false,
        detectedVariant: baseVariant,
      };
    }

    const zip = new AdmZip(filePath);
    const entries = zip.getEntries();
    if (entries.length === 0) {
      return {
        valid: false,
        error: `Uploaded .${format} archive is empty and contains no package entries.`,
        format,
        directInstallable: false,
        entriesCount: 0,
        hasManifest: false,
        hasDex: false,
        hasResources: false,
        detectedVariant: baseVariant,
      };
    }

    if (entries.length > MAX_ARCHIVE_ENTRIES) {
      return {
        valid: false,
        error: `Archive rejected: contains too many entries (${entries.length}).`,
        format,
        directInstallable: false,
        entriesCount: entries.length,
        hasManifest: false,
        hasDex: false,
        hasResources: false,
        detectedVariant: baseVariant,
      };
    }

    // Check archive entry names (both parsed and raw header) for traversal attempts
    for (const entry of entries) {
      const candidates = [
        entry.entryName,
        entry.rawEntryName ? entry.rawEntryName.toString('utf8') : '',
      ];
      for (const rawName of candidates) {
        const normalized = rawName.replace(/\\/g, '/');
        if (
          normalized.startsWith('/') ||
          /^[a-zA-Z]:/.test(normalized) ||
          normalized.split('/').includes('..')
        ) {
          return {
            valid: false,
            error: 'Archive rejected: contains unsafe file paths.',
            format,
            directInstallable: false,
            entriesCount: entries.length,
            hasManifest: false,
            hasDex: false,
            hasResources: false,
            detectedVariant: baseVariant,
          };
        }
      }
    }

    const names = new Set(entries.map((entry) => entry.entryName.replace(/\\/g, '/')));
    const lowerNames = Array.from(names).map((n) => n.toLowerCase());
    const hasApkInside = lowerNames.some((n) => n.endsWith('.apk'));
    const hasRootManifest = names.has('AndroidManifest.xml');
    const hasDex = entries.some((entry) => /^classes\d*\.dex$/i.test(entry.entryName));
    const hasResources = names.has('resources.arsc');

    // Format-specific structural validation
    let validStructure = false;
    let structureError = '';
    let hasManifest = hasRootManifest;

    if (format === 'apk') {
      validStructure = hasRootManifest;
      structureError =
        'APK rejected: missing AndroidManifest.xml. A filename ending in .apk alone is not sufficient.';
    } else if (format === 'aab') {
      const hasBundleConfig = names.has('BundleConfig.pb');
      const hasBaseManifest = names.has('base/manifest/AndroidManifest.xml');
      hasManifest = hasBundleConfig || hasBaseManifest;
      validStructure = hasBundleConfig || hasBaseManifest;
      structureError =
        'AAB rejected: missing BundleConfig.pb or base/manifest/AndroidManifest.xml required in an Android App Bundle.';
    } else if (format === 'xapk') {
      const hasXapkManifest = lowerNames.some((n) => n === 'manifest.json' || n.endsWith('/manifest.json'));
      hasManifest = hasXapkManifest || hasApkInside;
      validStructure = hasXapkManifest || hasApkInside;
      structureError =
        'XAPK rejected: missing manifest.json and no embedded .apk files found in the archive.';
    } else if (format === 'apks') {
      const hasToc = lowerNames.includes('toc.pb');
      hasManifest = hasApkInside || hasToc;
      validStructure = hasApkInside || hasToc;
      structureError =
        'APKS rejected: archive does not contain any split .apk files or toc.pb metadata.';
    } else if (format === 'apkm') {
      const hasInfoJson = lowerNames.some((n) => n === 'info.json' || n.endsWith('/info.json'));
      hasManifest = hasInfoJson || hasApkInside;
      validStructure = hasInfoJson || hasApkInside;
      structureError =
        'APKM rejected: missing info.json and no embedded .apk files found in the archive.';
    }

    if (!validStructure) {
      return {
        valid: false,
        error: structureError,
        format,
        directInstallable: false,
        entriesCount: entries.length,
        hasManifest,
        hasDex,
        hasResources,
        detectedVariant: baseVariant,
      };
    }

    return {
      valid: true,
      format,
      directInstallable: PACKAGE_FORMAT_META[format].directInstallable,
      entriesCount: entries.length,
      hasManifest,
      hasDex,
      hasResources,
      detectedVariant: baseVariant,
    };
  } catch {
    return {
      valid: false,
      error: `Unable to parse uploaded file as a valid .${format} archive (file may be corrupted or truncated).`,
      format,
      directInstallable: false,
      entriesCount: 0,
      hasManifest: false,
      hasDex: false,
      hasResources: false,
      detectedVariant: baseVariant,
    };
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore close error
      }
    }
  }
}

export function validateApkFile(filePath: string) {
  return validateAndroidPackage(filePath, 'package.apk');
}

export function detectImageFormatByMagic(filePath: string): {
  valid: boolean;
  ext: string;
  mimeType: string;
} {
  let fd: number | null = null;
  try {
    const header = Buffer.alloc(12);
    fd = fs.openSync(filePath, 'r');
    const bytesRead = fs.readSync(fd, header, 0, 12, 0);
    if (bytesRead < 8) return { valid: false, ext: '', mimeType: '' };

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47 &&
      header[4] === 0x0d &&
      header[5] === 0x0a &&
      header[6] === 0x1a &&
      header[7] === 0x0a
    ) {
      return { valid: true, ext: '.png', mimeType: 'image/png' };
    }

    // JPEG: FF D8 FF
    if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
      return { valid: true, ext: '.jpg', mimeType: 'image/jpeg' };
    }

    // WebP: RIFF....WEBP
    if (
      bytesRead >= 12 &&
      header.toString('ascii', 0, 4) === 'RIFF' &&
      header.toString('ascii', 8, 12) === 'WEBP'
    ) {
      return { valid: true, ext: '.webp', mimeType: 'image/webp' };
    }

    return { valid: false, ext: '', mimeType: '' };
  } catch {
    return { valid: false, ext: '', mimeType: '' };
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
  }
}

export function detectPlatform(userAgent: string): 'Android' | 'iOS' | 'Desktop' | 'Other' {
  const ua = (userAgent || '').toLowerCase();
  if (ua.includes('android')) return 'Android';
  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')) return 'iOS';
  if (ua.includes('windows') || ua.includes('macintosh') || ua.includes('linux')) return 'Desktop';
  return 'Other';
}

// Privacy-safe one-way HMAC digest for deduplicating repeat downloaders without storing raw IP/UA
export function computeDownloaderHash(ip: string, userAgent: string): string {
  const store = getStore();
  const salt = process.env.ANALYTICS_SALT?.trim() || store.analyticsSalt;
  return crypto
    .createHmac('sha256', salt)
    .update(`${ip || 'unknown'}|${(userAgent || '').slice(0, 240)}`)
    .digest('hex');
}

export function recordCompletedDownload(release: ApkRelease, ip: string, userAgent: string): void {
  const store = getStore();
  const digest = computeDownloaderHash(ip, userAgent);

  store.completedDownloadCount = (store.completedDownloadCount || 0) + 1;
  release.downloadCount = (release.downloadCount || 0) + 1;

  if (!store.uniqueDownloaderHashes.includes(digest)) {
    store.uniqueDownloaderHashes.push(digest);
  }
  if (!Array.isArray(release.uniqueDownloaderHashes)) {
    release.uniqueDownloaderHashes = [];
  }
  if (!release.uniqueDownloaderHashes.includes(digest)) {
    release.uniqueDownloaderHashes.push(digest);
  }
  release.uniqueDownloaders = release.uniqueDownloaderHashes.length;

  store.analyticsEvents.push({
    id: crypto.randomUUID(),
    type: 'download_start',
    page: 'download',
    platform: detectPlatform(userAgent),
    releaseVersion: release.version,
    timestamp: new Date().toISOString(),
  });
  saveStore();
}

export function computeApkStorageUsage(): number {
  ensureDirectories();
  let total = 0;
  try {
    for (const file of fs.readdirSync(APK_STORAGE_DIR)) {
      const full = resolveSafeChildPath(APK_STORAGE_DIR, file);
      const stat = fs.statSync(full);
      if (stat.isFile()) total += stat.size;
    }
  } catch {
    return 0;
  }
  return total;
}
