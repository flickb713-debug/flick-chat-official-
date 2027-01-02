import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytesResumable } from 'firebase/storage';
import {
  DEFAULT_COMPARISON_CONFIG,
  DEFAULT_COMPARISON_ENTRIES,
  DEFAULT_FEATURES,
  DEFAULT_LOGO_URL,
  DEFAULT_SECURITY_SETTINGS,
  DEFAULT_SITE_CONFIG,
  DEFAULT_UPDATES,
} from '../../server/defaults.ts';
import {
  PACKAGE_FORMAT_META,
  SUPPORTED_PACKAGE_FORMATS,
  type AdminOverviewPayload,
  type AnalyticsEvent,
  type AnalyticsSummaryPayload,
  type AndroidPackageFormat,
  type ApkRelease,
  type ApkVariant,
  type AuditLogEntry,
  type AuthStatus,
  type BackupPayload,
  type ComparisonConfig,
  type ComparisonEntry,
  type FeatureItem,
  type PublicApkInfo,
  type PublicSitePayload,
  type PublicSiteStats,
  type SecuritySettings,
  type SiteConfig,
  type UpdateEntry,
} from '../../shared/types.ts';
import {
  OperationType,
  firebaseAuth,
  firebaseStorage,
  firestoreDb,
  formatFirebaseUserMessage,
  googleAuthProvider,
  handleFirestoreError,
  testFirebaseConnection,
} from './firebase.ts';

export type SafeApkRecord = Omit<ApkRelease, 'storedFilename' | 'uniqueDownloaderHashes'>;

interface AdminStateDoc {
  config: SiteConfig;
  apks: ApkRelease[];
  updates: UpdateEntry[];
  features: FeatureItem[];
  comparisonConfig: ComparisonConfig;
  comparisonEntries: ComparisonEntry[];
  security: SecuritySettings;
  auditLogs: AuditLogEntry[];
  completedDownloadCount: number;
  uniqueDownloaderHashes: string[];
  updatedAt: string;
}

interface PublicStateDoc {
  config: SiteConfig;
  activeApk: PublicApkInfo | null;
  releaseHistory: PublicApkInfo[];
  updates: UpdateEntry[];
  features: FeatureItem[];
  comparisonConfig: ComparisonConfig;
  comparisonEntries: ComparisonEntry[];
  maintenanceMode: boolean;
  maintenanceMessage: string;
  stats: PublicSiteStats;
  updatedAt: string;
}

interface OwnerClaimDoc {
  ownerUid: string;
  claimedAt: string;
}

interface OwnerPrivateDoc {
  ownerUid: string;
  ownerEmail: string;
  claimedAt: string;
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function detectClientPlatform(): AnalyticsEvent['platform'] {
  if (typeof navigator === 'undefined') return 'Other';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('android')) return 'Android';
  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')) return 'iOS';
  if (ua.includes('windows') || ua.includes('macintosh') || ua.includes('linux')) return 'Desktop';
  return 'Other';
}

function getFormatFromName(filename: string): AndroidPackageFormat {
  const lower = filename.toLowerCase();
  for (const fmt of SUPPORTED_PACKAGE_FORMATS) {
    if (lower.endsWith(`.${fmt}`)) return fmt;
  }
  return 'apk';
}

function detectVariantFromName(filename: string, format: AndroidPackageFormat): ApkVariant {
  if (format === 'aab') return 'bundle';
  const lower = filename.toLowerCase();
  if (lower.includes('arm64') || lower.includes('v8a')) return 'arm64-v8a';
  if (lower.includes('armeabi') || lower.includes('v7a')) return 'armeabi-v7a';
  if (lower.includes('x86_64')) return 'x86_64';
  if (lower.includes('x86')) return 'x86';
  if (format === 'xapk' || format === 'apks' || format === 'apkm' || lower.includes('split')) return 'split';
  return 'universal';
}

function buildDefaultAdminState(): AdminStateDoc {
  return {
    config: DEFAULT_SITE_CONFIG,
    apks: [],
    updates: DEFAULT_UPDATES,
    features: DEFAULT_FEATURES,
    comparisonConfig: DEFAULT_COMPARISON_CONFIG,
    comparisonEntries: DEFAULT_COMPARISON_ENTRIES,
    security: DEFAULT_SECURITY_SETTINGS,
    auditLogs: [],
    completedDownloadCount: 0,
    uniqueDownloaderHashes: [],
    updatedAt: new Date().toISOString(),
  };
}

function toPublicApkFromRelease(release: ApkRelease): PublicApkInfo {
  const format = release.packageFormat ?? getFormatFromName(release.apkFilename);
  return {
    id: release.id,
    version: release.version,
    apkFilename: release.apkFilename,
    packageFormat: format,
    variant: release.variant ?? detectVariantFromName(release.apkFilename, format),
    directInstallable:
      typeof release.directInstallable === 'boolean'
        ? release.directInstallable
        : PACKAGE_FORMAT_META[format].directInstallable,
    sourceType: release.sourceType,
    downloadUrl: release.externalUrl || '',
    fileSizeBytes: release.fileSizeBytes,
    sha256: release.sha256,
    releaseDate: release.releaseDate,
    releaseNotes: release.releaseNotes,
    androidPackageVerified: release.androidPackageVerified,
    minAndroidVersion: release.minAndroidVersion,
    available: release.available && Boolean(release.externalUrl),
    downloadCount: release.downloadCount,
  };
}

