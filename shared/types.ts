import { z } from 'zod';

export type PublicPageId = 'home' | 'download' | 'updates' | 'features' | 'compare';

export type OwnerSectionId =
  | 'dashboard'
  | 'appearance'
  | 'logo'
  | 'apk'
  | 'download-settings'
  | 'homepage'
  | 'navigation'
  | 'updates'
  | 'features'
  | 'about'
  | 'discord'
  | 'comparison'
  | 'animation'
  | 'seo'
  | 'analytics'
  | 'security'
  | 'backup'
  | 'preview';

export interface AppearanceSettings {
  primaryBackground: string;
  secondaryBackground: string;
  cardBackground: string;
  borderOpacity: number; // 0.05 to 0.35
  borderRadius: 'sharp' | 'rounded' | 'soft';
  accentMode: 'monochrome' | 'high-contrast';
  showSubtleGrid: boolean;
}

export interface HomepageContent {
  title: string;
  tagline: string;
  subtitle: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  showcaseImageUrl: string;
  showAboutSection: boolean;
  showInfoCards: boolean;
  showFeaturePreview: boolean;
  showLatestUpdateBanner: boolean;
}

export interface AboutContent {
  heading: string;
  lead: string;
  paragraphs: string[];
  platformLabel: string;
  supportNote: string;
}

export interface NavItemConfig {
  id: string;
  label: string;
  pageId?: PublicPageId;
  externalUrl?: string;
  enabled: boolean;
  order: number;
}

export interface DiscordSettings {
  enabled: boolean;
  label: string;
  inviteUrl: string;
  description: string;
}

export interface AnimationSettings {
  introEnabled: boolean;
  introOncePerSession: boolean;
  introDurationMs: number; // 2000 to 4000
  introTitle: string;
  allowSkipIntro: boolean;
  microInteractionsEnabled: boolean;
  pageTransitionsEnabled: boolean;
}

export interface SeoSettings {
  siteName: string;
  metaTitle: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
  keywords: string;
}

export interface DownloadSettings {
  downloadsEnabled: boolean;
  appDisplayName: string;
  appShortDescription: string;
  installSteps: string[];
  unavailableMessage: string;
  modalNotice: string;
  showChecksum: boolean;
  showReleaseHistory: boolean;
  minAndroidVersion: string;
  architectureNote: string;
}

export interface LegalSettings {
  footerTagline: string;
  copyrightText: string;
  privacyTitle: string;
  privacyContent: string;
  termsTitle: string;
  termsContent: string;
}

export interface SiteConfig {
  siteName: string;
  logoUrl: string;
  logoAlt: string;
  isCustomLogo: boolean;
  appearance: AppearanceSettings;
  homepage: HomepageContent;
  about: AboutContent;
  navigation: NavItemConfig[];
  discord: DiscordSettings;
  animation: AnimationSettings;
  seo: SeoSettings;
  downloadSettings: DownloadSettings;
  legal: LegalSettings;
}

export type AndroidPackageFormat = 'apk' | 'xapk' | 'apks' | 'apkm' | 'aab';

export type ApkVariant =
  | 'universal'
  | 'split'
  | 'arm64-v8a'
  | 'armeabi-v7a'
  | 'x86_64'
  | 'x86'
  | 'bundle'
  | 'other';

export const SUPPORTED_PACKAGE_FORMATS: readonly AndroidPackageFormat[] = [
  'apk',
  'xapk',
  'apks',
  'apkm',
  'aab',
];

export const APK_VARIANT_OPTIONS: ReadonlyArray<{ value: ApkVariant; label: string }> = [
  { value: 'universal', label: 'Universal' },
  { value: 'split', label: 'Split APK set' },
  { value: 'arm64-v8a', label: 'arm64-v8a' },
  { value: 'armeabi-v7a', label: 'armeabi-v7a' },
  { value: 'x86_64', label: 'x86_64' },
  { value: 'x86', label: 'x86' },
  { value: 'bundle', label: 'App Bundle' },
  { value: 'other', label: 'Other' },
];

