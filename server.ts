import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { z } from 'zod';
import {
  PACKAGE_FORMAT_META,
  SUPPORTED_PACKAGE_FORMATS,
  apkExternalCreateSchema,
  apkMetadataUpdateSchema,
  comparisonConfigSchema,
  comparisonEntrySchema,
  featureItemSchema,
  packageVariantSchema,
  securitySettingsSchema,
  siteConfigUpdateSchema,
  trackEventSchema,
  updateEntrySchema,
  uploadLimitsSchema,
  type AdminOverviewPayload,
  type AnalyticsSummaryPayload,
  type AndroidPackageFormat,
  type ApkRelease,
  type ApkVariant,
  type BackupPayload,
  type PublicApkInfo,
  type PublicSiteStats,
} from './shared/types.ts';
import {
  DEFAULT_LOGO_URL,
  DEFAULT_SITE_CONFIG,
} from './server/defaults.ts';
import {
  APK_STORAGE_DIR,
  LOGO_STORAGE_DIR,
  addAuditLog,
  checkLoginLockout,
  checkRateLimit,
  clearLoginFailures,
  computeApkStorageUsage,
  computeFileSha256,
  countActiveSessions,
  createSession,
  detectImageFormatByMagic,
  detectPlatform,
  detectVariantFromFilename,
  ensureDirectories,
  getPackageFormatFromFilename,
  getPackageMimeType,
  getStore,
  hashPassword,
  isEnvOwnerConfigured,
  isSetupRequired,
  recordCompletedDownload,
  recordLoginFailure,
  resolveSafeChildPath,
  revokeAllSessions,
  revokeSessionToken,
  sanitizePackageFilename,
  saveStore,
  validateAndroidPackage,
  validateExternalUrlForSSRF,
  verifyOwnerCredentials,
  verifySessionToken,
} from './server/store.ts';

ensureDirectories();

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Dynamic safe multipart upload middleware honoring owner-configured file size and batch limits
function createPackageUpload(mode: 'single' | 'batch', fieldName: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const store = getStore();
    const maxFileSizeBytes = Math.max(10, Math.min(1024, store.security.uploadMaxFileSizeMb || 250)) * 1024 * 1024;
    const maxBatchFiles = Math.max(1, Math.min(20, store.security.uploadMaxBatchFiles || 8));
    const uploader = multer({
      storage: multer.diskStorage({
        destination: (_r, _file, cb) => cb(null, APK_STORAGE_DIR),
        filename: (_r, _file, cb) => cb(null, `tmp-${crypto.randomUUID()}.upload`),
      }),
      limits: {
        fileSize: maxFileSizeBytes,
        files: mode === 'batch' ? maxBatchFiles : 1,
      },
    });
    const handler = mode === 'batch' ? uploader.array(fieldName, maxBatchFiles) : uploader.single(fieldName);
    handler(req, res, (err: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(413).json({
              error: `Uploaded file exceeds the configured ${store.security.uploadMaxFileSizeMb} MB maximum file size limit.`,
            });
            return;
          }
          if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
            res.status(400).json({
              error: `Batch upload exceeds the configured limit of ${maxBatchFiles} file(s) per batch.`,
            });
            return;
          }
          res.status(400).json({ error: `Upload error: ${err.message}` });
          return;
        }
        next(err);
        return;
      }
      next();
    });
  };
}

const logoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, LOGO_STORAGE_DIR),
    filename: (_req, _file, cb) => cb(null, `tmp-${crypto.randomUUID()}.upload`),
  }),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max logo image
    files: 1,
  },
});

function removeFileQuietly(filePath: string | undefined): void {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // ignore cleanup error
  }
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function extractBearerToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return undefined;
  return authHeader.slice(7).trim();
}

function getEffectiveFormat(release: ApkRelease): AndroidPackageFormat {
  return release.packageFormat ?? getPackageFormatFromFilename(release.apkFilename) ?? 'apk';
}

function toPublicApk(release: ApkRelease): PublicApkInfo {
  const packageFormat = getEffectiveFormat(release);
  return {
    id: release.id,
    version: release.version,
    apkFilename: release.apkFilename,
    packageFormat,
    variant: release.variant ?? detectVariantFromFilename(release.apkFilename, packageFormat),
    directInstallable:
      typeof release.directInstallable === 'boolean'
        ? release.directInstallable
        : PACKAGE_FORMAT_META[packageFormat].directInstallable,
    sourceType: release.sourceType,
    downloadUrl:
      release.sourceType === 'external' && release.externalUrl
        ? release.externalUrl
        : `/api/public/download/release/${release.id}`,
    fileSizeBytes: release.fileSizeBytes,
    sha256: release.sha256,
    releaseDate: release.releaseDate,
    releaseNotes: release.releaseNotes,
    androidPackageVerified: release.androidPackageVerified,
    minAndroidVersion: release.minAndroidVersion,
    available: release.available,
    downloadCount: release.downloadCount,
  };
}

function stripStoredFilename(release: ApkRelease): Omit<ApkRelease, 'storedFilename' | 'uniqueDownloaderHashes'> {
  const { storedFilename: _ignored, uniqueDownloaderHashes, ...safe } = release;
  const packageFormat = getEffectiveFormat(release);
  return {
    ...safe,
    packageFormat,
    variant: release.variant ?? detectVariantFromFilename(release.apkFilename, packageFormat),
    directInstallable:
      typeof release.directInstallable === 'boolean'
        ? release.directInstallable
        : PACKAGE_FORMAT_META[packageFormat].directInstallable,
    uniqueDownloaders: Array.isArray(uniqueDownloaderHashes)
      ? uniqueDownloaderHashes.length
      : release.uniqueDownloaders ?? 0,
  };
}

function isReleaseDownloadable(release: ApkRelease): boolean {
  if (!release.available) return false;
  if (release.sourceType === 'external') {
    return Boolean(release.externalUrl && validateExternalUrlForSSRF(release.externalUrl).ok);
  }
  if (!release.storedFilename) return false;
  try {
    const filePath = resolveSafeChildPath(APK_STORAGE_DIR, release.storedFilename);
    return fs.existsSync(filePath);
  } catch {
    return false;
  }
}