function stripApkRecord(release: ApkRelease): SafeApkRecord {
  const { storedFilename: _ignored, uniqueDownloaderHashes, ...safe } = release;
  const format = release.packageFormat ?? getFormatFromName(release.apkFilename);
  return {
    ...safe,
    packageFormat: format,
    variant: release.variant ?? detectVariantFromName(release.apkFilename, format),
    directInstallable:
      typeof release.directInstallable === 'boolean'
        ? release.directInstallable
        : PACKAGE_FORMAT_META[format].directInstallable,
    uniqueDownloaders: Array.isArray(uniqueDownloaderHashes)
      ? uniqueDownloaderHashes.length
      : release.uniqueDownloaders ?? 0,
  };
}

function buildPublicProjection(state: AdminStateDoc): PublicStateDoc {
  const activeRelease = state.apks.find((r) => r.isActive) ?? null;
  const activeApk = activeRelease
    ? {
        ...toPublicApkFromRelease(activeRelease),
        available:
          state.config.downloadSettings.downloadsEnabled &&
          !state.security.maintenanceMode &&
          activeRelease.available &&
          Boolean(activeRelease.externalUrl),
      }
    : null;

  const releaseHistory = [...state.apks]
    .sort((a, b) => new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime())
    .map((r) => toPublicApkFromRelease(r));

  const updates = [...state.updates]
    .filter((u) => u.published)
    .sort((a, b) => {
      if (a.isLatest !== b.isLatest) return a.isLatest ? -1 : 1;
      return new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime();
    });

  const features = [...state.features].filter((f) => f.published).sort((a, b) => a.order - b.order);
  const comparisonEntries = [...state.comparisonEntries]
    .filter((c) => c.published)
    .sort((a, b) => a.order - b.order);

  const downloadableNewest =
    [...state.apks]
      .filter((r) => r.available && Boolean(r.externalUrl))
      .sort((a, b) => new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime())[0] ?? null;
  const activeForDate =
    activeRelease && activeRelease.available && Boolean(activeRelease.externalUrl)
      ? activeRelease
      : downloadableNewest;
  const latestPublishedUpdate = updates[0] ?? null;

  const stats: PublicSiteStats = {
    totalDownloaders: state.uniqueDownloaderHashes.length,
    totalCompletedDownloads: state.completedDownloadCount,
    uniqueTrackingReliable: true,
    latestReleaseDate: activeForDate?.releaseDate ?? latestPublishedUpdate?.releaseDate ?? null,
    latestReleaseVersion: activeForDate?.version ?? latestPublishedUpdate?.version ?? null,
    latestReleaseSource: activeForDate ? 'package' : latestPublishedUpdate ? 'update' : null,
  };

  return {
    config: state.config,
    activeApk,
    releaseHistory,
    updates,
    features,
    comparisonConfig: state.comparisonConfig,
    comparisonEntries,
    maintenanceMode: state.security.maintenanceMode,
    maintenanceMessage: state.security.maintenanceMessage,
    stats,
    updatedAt: new Date().toISOString(),
  };
}

export function buildDefaultPublicPayload(): PublicSitePayload {
  const defaultProj = buildPublicProjection(buildDefaultAdminState());
  return {
    config: defaultProj.config,
    activeApk: defaultProj.activeApk,
    releaseHistory: defaultProj.releaseHistory,
    updates: defaultProj.updates,
    features: defaultProj.features,
    comparisonConfig: defaultProj.comparisonConfig,
    comparisonEntries: defaultProj.comparisonEntries,
    maintenanceMode: false,
    maintenanceMessage: '',
    stats: defaultProj.stats,
  };
}

async function computeSha256Hex(file: File): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle || file.size > 150 * 1024 * 1024) {
    return '';
  }
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function getOwnerClaim(): Promise<OwnerClaimDoc | null> {
  try {
    const snap = await getDoc(doc(firestoreDb, 'site', 'owner'));
    return snap.exists() ? (snap.data() as OwnerClaimDoc) : null;
  } catch (error) {
    return handleFirestoreError(error, OperationType.GET, 'site/owner');
  }
}

async function assertOwnerAuthorized(): Promise<{ uid: string; email: string }> {
  await firebaseAuth.authStateReady();
  const user = firebaseAuth.currentUser;
  if (!user) {
    throw new Error('Authentication required. Please sign in to the Owner Panel.');
  }
  const claim = await getOwnerClaim();
  if (!claim || claim.ownerUid !== user.uid) {
    throw new Error('Access denied: signed-in account does not match the claimed site owner.');
  }
  return { uid: user.uid, email: user.email || 'Owner' };
}