export const PACKAGE_FORMAT_META: Record<
  AndroidPackageFormat,
  {
    label: string;
    ext: string;
    mimeType: string;
    directInstallable: boolean;
    installNote: string;
  }
> = {
  apk: {
    label: 'APK',
    ext: '.apk',
    mimeType: 'application/vnd.android.package-archive',
    directInstallable: true,
    installNote: 'Standard Android package. Can be installed directly on supported Android devices.',
  },
  xapk: {
    label: 'XAPK',
    ext: '.xapk',
    mimeType: 'application/octet-stream',
    directInstallable: false,
    installNote:
      'Split/bundled package containing APK splits and assets. Requires a compatible installer (such as XAPK Installer or APKPure) — Android cannot install .xapk directly.',
  },
  apks: {
    label: 'APKS',
    ext: '.apks',
    mimeType: 'application/octet-stream',
    directInstallable: false,
    installNote:
      'Split APK archive. Requires a split-package installer (such as SAI — Split APKs Installer) — Android cannot install .apks directly.',
  },
  apkm: {
    label: 'APKM',
    ext: '.apkm',
    mimeType: 'application/octet-stream',
    directInstallable: false,
    installNote:
      'Split APK bundle format. Requires a compatible bundle installer (such as APKMirror Installer) — Android cannot install .apkm directly.',
  },
  aab: {
    label: 'AAB',
    ext: '.aab',
    mimeType: 'application/octet-stream',
    directInstallable: false,
    installNote:
      'Google Play Android App Bundle for distribution/publishing. Not directly installable on Android phones without converting via bundletool or uploading to Google Play.',
  },
};

export interface ApkRelease {
  id: string;
  version: string;
  apkFilename: string;
  packageFormat: AndroidPackageFormat;
  variant: ApkVariant;
  directInstallable: boolean;
  sourceType: 'uploaded' | 'external';
  storedFilename?: string; // server-only UUID filename on disk
  externalUrl?: string;
  fileSizeBytes: number;
  sha256: string;
  mimeType: string;
  releaseDate: string;
  releaseNotes: string;
  androidPackageVerified: boolean;
  archiveEntriesCount: number;
  minAndroidVersion: string;
  available: boolean;
  isActive: boolean;
  downloadCount: number;
  uniqueDownloaders?: number;
  uniqueDownloaderHashes?: string[]; // server-only HMAC digests (never exposed publicly)
  createdAt: string;
  updatedAt: string;
}

export interface PublicApkInfo {
  id: string;
  version: string;
  apkFilename: string;
  packageFormat: AndroidPackageFormat;
  variant: ApkVariant;
  directInstallable: boolean;
  sourceType: 'uploaded' | 'external';
  downloadUrl: string;
  fileSizeBytes: number;
  sha256: string;
  releaseDate: string;
  releaseNotes: string;
  androidPackageVerified: boolean;
  minAndroidVersion: string;
  available: boolean;
  downloadCount: number;
}

export interface PublicSiteStats {
  totalDownloaders: number;
  totalCompletedDownloads: number;
  uniqueTrackingReliable: boolean;
  latestReleaseDate: string | null;
  latestReleaseVersion: string | null;
  latestReleaseSource: 'package' | 'update' | null;
}