function streamApkRelease(
  req: Request,
  res: Response,
  release: ApkRelease,
  countDownload: boolean,
  ownerAccess = false
): void {
  const store = getStore();
  if (!ownerAccess) {
    if (store.security.maintenanceMode) {
      res.status(503).json({ error: store.security.maintenanceMessage });
      return;
    }
    if (!store.config.downloadSettings.downloadsEnabled) {
      res.status(403).json({ error: 'Downloads are currently paused by the site owner.' });
      return;
    }
    if (!release.available) {
      res.status(404).json({ error: 'This package release is currently marked unavailable.' });
      return;
    }
  }

  const packageFormat = getEffectiveFormat(release);
  const safeFilename = sanitizePackageFilename(release.apkFilename, packageFormat);
  const mimeType = getPackageMimeType(packageFormat);
  const directInstallable =
    typeof release.directInstallable === 'boolean'
      ? release.directInstallable
      : PACKAGE_FORMAT_META[packageFormat].directInstallable;

  if (release.sourceType === 'external') {
    if (!release.externalUrl) {
      res.status(404).json({ error: 'External download URL is not configured for this release.' });
      return;
    }
    const urlCheck = validateExternalUrlForSSRF(release.externalUrl);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error || 'Configured external URL is invalid.' });
      return;
    }
    res.setHeader('X-Release-Source', 'external');
    res.setHeader('X-Release-Filename', safeFilename);
    res.setHeader('X-Package-Format', packageFormat);
    res.setHeader('X-Direct-Installable', String(directInstallable));
    if (req.method === 'HEAD') {
      res.status(200).end();
      return;
    }
    // External redirects cannot verify completed downloads on third-party servers,
    // so we do not inflate completed downloader counts on redirects.
    res.redirect(302, release.externalUrl);
    return;
  }

  if (!release.storedFilename) {
    res.status(404).json({ error: 'Package binary file has not been uploaded yet.' });
    return;
  }

  let filePath: string;
  try {
    filePath = resolveSafeChildPath(APK_STORAGE_DIR, release.storedFilename);
  } catch {
    res.status(403).json({ error: 'Invalid file reference.' });
    return;
  }

  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Package file is missing from storage. Please re-upload in the Owner Panel.' });
    return;
  }

  const stat = fs.statSync(filePath);
  const totalSize = stat.size;

  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Package-Format', packageFormat);
  res.setHeader('X-Direct-Installable', String(directInstallable));
  res.setHeader('Cache-Control', 'no-store');
  if (release.sha256) {
    res.setHeader('ETag', `"${release.sha256}"`);
    res.setHeader('X-Checksum-SHA256', release.sha256);
  }

  if (req.method === 'HEAD') {
    res.setHeader('Content-Length', String(totalSize));
    res.status(200).end();
    return;
  }

  const rangeHeader = req.headers.range;
  if (rangeHeader && rangeHeader.startsWith('bytes=')) {
    const [startRaw, endRaw] = rangeHeader.replace('bytes=', '').split('-');
    const start = Number.parseInt(startRaw, 10);
    const end = endRaw ? Number.parseInt(endRaw, 10) : totalSize - 1;
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start < 0 || end >= totalSize) {
      res.setHeader('Content-Range', `bytes */${totalSize}`);
      res.status(416).end();
      return;
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
    res.setHeader('Content-Length', String(end - start + 1));
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  const clientIp = getClientIp(req);
  const userAgent = String(req.headers['user-agent'] || '');
  let streamFailed = false;
  let clientAborted = false;

  res.on('close', () => {
    if (!res.writableEnded) {
      clientAborted = true;
    }
  });

  // Only count actual completed full downloads (never clicks, HEAD, partial ranges, errors, or aborted streams)
  if (countDownload && !ownerAccess) {
    res.on('finish', () => {
      if (!streamFailed && !clientAborted && res.statusCode === 200 && res.writableEnded) {
        try {
          recordCompletedDownload(release, clientIp, userAgent);
        } catch (err) {
          console.error('Failed to record completed download:', err);
        }
      }
    });
  }

  res.setHeader('Content-Length', String(totalSize));
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    streamFailed = true;
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed while streaming package file.' });
    } else {
      res.end();
    }
  });
  stream.pipe(res);
}

function buildDailySeries(daysCount = 14) {
  const store = getStore();
  const buckets = new Map<string, { date: string; views: number; modalOpens: number; downloads: number }>();
  const now = new Date();
  for (let i = daysCount - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, { date: key, views: 0, modalOpens: 0, downloads: 0 });
  }
  for (const event of store.analyticsEvents) {
    const key = event.timestamp.slice(0, 10);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    if (event.type === 'page_view') bucket.views += 1;
    if (event.type === 'download_modal') bucket.modalOpens += 1;
    if (event.type === 'download_start') bucket.downloads += 1;
  }
  return Array.from(buckets.values());
}

function requireOwner(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Please sign in to the Owner Panel.' });
    return;
  }
  if (session.role !== 'owner') {
    res.status(403).json({ error: 'Forbidden: Owner role required.' });
    return;
  }
  (req as Request & { ownerEmail?: string; sessionToken?: string }).ownerEmail = session.email;
  (req as Request & { ownerEmail?: string; sessionToken?: string }).sessionToken = token;
  next();
}

function getOwnerEmail(req: Request): string {
  return (req as Request & { ownerEmail?: string }).ownerEmail || 'owner';
}

function getSessionTokenFromReq(req: Request): string | undefined {
  return (req as Request & { sessionToken?: string }).sessionToken;
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '4mb' }));

// Global rate limit for public API routes
app.use('/api/public', (req, res, next) => {
  const store = getStore();
  const ip = getClientIp(req);
  const isDownload = req.path.startsWith('/download/');
  const limit = isDownload ? store.security.downloadRateLimitPerMin : store.security.publicApiRateLimitPerMin;
  const bucketKey = `${isDownload ? 'dl' : 'pub'}:${ip}`;
  if (!checkRateLimit(bucketKey, limit, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
    return;
  }
  next();
});

// ======================== PUBLIC ROUTES ========================

app.get('/api/public/site', (_req, res) => {
  const store = getStore();
  const activeRelease = store.apks.find((r) => r.isActive) ?? null;
  const activeApk = activeRelease
    ? {
        ...toPublicApk(activeRelease),
        available:
          store.config.downloadSettings.downloadsEnabled &&
          !store.security.maintenanceMode &&
          isReleaseDownloadable(activeRelease),
      }
    : null;

  const releaseHistory = [...store.apks]
    .sort((a, b) => new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime())
    .map((r) => ({ ...toPublicApk(r), available: isReleaseDownloadable(r) }));

  const updates = [...store.updates]
    .filter((u) => u.published)
    .sort((a, b) => {
      if (a.isLatest !== b.isLatest) return a.isLatest ? -1 : 1;
      return new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime();
    });

  const features = [...store.features]
    .filter((f) => f.published)
    .sort((a, b) => a.order - b.order);

  const comparisonEntries = [...store.comparisonEntries]
    .filter((c) => c.published)
    .sort((a, b) => a.order - b.order);

  // Derive real latest release date from active/newest published package, or fall back to latest published update entry
  const downloadableNewest = [...store.apks]
    .filter((r) => isReleaseDownloadable(r))
    .sort((a, b) => new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime())[0] ?? null;
  const activeForDate = activeRelease && isReleaseDownloadable(activeRelease) ? activeRelease : downloadableNewest;
  const latestPublishedUpdate = updates[0] ?? null;

  const stats: PublicSiteStats = {
    totalDownloaders: store.uniqueDownloaderHashes.length,
    totalCompletedDownloads: store.completedDownloadCount,
    uniqueTrackingReliable: true,
    latestReleaseDate: activeForDate?.releaseDate ?? latestPublishedUpdate?.releaseDate ?? null,
    latestReleaseVersion: activeForDate?.version ?? latestPublishedUpdate?.version ?? null,
    latestReleaseSource: activeForDate ? 'package' : latestPublishedUpdate ? 'update' : null,
  };

  res.json({
    config: store.config,
    activeApk,
    releaseHistory,
    updates,
    features,
    comparisonConfig: store.comparisonConfig,
    comparisonEntries,
    maintenanceMode: store.security.maintenanceMode,
    maintenanceMessage: store.security.maintenanceMessage,
    stats,
  });
});

app.post('/api/public/track', (req, res) => {
  const parsed = trackEventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid tracking payload.' });
    return;
  }
  const store = getStore();
  store.analyticsEvents.push({
    id: crypto.randomUUID(),
    type: parsed.data.type,
    page: parsed.data.page,
    platform: detectPlatform(req.headers['user-agent'] || ''),
    timestamp: new Date().toISOString(),
  });
  saveStore();
  res.json({ ok: true });
});