async function loadAdminState(): Promise<AdminStateDoc> {
  await assertOwnerAuthorized();
  try {
    const snap = await getDoc(doc(firestoreDb, 'site', 'admin_state'));
    if (snap.exists()) {
      const data = snap.data() as Partial<AdminStateDoc>;
      const defaults = buildDefaultAdminState();
      return {
        config: { ...defaults.config, ...(data.config || {}) },
        apks: Array.isArray(data.apks) ? data.apks : [],
        updates: Array.isArray(data.updates) ? data.updates : defaults.updates,
        features: Array.isArray(data.features) ? data.features : defaults.features,
        comparisonConfig: { ...defaults.comparisonConfig, ...(data.comparisonConfig || {}) },
        comparisonEntries: Array.isArray(data.comparisonEntries)
          ? data.comparisonEntries
          : defaults.comparisonEntries,
        security: { ...defaults.security, ...(data.security || {}) },
        auditLogs: Array.isArray(data.auditLogs) ? data.auditLogs : [],
        completedDownloadCount:
          typeof data.completedDownloadCount === 'number' ? data.completedDownloadCount : 0,
        uniqueDownloaderHashes: Array.isArray(data.uniqueDownloaderHashes)
          ? data.uniqueDownloaderHashes
          : [],
        updatedAt: data.updatedAt || new Date().toISOString(),
      };
    }

    // Seed initial admin_state from public_state if it already exists, else defaults
    const initial = buildDefaultAdminState();
    try {
      const pubSnap = await getDoc(doc(firestoreDb, 'site', 'public_state'));
      if (pubSnap.exists()) {
        const pub = pubSnap.data() as Partial<PublicStateDoc>;
        if (pub.config) initial.config = { ...initial.config, ...pub.config };
        if (Array.isArray(pub.updates)) initial.updates = pub.updates;
        if (Array.isArray(pub.features)) initial.features = pub.features;
        if (pub.comparisonConfig) {
          initial.comparisonConfig = { ...initial.comparisonConfig, ...pub.comparisonConfig };
        }
        if (Array.isArray(pub.comparisonEntries)) initial.comparisonEntries = pub.comparisonEntries;
      }
    } catch {
      // ignore fallback read errors
    }

    await saveAdminAndPublicState(initial);
    return initial;
  } catch (error) {
    return handleFirestoreError(error, OperationType.GET, 'site/admin_state');
  }
}

async function saveAdminAndPublicState(state: AdminStateDoc): Promise<void> {
  state.updatedAt = new Date().toISOString();
  const publicProj = buildPublicProjection(state);
  try {
    const batch = writeBatch(firestoreDb);
    batch.set(doc(firestoreDb, 'site', 'admin_state'), state);
    batch.set(doc(firestoreDb, 'site', 'public_state'), publicProj);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site/admin_state');
  }
}

function appendAudit(
  state: AdminStateDoc,
  action: string,
  actor: string,
  detail: string,
  status: AuditLogEntry['status'] = 'ok'
): void {
  state.auditLogs.push({
    id: makeUuid(),
    action,
    actor,
    detail,
    status,
    timestamp: new Date().toISOString(),
  });
  if (state.auditLogs.length > 200) {
    state.auditLogs = state.auditLogs.slice(-200);
  }
}

async function listAnalyticsEvents(maxEvents = 200): Promise<AnalyticsEvent[]> {
  try {
    const q = query(
      collection(firestoreDb, 'analytics_events'),
      orderBy('timestamp', 'desc'),
      limit(maxEvents)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AnalyticsEvent);
  } catch {
    return [];
  }
}

function buildDailySeriesFromEvents(events: AnalyticsEvent[], daysCount = 14) {
  const buckets = new Map<string, { date: string; views: number; modalOpens: number; downloads: number }>();
  const now = new Date();
  for (let i = daysCount - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, { date: key, views: 0, modalOpens: 0, downloads: 0 });
  }
  for (const event of events) {
    const key = (event.timestamp || '').slice(0, 10);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    if (event.type === 'page_view') bucket.views += 1;
    if (event.type === 'download_modal') bucket.modalOpens += 1;
    if (event.type === 'download_start') bucket.downloads += 1;
  }
  return Array.from(buckets.values());
}

// ======================== PUBLIC METHODS ========================

export async function firebaseFetchPublicSite(): Promise<PublicSitePayload> {
  try {
    const snap = await Promise.race([
      getDoc(doc(firestoreDb, 'site', 'public_state')),
      new Promise<null>((resolve) => {
        window.setTimeout(() => resolve(null), 4000);
      }),
    ]);
    if (!snap || !snap.exists()) {
      return buildDefaultPublicPayload();
    }
    const raw = snap.data() as Partial<PublicStateDoc>;
    const defaults = buildDefaultPublicPayload();
    return {
      config: raw.config ? { ...defaults.config, ...raw.config } : defaults.config,
      activeApk: raw.activeApk ?? defaults.activeApk,
      releaseHistory: Array.isArray(raw.releaseHistory) ? raw.releaseHistory : defaults.releaseHistory,
      updates: Array.isArray(raw.updates) ? raw.updates : defaults.updates,
      features: Array.isArray(raw.features) ? raw.features : defaults.features,
      comparisonConfig: raw.comparisonConfig
        ? { ...defaults.comparisonConfig, ...raw.comparisonConfig }
        : defaults.comparisonConfig,
      comparisonEntries: Array.isArray(raw.comparisonEntries)
        ? raw.comparisonEntries
        : defaults.comparisonEntries,
      maintenanceMode: Boolean(raw.maintenanceMode),
      maintenanceMessage: raw.maintenanceMessage || '',
      stats: raw.stats ? { ...defaults.stats, ...raw.stats } : defaults.stats,
    };
  } catch (err) {
    console.warn('Firestore public read fallback active:', err);
    return buildDefaultPublicPayload();
  }
}