export interface UpdateEntry {
  id: string;
  version: string;
  title: string;
  releaseDate: string;
  summary: string;
  newFeatures: string[];
  bugFixes: string[];
  improvements: string[];
  published: boolean;
  isLatest: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FeatureItem {
  id: string;
  title: string;
  category: 'Messaging' | 'Voice & Video' | 'Community' | 'Customization' | 'Experience';
  description: string;
  detail: string;
  iconKey:
    | 'message'
    | 'lock'
    | 'users'
    | 'mic'
    | 'video'
    | 'smile'
    | 'palette'
    | 'sparkles'
    | 'bell'
    | 'moon'
    | 'shield'
    | 'zap';
  imageUrl?: string;
  featured: boolean;
  published: boolean;
  order: number;
}

export interface ComparisonEntry {
  id: string;
  feature: string;
  description: string;
  flickChat: string;
  otherAppOneName: string;
  otherAppOneValue: string;
  otherAppTwoName: string;
  otherAppTwoValue: string;
  order: number;
  published: boolean;
}

export interface ComparisonConfig {
  heading: string;
  subtitle: string;
  disclaimer: string;
  appOneLabel: string;
  appTwoLabel: string;
}

export interface AnalyticsEvent {
  id: string;
  type: 'page_view' | 'download_modal' | 'download_start';
  page: string;
  platform: 'Android' | 'iOS' | 'Desktop' | 'Other';
  releaseVersion?: string;
  timestamp: string;
}

export interface SecuritySettings {
  maxLoginAttempts: number;
  lockoutMinutes: number;
  sessionTtlHours: number;
  publicApiRateLimitPerMin: number;
  downloadRateLimitPerMin: number;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowExternalApkUrls: boolean;
  uploadMaxFileSizeMb: number;
  uploadMaxBatchFiles: number;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  actor: string;
  detail: string;
  status: 'ok' | 'warning' | 'blocked';
  timestamp: string;
}

export interface AuthStatus {
  setupRequired: boolean;
  authenticated: boolean;
  ownerEmail?: string;
  sessionExpiresAt?: string;
  envManaged: boolean;
}

export interface PublicSitePayload {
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
}

export interface AdminOverviewPayload {
  totalPageViews: number;
  totalModalOpens: number;
  totalDownloads: number;
  totalUniqueDownloaders?: number;
  activeApk: Omit<ApkRelease, 'storedFilename' | 'uniqueDownloaderHashes'> | null;
  totalReleases: number;
  publishedUpdates: number;
  totalUpdates: number;
  publishedFeatures: number;
  totalFeatures: number;
  storageUsedBytes: number;
  recentAuditCount: number;
  dailySeries: Array<{
    date: string;
    views: number;
    downloads: number;
  }>;
  recentAudit: AuditLogEntry[];
}

export interface AnalyticsSummaryPayload {
  totalPageViews: number;
  totalModalOpens: number;
  totalDownloads: number;
  pageBreakdown: Array<{ page: string; count: number }>;
  platformBreakdown: Array<{ platform: string; count: number }>;
  dailySeries: Array<{ date: string; views: number; modalOpens: number; downloads: number }>;
  recentEvents: AnalyticsEvent[];
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  config: SiteConfig;
  updates: UpdateEntry[];
  features: FeatureItem[];
  comparisonConfig: ComparisonConfig;
  comparisonEntries: ComparisonEntry[];
  security: SecuritySettings;
}

// ---------- Shared Zod validation schemas ----------

export const safeUrlSchema = z
  .string()
  .trim()
  .max(600)
  .refine(
    (val) => {
      if (val === '') return true;
      if ((val.startsWith('/') || val.startsWith('./')) && !val.startsWith('//')) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL must start with https://, http://, or a relative / path.' }
  );

export const externalHttpUrlSchema = z
  .string()
  .trim()
  .min(1, 'URL is required.')
  .max(600)
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL must be a valid http:// or https:// address.' }
  );

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code like #000000.');

export const navItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(40),
  pageId: z.enum(['home', 'download', 'updates', 'features', 'compare']).optional(),
  externalUrl: safeUrlSchema.optional(),
  enabled: z.boolean(),
  order: z.number().int().min(0).max(100),
});