app.get('/api/public/logo/:filename', (req, res) => {
  try {
    const filePath = resolveSafeChildPath(LOGO_STORAGE_DIR, req.params.filename);
    if (!fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }
    const check = detectImageFormatByMagic(filePath);
    if (!check.valid) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', check.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    fs.createReadStream(filePath).pipe(res);
  } catch {
    res.status(400).end();
  }
});

app.all('/api/public/download/latest', (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }
  const store = getStore();
  const activeRelease = store.apks.find((r) => r.isActive);
  if (!activeRelease) {
    res.status(404).json({ error: store.config.downloadSettings.unavailableMessage });
    return;
  }
  streamApkRelease(req, res, activeRelease, req.method === 'GET');
});

app.all('/api/public/download/release/:id', (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }
  const store = getStore();
  const release = store.apks.find((r) => r.id === req.params.id);
  if (!release) {
    res.status(404).json({ error: 'Requested APK release was not found.' });
    return;
  }
  streamApkRelease(req, res, release, req.method === 'GET');
});

// ======================== AUTH ROUTES ========================

app.get('/api/auth/status', (req, res) => {
  const token = extractBearerToken(req);
  const session = verifySessionToken(token);
  res.json({
    setupRequired: isSetupRequired(),
    authenticated: Boolean(session),
    ownerEmail: session?.email,
    sessionExpiresAt: session ? new Date(session.expiresAt).toISOString() : undefined,
    envManaged: isEnvOwnerConfigured(),
  });
});

const setupSchema = z.object({
  email: z.string().trim().email('Please enter a valid owner email address.').max(140),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

app.post('/api/auth/setup', (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`setup:${ip}`, 10, 60_000)) {
    res.status(429).json({ error: 'Too many setup attempts. Try again shortly.' });
    return;
  }
  if (!isSetupRequired()) {
    res.status(409).json({ error: 'Owner account is already configured. Please sign in.' });
    return;
  }
  const parsed = setupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid setup input.' });
    return;
  }
  const store = getStore();
  const { salt, hash } = hashPassword(parsed.data.password);
  store.ownerAuth = {
    email: parsed.data.email.toLowerCase(),
    passwordSalt: salt,
    passwordHash: hash,
    claimedAt: new Date().toISOString(),
  };
  saveStore();
  const { token, expiresAt } = createSession(store.ownerAuth.email);
  addAuditLog('owner_setup', store.ownerAuth.email, 'Initial owner account claimed securely.', 'ok');
  res.status(201).json({
    token,
    ownerEmail: store.ownerAuth.email,
    sessionExpiresAt: expiresAt,
  });
});

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required.').max(140),
  password: z.string().min(1, 'Password is required.').max(128),
});

app.post('/api/auth/login', (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`login:${ip}`, 20, 60_000)) {
    res.status(429).json({ error: 'Too many sign-in requests. Please wait a minute.' });
    return;
  }
  const lockout = checkLoginLockout(ip);
  if (lockout.locked) {
    res.status(429).json({
      error: `Account sign-in temporarily locked after repeated failures. Retry in ${lockout.retryAfterSec}s.`,
    });
    return;
  }
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    return;
  }

  if (isSetupRequired()) {
    res.status(409).json({ error: 'Owner account has not been initialized yet. Complete first-run setup first.' });
    return;
  }

  const ok = verifyOwnerCredentials(parsed.data.email, parsed.data.password);
  if (!ok) {
    const failure = recordLoginFailure(ip);
    addAuditLog(
      'login_failed',
      parsed.data.email,
      failure.lockedNow
        ? `Sign-in locked out after reaching max attempts from ${ip}.`
        : `Invalid password or email (${failure.remainingAttempts} attempts remaining).`,
      failure.lockedNow ? 'blocked' : 'warning'
    );
    res.status(401).json({
      error: failure.lockedNow
        ? 'Too many failed attempts. Sign-in is temporarily locked.'
        : `Invalid email or password. ${failure.remainingAttempts} attempt(s) remaining.`,
    });
    return;
  }

  clearLoginFailures(ip);
  const email = parsed.data.email.trim().toLowerCase();
  const { token, expiresAt } = createSession(email);
  addAuditLog('login_success', email, 'Signed in to Owner Panel.', 'ok');
  res.json({ token, ownerEmail: email, sessionExpiresAt: expiresAt });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractBearerToken(req);
  const session = verifySessionToken(token);
  revokeSessionToken(token);
  if (session) {
    addAuditLog('logout', session.email, 'Signed out of Owner Panel.', 'ok');
  }
  res.json({ ok: true });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

app.post('/api/auth/change-password', requireOwner, (req, res) => {
  if (isEnvOwnerConfigured()) {
    res.status(400).json({
      error: 'Owner password is managed by the OWNER_PASSWORD environment secret. Update it in your environment settings.',
    });
    return;
  }
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password payload.' });
    return;
  }
  const ownerEmail = getOwnerEmail(req);
  if (!verifyOwnerCredentials(ownerEmail, parsed.data.currentPassword)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  const store = getStore();
  const { salt, hash } = hashPassword(parsed.data.newPassword);
  store.ownerAuth = {
    email: ownerEmail,
    passwordSalt: salt,
    passwordHash: hash,
    claimedAt: store.ownerAuth?.claimedAt || new Date().toISOString(),
  };
  saveStore();
  const revoked = revokeAllSessions(getSessionTokenFromReq(req));
  addAuditLog('password_changed', ownerEmail, `Password updated and ${revoked} other session(s) revoked.`, 'ok');
  res.json({ ok: true, revokedSessions: revoked });
});

// ======================== PROTECTED ADMIN ROUTES ========================