export async function firebaseTrackPublicEvent(
  type: 'page_view' | 'download_modal' | 'download_start',
  page: string
): Promise<void> {
  try {
    const id = makeUuid();
    const payload: AnalyticsEvent = {
      id,
      type,
      page: page.slice(0, 40) || 'home',
      platform: detectClientPlatform(),
      timestamp: new Date().toISOString(),
    };
    await setDoc(doc(firestoreDb, 'analytics_events', id), payload);
  } catch {
    // Non-fatal if Firestore rules haven't been deployed yet
  }
}

// ======================== AUTH METHODS ========================

export async function firebaseFetchAuthStatus(): Promise<AuthStatus> {
  await firebaseAuth.authStateReady();
  const user = firebaseAuth.currentUser;
  let claim: OwnerClaimDoc | null = null;
  try {
    claim = await getOwnerClaim();
  } catch {
    return {
      setupRequired: true,
      authenticated: false,
      envManaged: false,
    };
  }

  if (!claim) {
    return {
      setupRequired: true,
      authenticated: false,
      envManaged: false,
    };
  }

  const isOwner = Boolean(user && user.uid === claim.ownerUid);
  return {
    setupRequired: false,
    authenticated: isOwner,
    ownerEmail: isOwner ? user?.email || 'Owner' : undefined,
    envManaged: false,
  };
}

async function claimOwnershipForCurrentUser(): Promise<{ ownerEmail: string; sessionExpiresAt: string }> {
  const user = firebaseAuth.currentUser;
  if (!user) throw new Error('Not signed in.');

  const existingClaim = await getOwnerClaim();
  if (existingClaim) {
    if (existingClaim.ownerUid !== user.uid) {
      await signOut(firebaseAuth);
      throw new Error('This Firebase project already has a claimed owner. Sign in with the owner account.');
    }
    return {
      ownerEmail: user.email || 'Owner',
      sessionExpiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    };
  }

  const now = new Date().toISOString();
  const email = (user.email || 'owner@flickchat.app').toLowerCase();
  try {
    await setDoc(doc(firestoreDb, 'site', 'owner'), {
      ownerUid: user.uid,
      claimedAt: now,
    } satisfies OwnerClaimDoc);
    await setDoc(doc(firestoreDb, 'site', 'owner_private'), {
      ownerUid: user.uid,
      ownerEmail: email,
      claimedAt: now,
    } satisfies OwnerPrivateDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'site/owner');
  }

  const initial = buildDefaultAdminState();
  appendAudit(initial, 'owner_setup', email, 'Initial Firebase owner account claimed.', 'ok');
  await saveAdminAndPublicState(initial);

  return {
    ownerEmail: email,
    sessionExpiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
  };
}

export async function firebaseSetupOwnerAccount(
  email: string,
  password: string
): Promise<{ token: string; ownerEmail: string; sessionExpiresAt: string }> {
  try {
    const existingClaim = await getOwnerClaim();
    if (existingClaim) {
      throw new Error('Owner account is already configured. Please sign in.');
    }
    const cred = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
    const token = await cred.user.getIdToken();
    const claimed = await claimOwnershipForCurrentUser();
    return { token, ...claimed };
  } catch (err) {
    throw new Error(formatFirebaseUserMessage(err));
  }
}

export async function firebaseLoginOwner(
  email: string,
  password: string
): Promise<{ token: string; ownerEmail: string; sessionExpiresAt: string }> {
  try {
    const cred = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
    const claim = await getOwnerClaim();
    if (!claim) {
      const claimed = await claimOwnershipForCurrentUser();
      const token = await cred.user.getIdToken();
      return { token, ...claimed };
    }
    if (claim.ownerUid !== cred.user.uid) {
      await signOut(firebaseAuth);
      throw new Error('Access denied: this Firebase account is not the site owner.');
    }
    const token = await cred.user.getIdToken();
    return {
      token,
      ownerEmail: cred.user.email || email,
      sessionExpiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    };
  } catch (err) {
    throw new Error(formatFirebaseUserMessage(err));
  }
}

export async function firebaseLoginOwnerWithGoogle(): Promise<{
  token: string;
  ownerEmail: string;
  sessionExpiresAt: string;
}> {
  try {
    const cred = await signInWithPopup(firebaseAuth, googleAuthProvider);
    const claim = await getOwnerClaim();
    if (!claim) {
      const claimed = await claimOwnershipForCurrentUser();
      const token = await cred.user.getIdToken();
      return { token, ...claimed };
    }
    if (claim.ownerUid !== cred.user.uid) {
      await signOut(firebaseAuth);
      throw new Error('Access denied: this Google account is not the claimed site owner.');
    }
    const token = await cred.user.getIdToken();
    return {
      token,
      ownerEmail: cred.user.email || 'Owner',
      sessionExpiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    };
  } catch (err) {
    throw new Error(formatFirebaseUserMessage(err));
  }
}

export async function firebaseLogoutOwner(): Promise<void> {
  await signOut(firebaseAuth);
}