export const siteConfigUpdateSchema = z.object({
  siteName: z.string().trim().min(1).max(60).optional(),
  logoUrl: safeUrlSchema.optional(),
  logoAlt: z.string().trim().min(1).max(120).optional(),
  isCustomLogo: z.boolean().optional(),
  appearance: z
    .object({
      primaryBackground: hexColorSchema,
      secondaryBackground: hexColorSchema,
      cardBackground: hexColorSchema,
      borderOpacity: z.number().min(0.04).max(0.4),
      borderRadius: z.enum(['sharp', 'rounded', 'soft']),
      accentMode: z.enum(['monochrome', 'high-contrast']),
      showSubtleGrid: z.boolean(),
    })
    .optional(),
  homepage: z
    .object({
      title: z.string().trim().min(1).max(80),
      tagline: z.string().trim().min(1).max(140),
      subtitle: z.string().trim().min(1).max(280),
      primaryCtaLabel: z.string().trim().min(1).max(40),
      secondaryCtaLabel: z.string().trim().min(1).max(40),
      showcaseImageUrl: safeUrlSchema,
      showAboutSection: z.boolean(),
      showInfoCards: z.boolean(),
      showFeaturePreview: z.boolean(),
      showLatestUpdateBanner: z.boolean(),
    })
    .optional(),
  about: z
    .object({
      heading: z.string().trim().min(1).max(100),
      lead: z.string().trim().min(1).max(260),
      paragraphs: z.array(z.string().trim().min(1).max(800)).max(6),
      platformLabel: z.string().trim().min(1).max(80),
      supportNote: z.string().trim().max(260),
    })
    .optional(),
  navigation: z.array(navItemSchema).max(12).optional(),
  discord: z
    .object({
      enabled: z.boolean(),
      label: z.string().trim().min(1).max(40),
      inviteUrl: safeUrlSchema,
      description: z.string().trim().max(240),
    })
    .optional(),
  animation: z
    .object({
      introEnabled: z.boolean(),
      introOncePerSession: z.boolean(),
      introDurationMs: z.number().int().min(2000).max(4000),
      introTitle: z.string().trim().min(1).max(60),
      allowSkipIntro: z.boolean(),
      microInteractionsEnabled: z.boolean(),
      pageTransitionsEnabled: z.boolean(),
    })
    .optional(),
  seo: z
    .object({
      siteName: z.string().trim().min(1).max(60),
      metaTitle: z.string().trim().min(1).max(120),
      metaDescription: z.string().trim().min(1).max(320),
      ogTitle: z.string().trim().min(1).max(120),
      ogDescription: z.string().trim().min(1).max(320),
      ogImageUrl: safeUrlSchema,
      keywords: z.string().trim().max(320),
    })
    .optional(),
  downloadSettings: z
    .object({
      downloadsEnabled: z.boolean(),
      appDisplayName: z.string().trim().min(1).max(60),
      appShortDescription: z.string().trim().min(1).max(280),
      installSteps: z.array(z.string().trim().min(1).max(220)).max(8),
      unavailableMessage: z.string().trim().min(1).max(300),
      modalNotice: z.string().trim().max(280),
      showChecksum: z.boolean(),
      showReleaseHistory: z.boolean(),
      minAndroidVersion: z.string().trim().min(1).max(40),
      architectureNote: z.string().trim().max(80),
    })
    .optional(),
  legal: z
    .object({
      footerTagline: z.string().trim().min(1).max(120),
      copyrightText: z.string().trim().min(1).max(140),
      privacyTitle: z.string().trim().min(1).max(80),
      privacyContent: z.string().trim().min(1).max(6000),
      termsTitle: z.string().trim().min(1).max(80),
      termsContent: z.string().trim().min(1).max(6000),
    })
    .optional(),
});

export const updateEntrySchema = z.object({
  version: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(100),
  releaseDate: z.string().trim().min(1).max(40),
  summary: z.string().trim().min(1).max(500),
  newFeatures: z.array(z.string().trim().min(1).max(240)).max(20),
  bugFixes: z.array(z.string().trim().min(1).max(240)).max(20),
  improvements: z.array(z.string().trim().min(1).max(240)).max(20),
  published: z.boolean(),
  isLatest: z.boolean().optional(),
});

export const featureItemSchema = z.object({
  title: z.string().trim().min(1).max(80),
  category: z.enum(['Messaging', 'Voice & Video', 'Community', 'Customization', 'Experience']),
  description: z.string().trim().min(1).max(220),
  detail: z.string().trim().max(500),
  iconKey: z.enum([
    'message',
    'lock',
    'users',
    'mic',
    'video',
    'smile',
    'palette',
    'sparkles',
    'bell',
    'moon',
    'shield',
    'zap',
  ]),
  imageUrl: safeUrlSchema.optional(),
  featured: z.boolean(),
  published: z.boolean(),
  order: z.number().int().min(0).max(500),
});