app.get('/api/admin/overview', requireOwner, (_req, res) => {
  const store = getStore();
  const activeRelease = store.apks.find((r) => r.isActive) ?? null;
  const totalPageViews = store.analyticsEvents.filter((e) => e.type === 'page_view').length;
  const totalModalOpens = store.analyticsEvents.filter((e) => e.type === 'download_modal').length;
  const totalDownloads = store.completedDownloadCount;
  const dailySeries = buildDailySeries(14).map((d) => ({
    date: d.date,
    views: d.views,
    downloads: d.downloads,
  }));

  const payload: AdminOverviewPayload = {
    totalPageViews,
    totalModalOpens,
    totalDownloads,
    totalUniqueDownloaders: store.uniqueDownloaderHashes.length,
    activeApk: activeRelease ? stripStoredFilename(activeRelease) : null,
    totalReleases: store.apks.length,
    publishedUpdates: store.updates.filter((u) => u.published).length,
    totalUpdates: store.updates.length,
    publishedFeatures: store.features.filter((f) => f.published).length,
    totalFeatures: store.features.length,
    storageUsedBytes: computeApkStorageUsage(),
    recentAuditCount: store.auditLogs.length,
    dailySeries,
    recentAudit: [...store.auditLogs].reverse().slice(0, 8),
  };
  res.json(payload);
});

app.get('/api/admin/config', requireOwner, (_req, res) => {
  const store = getStore();
  res.json({
    config: store.config,
    comparisonConfig: store.comparisonConfig,
  });
});

app.put('/api/admin/config', requireOwner, (req, res) => {
  const parsed = siteConfigUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid configuration update.' });
    return;
  }
  const store = getStore();
  const patch = parsed.data;

  // SSRF check on Discord invite URL if provided as http(s)
  if (patch.discord?.inviteUrl && patch.discord.inviteUrl.startsWith('http')) {
    const check = validateExternalUrlForSSRF(patch.discord.inviteUrl);
    if (!check.ok) {
      res.status(400).json({ error: `Invalid Discord URL: ${check.error}` });
      return;
    }
  }

  store.config = {
    ...store.config,
    ...(patch.siteName !== undefined ? { siteName: patch.siteName } : {}),
    ...(patch.logoUrl !== undefined ? { logoUrl: patch.logoUrl } : {}),
    ...(patch.logoAlt !== undefined ? { logoAlt: patch.logoAlt } : {}),
    ...(patch.isCustomLogo !== undefined ? { isCustomLogo: patch.isCustomLogo } : {}),
    ...(patch.appearance ? { appearance: patch.appearance } : {}),
    ...(patch.homepage ? { homepage: patch.homepage } : {}),
    ...(patch.about ? { about: patch.about } : {}),
    ...(patch.navigation ? { navigation: patch.navigation } : {}),
    ...(patch.discord ? { discord: patch.discord } : {}),
    ...(patch.animation ? { animation: patch.animation } : {}),
    ...(patch.seo ? { seo: patch.seo } : {}),
    ...(patch.downloadSettings ? { downloadSettings: patch.downloadSettings } : {}),
    ...(patch.legal ? { legal: patch.legal } : {}),
  };
  saveStore();
  const sections = Object.keys(patch).join(', ');
  addAuditLog('config_updated', getOwnerEmail(req), `Updated sections: ${sections}`, 'ok');
  res.json({ config: store.config });
});

// Logo upload (validates real PNG/JPEG/WebP magic bytes)
app.post('/api/admin/logo/upload', requireOwner, logoUpload.single('logo'), (req, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'Please select an image file to upload.' });
    return;
  }
  const detected = detectImageFormatByMagic(file.path);
  if (!detected.valid) {
    removeFileQuietly(file.path);
    addAuditLog('logo_upload_rejected', getOwnerEmail(req), `Rejected invalid image file (${file.originalname}).`, 'warning');
    res.status(400).json({ error: 'Invalid logo image format. Only valid PNG, JPEG, or WebP files are accepted.' });
    return;
  }
  const finalName = `logo-${crypto.randomUUID()}${detected.ext}`;
  const finalPath = resolveSafeChildPath(LOGO_STORAGE_DIR, finalName);
  fs.renameSync(file.path, finalPath);

  const store = getStore();
  // Clean up previous custom logo file
  if (store.config.logoUrl.startsWith('/api/public/logo/')) {
    const oldName = path.basename(store.config.logoUrl);
    try {
      removeFileQuietly(resolveSafeChildPath(LOGO_STORAGE_DIR, oldName));
    } catch {
      // ignore
    }
  }

  store.config.logoUrl = `/api/public/logo/${finalName}`;
  store.config.isCustomLogo = true;
  saveStore();
  addAuditLog('logo_uploaded', getOwnerEmail(req), `Uploaded new official logo (${detected.mimeType}).`, 'ok');
  res.json({ logoUrl: store.config.logoUrl, isCustomLogo: true });
});

app.post('/api/admin/logo/reset', requireOwner, (req, res) => {
  const store = getStore();
  if (store.config.logoUrl.startsWith('/api/public/logo/')) {
    const oldName = path.basename(store.config.logoUrl);
    try {
      removeFileQuietly(resolveSafeChildPath(LOGO_STORAGE_DIR, oldName));
    } catch {
      // ignore
    }
  }
  store.config.logoUrl = DEFAULT_LOGO_URL;
  store.config.isCustomLogo = false;
  saveStore();
  addAuditLog('logo_reset', getOwnerEmail(req), 'Restored default FLICK CHAT logo.', 'ok');
  res.json({ logoUrl: store.config.logoUrl, isCustomLogo: false });
});

// ======================== ANDROID PACKAGE MANAGEMENT ========================

function parseVariantOrFallback(raw: unknown, filename: string, format: AndroidPackageFormat): ApkVariant {
  const parsed = packageVariantSchema.safeParse(typeof raw === 'string' ? raw.trim() : '');
  if (parsed.success) return parsed.data;
  return detectVariantFromFilename(filename, format);
}

app.get('/api/admin/apks', requireOwner, (_req, res) => {
  const store = getStore();
  const list = [...store.apks]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(stripStoredFilename);
  res.json({
    apks: list,
    storageUsedBytes: computeApkStorageUsage(),
    uploadLimits: {
      maxFileSizeMb: store.security.uploadMaxFileSizeMb,
      maxBatchFiles: store.security.uploadMaxBatchFiles,
      supportedFormats: SUPPORTED_PACKAGE_FORMATS,
    },
  });
});

app.put('/api/admin/apks/settings', requireOwner, (req, res) => {
  const parsed = uploadLimitsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid upload limit settings.' });
    return;
  }
  const store = getStore();
  store.security.uploadMaxFileSizeMb = parsed.data.uploadMaxFileSizeMb;
  store.security.uploadMaxBatchFiles = parsed.data.uploadMaxBatchFiles;
  saveStore();
  addAuditLog(
    'upload_limits_updated',
    getOwnerEmail(req),
    `Updated package upload limits: ${parsed.data.uploadMaxFileSizeMb} MB max/file, ${parsed.data.uploadMaxBatchFiles} files/batch.`,
    'ok'
  );
  res.json({
    uploadLimits: {
      maxFileSizeMb: store.security.uploadMaxFileSizeMb,
      maxBatchFiles: store.security.uploadMaxBatchFiles,
      supportedFormats: SUPPORTED_PACKAGE_FORMATS,
    },
  });
});