export async function firebaseChangeOwnerPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; revokedSessions: number }> {
  const user = firebaseAuth.currentUser;
  if (!user || !user.email) {
    throw new Error('You must be signed in with an email/password account to change the password.');
  }
  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
  if (!hasPasswordProvider) {
    throw new Error('Password changes are managed by Google for Google Sign-In accounts.');
  }
  try {
    const cred = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, cred);
    await updatePassword(user, newPassword);
    return { ok: true, revokedSessions: 0 };
  } catch (err) {
    throw new Error(formatFirebaseUserMessage(err));
  }
}

// ======================== ADMIN METHODS ========================

export async function firebaseFetchAdminOverview(): Promise<AdminOverviewPayload> {
  const state = await loadAdminState();
  const events = await listAnalyticsEvents(200);
  const activeRelease = state.apks.find((r) => r.isActive) ?? null;
  const totalPageViews = events.filter((e) => e.type === 'page_view').length;
  const totalModalOpens = events.filter((e) => e.type === 'download_modal').length;
  const totalDownloads =
    state.completedDownloadCount + events.filter((e) => e.type === 'download_start').length;

  return {
    totalPageViews,
    totalModalOpens,
    totalDownloads,
    totalUniqueDownloaders: state.uniqueDownloaderHashes.length,
    activeApk: activeRelease ? stripApkRecord(activeRelease) : null,
    totalReleases: state.apks.length,
    publishedUpdates: state.updates.filter((u) => u.published).length,
    totalUpdates: state.updates.length,
    publishedFeatures: state.features.filter((f) => f.published).length,
    totalFeatures: state.features.length,
    storageUsedBytes: state.apks.reduce((acc, item) => acc + (item.fileSizeBytes || 0), 0),
    recentAuditCount: state.auditLogs.length,
    dailySeries: buildDailySeriesFromEvents(events, 14).map((d) => ({
      date: d.date,
      views: d.views,
      downloads: d.downloads,
    })),
    recentAudit: [...state.auditLogs].reverse().slice(0, 8),
  };
}

export async function firebaseSaveAdminConfig(patch: Partial<SiteConfig>): Promise<{ config: SiteConfig }> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  state.config = {
    ...state.config,
    ...patch,
  };
  appendAudit(state, 'config_updated', email, `Updated sections: ${Object.keys(patch).join(', ')}`, 'ok');
  await saveAdminAndPublicState(state);
  return { config: state.config };
}

export async function firebaseUploadOfficialLogo(
  file: File
): Promise<{ logoUrl: string; isCustomLogo: boolean }> {
  const { email } = await assertOwnerAuthorized();
  const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
  if (!['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
    throw new Error('Only PNG, JPEG, or WebP logo images are supported.');
  }
  try {
    const fileRef = storageRef(firebaseStorage, `logos/logo-${makeUuid()}.${ext}`);
    await uploadBytesResumable(fileRef, file, { contentType: file.type || 'image/png' });
    const downloadUrl = await getDownloadURL(fileRef);
    const state = await loadAdminState();
    state.config.logoUrl = downloadUrl;
    state.config.isCustomLogo = true;
    appendAudit(state, 'logo_uploaded', email, `Uploaded official logo to Firebase Storage.`, 'ok');
    await saveAdminAndPublicState(state);
    return { logoUrl: downloadUrl, isCustomLogo: true };
  } catch (err) {
    throw new Error(formatFirebaseUserMessage(err));
  }
}

export async function firebaseResetOfficialLogo(): Promise<{ logoUrl: string; isCustomLogo: boolean }> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  state.config.logoUrl = DEFAULT_LOGO_URL;
  state.config.isCustomLogo = false;
  appendAudit(state, 'logo_reset', email, 'Restored default FLICK CHAT Shark logo.', 'ok');
  await saveAdminAndPublicState(state);
  return { logoUrl: DEFAULT_LOGO_URL, isCustomLogo: false };
}

export async function firebaseFetchAdminApks(): Promise<{
  apks: SafeApkRecord[];
  storageUsedBytes: number;
  uploadLimits: {
    maxFileSizeMb: number;
    maxBatchFiles: number;
    supportedFormats: readonly AndroidPackageFormat[];
  };
}> {
  const state = await loadAdminState();
  const apks = [...state.apks]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(stripApkRecord);
  return {
    apks,
    storageUsedBytes: state.apks.reduce((acc, item) => acc + (item.fileSizeBytes || 0), 0),
    uploadLimits: {
      maxFileSizeMb: state.security.uploadMaxFileSizeMb,
      maxBatchFiles: state.security.uploadMaxBatchFiles,
      supportedFormats: SUPPORTED_PACKAGE_FORMATS,
    },
  };
}

export async function firebaseSaveUploadLimits(payload: {
  uploadMaxFileSizeMb: number;
  uploadMaxBatchFiles: number;
}): Promise<{
  uploadLimits: {
    maxFileSizeMb: number;
    maxBatchFiles: number;
    supportedFormats: readonly AndroidPackageFormat[];
  };
}> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  state.security.uploadMaxFileSizeMb = payload.uploadMaxFileSizeMb;
  state.security.uploadMaxBatchFiles = payload.uploadMaxBatchFiles;
  appendAudit(
    state,
    'upload_limits_updated',
    email,
    `Updated upload limits: ${payload.uploadMaxFileSizeMb} MB max, ${payload.uploadMaxBatchFiles} files/batch.`,
    'ok'
  );
  await saveAdminAndPublicState(state);
  return {
    uploadLimits: {
      maxFileSizeMb: state.security.uploadMaxFileSizeMb,
      maxBatchFiles: state.security.uploadMaxBatchFiles,
      supportedFormats: SUPPORTED_PACKAGE_FORMATS,
    },
  };
}