export const comparisonEntrySchema = z.object({
  feature: z.string().trim().min(1).max(80),
  description: z.string().trim().max(220),
  flickChat: z.string().trim().min(1).max(80),
  otherAppOneName: z.string().trim().max(60).optional().default('Platform A'),
  otherAppOneValue: z.string().trim().min(1).max(80),
  otherAppTwoName: z.string().trim().max(60).optional().default('Platform B'),
  otherAppTwoValue: z.string().trim().min(1).max(80),
  order: z.number().int().min(0).max(500),
  published: z.boolean(),
});

export const comparisonConfigSchema = z.object({
  heading: z.string().trim().min(1).max(100),
  subtitle: z.string().trim().min(1).max(300),
  disclaimer: z.string().trim().max(320),
  appOneLabel: z.string().trim().min(1).max(40),
  appTwoLabel: z.string().trim().min(1).max(40),
});

export const packageFormatSchema = z.enum(['apk', 'xapk', 'apks', 'apkm', 'aab']);

export const packageVariantSchema = z.enum([
  'universal',
  'split',
  'arm64-v8a',
  'armeabi-v7a',
  'x86_64',
  'x86',
  'bundle',
  'other',
]);

export const uploadLimitsSchema = z.object({
  uploadMaxFileSizeMb: z.number().int().min(10).max(1024),
  uploadMaxBatchFiles: z.number().int().min(1).max(20),
});

export const securitySettingsSchema = z.object({
  maxLoginAttempts: z.number().int().min(3).max(20),
  lockoutMinutes: z.number().int().min(1).max(120),
  sessionTtlHours: z.number().int().min(1).max(168),
  publicApiRateLimitPerMin: z.number().int().min(20).max(600),
  downloadRateLimitPerMin: z.number().int().min(5).max(300),
  maintenanceMode: z.boolean(),
  maintenanceMessage: z.string().trim().min(1).max(300),
  allowExternalApkUrls: z.boolean(),
  uploadMaxFileSizeMb: z.number().int().min(10).max(1024).default(250),
  uploadMaxBatchFiles: z.number().int().min(1).max(20).default(8),
});

export const trackEventSchema = z.object({
  type: z.enum(['page_view', 'download_modal']),
  page: z.string().trim().min(1).max(40),
});

export const apkMetadataUpdateSchema = z.object({
  version: z.string().trim().min(1).max(40).optional(),
  apkFilename: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .regex(
      /^[a-zA-Z0-9._-]+\.(apk|xapk|apks|apkm|aab)$/i,
      'Filename must end in .apk, .xapk, .apks, .apkm, or .aab and use safe characters only.'
    )
    .optional(),
  variant: packageVariantSchema.optional(),
  releaseDate: z.string().trim().min(1).max(40).optional(),
  releaseNotes: z.string().trim().max(2000).optional(),
  externalUrl: safeUrlSchema.optional(),
  minAndroidVersion: z.string().trim().min(1).max(40).optional(),
  available: z.boolean().optional(),
});

export const apkExternalCreateSchema = z.object({
  version: z.string().trim().min(1).max(40),
  apkFilename: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .regex(
      /^[a-zA-Z0-9._-]+\.(apk|xapk|apks|apkm|aab)$/i,
      'Filename must end in .apk, .xapk, .apks, .apkm, or .aab and use safe characters only.'
    ),
  packageFormat: packageFormatSchema.optional(),
  variant: packageVariantSchema.optional().default('universal'),
  externalUrl: externalHttpUrlSchema,
  fileSizeBytes: z.number().int().min(0).max(2 * 1024 * 1024 * 1024).default(0),
  sha256: z.string().trim().max(128).optional().default(''),
  releaseDate: z.string().trim().min(1).max(40),
  releaseNotes: z.string().trim().max(2000).default(''),
  minAndroidVersion: z.string().trim().min(1).max(40).default('Android 8.0+'),
  available: z.boolean().default(true),
  publishNow: z.boolean().default(false),
});

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Not specified';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(index === 0 ? 0 : value >= 10 ? 1 : 2)} ${units[index]}`;
}