// Owner-only download route — does not inflate public downloader counters and works even when paused
app.get('/api/admin/apks/:id/download', requireOwner, (req, res) => {
  const store = getStore();
  const release = store.apks.find((r) => r.id === req.params.id);
  if (!release) {
    res.status(404).json({ error: 'Package release not found.' });
    return;
  }
  streamApkRelease(req, res, release, false, true);
});

app.post('/api/admin/apks/upload', requireOwner, createPackageUpload('single', 'apk'), async (req, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'Please select an Android package file (.apk, .xapk, .apks, .apkm, or .aab) to upload.' });
    return;
  }

  const validation = validateAndroidPackage(file.path, file.originalname);
  if (!validation.valid || !validation.format) {
    removeFileQuietly(file.path);
    addAuditLog(
      'package_upload_rejected',
      getOwnerEmail(req),
      `Rejected upload "${file.originalname}": ${validation.error}`,
      'warning'
    );
    res.status(400).json({ error: validation.error });
    return;
  }

  const version = String(req.body?.version || '').trim().slice(0, 40);
  if (!version) {
    removeFileQuietly(file.path);
    res.status(400).json({ error: 'Version number is required (for example: 1.0.2).' });
    return;
  }

  const format = validation.format;
  const rawName = String(req.body?.apkFilename || file.originalname || `FLICK_CHAT_v${version}${PACKAGE_FORMAT_META[format].ext}`).trim();
  const apkFilename = sanitizePackageFilename(rawName, format);
  const variant = parseVariantOrFallback(req.body?.variant, apkFilename, format);
  const releaseDate = String(req.body?.releaseDate || new Date().toISOString().slice(0, 10)).trim().slice(0, 40);
  const releaseNotes = String(req.body?.releaseNotes || '').trim().slice(0, 2000);
  const minAndroidVersion = String(req.body?.minAndroidVersion || 'Android 8.0+').trim().slice(0, 40);
  const publishNow = String(req.body?.publishNow || 'false') === 'true';

  try {
    const stat = fs.statSync(file.path);
    const sha256 = await computeFileSha256(file.path);
    const storedFilename = `${crypto.randomUUID()}${PACKAGE_FORMAT_META[format].ext}`;
    const finalPath = resolveSafeChildPath(APK_STORAGE_DIR, storedFilename);
    fs.renameSync(file.path, finalPath);

    const store = getStore();
    if (publishNow) {
      for (const existing of store.apks) existing.isActive = false;
    }

    const now = new Date().toISOString();
    const record: ApkRelease = {
      id: crypto.randomUUID(),
      version,
      apkFilename,
      packageFormat: format,
      variant,
      directInstallable: validation.directInstallable,
      sourceType: 'uploaded',
      storedFilename,
      fileSizeBytes: stat.size,
      sha256,
      mimeType: getPackageMimeType(format),
      releaseDate,
      releaseNotes,
      androidPackageVerified: validation.valid && validation.hasManifest,
      archiveEntriesCount: validation.entriesCount,
      minAndroidVersion,
      available: true,
      isActive: publishNow || store.apks.length === 0,
      downloadCount: 0,
      uniqueDownloaders: 0,
      uniqueDownloaderHashes: [],
      createdAt: now,
      updatedAt: now,
    };

    store.apks.push(record);
    saveStore();
    addAuditLog(
      'package_uploaded',
      getOwnerEmail(req),
      `Uploaded ${format.toUpperCase()} (${variant}) v${version}: ${apkFilename} (${stat.size} bytes, ${validation.entriesCount} entries).`,
      'ok'
    );
    res.status(201).json({ apk: stripStoredFilename(record) });
  } catch (err) {
    removeFileQuietly(file.path);
    console.error('Package upload failed:', err);
    res.status(500).json({ error: 'Failed to store verified Android package file.' });
  }
});

// Batch multi-format upload endpoint: validates and stores each file independently
app.post('/api/admin/apks/upload-batch', requireOwner, createPackageUpload('batch', 'packages'), async (req, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (files.length === 0) {
    res.status(400).json({ error: 'Please select at least one Android package file to upload.' });
    return;
  }

  const version = String(req.body?.version || '').trim().slice(0, 40);
  if (!version) {
    for (const f of files) removeFileQuietly(f.path);
    res.status(400).json({ error: 'Version number is required for batch uploads.' });
    return;
  }

  let variantsList: string[] = [];
  if (typeof req.body?.variantsJson === 'string') {
    try {
      const parsed = JSON.parse(req.body.variantsJson);
      if (Array.isArray(parsed)) variantsList = parsed.map(String);
    } catch {
      // ignore invalid metadata array
    }
  }

  const releaseDate = String(req.body?.releaseDate || new Date().toISOString().slice(0, 10)).trim().slice(0, 40);
  const releaseNotes = String(req.body?.releaseNotes || '').trim().slice(0, 2000);
  const minAndroidVersion = String(req.body?.minAndroidVersion || 'Android 8.0+').trim().slice(0, 40);
  const publishFirst = String(req.body?.publishNow || 'false') === 'true';

  const store = getStore();
  let publishedAny = false;
  const results: Array<{
    ok: boolean;
    originalName: string;
    apk?: Omit<ApkRelease, 'storedFilename' | 'uniqueDownloaderHashes'>;
    error?: string;
  }> = [];

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const validation = validateAndroidPackage(file.path, file.originalname);
    if (!validation.valid || !validation.format) {
      removeFileQuietly(file.path);
      addAuditLog(
        'package_upload_rejected',
        getOwnerEmail(req),
        `Batch rejected "${file.originalname}": ${validation.error}`,
        'warning'
      );
      results.push({ ok: false, originalName: file.originalname, error: validation.error });
      continue;
    }

    const format = validation.format;
    const apkFilename = sanitizePackageFilename(file.originalname, format);
    const variant = parseVariantOrFallback(variantsList[i], apkFilename, format);

    try {
      const stat = fs.statSync(file.path);
      const sha256 = await computeFileSha256(file.path);
      const storedFilename = `${crypto.randomUUID()}${PACKAGE_FORMAT_META[format].ext}`;
      const finalPath = resolveSafeChildPath(APK_STORAGE_DIR, storedFilename);
      fs.renameSync(file.path, finalPath);

      const shouldActivate = (publishFirst && !publishedAny) || store.apks.length === 0;
      if (shouldActivate) {
        for (const existing of store.apks) existing.isActive = false;
        publishedAny = true;
      }

      const now = new Date().toISOString();
      const record: ApkRelease = {
        id: crypto.randomUUID(),
        version,
        apkFilename,
        packageFormat: format,
        variant,
        directInstallable: validation.directInstallable,
        sourceType: 'uploaded',
        storedFilename,
        fileSizeBytes: stat.size,
        sha256,
        mimeType: getPackageMimeType(format),
        releaseDate,
        releaseNotes,
        androidPackageVerified: validation.valid && validation.hasManifest,
        archiveEntriesCount: validation.entriesCount,
        minAndroidVersion,
        available: true,
        isActive: shouldActivate,
        downloadCount: 0,
        uniqueDownloaders: 0,
        uniqueDownloaderHashes: [],
        createdAt: now,
        updatedAt: now,
      };
      store.apks.push(record);
      results.push({ ok: true, originalName: file.originalname, apk: stripStoredFilename(record) });
    } catch {
      removeFileQuietly(file.path);
      results.push({ ok: false, originalName: file.originalname, error: 'Failed to persist package file.' });
    }
  }

  saveStore();
  const uploadedCount = results.filter((r) => r.ok).length;
  const failedCount = results.length - uploadedCount;
  addAuditLog(
    'package_batch_uploaded',
    getOwnerEmail(req),
    `Batch upload v${version}: ${uploadedCount} succeeded, ${failedCount} rejected.`,
    failedCount > 0 ? 'warning' : 'ok'
  );
  res.status(uploadedCount > 0 ? 201 : 400).json({ results, uploadedCount, failedCount });
});