export async function firebaseDownloadAdminPackage(id: string, filename: string): Promise<void> {
  const state = await loadAdminState();
  const release = state.apks.find((r) => r.id === id);
  if (!release || !release.externalUrl) {
    throw new Error('Download URL not available for this release.');
  }
  const a = document.createElement('a');
  a.href = release.externalUrl;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function firebaseUploadApkWithProgress(
  formData: FormData,
  onProgress: (percent: number) => void,
  replaceId?: string
): Promise<{ apk: SafeApkRecord }> {
  const { email } = await assertOwnerAuthorized();
  const file = formData.get('apk');
  if (!(file instanceof File)) {
    throw new Error('No Android package file selected.');
  }

  const format = getFormatFromName(file.name);
  const version = String(formData.get('version') || '1.0.2').trim();
  const apkFilename = String(formData.get('apkFilename') || file.name).trim();
  const variantRaw = String(formData.get('variant') || '').trim() as ApkVariant;
  const variant = variantRaw || detectVariantFromName(apkFilename, format);
  const releaseDate = String(formData.get('releaseDate') || new Date().toISOString().slice(0, 10));
  const releaseNotes = String(formData.get('releaseNotes') || '');
  const minAndroidVersion = String(formData.get('minAndroidVersion') || 'Android 8.0+');
  const publishNow = String(formData.get('publishNow') || 'false') === 'true';

  const sha256 = await computeSha256Hex(file);
  const path = `packages/${makeUuid()}-${apkFilename}`;
  const ref = storageRef(firebaseStorage, path);

  const downloadUrl = await new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(ref, file, {
      contentType: PACKAGE_FORMAT_META[format].mimeType,
    });
    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (err) => reject(new Error(formatFirebaseUserMessage(err))),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(new Error(formatFirebaseUserMessage(err)));
        }
      }
    );
  });

  const state = await loadAdminState();
  const now = new Date().toISOString();

  if (replaceId) {
    const target = state.apks.find((r) => r.id === replaceId);
    if (!target) throw new Error('Release to replace was not found.');
    target.sourceType = 'external';
    target.externalUrl = downloadUrl;
    target.packageFormat = format;
    target.variant = variant;
    target.directInstallable = PACKAGE_FORMAT_META[format].directInstallable;
    target.apkFilename = apkFilename;
    target.fileSizeBytes = file.size;
    target.sha256 = sha256;
    target.updatedAt = now;
    appendAudit(state, 'package_replaced', email, `Replaced v${target.version} binary via Firebase Storage.`, 'ok');
    await saveAdminAndPublicState(state);
    return { apk: stripApkRecord(target) };
  }

  if (publishNow) {
    for (const existing of state.apks) existing.isActive = false;
  }

  const record: ApkRelease = {
    id: makeUuid(),
    version,
    apkFilename,
    packageFormat: format,
    variant,
    directInstallable: PACKAGE_FORMAT_META[format].directInstallable,
    sourceType: 'external',
    externalUrl: downloadUrl,
    fileSizeBytes: file.size,
    sha256,
    mimeType: PACKAGE_FORMAT_META[format].mimeType,
    releaseDate,
    releaseNotes,
    androidPackageVerified: true,
    archiveEntriesCount: 0,
    minAndroidVersion,
    available: true,
    isActive: publishNow || state.apks.length === 0,
    downloadCount: 0,
    uniqueDownloaders: 0,
    uniqueDownloaderHashes: [],
    createdAt: now,
    updatedAt: now,
  };

  state.apks.push(record);
  appendAudit(state, 'package_uploaded', email, `Uploaded ${apkFilename} v${version} to Firebase Storage.`, 'ok');
  await saveAdminAndPublicState(state);
  return { apk: stripApkRecord(record) };
}

export async function firebaseCreateExternalApk(payload: {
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
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  if (payload.publishNow) {
    for (const existing of state.apks) existing.isActive = false;
  }
  const format = payload.packageFormat ?? getFormatFromName(payload.apkFilename);
  const now = new Date().toISOString();
  const record: ApkRelease = {
    id: makeUuid(),
    version: payload.version,
    apkFilename: payload.apkFilename,
    packageFormat: format,
    variant: payload.variant ?? detectVariantFromName(payload.apkFilename, format),
    directInstallable: PACKAGE_FORMAT_META[format].directInstallable,
    sourceType: 'external',
    externalUrl: payload.externalUrl,
    fileSizeBytes: payload.fileSizeBytes,
    sha256: payload.sha256,
    mimeType: PACKAGE_FORMAT_META[format].mimeType,
    releaseDate: payload.releaseDate,
    releaseNotes: payload.releaseNotes,
    androidPackageVerified: false,
    archiveEntriesCount: 0,
    minAndroidVersion: payload.minAndroidVersion,
    available: payload.available,
    isActive: payload.publishNow || state.apks.length === 0,
    downloadCount: 0,
    uniqueDownloaders: 0,
    uniqueDownloaderHashes: [],
    createdAt: now,
    updatedAt: now,
  };
  state.apks.push(record);
  appendAudit(state, 'package_external_added', email, `Added external release v${record.version}.`, 'ok');
  await saveAdminAndPublicState(state);
  return { apk: stripApkRecord(record) };
}

export async function firebaseUpdateApkMetadata(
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
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  const target = state.apks.find((r) => r.id === id);
  if (!target) throw new Error('Package release not found.');
  Object.assign(target, payload, { updatedAt: new Date().toISOString() });
  appendAudit(state, 'package_updated', email, `Updated metadata for v${target.version}.`, 'ok');
  await saveAdminAndPublicState(state);
  return { apk: stripApkRecord(target) };
}

export async function firebasePublishApkRelease(id: string): Promise<{ apk: SafeApkRecord }> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  const target = state.apks.find((r) => r.id === id);
  if (!target) throw new Error('Package release not found.');
  for (const r of state.apks) r.isActive = r.id === id;
  target.updatedAt = new Date().toISOString();
  appendAudit(state, 'package_published', email, `Set active release to v${target.version}.`, 'ok');
  await saveAdminAndPublicState(state);
  return { apk: stripApkRecord(target) };
}