app.post('/api/admin/apks/:id/replace', requireOwner, createPackageUpload('single', 'apk'), async (req, res) => {
  const file = req.file;
  const store = getStore();
  const target = store.apks.find((r) => r.id === req.params.id);
  if (!target) {
    removeFileQuietly(file?.path);
    res.status(404).json({ error: 'Package release not found.' });
    return;
  }
  if (!file) {
    res.status(400).json({ error: 'Please select a replacement package file (.apk, .xapk, .apks, .apkm, or .aab).' });
    return;
  }

  const validation = validateAndroidPackage(file.path, file.originalname);
  if (!validation.valid || !validation.format) {
    removeFileQuietly(file.path);
    addAuditLog(
      'package_replace_rejected',
      getOwnerEmail(req),
      `Rejected replacement for v${target.version} ("${file.originalname}"): ${validation.error}`,
      'warning'
    );
    res.status(400).json({ error: validation.error });
    return;
  }

  const format = validation.format;
  try {
    const stat = fs.statSync(file.path);
    const sha256 = await computeFileSha256(file.path);
    const storedFilename = `${crypto.randomUUID()}${PACKAGE_FORMAT_META[format].ext}`;
    const finalPath = resolveSafeChildPath(APK_STORAGE_DIR, storedFilename);
    fs.renameSync(file.path, finalPath);

    // Delete old binary safely after new file is in place
    if (target.storedFilename) {
      try {
        removeFileQuietly(resolveSafeChildPath(APK_STORAGE_DIR, target.storedFilename));
      } catch {
        // ignore
      }
    }

    const nextFilename = sanitizePackageFilename(String(req.body?.apkFilename || file.originalname), format);
    target.sourceType = 'uploaded';
    target.storedFilename = storedFilename;
    target.externalUrl = undefined;
    target.packageFormat = format;
    target.directInstallable = validation.directInstallable;
    target.mimeType = getPackageMimeType(format);
    target.apkFilename = nextFilename;
    target.variant = parseVariantOrFallback(req.body?.variant, nextFilename, format);
    target.fileSizeBytes = stat.size;
    target.sha256 = sha256;
    target.androidPackageVerified = validation.valid && validation.hasManifest;
    target.archiveEntriesCount = validation.entriesCount;
    target.updatedAt = new Date().toISOString();
    saveStore();
    addAuditLog(
      'package_replaced',
      getOwnerEmail(req),
      `Replaced package binary for v${target.version} with ${format.toUpperCase()} (${nextFilename}, ${stat.size} bytes).`,
      'ok'
    );
    res.json({ apk: stripStoredFilename(target) });
  } catch (err) {
    removeFileQuietly(file.path);
    console.error('Package replace failed:', err);
    res.status(500).json({ error: 'Failed to replace package binary.' });
  }
});

app.post('/api/admin/apks/external', requireOwner, (req, res) => {
  const store = getStore();
  if (!store.security.allowExternalApkUrls) {
    res.status(403).json({ error: 'External package URLs are disabled in Security Settings.' });
    return;
  }
  const parsed = apkExternalCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid external package entry.' });
    return;
  }
  const urlCheck = validateExternalUrlForSSRF(parsed.data.externalUrl);
  if (!urlCheck.ok) {
    res.status(400).json({ error: urlCheck.error });
    return;
  }
  if (parsed.data.publishNow) {
    for (const existing of store.apks) existing.isActive = false;
  }
  const format =
    parsed.data.packageFormat ?? getPackageFormatFromFilename(parsed.data.apkFilename) ?? 'apk';
  const safeName = sanitizePackageFilename(parsed.data.apkFilename, format);
  const now = new Date().toISOString();
  const record: ApkRelease = {
    id: crypto.randomUUID(),
    version: parsed.data.version,
    apkFilename: safeName,
    packageFormat: format,
    variant: parsed.data.variant ?? detectVariantFromFilename(safeName, format),
    directInstallable: PACKAGE_FORMAT_META[format].directInstallable,
    sourceType: 'external',
    externalUrl: parsed.data.externalUrl,
    fileSizeBytes: parsed.data.fileSizeBytes,
    sha256: parsed.data.sha256,
    mimeType: getPackageMimeType(format),
    releaseDate: parsed.data.releaseDate,
    releaseNotes: parsed.data.releaseNotes,
    androidPackageVerified: false,
    archiveEntriesCount: 0,
    minAndroidVersion: parsed.data.minAndroidVersion,
    available: parsed.data.available,
    isActive: parsed.data.publishNow || store.apks.length === 0,
    downloadCount: 0,
    uniqueDownloaders: 0,
    uniqueDownloaderHashes: [],
    createdAt: now,
    updatedAt: now,
  };
  store.apks.push(record);
  saveStore();
  addAuditLog(
    'package_external_added',
    getOwnerEmail(req),
    `Added external ${format.toUpperCase()} release v${record.version}.`,
    'ok'
  );
  res.status(201).json({ apk: stripStoredFilename(record) });
});

app.put('/api/admin/apks/:id', requireOwner, (req, res) => {
  const store = getStore();
  const target = store.apks.find((r) => r.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'Package release not found.' });
    return;
  }
  const parsed = apkMetadataUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid package metadata.' });
    return;
  }
  const data = parsed.data;
  if (data.externalUrl !== undefined && data.externalUrl !== '') {
    if (!store.security.allowExternalApkUrls) {
      res.status(403).json({ error: 'External package URLs are disabled in Security Settings.' });
      return;
    }
    const urlCheck = validateExternalUrlForSSRF(data.externalUrl);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    target.externalUrl = data.externalUrl;
    target.sourceType = 'external';
  }
  if (data.version !== undefined) target.version = data.version;
  if (data.apkFilename !== undefined) {
    const detectedFormat = getEffectiveFormat(target);
    target.apkFilename = sanitizePackageFilename(data.apkFilename, detectedFormat);
  }
  if (data.variant !== undefined) target.variant = data.variant;
  if (data.releaseDate !== undefined) target.releaseDate = data.releaseDate;
  if (data.releaseNotes !== undefined) target.releaseNotes = data.releaseNotes;
  if (data.minAndroidVersion !== undefined) target.minAndroidVersion = data.minAndroidVersion;
  if (data.available !== undefined) target.available = data.available;
  target.updatedAt = new Date().toISOString();
  saveStore();
  addAuditLog('package_updated', getOwnerEmail(req), `Updated metadata for release v${target.version}.`, 'ok');
  res.json({ apk: stripStoredFilename(target) });
});

app.post('/api/admin/apks/:id/publish', requireOwner, (req, res) => {
  const store = getStore();
  const target = store.apks.find((r) => r.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'Package release not found.' });
    return;
  }
  for (const release of store.apks) {
    release.isActive = release.id === target.id;
  }
  target.available = true;
  target.updatedAt = new Date().toISOString();
  saveStore();
  addAuditLog('package_published', getOwnerEmail(req), `Published v${target.version} (${target.apkFilename}) live.`, 'ok');
  res.json({ apk: stripStoredFilename(target) });
});

app.delete('/api/admin/apks/:id', requireOwner, (req, res) => {
  const store = getStore();
  const idx = store.apks.findIndex((r) => r.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'APK release not found.' });
    return;
  }
  const [removed] = store.apks.splice(idx, 1);
  if (removed.storedFilename) {
    try {
      removeFileQuietly(resolveSafeChildPath(APK_STORAGE_DIR, removed.storedFilename));
    } catch {
      // ignore
    }
  }
  // If we deleted the active release, do not silently leave a wrong release active
  if (removed.isActive && store.apks.length > 0) {
    const newest = [...store.apks].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )[0];
    newest.isActive = true;
  }
  saveStore();
  addAuditLog('apk_deleted', getOwnerEmail(req), `Deleted APK release v${removed.version}.`, 'warning');
  res.json({ ok: true });
});

// ======================== UPDATES MANAGER ========================

app.get('/api/admin/updates', requireOwner, (_req, res) => {
  const store = getStore();
  res.json({ updates: store.updates });
});

app.post('/api/admin/updates', requireOwner, (req, res) => {
  const parsed = updateEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update entry.' });
    return;
  }
  const store = getStore();
  if (parsed.data.isLatest) {
    for (const u of store.updates) u.isLatest = false;
  }
  const now = new Date().toISOString();
  const entry = {
    id: crypto.randomUUID(),
    ...parsed.data,
    isLatest: Boolean(parsed.data.isLatest),
    createdAt: now,
    updatedAt: now,
  };
  store.updates.unshift(entry);
  saveStore();
  addAuditLog('update_created', getOwnerEmail(req), `Created update entry v${entry.version}.`, 'ok');
  res.status(201).json({ update: entry });
});

app.put('/api/admin/updates/:id', requireOwner, (req, res) => {
  const parsed = updateEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update entry.' });
    return;
  }
  const store = getStore();
  const idx = store.updates.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Update entry not found.' });
    return;
  }
  if (parsed.data.isLatest) {
    for (const u of store.updates) u.isLatest = false;
  }
  store.updates[idx] = {
    ...store.updates[idx],
    ...parsed.data,
    isLatest: Boolean(parsed.data.isLatest),
    updatedAt: new Date().toISOString(),
  };
  saveStore();
  addAuditLog('update_modified', getOwnerEmail(req), `Updated changelog v${store.updates[idx].version}.`, 'ok');
  res.json({ update: store.updates[idx] });
});

app.delete('/api/admin/updates/:id', requireOwner, (req, res) => {
  const store = getStore();
  const idx = store.updates.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Update entry not found.' });
    return;
  }
  const [removed] = store.updates.splice(idx, 1);
  saveStore();
  addAuditLog('update_deleted', getOwnerEmail(req), `Deleted changelog v${removed.version}.`, 'warning');
  res.json({ ok: true });
});

// ======================== FEATURES MANAGER ========================

app.get('/api/admin/features', requireOwner, (_req, res) => {
  const store = getStore();
  res.json({ features: [...store.features].sort((a, b) => a.order - b.order) });
});

app.post('/api/admin/features', requireOwner, (req, res) => {
  const parsed = featureItemSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid feature item.' });
    return;
  }
  const store = getStore();
  const item = { id: crypto.randomUUID(), ...parsed.data };
  store.features.push(item);
  saveStore();
  addAuditLog('feature_created', getOwnerEmail(req), `Added feature "${item.title}".`, 'ok');
  res.status(201).json({ feature: item });
});

app.put('/api/admin/features/:id', requireOwner, (req, res) => {
  const parsed = featureItemSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid feature item.' });
    return;
  }
  const store = getStore();
  const idx = store.features.findIndex((f) => f.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Feature not found.' });
    return;
  }
  store.features[idx] = { id: store.features[idx].id, ...parsed.data };
  saveStore();
  addAuditLog('feature_updated', getOwnerEmail(req), `Updated feature "${store.features[idx].title}".`, 'ok');
  res.json({ feature: store.features[idx] });
});

app.delete('/api/admin/features/:id', requireOwner, (req, res) => {
  const store = getStore();
  const idx = store.features.findIndex((f) => f.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Feature not found.' });
    return;
  }
  const [removed] = store.features.splice(idx, 1);
  saveStore();
  addAuditLog('feature_deleted', getOwnerEmail(req), `Deleted feature "${removed.title}".`, 'warning');
  res.json({ ok: true });
});

// ======================== COMPARISON EDITOR ========================

app.get('/api/admin/comparison', requireOwner, (_req, res) => {
  const store = getStore();
  res.json({
    config: store.comparisonConfig,
    entries: [...store.comparisonEntries].sort((a, b) => a.order - b.order),
  });
});

app.put('/api/admin/comparison/config', requireOwner, (req, res) => {
  const parsed = comparisonConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid comparison settings.' });
    return;
  }
  const store = getStore();
  store.comparisonConfig = parsed.data;
  saveStore();
  addAuditLog('comparison_config_updated', getOwnerEmail(req), 'Updated comparison page header & column labels.', 'ok');
  res.json({ config: store.comparisonConfig });
});

app.post('/api/admin/comparison', requireOwner, (req, res) => {
  const parsed = comparisonEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid comparison row.' });
    return;
  }
  const store = getStore();
  const entry = { id: crypto.randomUUID(), ...parsed.data };
  store.comparisonEntries.push(entry);
  saveStore();
  addAuditLog('comparison_row_added', getOwnerEmail(req), `Added comparison row "${entry.feature}".`, 'ok');
  res.status(201).json({ entry });
});