export async function firebaseDeleteApkRelease(id: string): Promise<void> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  const idx = state.apks.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error('Package release not found.');
  const [removed] = state.apks.splice(idx, 1);
  if (removed.isActive && state.apks.length > 0) {
    state.apks[0].isActive = true;
  }
  appendAudit(state, 'package_deleted', email, `Deleted release v${removed.version}.`, 'warning');
  await saveAdminAndPublicState(state);
}

export async function firebaseFetchAdminUpdates(): Promise<{ updates: UpdateEntry[] }> {
  const state = await loadAdminState();
  return { updates: state.updates };
}

export async function firebaseCreateUpdateEntry(
  payload: Omit<UpdateEntry, 'id' | 'createdAt' | 'updatedAt'>
): Promise<{ update: UpdateEntry }> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  if (payload.isLatest) {
    for (const u of state.updates) u.isLatest = false;
  }
  const now = new Date().toISOString();
  const entry: UpdateEntry = {
    ...payload,
    id: makeUuid(),
    createdAt: now,
    updatedAt: now,
  };
  state.updates.unshift(entry);
  appendAudit(state, 'update_created', email, `Created update ${entry.version}.`, 'ok');
  await saveAdminAndPublicState(state);
  return { update: entry };
}

export async function firebaseModifyUpdateEntry(
  id: string,
  payload: Omit<UpdateEntry, 'id' | 'createdAt' | 'updatedAt'>
): Promise<{ update: UpdateEntry }> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  const target = state.updates.find((u) => u.id === id);
  if (!target) throw new Error('Update entry not found.');
  if (payload.isLatest) {
    for (const u of state.updates) u.isLatest = false;
  }
  Object.assign(target, payload, { updatedAt: new Date().toISOString() });
  appendAudit(state, 'update_modified', email, `Modified update ${target.version}.`, 'ok');
  await saveAdminAndPublicState(state);
  return { update: target };
}

export async function firebaseRemoveUpdateEntry(id: string): Promise<void> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  state.updates = state.updates.filter((u) => u.id !== id);
  appendAudit(state, 'update_deleted', email, `Removed update entry ${id}.`, 'warning');
  await saveAdminAndPublicState(state);
}

export async function firebaseFetchAdminFeatures(): Promise<{ features: FeatureItem[] }> {
  const state = await loadAdminState();
  return { features: state.features };
}

export async function firebaseCreateFeatureItem(
  payload: Omit<FeatureItem, 'id'>
): Promise<{ feature: FeatureItem }> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  const feature: FeatureItem = { ...payload, id: makeUuid() };
  state.features.push(feature);
  appendAudit(state, 'feature_created', email, `Added feature ${feature.title}.`, 'ok');
  await saveAdminAndPublicState(state);
  return { feature };
}

export async function firebaseModifyFeatureItem(
  id: string,
  payload: Omit<FeatureItem, 'id'>
): Promise<{ feature: FeatureItem }> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  const target = state.features.find((f) => f.id === id);
  if (!target) throw new Error('Feature item not found.');
  Object.assign(target, payload);
  appendAudit(state, 'feature_updated', email, `Updated feature ${target.title}.`, 'ok');
  await saveAdminAndPublicState(state);
  return { feature: target };
}

export async function firebaseRemoveFeatureItem(id: string): Promise<void> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  state.features = state.features.filter((f) => f.id !== id);
  appendAudit(state, 'feature_deleted', email, `Removed feature ${id}.`, 'warning');
  await saveAdminAndPublicState(state);
}

export async function firebaseFetchAdminComparison(): Promise<{
  config: ComparisonConfig;
  entries: ComparisonEntry[];
}> {
  const state = await loadAdminState();
  return { config: state.comparisonConfig, entries: state.comparisonEntries };
}

export async function firebaseSaveComparisonConfig(
  config: ComparisonConfig
): Promise<{ config: ComparisonConfig }> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  state.comparisonConfig = config;
  appendAudit(state, 'comparison_config_updated', email, 'Updated comparison headers.', 'ok');
  await saveAdminAndPublicState(state);
  return { config: state.comparisonConfig };
}

export async function firebaseCreateComparisonRow(
  payload: Omit<ComparisonEntry, 'id'>
): Promise<{ entry: ComparisonEntry }> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  const entry: ComparisonEntry = { ...payload, id: makeUuid() };
  state.comparisonEntries.push(entry);
  appendAudit(state, 'comparison_row_created', email, `Added comparison row ${entry.feature}.`, 'ok');
  await saveAdminAndPublicState(state);
  return { entry };
}

export async function firebaseModifyComparisonRow(
  id: string,
  payload: Omit<ComparisonEntry, 'id'>
): Promise<{ entry: ComparisonEntry }> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  const target = state.comparisonEntries.find((c) => c.id === id);
  if (!target) throw new Error('Comparison row not found.');
  Object.assign(target, payload);
  appendAudit(state, 'comparison_row_updated', email, `Updated comparison row ${target.feature}.`, 'ok');
  await saveAdminAndPublicState(state);
  return { entry: target };
}

export async function firebaseRemoveComparisonRow(id: string): Promise<void> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  state.comparisonEntries = state.comparisonEntries.filter((c) => c.id !== id);
  appendAudit(state, 'comparison_row_deleted', email, `Removed comparison row ${id}.`, 'warning');
  await saveAdminAndPublicState(state);
}

export async function firebaseFetchAdminAnalytics(): Promise<AnalyticsSummaryPayload> {
  await assertOwnerAuthorized();
  const events = await listAnalyticsEvents(200);
  const pageMap = new Map<string, number>();
  const platformMap = new Map<string, number>();

  for (const e of events) {
    if (e.type === 'page_view') {
      pageMap.set(e.page, (pageMap.get(e.page) || 0) + 1);
    }
    platformMap.set(e.platform, (platformMap.get(e.platform) || 0) + 1);
  }

  return {
    totalPageViews: events.filter((e) => e.type === 'page_view').length,
    totalModalOpens: events.filter((e) => e.type === 'download_modal').length,
    totalDownloads: events.filter((e) => e.type === 'download_start').length,
    pageBreakdown: Array.from(pageMap.entries()).map(([page, count]) => ({ page, count })),
    platformBreakdown: Array.from(platformMap.entries()).map(([platform, count]) => ({ platform, count })),
    dailySeries: buildDailySeriesFromEvents(events, 14),
    recentEvents: events.slice(0, 30),
  };
}

export async function firebaseResetAdminAnalytics(): Promise<void> {
  const { email } = await assertOwnerAuthorized();
  const snap = await getDocs(query(collection(firestoreDb, 'analytics_events'), limit(200)));
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  const state = await loadAdminState();
  state.completedDownloadCount = 0;
  state.uniqueDownloaderHashes = [];
  appendAudit(state, 'analytics_reset', email, 'Cleared Firebase analytics events.', 'warning');
  await saveAdminAndPublicState(state);
}

export async function firebaseFetchAdminSecurity(): Promise<{
  settings: SecuritySettings;
  activeSessionCount: number;
  envManaged: boolean;
  auditLogs: AuditLogEntry[];
}> {
  const state = await loadAdminState();
  return {
    settings: state.security,
    activeSessionCount: 1,
    envManaged: false,
    auditLogs: [...state.auditLogs].reverse(),
  };
}

export async function firebaseSaveAdminSecurity(
  settings: SecuritySettings
): Promise<{ settings: SecuritySettings }> {
  const { email } = await assertOwnerAuthorized();
  const state = await loadAdminState();
  state.security = settings;
  appendAudit(state, 'security_updated', email, 'Updated security policy settings.', 'ok');
  await saveAdminAndPublicState(state);
  return { settings: state.security };
}

export async function firebaseRevokeOtherSessions(): Promise<{
  ok: boolean;
  revoked: number;
  activeSessionCount: number;
}> {
  await assertOwnerAuthorized();
  return { ok: true, revoked: 0, activeSessionCount: 1 };
}

export async function firebaseDownloadBackupJson(): Promise<void> {
  const state = await loadAdminState();
  const backup: BackupPayload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    config: state.config,
    updates: state.updates,
    features: state.features,
    comparisonConfig: state.comparisonConfig,
    comparisonEntries: state.comparisonEntries,
    security: state.security,
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `flick-chat-firebase-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function firebaseRestoreBackupJson(
  payload: unknown
): Promise<{ ok: boolean; config: SiteConfig }> {
  const { email } = await assertOwnerAuthorized();
  const parsed = payload as Partial<BackupPayload>;
  if (!parsed || typeof parsed !== 'object' || !parsed.config) {
    throw new Error('Invalid backup JSON payload.');
  }
  const state = await loadAdminState();
  state.config = parsed.config;
  if (Array.isArray(parsed.updates)) state.updates = parsed.updates;
  if (Array.isArray(parsed.features)) state.features = parsed.features;
  if (parsed.comparisonConfig) state.comparisonConfig = parsed.comparisonConfig;
  if (Array.isArray(parsed.comparisonEntries)) state.comparisonEntries = parsed.comparisonEntries;
  if (parsed.security) state.security = parsed.security;
  appendAudit(state, 'backup_restored', email, 'Restored configuration from backup JSON.', 'ok');
  await saveAdminAndPublicState(state);
  return { ok: true, config: state.config };
}