app.put('/api/admin/comparison/:id', requireOwner, (req, res) => {
  const parsed = comparisonEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid comparison row.' });
    return;
  }
  const store = getStore();
  const idx = store.comparisonEntries.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Comparison entry not found.' });
    return;
  }
  store.comparisonEntries[idx] = { id: store.comparisonEntries[idx].id, ...parsed.data };
  saveStore();
  addAuditLog('comparison_row_updated', getOwnerEmail(req), `Updated comparison row "${parsed.data.feature}".`, 'ok');
  res.json({ entry: store.comparisonEntries[idx] });
});

app.delete('/api/admin/comparison/:id', requireOwner, (req, res) => {
  const store = getStore();
  const idx = store.comparisonEntries.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Comparison entry not found.' });
    return;
  }
  const [removed] = store.comparisonEntries.splice(idx, 1);
  saveStore();
  addAuditLog('comparison_row_deleted', getOwnerEmail(req), `Deleted comparison row "${removed.feature}".`, 'warning');
  res.json({ ok: true });
});

// ======================== ANALYTICS ========================

app.get('/api/admin/analytics', requireOwner, (_req, res) => {
  const store = getStore();
  const pageMap = new Map<string, number>();
  const platformMap = new Map<string, number>();
  let totalPageViews = 0;
  let totalModalOpens = 0;
  let totalDownloads = 0;

  for (const ev of store.analyticsEvents) {
    if (ev.type === 'page_view') {
      totalPageViews += 1;
      pageMap.set(ev.page, (pageMap.get(ev.page) ?? 0) + 1);
    } else if (ev.type === 'download_modal') {
      totalModalOpens += 1;
    } else if (ev.type === 'download_start') {
      totalDownloads += 1;
    }
    platformMap.set(ev.platform, (platformMap.get(ev.platform) ?? 0) + 1);
  }

  const payload: AnalyticsSummaryPayload = {
    totalPageViews,
    totalModalOpens,
    totalDownloads,
    pageBreakdown: Array.from(pageMap.entries())
      .map(([page, count]) => ({ page, count }))
      .sort((a, b) => b.count - a.count),
    platformBreakdown: Array.from(platformMap.entries())
      .map(([platform, count]) => ({ platform, count }))
      .sort((a, b) => b.count - a.count),
    dailySeries: buildDailySeries(14),
    recentEvents: [...store.analyticsEvents].reverse().slice(0, 25),
  };
  res.json(payload);
});

app.post('/api/admin/analytics/reset', requireOwner, (req, res) => {
  const store = getStore();
  store.analyticsEvents = [];
  saveStore();
  addAuditLog('analytics_reset', getOwnerEmail(req), 'Cleared recorded analytics event log.', 'warning');
  res.json({ ok: true });
});

// ======================== SECURITY ========================

app.get('/api/admin/security', requireOwner, (_req, res) => {
  const store = getStore();
  res.json({
    settings: store.security,
    activeSessionCount: countActiveSessions(),
    envManaged: isEnvOwnerConfigured(),
    auditLogs: [...store.auditLogs].reverse().slice(0, 50),
  });
});

app.put('/api/admin/security', requireOwner, (req, res) => {
  const parsed = securitySettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid security settings.' });
    return;
  }
  const store = getStore();
  store.security = parsed.data;
  saveStore();
  addAuditLog('security_updated', getOwnerEmail(req), 'Updated security, rate-limit, and maintenance controls.', 'ok');
  res.json({ settings: store.security });
});

app.post('/api/admin/security/revoke-sessions', requireOwner, (req, res) => {
  const revoked = revokeAllSessions(getSessionTokenFromReq(req));
  addAuditLog('sessions_revoked', getOwnerEmail(req), `Revoked ${revoked} other active session(s).`, 'warning');
  res.json({ ok: true, revoked, activeSessionCount: countActiveSessions() });
});

// ======================== BACKUP & RESTORE ========================

app.get('/api/admin/backup', requireOwner, (req, res) => {
  const store = getStore();
  const payload: BackupPayload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    config: store.config,
    updates: store.updates,
    features: store.features,
    comparisonConfig: store.comparisonConfig,
    comparisonEntries: store.comparisonEntries,
    security: store.security,
  };
  addAuditLog('backup_exported', getOwnerEmail(req), 'Exported full site configuration backup JSON.', 'ok');
  res.setHeader('Content-Type', 'application/json');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="flick-chat-backup-${new Date().toISOString().slice(0, 10)}.json"`
  );
  res.send(JSON.stringify(payload, null, 2));
});

const backupRestoreSchema = z.object({
  schemaVersion: z.number().int().min(1).max(10),
  config: siteConfigUpdateSchema,
  updates: z.array(updateEntrySchema.extend({ id: z.string(), createdAt: z.string(), updatedAt: z.string() })).max(200),
  features: z.array(featureItemSchema.extend({ id: z.string() })).max(100),
  comparisonConfig: comparisonConfigSchema,
  comparisonEntries: z.array(comparisonEntrySchema.extend({ id: z.string() })).max(100),
  security: securitySettingsSchema.optional(),
});

app.post('/api/admin/restore', requireOwner, (req, res) => {
  const parsed = backupRestoreSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: `Invalid backup file: ${parsed.error.issues[0]?.message || 'schema mismatch'}` });
    return;
  }
  const store = getStore();
  const incoming = parsed.data;
  store.config = {
    ...DEFAULT_SITE_CONFIG,
    ...store.config,
    ...(incoming.config as Partial<typeof store.config>),
  };
  store.updates = incoming.updates.map((u) => ({ ...u, isLatest: Boolean(u.isLatest) }));
  store.features = incoming.features;
  store.comparisonConfig = incoming.comparisonConfig;
  store.comparisonEntries = incoming.comparisonEntries;
  if (incoming.security) {
    store.security = incoming.security;
  }
  saveStore();
  addAuditLog('backup_restored', getOwnerEmail(req), 'Restored site configuration and content from backup JSON.', 'ok');
  res.json({ ok: true, config: store.config });
});

// Handle multer & unexpected API errors cleanly
app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    const store = getStore();
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: `Uploaded file exceeds the maximum allowed size limit (${store.security.uploadMaxFileSizeMb} MB).`,
      });
      return;
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      res.status(400).json({
        error: `Upload exceeds the configured batch limit (${store.security.uploadMaxBatchFiles} files).`,
      });
      return;
    }
    res.status(400).json({ error: `Upload error: ${err.message}` });
    return;
  }
  console.error('API Error:', err);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

// ======================== VITE DEV / PROD STATIC ========================

async function startServer(): Promise<void> {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const template = fs.readFileSync(indexPath, 'utf8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.originalUrl.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FLICK CHAT OFFICIAL server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
