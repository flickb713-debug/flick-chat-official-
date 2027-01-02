// server.ts
import "dotenv/config";
import crypto2 from "crypto";
import express from "express";
import fs2 from "fs";
import multer from "multer";
import path2 from "path";
import { z as z2 } from "zod";

// shared/types.ts
import { z } from "zod";
var SUPPORTED_PACKAGE_FORMATS = [
  "apk",
  "xapk",
  "apks",
  "apkm",
  "aab"
];
var PACKAGE_FORMAT_META = {
  apk: {
    label: "APK",
    ext: ".apk",
    mimeType: "application/vnd.android.package-archive",
    directInstallable: true,
    installNote: "Standard Android package. Can be installed directly on supported Android devices."
  },
  xapk: {
    label: "XAPK",
    ext: ".xapk",
    mimeType: "application/octet-stream",
    directInstallable: false,
    installNote: "Split/bundled package containing APK splits and assets. Requires a compatible installer (such as XAPK Installer or APKPure) \u2014 Android cannot install .xapk directly."
  },
  apks: {
    label: "APKS",
    ext: ".apks",
    mimeType: "application/octet-stream",
    directInstallable: false,
    installNote: "Split APK archive. Requires a split-package installer (such as SAI \u2014 Split APKs Installer) \u2014 Android cannot install .apks directly."
  },
  apkm: {
    label: "APKM",
    ext: ".apkm",
    mimeType: "application/octet-stream",
    directInstallable: false,
    installNote: "Split APK bundle format. Requires a compatible bundle installer (such as APKMirror Installer) \u2014 Android cannot install .apkm directly."
  },
  aab: {
    label: "AAB",
    ext: ".aab",
    mimeType: "application/octet-stream",
    directInstallable: false,
    installNote: "Google Play Android App Bundle for distribution/publishing. Not directly installable on Android phones without converting via bundletool or uploading to Google Play."
  }
};
var safeUrlSchema = z.string().trim().max(600).refine(
  (val) => {
    if (val === "") return true;
    if ((val.startsWith("/") || val.startsWith("./")) && !val.startsWith("//")) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  },
  { message: "URL must start with https://, http://, or a relative / path." }
);
var externalHttpUrlSchema = z.string().trim().min(1, "URL is required.").max(600).refine(
  (val) => {
    try {
      const parsed = new URL(val);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  },
  { message: "URL must be a valid http:// or https:// address." }
);
var hexColorSchema = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex code like #000000.");
var navItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(40),
  pageId: z.enum(["home", "download", "updates", "features", "compare"]).optional(),
  externalUrl: safeUrlSchema.optional(),
  enabled: z.boolean(),
  order: z.number().int().min(0).max(100)
});
var siteConfigUpdateSchema = z.object({
  siteName: z.string().trim().min(1).max(60).optional(),
  logoUrl: safeUrlSchema.optional(),
  logoAlt: z.string().trim().min(1).max(120).optional(),
  isCustomLogo: z.boolean().optional(),
  appearance: z.object({
    primaryBackground: hexColorSchema,
    secondaryBackground: hexColorSchema,
    cardBackground: hexColorSchema,
    borderOpacity: z.number().min(0.04).max(0.4),
    borderRadius: z.enum(["sharp", "rounded", "soft"]),
    accentMode: z.enum(["monochrome", "high-contrast"]),
    showSubtleGrid: z.boolean()
  }).optional(),
  homepage: z.object({
    title: z.string().trim().min(1).max(80),
    tagline: z.string().trim().min(1).max(140),
    subtitle: z.string().trim().min(1).max(280),
    primaryCtaLabel: z.string().trim().min(1).max(40),
    secondaryCtaLabel: z.string().trim().min(1).max(40),
    showcaseImageUrl: safeUrlSchema,
    showAboutSection: z.boolean(),
    showInfoCards: z.boolean(),
    showFeaturePreview: z.boolean(),
    showLatestUpdateBanner: z.boolean()
  }).optional(),
  about: z.object({
    heading: z.string().trim().min(1).max(100),
    lead: z.string().trim().min(1).max(260),
    paragraphs: z.array(z.string().trim().min(1).max(800)).max(6),
    platformLabel: z.string().trim().min(1).max(80),
    supportNote: z.string().trim().max(260)
  }).optional(),
  navigation: z.array(navItemSchema).max(12).optional(),
  discord: z.object({
    enabled: z.boolean(),
    label: z.string().trim().min(1).max(40),
    inviteUrl: safeUrlSchema,
    description: z.string().trim().max(240)
  }).optional(),
  animation: z.object({
    introEnabled: z.boolean(),
    introOncePerSession: z.boolean(),
    introDurationMs: z.number().int().min(2e3).max(4e3),
    introTitle: z.string().trim().min(1).max(60),
    allowSkipIntro: z.boolean(),
    microInteractionsEnabled: z.boolean(),
    pageTransitionsEnabled: z.boolean()
  }).optional(),
  seo: z.object({
    siteName: z.string().trim().min(1).max(60),
    metaTitle: z.string().trim().min(1).max(120),
    metaDescription: z.string().trim().min(1).max(320),
    ogTitle: z.string().trim().min(1).max(120),
    ogDescription: z.string().trim().min(1).max(320),
    ogImageUrl: safeUrlSchema,
    keywords: z.string().trim().max(320)
  }).optional(),
  downloadSettings: z.object({
    downloadsEnabled: z.boolean(),
    appDisplayName: z.string().trim().min(1).max(60),
    appShortDescription: z.string().trim().min(1).max(280),
    installSteps: z.array(z.string().trim().min(1).max(220)).max(8),
    unavailableMessage: z.string().trim().min(1).max(300),
    modalNotice: z.string().trim().max(280),
    showChecksum: z.boolean(),
    showReleaseHistory: z.boolean(),
    minAndroidVersion: z.string().trim().min(1).max(40),
    architectureNote: z.string().trim().max(80)
  }).optional(),
  legal: z.object({
    footerTagline: z.string().trim().min(1).max(120),
    copyrightText: z.string().trim().min(1).max(140),
    privacyTitle: z.string().trim().min(1).max(80),
    privacyContent: z.string().trim().min(1).max(6e3),
    termsTitle: z.string().trim().min(1).max(80),
    termsContent: z.string().trim().min(1).max(6e3)
  }).optional()
});
var updateEntrySchema = z.object({
  version: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(100),
  releaseDate: z.string().trim().min(1).max(40),
  summary: z.string().trim().min(1).max(500),
  newFeatures: z.array(z.string().trim().min(1).max(240)).max(20),
  bugFixes: z.array(z.string().trim().min(1).max(240)).max(20),
  improvements: z.array(z.string().trim().min(1).max(240)).max(20),
  published: z.boolean(),
  isLatest: z.boolean().optional()
});
var featureItemSchema = z.object({
  title: z.string().trim().min(1).max(80),
  category: z.enum(["Messaging", "Voice & Video", "Community", "Customization", "Experience"]),
  description: z.string().trim().min(1).max(220),
  detail: z.string().trim().max(500),
  iconKey: z.enum([
    "message",
    "lock",
    "users",
    "mic",
    "video",
    "smile",
    "palette",
    "sparkles",
    "bell",
    "moon",
    "shield",
    "zap"
  ]),
  imageUrl: safeUrlSchema.optional(),
  featured: z.boolean(),
  published: z.boolean(),
  order: z.number().int().min(0).max(500)
});
var comparisonEntrySchema = z.object({
  feature: z.string().trim().min(1).max(80),
  description: z.string().trim().max(220),
  flickChat: z.string().trim().min(1).max(80),
  otherAppOneName: z.string().trim().max(60).optional().default("Platform A"),
  otherAppOneValue: z.string().trim().min(1).max(80),
  otherAppTwoName: z.string().trim().max(60).optional().default("Platform B"),
  otherAppTwoValue: z.string().trim().min(1).max(80),
  order: z.number().int().min(0).max(500),
  published: z.boolean()
});
var comparisonConfigSchema = z.object({
  heading: z.string().trim().min(1).max(100),
  subtitle: z.string().trim().min(1).max(300),
  disclaimer: z.string().trim().max(320),
  appOneLabel: z.string().trim().min(1).max(40),
  appTwoLabel: z.string().trim().min(1).max(40)
});
var packageFormatSchema = z.enum(["apk", "xapk", "apks", "apkm", "aab"]);
var packageVariantSchema = z.enum([
  "universal",
  "split",
  "arm64-v8a",
  "armeabi-v7a",
  "x86_64",
  "x86",
  "bundle",
  "other"
]);
var uploadLimitsSchema = z.object({
  uploadMaxFileSizeMb: z.number().int().min(10).max(1024),
  uploadMaxBatchFiles: z.number().int().min(1).max(20)
});
var securitySettingsSchema = z.object({
  maxLoginAttempts: z.number().int().min(3).max(20),
  lockoutMinutes: z.number().int().min(1).max(120),
  sessionTtlHours: z.number().int().min(1).max(168),
  publicApiRateLimitPerMin: z.number().int().min(20).max(600),
  downloadRateLimitPerMin: z.number().int().min(5).max(300),
  maintenanceMode: z.boolean(),
  maintenanceMessage: z.string().trim().min(1).max(300),
  allowExternalApkUrls: z.boolean(),
  uploadMaxFileSizeMb: z.number().int().min(10).max(1024).default(250),
  uploadMaxBatchFiles: z.number().int().min(1).max(20).default(8)
});
var trackEventSchema = z.object({
  type: z.enum(["page_view", "download_modal"]),
  page: z.string().trim().min(1).max(40)
});
var apkMetadataUpdateSchema = z.object({
  version: z.string().trim().min(1).max(40).optional(),
  apkFilename: z.string().trim().min(1).max(160).regex(
    /^[a-zA-Z0-9._-]+\.(apk|xapk|apks|apkm|aab)$/i,
    "Filename must end in .apk, .xapk, .apks, .apkm, or .aab and use safe characters only."
  ).optional(),
  variant: packageVariantSchema.optional(),
  releaseDate: z.string().trim().min(1).max(40).optional(),
  releaseNotes: z.string().trim().max(2e3).optional(),
  externalUrl: safeUrlSchema.optional(),
  minAndroidVersion: z.string().trim().min(1).max(40).optional(),
  available: z.boolean().optional()
});
var apkExternalCreateSchema = z.object({
  version: z.string().trim().min(1).max(40),
  apkFilename: z.string().trim().min(1).max(160).regex(
    /^[a-zA-Z0-9._-]+\.(apk|xapk|apks|apkm|aab)$/i,
    "Filename must end in .apk, .xapk, .apks, .apkm, or .aab and use safe characters only."
  ),
  packageFormat: packageFormatSchema.optional(),
  variant: packageVariantSchema.optional().default("universal"),
  externalUrl: externalHttpUrlSchema,
  fileSizeBytes: z.number().int().min(0).max(2 * 1024 * 1024 * 1024).default(0),
  sha256: z.string().trim().max(128).optional().default(""),
  releaseDate: z.string().trim().min(1).max(40),
  releaseNotes: z.string().trim().max(2e3).default(""),
  minAndroidVersion: z.string().trim().min(1).max(40).default("Android 8.0+"),
  available: z.boolean().default(true),
  publishNow: z.boolean().default(false)
});

// server/defaults.ts
var DEFAULT_LOGO_URL = "./assets/aistudio/ic_launcher_ef16f6fb.png";
var DEFAULT_SITE_CONFIG = {
  siteName: "FLICK CHAT",
  logoUrl: DEFAULT_LOGO_URL,
  logoAlt: "FLICK CHAT official Shark logo",
  isCustomLogo: false,
  appearance: {
    primaryBackground: "#050505",
    secondaryBackground: "#0A0A0A",
    cardBackground: "#111114",
    borderOpacity: 0.14,
    borderRadius: "rounded",
    accentMode: "monochrome",
    showSubtleGrid: false
  },
  homepage: {
    title: "Your Space. Your People. Your FLICK.",
    tagline: "Real-time messaging, communities, voice rooms, and customization built for Android and Web.",
    subtitle: "Explore authentic FLICK CHAT interfaces, join group communities with custom roles, and customize your profile with animated avatar decorations.",
    primaryCtaLabel: "Download APK",
    secondaryCtaLabel: "Open Web App",
    showcaseImageUrl: DEFAULT_LOGO_URL,
    showAboutSection: true,
    showInfoCards: true,
    showFeaturePreview: true,
    showLatestUpdateBanner: true
  },
  about: {
    heading: "Built around direct conversations and structured communities.",
    lead: "FLICK CHAT is a modern communication platform founded by FLICK BLAZE for Android and the web, uniting private chats, organized group communities, voice rooms, video calls, and expressive profile customization inside a deep black interface.",
    paragraphs: [
      "Inside the app, members move cleanly between Friends, Chats, and Groups, join voice rooms with screen sharing, customize profiles with avatar decorations and profile effects, and manage communities with custom roles, permissions, and moderation controls.",
      "This official website showcases genuine FLICK CHAT interfaces sourced directly from the application codebase and tracks verified updates as releases ship."
    ],
    platformLabel: "Android & Web Platform",
    supportNote: "Official web app: https://flick-chat.ethiodeploy.app \xB7 Android package: com.flickchat.app"
  },
  navigation: [
    { id: "home", label: "HOME", pageId: "home", enabled: true, order: 0 },
    { id: "updates", label: "UPDATES", pageId: "updates", enabled: true, order: 1 },
    { id: "features", label: "FEATURES", pageId: "features", enabled: true, order: 2 },
    { id: "download", label: "DOWNLOAD", pageId: "download", enabled: true, order: 3 },
    { id: "compare", label: "COMPARE", pageId: "compare", enabled: true, order: 4 }
  ],
  discord: {
    enabled: true,
    label: "Join Discord",
    inviteUrl: "",
    description: "Configure your official Discord community invite URL in the Owner Panel under Discord Settings."
  },
  animation: {
    introEnabled: true,
    introOncePerSession: true,
    introDurationMs: 2200,
    introTitle: "FLICK CHAT",
    allowSkipIntro: true,
    microInteractionsEnabled: true,
    pageTransitionsEnabled: true
  },
  seo: {
    siteName: "FLICK CHAT",
    metaTitle: "FLICK CHAT \u2014 Your Space. Your People. Your FLICK.",
    metaDescription: "Official FLICK CHAT website. Explore real messaging, voice rooms, video calls, communities, and download for Android or Web.",
    ogTitle: "FLICK CHAT \u2014 Official Website",
    ogDescription: "Your Space. Your People. Your FLICK.",
    ogImageUrl: DEFAULT_LOGO_URL,
    keywords: "FLICK CHAT, FLICK BLAZE, Android APK, messaging app, voice rooms, community chat"
  },
  downloadSettings: {
    downloadsEnabled: true,
    appDisplayName: "FLICK CHAT",
    appShortDescription: "Official Android application (com.flickchat.app) and live web application at flick-chat.ethiodeploy.app.",
    installSteps: [
      "Open Download APK once a signed release APK is published from the Owner Panel or GitHub Releases.",
      "Open the downloaded Flick-chat.apk file from your Android notifications or Files app.",
      "Allow your browser to install apps from this source if prompted by Android.",
      "Sign in or open the Web App instantly at https://flick-chat.ethiodeploy.app."
    ],
    unavailableMessage: "No verified public APK release URL is currently published on GitHub Releases (builds are produced in CI as artifacts). Upload a signed Flick-chat.apk in the Owner Panel to enable direct downloads, or use Open Web App right now.",
    modalNotice: "Only install official com.flickchat.app packages downloaded from this platform. Verify the SHA-256 digest when published.",
    showChecksum: true,
    showReleaseHistory: true,
    minAndroidVersion: "Android (com.flickchat.app)",
    architectureNote: "Verified source v1.0.2 (code 3)"
  },
  legal: {
    footerTagline: "Founded by FLICK BLAZE \xB7 Official Android & Web platform.",
    copyrightText: "\xA9 2026 FLICK CHAT. All rights reserved.",
    privacyTitle: "Privacy Policy",
    privacyContent: "This official FLICK CHAT website records only aggregate, non-personal page view and download counts to help maintain release reliability.\n\nNo advertising trackers or third-party data brokers are loaded on this website.",
    termsTitle: "Terms of Service",
    termsContent: "By downloading or using FLICK CHAT through this official website or https://flick-chat.ethiodeploy.app, you agree to use only unmodified official builds.\n\nRedistribution of altered APK files under the FLICK CHAT name is not authorized."
  }
};
var DEFAULT_FEATURES = [
  {
    id: "feat-realtime",
    title: "Real-time messaging",
    category: "Messaging",
    description: "Instant DMs and channel threads with replies, reactions, pins, forwarding, read receipts, and streaks.",
    detail: "Source: ChatThread.tsx \xB7 readReceipts.ts \xB7 ChatStreakModal.tsx",
    iconKey: "message",
    featured: true,
    published: true,
    order: 0
  },
  {
    id: "feat-friends",
    title: "Friends system",
    category: "Messaging",
    description: "Friends workspace tab with username-only discovery, friend requests, and DM privacy gating.",
    detail: "Source: HomeWorkspace.tsx \xB7 012_username_only_search_fix.sql",
    iconKey: "users",
    featured: true,
    published: true,
    order: 1
  },
  {
    id: "feat-voice-video",
    title: "Voice rooms & video calls",
    category: "Voice & Video",
    description: "WebRTC 1:1 voice and video calls, group voice rooms, mute/deafen controls, and screen sharing.",
    detail: "Source: CallOverlay.tsx \xB7 VoiceRoomView.tsx \xB7 screenShareBridge.ts",
    iconKey: "video",
    featured: true,
    published: true,
    order: 2
  },
  {
    id: "feat-communities",
    title: "Communities, roles & moderation",
    category: "Community",
    description: "Categories, locked channels, custom roles, per-channel permission overrides, verification levels, and auto-mod.",
    detail: "Source: CategoryChannelsView.tsx \xB7 RoleCreationWizard.tsx \xB7 SecurityModerationPanel.tsx",
    iconKey: "shield",
    featured: true,
    published: true,
    order: 3
  },
  {
    id: "feat-shop",
    title: "Avatar decorations, Coins & Shop",
    category: "Customization",
    description: "16 built-in avatar decorations, profile effects, name plates, daily login coin rewards, and gifting.",
    detail: "Source: ShopView.tsx \xB7 shopCatalog.ts \xB7 AnimatedAvatarDecoration.tsx",
    iconKey: "sparkles",
    featured: true,
    published: true,
    order: 4
  },
  {
    id: "feat-notifications",
    title: "Categorized notifications & push",
    category: "Experience",
    description: "Filter messages, message requests, friend requests, group invites, mentions, and native Android push alerts.",
    detail: "Source: NotificationsView.tsx \xB7 @capacitor/push-notifications",
    iconKey: "bell",
    featured: false,
    published: true,
    order: 5
  }
];
var DEFAULT_UPDATES = [
  {
    id: "upd-karla-2027",
    version: "v1.0.3 (Karla)",
    title: "Karla release & verified multi-format APK distribution",
    releaseDate: "2027-01-01",
    summary: "Karla official update released January 1 2027 with multi-format Android package distribution and unique downloader stats.",
    newFeatures: [
      "Karla platform enhancements and verified APK, XAPK, APKS, APKM, and AAB support.",
      "Live unique downloader counting and daily login rewards."
    ],
    bugFixes: [],
    improvements: [
      "Improved Android release build configurations and floating bottom navigation responsiveness."
    ],
    published: true,
    isLatest: true,
    createdAt: "2027-01-01T00:00:00.000Z",
    updatedAt: "2027-01-01T00:00:00.000Z"
  },
  {
    id: "upd-ef04f3e",
    version: "Commit ef04f3e",
    title: "Push notifications & native Android auth stability",
    releaseDate: "2026-12-26",
    summary: "Verified commits ef04f3e and eb90d51.",
    newFeatures: ["Push notification service and native Android notification channels."],
    bugFixes: ["Enhanced native Android authentication and app startup stability."],
    improvements: [],
    published: true,
    isLatest: false,
    createdAt: "2026-12-26T00:00:00.000Z",
    updatedAt: "2026-12-26T00:00:00.000Z"
  }
];
var DEFAULT_COMPARISON_CONFIG = {
  heading: "FLICK CHAT vs Other Platforms",
  subtitle: "Honest, neutral comparison across Discord, WhatsApp, TikTok, and Snapchat.",
  disclaimer: "Competitor capabilities reflect publicly available product features. FLICK CHAT features are verified directly against github.com/flickb713-debug/flick-chat.",
  appOneLabel: "Discord",
  appTwoLabel: "WhatsApp"
};
var DEFAULT_COMPARISON_ENTRIES = [
  {
    id: "cmp-messaging",
    feature: "Messaging",
    description: "Direct chats, replies, reactions & voice notes",
    flickChat: "Supported",
    otherAppOneName: "Discord",
    otherAppOneValue: "Supported",
    otherAppTwoName: "WhatsApp",
    otherAppTwoValue: "Supported (E2EE)",
    order: 0,
    published: true
  },
  {
    id: "cmp-short-video",
    feature: "Short-form video feed",
    description: "Public algorithmic video feed like TikTok",
    flickChat: "Not implemented",
    otherAppOneName: "Discord",
    otherAppOneValue: "No public FYP feed",
    otherAppTwoName: "WhatsApp",
    otherAppTwoValue: "Status updates only",
    order: 1,
    published: true
  }
];
var DEFAULT_SECURITY_SETTINGS = {
  maxLoginAttempts: 5,
  lockoutMinutes: 15,
  sessionTtlHours: 24,
  publicApiRateLimitPerMin: 120,
  downloadRateLimitPerMin: 30,
  maintenanceMode: false,
  maintenanceMessage: "FLICK CHAT is temporarily undergoing maintenance. Please check back shortly.",
  allowExternalApkUrls: true,
  uploadMaxFileSizeMb: 250,
  uploadMaxBatchFiles: 8
};

// server/store.ts
import AdmZip from "adm-zip";
import crypto from "crypto";
import fs from "fs";
import net from "net";
import path from "path";
var DATA_DIR = path.resolve(process.cwd(), "data");
var STORAGE_DIR = path.resolve(process.cwd(), "storage");
var APK_STORAGE_DIR = path.resolve(STORAGE_DIR, "apks");
var LOGO_STORAGE_DIR = path.resolve(STORAGE_DIR, "logos");
var STORE_FILE = path.resolve(DATA_DIR, "store.json");
function ensureDirectories() {
  for (const dir of [DATA_DIR, STORAGE_DIR, APK_STORAGE_DIR, LOGO_STORAGE_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}
function resolveSafeChildPath(baseDir, filename) {
  const sanitized = path.basename(filename);
  if (!sanitized || sanitized === "." || sanitized === ".." || sanitized !== filename) {
    throw new Error("Invalid filename.");
  }
  const resolved = path.resolve(baseDir, sanitized);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error("Path traversal denied.");
  }
  return resolved;
}
function createInitialStore() {
  return {
    schemaVersion: 2,
    ownerAuth: null,
    analyticsSalt: crypto.randomBytes(32).toString("hex"),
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
    auditLogs: []
  };
}
var cachedStore = null;
var activeSessions = /* @__PURE__ */ new Map();
var rateBuckets = /* @__PURE__ */ new Map();
var loginFailures = /* @__PURE__ */ new Map();
var MAX_UNIQUE_HASHES = 5e4;
function getStore() {
  ensureDirectories();
  if (cachedStore) return cachedStore;
  if (fs.existsSync(STORE_FILE)) {
    try {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const parsed = JSON.parse(raw);
      let needsMigrationSave = false;
      const analyticsSalt = typeof parsed.analyticsSalt === "string" && parsed.analyticsSalt.length >= 32 ? parsed.analyticsSalt : (() => {
        needsMigrationSave = true;
        return crypto.randomBytes(32).toString("hex");
      })();
      const rawApks = Array.isArray(parsed.apks) ? parsed.apks : [];
      const migratedApks = rawApks.map((apk) => {
        const format = apk.packageFormat ?? getPackageFormatFromFilename(apk.apkFilename || "") ?? "apk";
        const variant = apk.variant ?? detectVariantFromFilename(apk.apkFilename || "", format);
        const directInstallable = typeof apk.directInstallable === "boolean" ? apk.directInstallable : PACKAGE_FORMAT_META[format].directInstallable;
        const uniqueDownloaderHashes2 = Array.isArray(apk.uniqueDownloaderHashes) ? apk.uniqueDownloaderHashes : [];
        return {
          ...apk,
          packageFormat: format,
          variant,
          directInstallable,
          mimeType: apk.mimeType || PACKAGE_FORMAT_META[format].mimeType,
          uniqueDownloaderHashes: uniqueDownloaderHashes2,
          uniqueDownloaders: typeof apk.uniqueDownloaders === "number" ? apk.uniqueDownloaders : uniqueDownloaderHashes2.length
        };
      });
      const security = {
        ...DEFAULT_SECURITY_SETTINGS,
        ...parsed.security ?? {},
        uploadMaxFileSizeMb: typeof parsed.security?.uploadMaxFileSizeMb === "number" ? parsed.security.uploadMaxFileSizeMb : DEFAULT_SECURITY_SETTINGS.uploadMaxFileSizeMb,
        uploadMaxBatchFiles: typeof parsed.security?.uploadMaxBatchFiles === "number" ? parsed.security.uploadMaxBatchFiles : DEFAULT_SECURITY_SETTINGS.uploadMaxBatchFiles
      };
      const uniqueDownloaderHashes = Array.isArray(parsed.uniqueDownloaderHashes) ? parsed.uniqueDownloaderHashes : [];
      const completedDownloadCount = typeof parsed.completedDownloadCount === "number" ? parsed.completedDownloadCount : migratedApks.reduce((sum, r) => sum + (Number(r.downloadCount) || 0), 0);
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
          ...parsed.config ?? {},
          appearance: {
            ...DEFAULT_SITE_CONFIG.appearance,
            ...parsed.config?.appearance ?? {}
          },
          homepage: {
            ...DEFAULT_SITE_CONFIG.homepage,
            ...parsed.config?.homepage ?? {}
          },
          about: {
            ...DEFAULT_SITE_CONFIG.about,
            ...parsed.config?.about ?? {}
          },
          discord: {
            ...DEFAULT_SITE_CONFIG.discord,
            ...parsed.config?.discord ?? {}
          },
          animation: {
            ...DEFAULT_SITE_CONFIG.animation,
            ...parsed.config?.animation ?? {}
          },
          seo: {
            ...DEFAULT_SITE_CONFIG.seo,
            ...parsed.config?.seo ?? {}
          },
          downloadSettings: {
            ...DEFAULT_SITE_CONFIG.downloadSettings,
            ...parsed.config?.downloadSettings ?? {}
          },
          legal: {
            ...DEFAULT_SITE_CONFIG.legal,
            ...parsed.config?.legal ?? {}
          }
        },
        security,
        comparisonConfig: {
          ...DEFAULT_COMPARISON_CONFIG,
          ...parsed.comparisonConfig ?? {}
        }
      };
      if (needsMigrationSave) {
        saveStore();
      }
      return cachedStore;
    } catch (err) {
      console.error("Failed to read store.json, initializing fresh store:", err);
    }
  }
  cachedStore = createInitialStore();
  saveStore();
  return cachedStore;
}
function saveStore() {
  ensureDirectories();
  if (!cachedStore) return;
  if (cachedStore.analyticsEvents.length > 1e4) {
    cachedStore.analyticsEvents = cachedStore.analyticsEvents.slice(-1e4);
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
  fs.writeFileSync(tmpFile, JSON.stringify(cachedStore, null, 2), "utf8");
  fs.renameSync(tmpFile, STORE_FILE);
}
function addAuditLog(action, actor, detail, status = "ok") {
  const store = getStore();
  store.auditLogs.push({
    id: crypto.randomUUID(),
    action,
    actor,
    detail,
    status,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  saveStore();
}
function hashPassword(password, existingSalt) {
  const salt = existingSalt ?? crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash: derived };
}
function safeEqualHex(a, b) {
  try {
    const bufA = Buffer.from(a, "hex");
    const bufB = Buffer.from(b, "hex");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}
function safeEqualText(a, b) {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}
function isEnvOwnerConfigured() {
  return Boolean(process.env.OWNER_PASSWORD && process.env.OWNER_PASSWORD.trim().length > 0);
}
function verifyOwnerCredentials(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const envPass = process.env.OWNER_PASSWORD?.trim();
  const envEmail = (process.env.OWNER_EMAIL?.trim() || "").toLowerCase();
  if (envPass) {
    const emailMatches2 = envEmail ? safeEqualText(normalizedEmail, envEmail) : normalizedEmail.length > 0;
    return emailMatches2 && safeEqualText(password, envPass);
  }
  const store = getStore();
  if (!store.ownerAuth) return false;
  const emailMatches = safeEqualText(normalizedEmail, store.ownerAuth.email.trim().toLowerCase());
  const { hash } = hashPassword(password, store.ownerAuth.passwordSalt);
  return emailMatches && safeEqualHex(hash, store.ownerAuth.passwordHash);
}
function isSetupRequired() {
  if (isEnvOwnerConfigured()) return false;
  const store = getStore();
  return store.ownerAuth === null;
}
function hashToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}
function createSession(email) {
  const store = getStore();
  const ttlMs = Math.max(1, store.security.sessionTtlHours) * 60 * 60 * 1e3;
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  const expiresAt = now + ttlMs;
  activeSessions.set(tokenHash, {
    tokenHash,
    email,
    role: "owner",
    createdAt: now,
    expiresAt
  });
  return { token: rawToken, expiresAt: new Date(expiresAt).toISOString() };
}
function verifySessionToken(rawToken) {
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
function revokeSessionToken(rawToken) {
  if (!rawToken) return;
  activeSessions.delete(hashToken(rawToken));
}
function revokeAllSessions(keepToken) {
  const keepHash = keepToken ? hashToken(keepToken) : null;
  let removed = 0;
  for (const key of activeSessions.keys()) {
    if (keepHash && key === keepHash) continue;
    activeSessions.delete(key);
    removed += 1;
  }
  return removed;
}
function countActiveSessions() {
  const now = Date.now();
  for (const [k, s] of activeSessions.entries()) {
    if (now > s.expiresAt) activeSessions.delete(k);
  }
  return activeSessions.size;
}
function checkRateLimit(bucketKey, limit, windowMs) {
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
function checkLoginLockout(clientKey) {
  const entry = loginFailures.get(clientKey);
  if (!entry) return { locked: false, retryAfterSec: 0 };
  if (entry.lockedUntil > Date.now()) {
    return { locked: true, retryAfterSec: Math.ceil((entry.lockedUntil - Date.now()) / 1e3) };
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= Date.now()) {
    loginFailures.delete(clientKey);
  }
  return { locked: false, retryAfterSec: 0 };
}
function recordLoginFailure(clientKey) {
  const store = getStore();
  const maxAttempts = store.security.maxLoginAttempts;
  const lockoutMs = store.security.lockoutMinutes * 60 * 1e3;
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
function clearLoginFailures(clientKey) {
  loginFailures.delete(clientKey);
}
function validateExternalUrlForSSRF(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, error: "Invalid URL format." };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "Only http:// and https:// URLs are allowed." };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "0.0.0.0" || hostname === "::1" || hostname === "[::1]" || hostname.endsWith(".local") || hostname.endsWith(".internal")) {
    return { ok: false, error: "Private or loopback hostnames are not permitted." };
  }
  if (net.isIPv4(hostname)) {
    const parts = hostname.split(".").map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 169 && parts[1] === 254 || parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31 || parts[0] === 192 && parts[1] === 168) {
      return { ok: false, error: "Private network IP addresses are not permitted." };
    }
  }
  return { ok: true };
}
function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}
function getPackageFormatFromFilename(name) {
  const lower = path.basename(name || "").toLowerCase();
  if (lower.endsWith(".apk")) return "apk";
  if (lower.endsWith(".xapk")) return "xapk";
  if (lower.endsWith(".apks")) return "apks";
  if (lower.endsWith(".apkm")) return "apkm";
  if (lower.endsWith(".aab")) return "aab";
  return null;
}
function getPackageMimeType(format) {
  return PACKAGE_FORMAT_META[format]?.mimeType || "application/octet-stream";
}
function detectVariantFromFilename(name, format) {
  if (format === "aab") return "bundle";
  const lower = (name || "").toLowerCase();
  if (lower.includes("arm64-v8a") || lower.includes("arm64")) return "arm64-v8a";
  if (lower.includes("armeabi-v7a") || lower.includes("armv7") || lower.includes("arm32")) return "armeabi-v7a";
  if (lower.includes("x86_64") || lower.includes("amd64")) return "x86_64";
  if (/(^|[^a-z0-9])x86([^a-z0-9]|$)/.test(lower)) return "x86";
  if (format === "xapk" || format === "apks" || format === "apkm" || lower.includes("split")) return "split";
  return "universal";
}
function sanitizePackageFilename(name, format) {
  const base = path.basename(name || "").replace(/[^a-zA-Z0-9._-]/g, "_");
  const trimmed = base.replace(/^\.+/, "");
  const detected = getPackageFormatFromFilename(trimmed);
  const targetFormat = detected ?? format ?? "apk";
  const targetExt = PACKAGE_FORMAT_META[targetFormat].ext;
  if (!trimmed) return `FLICK_CHAT${targetExt}`;
  if (detected) {
    const stem = trimmed.slice(0, trimmed.length - detected.length - 1).slice(0, 140) || "FLICK_CHAT";
    return `${stem}${targetExt}`;
  }
  return `${trimmed.slice(0, 140)}${targetExt}`;
}
var MAX_ARCHIVE_ENTRIES = 5e4;
function validateAndroidPackage(filePath, originalName) {
  const format = getPackageFormatFromFilename(originalName);
  if (!format) {
    return {
      valid: false,
      error: "Unsupported file extension. Allowed formats: .apk, .xapk, .apks, .apkm, .aab.",
      format: null,
      directInstallable: false,
      entriesCount: 0,
      hasManifest: false,
      hasDex: false,
      hasResources: false,
      detectedVariant: "other"
    };
  }
  const baseVariant = detectVariantFromFilename(originalName, format);
  let fd = null;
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
        detectedVariant: baseVariant
      };
    }
    const header = Buffer.alloc(4);
    fd = fs.openSync(filePath, "r");
    fs.readSync(fd, header, 0, 4, 0);
    fs.closeSync(fd);
    fd = null;
    const isZipMagic = header[0] === 80 && header[1] === 75 && (header[2] === 3 && header[3] === 4 || header[2] === 5 && header[3] === 6);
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
        detectedVariant: baseVariant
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
        detectedVariant: baseVariant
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
        detectedVariant: baseVariant
      };
    }
    for (const entry of entries) {
      const candidates = [
        entry.entryName,
        entry.rawEntryName ? entry.rawEntryName.toString("utf8") : ""
      ];
      for (const rawName of candidates) {
        const normalized = rawName.replace(/\\/g, "/");
        if (normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized) || normalized.split("/").includes("..")) {
          return {
            valid: false,
            error: "Archive rejected: contains unsafe file paths.",
            format,
            directInstallable: false,
            entriesCount: entries.length,
            hasManifest: false,
            hasDex: false,
            hasResources: false,
            detectedVariant: baseVariant
          };
        }
      }
    }
    const names = new Set(entries.map((entry) => entry.entryName.replace(/\\/g, "/")));
    const lowerNames = Array.from(names).map((n) => n.toLowerCase());
    const hasApkInside = lowerNames.some((n) => n.endsWith(".apk"));
    const hasRootManifest = names.has("AndroidManifest.xml");
    const hasDex = entries.some((entry) => /^classes\d*\.dex$/i.test(entry.entryName));
    const hasResources = names.has("resources.arsc");
    let validStructure = false;
    let structureError = "";
    let hasManifest = hasRootManifest;
    if (format === "apk") {
      validStructure = hasRootManifest;
      structureError = "APK rejected: missing AndroidManifest.xml. A filename ending in .apk alone is not sufficient.";
    } else if (format === "aab") {
      const hasBundleConfig = names.has("BundleConfig.pb");
      const hasBaseManifest = names.has("base/manifest/AndroidManifest.xml");
      hasManifest = hasBundleConfig || hasBaseManifest;
      validStructure = hasBundleConfig || hasBaseManifest;
      structureError = "AAB rejected: missing BundleConfig.pb or base/manifest/AndroidManifest.xml required in an Android App Bundle.";
    } else if (format === "xapk") {
      const hasXapkManifest = lowerNames.some((n) => n === "manifest.json" || n.endsWith("/manifest.json"));
      hasManifest = hasXapkManifest || hasApkInside;
      validStructure = hasXapkManifest || hasApkInside;
      structureError = "XAPK rejected: missing manifest.json and no embedded .apk files found in the archive.";
    } else if (format === "apks") {
      const hasToc = lowerNames.includes("toc.pb");
      hasManifest = hasApkInside || hasToc;
      validStructure = hasApkInside || hasToc;
      structureError = "APKS rejected: archive does not contain any split .apk files or toc.pb metadata.";
    } else if (format === "apkm") {
      const hasInfoJson = lowerNames.some((n) => n === "info.json" || n.endsWith("/info.json"));
      hasManifest = hasInfoJson || hasApkInside;
      validStructure = hasInfoJson || hasApkInside;
      structureError = "APKM rejected: missing info.json and no embedded .apk files found in the archive.";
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
        detectedVariant: baseVariant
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
      detectedVariant: baseVariant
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
      detectedVariant: baseVariant
    };
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
      }
    }
  }
}
function detectImageFormatByMagic(filePath) {
  let fd = null;
  try {
    const header = Buffer.alloc(12);
    fd = fs.openSync(filePath, "r");
    const bytesRead = fs.readSync(fd, header, 0, 12, 0);
    if (bytesRead < 8) return { valid: false, ext: "", mimeType: "" };
    if (header[0] === 137 && header[1] === 80 && header[2] === 78 && header[3] === 71 && header[4] === 13 && header[5] === 10 && header[6] === 26 && header[7] === 10) {
      return { valid: true, ext: ".png", mimeType: "image/png" };
    }
    if (header[0] === 255 && header[1] === 216 && header[2] === 255) {
      return { valid: true, ext: ".jpg", mimeType: "image/jpeg" };
    }
    if (bytesRead >= 12 && header.toString("ascii", 0, 4) === "RIFF" && header.toString("ascii", 8, 12) === "WEBP") {
      return { valid: true, ext: ".webp", mimeType: "image/webp" };
    }
    return { valid: false, ext: "", mimeType: "" };
  } catch {
    return { valid: false, ext: "", mimeType: "" };
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
      }
    }
  }
}
function detectPlatform(userAgent) {
  const ua = (userAgent || "").toLowerCase();
  if (ua.includes("android")) return "Android";
  if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ipod")) return "iOS";
  if (ua.includes("windows") || ua.includes("macintosh") || ua.includes("linux")) return "Desktop";
  return "Other";
}
function computeDownloaderHash(ip, userAgent) {
  const store = getStore();
  const salt = process.env.ANALYTICS_SALT?.trim() || store.analyticsSalt;
  return crypto.createHmac("sha256", salt).update(`${ip || "unknown"}|${(userAgent || "").slice(0, 240)}`).digest("hex");
}
function recordCompletedDownload(release, ip, userAgent) {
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
    type: "download_start",
    page: "download",
    platform: detectPlatform(userAgent),
    releaseVersion: release.version,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  saveStore();
}
function computeApkStorageUsage() {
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

// server.ts
ensureDirectories();
var PORT = Number(process.env.PORT || 3e3);
var IS_PROD = process.env.NODE_ENV === "production";
function createPackageUpload(mode, fieldName) {
  return (req, res, next) => {
    const store = getStore();
    const maxFileSizeBytes = Math.max(10, Math.min(1024, store.security.uploadMaxFileSizeMb || 250)) * 1024 * 1024;
    const maxBatchFiles = Math.max(1, Math.min(20, store.security.uploadMaxBatchFiles || 8));
    const uploader = multer({
      storage: multer.diskStorage({
        destination: (_r, _file, cb) => cb(null, APK_STORAGE_DIR),
        filename: (_r, _file, cb) => cb(null, `tmp-${crypto2.randomUUID()}.upload`)
      }),
      limits: {
        fileSize: maxFileSizeBytes,
        files: mode === "batch" ? maxBatchFiles : 1
      }
    });
    const handler = mode === "batch" ? uploader.array(fieldName, maxBatchFiles) : uploader.single(fieldName);
    handler(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === "LIMIT_FILE_SIZE") {
            res.status(413).json({
              error: `Uploaded file exceeds the configured ${store.security.uploadMaxFileSizeMb} MB maximum file size limit.`
            });
            return;
          }
          if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
            res.status(400).json({
              error: `Batch upload exceeds the configured limit of ${maxBatchFiles} file(s) per batch.`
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
var logoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, LOGO_STORAGE_DIR),
    filename: (_req, _file, cb) => cb(null, `tmp-${crypto2.randomUUID()}.upload`)
  }),
  limits: {
    fileSize: 5 * 1024 * 1024,
    // 5 MB max logo image
    files: 1
  }
});
function removeFileQuietly(filePath) {
  if (!filePath) return;
  try {
    if (fs2.existsSync(filePath)) fs2.unlinkSync(filePath);
  } catch {
  }
}
function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) {
    return fwd.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "unknown";
}
function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return void 0;
  return authHeader.slice(7).trim();
}
function getEffectiveFormat(release) {
  return release.packageFormat ?? getPackageFormatFromFilename(release.apkFilename) ?? "apk";
}
function toPublicApk(release) {
  const packageFormat = getEffectiveFormat(release);
  return {
    id: release.id,
    version: release.version,
    apkFilename: release.apkFilename,
    packageFormat,
    variant: release.variant ?? detectVariantFromFilename(release.apkFilename, packageFormat),
    directInstallable: typeof release.directInstallable === "boolean" ? release.directInstallable : PACKAGE_FORMAT_META[packageFormat].directInstallable,
    sourceType: release.sourceType,
    downloadUrl: release.sourceType === "external" && release.externalUrl ? release.externalUrl : `/api/public/download/release/${release.id}`,
    fileSizeBytes: release.fileSizeBytes,
    sha256: release.sha256,
    releaseDate: release.releaseDate,
    releaseNotes: release.releaseNotes,
    androidPackageVerified: release.androidPackageVerified,
    minAndroidVersion: release.minAndroidVersion,
    available: release.available,
    downloadCount: release.downloadCount
  };
}
function stripStoredFilename(release) {
  const { storedFilename: _ignored, uniqueDownloaderHashes, ...safe } = release;
  const packageFormat = getEffectiveFormat(release);
  return {
    ...safe,
    packageFormat,
    variant: release.variant ?? detectVariantFromFilename(release.apkFilename, packageFormat),
    directInstallable: typeof release.directInstallable === "boolean" ? release.directInstallable : PACKAGE_FORMAT_META[packageFormat].directInstallable,
    uniqueDownloaders: Array.isArray(uniqueDownloaderHashes) ? uniqueDownloaderHashes.length : release.uniqueDownloaders ?? 0
  };
}
function isReleaseDownloadable(release) {
  if (!release.available) return false;
  if (release.sourceType === "external") {
    return Boolean(release.externalUrl && validateExternalUrlForSSRF(release.externalUrl).ok);
  }
  if (!release.storedFilename) return false;
  try {
    const filePath = resolveSafeChildPath(APK_STORAGE_DIR, release.storedFilename);
    return fs2.existsSync(filePath);
  } catch {
    return false;
  }
}
function streamApkRelease(req, res, release, countDownload, ownerAccess = false) {
  const store = getStore();
  if (!ownerAccess) {
    if (store.security.maintenanceMode) {
      res.status(503).json({ error: store.security.maintenanceMessage });
      return;
    }
    if (!store.config.downloadSettings.downloadsEnabled) {
      res.status(403).json({ error: "Downloads are currently paused by the site owner." });
      return;
    }
    if (!release.available) {
      res.status(404).json({ error: "This package release is currently marked unavailable." });
      return;
    }
  }
  const packageFormat = getEffectiveFormat(release);
  const safeFilename = sanitizePackageFilename(release.apkFilename, packageFormat);
  const mimeType = getPackageMimeType(packageFormat);
  const directInstallable = typeof release.directInstallable === "boolean" ? release.directInstallable : PACKAGE_FORMAT_META[packageFormat].directInstallable;
  if (release.sourceType === "external") {
    if (!release.externalUrl) {
      res.status(404).json({ error: "External download URL is not configured for this release." });
      return;
    }
    const urlCheck = validateExternalUrlForSSRF(release.externalUrl);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error || "Configured external URL is invalid." });
      return;
    }
    res.setHeader("X-Release-Source", "external");
    res.setHeader("X-Release-Filename", safeFilename);
    res.setHeader("X-Package-Format", packageFormat);
    res.setHeader("X-Direct-Installable", String(directInstallable));
    if (req.method === "HEAD") {
      res.status(200).end();
      return;
    }
    res.redirect(302, release.externalUrl);
    return;
  }
  if (!release.storedFilename) {
    res.status(404).json({ error: "Package binary file has not been uploaded yet." });
    return;
  }
  let filePath;
  try {
    filePath = resolveSafeChildPath(APK_STORAGE_DIR, release.storedFilename);
  } catch {
    res.status(403).json({ error: "Invalid file reference." });
    return;
  }
  if (!fs2.existsSync(filePath)) {
    res.status(404).json({ error: "Package file is missing from storage. Please re-upload in the Owner Panel." });
    return;
  }
  const stat = fs2.statSync(filePath);
  const totalSize = stat.size;
  res.setHeader("Content-Type", mimeType);
  res.setHeader("Content-Disposition", `attachment; filename="${safeFilename}"`);
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Package-Format", packageFormat);
  res.setHeader("X-Direct-Installable", String(directInstallable));
  res.setHeader("Cache-Control", "no-store");
  if (release.sha256) {
    res.setHeader("ETag", `"${release.sha256}"`);
    res.setHeader("X-Checksum-SHA256", release.sha256);
  }
  if (req.method === "HEAD") {
    res.setHeader("Content-Length", String(totalSize));
    res.status(200).end();
    return;
  }
  const rangeHeader = req.headers.range;
  if (rangeHeader && rangeHeader.startsWith("bytes=")) {
    const [startRaw, endRaw] = rangeHeader.replace("bytes=", "").split("-");
    const start = Number.parseInt(startRaw, 10);
    const end = endRaw ? Number.parseInt(endRaw, 10) : totalSize - 1;
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start < 0 || end >= totalSize) {
      res.setHeader("Content-Range", `bytes */${totalSize}`);
      res.status(416).end();
      return;
    }
    res.status(206);
    res.setHeader("Content-Range", `bytes ${start}-${end}/${totalSize}`);
    res.setHeader("Content-Length", String(end - start + 1));
    fs2.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }
  const clientIp = getClientIp(req);
  const userAgent = String(req.headers["user-agent"] || "");
  let streamFailed = false;
  let clientAborted = false;
  res.on("close", () => {
    if (!res.writableEnded) {
      clientAborted = true;
    }
  });
  if (countDownload && !ownerAccess) {
    res.on("finish", () => {
      if (!streamFailed && !clientAborted && res.statusCode === 200 && res.writableEnded) {
        try {
          recordCompletedDownload(release, clientIp, userAgent);
        } catch (err) {
          console.error("Failed to record completed download:", err);
        }
      }
    });
  }
  res.setHeader("Content-Length", String(totalSize));
  const stream = fs2.createReadStream(filePath);
  stream.on("error", () => {
    streamFailed = true;
    if (!res.headersSent) {
      res.status(500).json({ error: "Failed while streaming package file." });
    } else {
      res.end();
    }
  });
  stream.pipe(res);
}
function buildDailySeries(daysCount = 14) {
  const store = getStore();
  const buckets = /* @__PURE__ */ new Map();
  const now = /* @__PURE__ */ new Date();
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
    if (event.type === "page_view") bucket.views += 1;
    if (event.type === "download_modal") bucket.modalOpens += 1;
    if (event.type === "download_start") bucket.downloads += 1;
  }
  return Array.from(buckets.values());
}
function requireOwner(req, res, next) {
  const token = extractBearerToken(req);
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: "Authentication required. Please sign in to the Owner Panel." });
    return;
  }
  if (session.role !== "owner") {
    res.status(403).json({ error: "Forbidden: Owner role required." });
    return;
  }
  req.ownerEmail = session.email;
  req.sessionToken = token;
  next();
}
function getOwnerEmail(req) {
  return req.ownerEmail || "owner";
}
function getSessionTokenFromReq(req) {
  return req.sessionToken;
}
var app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});
app.use(express.json({ limit: "4mb" }));
app.use("/api/public", (req, res, next) => {
  const store = getStore();
  const ip = getClientIp(req);
  const isDownload = req.path.startsWith("/download/");
  const limit = isDownload ? store.security.downloadRateLimitPerMin : store.security.publicApiRateLimitPerMin;
  const bucketKey = `${isDownload ? "dl" : "pub"}:${ip}`;
  if (!checkRateLimit(bucketKey, limit, 6e4)) {
    res.status(429).json({ error: "Too many requests. Please slow down and try again shortly." });
    return;
  }
  next();
});
app.get("/api/public/site", (_req, res) => {
  const store = getStore();
  const activeRelease = store.apks.find((r) => r.isActive) ?? null;
  const activeApk = activeRelease ? {
    ...toPublicApk(activeRelease),
    available: store.config.downloadSettings.downloadsEnabled && !store.security.maintenanceMode && isReleaseDownloadable(activeRelease)
  } : null;
  const releaseHistory = [...store.apks].sort((a, b) => new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime()).map((r) => ({ ...toPublicApk(r), available: isReleaseDownloadable(r) }));
  const updates = [...store.updates].filter((u) => u.published).sort((a, b) => {
    if (a.isLatest !== b.isLatest) return a.isLatest ? -1 : 1;
    return new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime();
  });
  const features = [...store.features].filter((f) => f.published).sort((a, b) => a.order - b.order);
  const comparisonEntries = [...store.comparisonEntries].filter((c) => c.published).sort((a, b) => a.order - b.order);
  const downloadableNewest = [...store.apks].filter((r) => isReleaseDownloadable(r)).sort((a, b) => new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime())[0] ?? null;
  const activeForDate = activeRelease && isReleaseDownloadable(activeRelease) ? activeRelease : downloadableNewest;
  const latestPublishedUpdate = updates[0] ?? null;
  const stats = {
    totalDownloaders: store.uniqueDownloaderHashes.length,
    totalCompletedDownloads: store.completedDownloadCount,
    uniqueTrackingReliable: true,
    latestReleaseDate: activeForDate?.releaseDate ?? latestPublishedUpdate?.releaseDate ?? null,
    latestReleaseVersion: activeForDate?.version ?? latestPublishedUpdate?.version ?? null,
    latestReleaseSource: activeForDate ? "package" : latestPublishedUpdate ? "update" : null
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
    stats
  });
});
app.post("/api/public/track", (req, res) => {
  const parsed = trackEventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid tracking payload." });
    return;
  }
  const store = getStore();
  store.analyticsEvents.push({
    id: crypto2.randomUUID(),
    type: parsed.data.type,
    page: parsed.data.page,
    platform: detectPlatform(req.headers["user-agent"] || ""),
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  saveStore();
  res.json({ ok: true });
});
app.get("/api/public/logo/:filename", (req, res) => {
  try {
    const filePath = resolveSafeChildPath(LOGO_STORAGE_DIR, req.params.filename);
    if (!fs2.existsSync(filePath)) {
      res.status(404).end();
      return;
    }
    const check = detectImageFormatByMagic(filePath);
    if (!check.valid) {
      res.status(404).end();
      return;
    }
    res.setHeader("Content-Type", check.mimeType);
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.setHeader("X-Content-Type-Options", "nosniff");
    fs2.createReadStream(filePath).pipe(res);
  } catch {
    res.status(400).end();
  }
});
app.all("/api/public/download/latest", (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.status(405).json({ error: "Method not allowed." });
    return;
  }
  const store = getStore();
  const activeRelease = store.apks.find((r) => r.isActive);
  if (!activeRelease) {
    res.status(404).json({ error: store.config.downloadSettings.unavailableMessage });
    return;
  }
  streamApkRelease(req, res, activeRelease, req.method === "GET");
});
app.all("/api/public/download/release/:id", (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.status(405).json({ error: "Method not allowed." });
    return;
  }
  const store = getStore();
  const release = store.apks.find((r) => r.id === req.params.id);
  if (!release) {
    res.status(404).json({ error: "Requested APK release was not found." });
    return;
  }
  streamApkRelease(req, res, release, req.method === "GET");
});
app.get("/api/auth/status", (req, res) => {
  const token = extractBearerToken(req);
  const session = verifySessionToken(token);
  res.json({
    setupRequired: isSetupRequired(),
    authenticated: Boolean(session),
    ownerEmail: session?.email,
    sessionExpiresAt: session ? new Date(session.expiresAt).toISOString() : void 0,
    envManaged: isEnvOwnerConfigured()
  });
});
var setupSchema = z2.object({
  email: z2.string().trim().email("Please enter a valid owner email address.").max(140),
  password: z2.string().min(8, "Password must be at least 8 characters.").max(128)
});
app.post("/api/auth/setup", (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`setup:${ip}`, 10, 6e4)) {
    res.status(429).json({ error: "Too many setup attempts. Try again shortly." });
    return;
  }
  if (!isSetupRequired()) {
    res.status(409).json({ error: "Owner account is already configured. Please sign in." });
    return;
  }
  const parsed = setupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid setup input." });
    return;
  }
  const store = getStore();
  const { salt, hash } = hashPassword(parsed.data.password);
  store.ownerAuth = {
    email: parsed.data.email.toLowerCase(),
    passwordSalt: salt,
    passwordHash: hash,
    claimedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  saveStore();
  const { token, expiresAt } = createSession(store.ownerAuth.email);
  addAuditLog("owner_setup", store.ownerAuth.email, "Initial owner account claimed securely.", "ok");
  res.status(201).json({
    token,
    ownerEmail: store.ownerAuth.email,
    sessionExpiresAt: expiresAt
  });
});
var loginSchema = z2.object({
  email: z2.string().trim().min(1, "Email is required.").max(140),
  password: z2.string().min(1, "Password is required.").max(128)
});
app.post("/api/auth/login", (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`login:${ip}`, 20, 6e4)) {
    res.status(429).json({ error: "Too many sign-in requests. Please wait a minute." });
    return;
  }
  const lockout = checkLoginLockout(ip);
  if (lockout.locked) {
    res.status(429).json({
      error: `Account sign-in temporarily locked after repeated failures. Retry in ${lockout.retryAfterSec}s.`
    });
    return;
  }
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid credentials." });
    return;
  }
  if (isSetupRequired()) {
    res.status(409).json({ error: "Owner account has not been initialized yet. Complete first-run setup first." });
    return;
  }
  const ok = verifyOwnerCredentials(parsed.data.email, parsed.data.password);
  if (!ok) {
    const failure = recordLoginFailure(ip);
    addAuditLog(
      "login_failed",
      parsed.data.email,
      failure.lockedNow ? `Sign-in locked out after reaching max attempts from ${ip}.` : `Invalid password or email (${failure.remainingAttempts} attempts remaining).`,
      failure.lockedNow ? "blocked" : "warning"
    );
    res.status(401).json({
      error: failure.lockedNow ? "Too many failed attempts. Sign-in is temporarily locked." : `Invalid email or password. ${failure.remainingAttempts} attempt(s) remaining.`
    });
    return;
  }
  clearLoginFailures(ip);
  const email = parsed.data.email.trim().toLowerCase();
  const { token, expiresAt } = createSession(email);
  addAuditLog("login_success", email, "Signed in to Owner Panel.", "ok");
  res.json({ token, ownerEmail: email, sessionExpiresAt: expiresAt });
});
app.post("/api/auth/logout", (req, res) => {
  const token = extractBearerToken(req);
  const session = verifySessionToken(token);
  revokeSessionToken(token);
  if (session) {
    addAuditLog("logout", session.email, "Signed out of Owner Panel.", "ok");
  }
  res.json({ ok: true });
});
var changePasswordSchema = z2.object({
  currentPassword: z2.string().min(1).max(128),
  newPassword: z2.string().min(8, "New password must be at least 8 characters.").max(128)
});
app.post("/api/auth/change-password", requireOwner, (req, res) => {
  if (isEnvOwnerConfigured()) {
    res.status(400).json({
      error: "Owner password is managed by the OWNER_PASSWORD environment secret. Update it in your environment settings."
    });
    return;
  }
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid password payload." });
    return;
  }
  const ownerEmail = getOwnerEmail(req);
  if (!verifyOwnerCredentials(ownerEmail, parsed.data.currentPassword)) {
    res.status(401).json({ error: "Current password is incorrect." });
    return;
  }
  const store = getStore();
  const { salt, hash } = hashPassword(parsed.data.newPassword);
  store.ownerAuth = {
    email: ownerEmail,
    passwordSalt: salt,
    passwordHash: hash,
    claimedAt: store.ownerAuth?.claimedAt || (/* @__PURE__ */ new Date()).toISOString()
  };
  saveStore();
  const revoked = revokeAllSessions(getSessionTokenFromReq(req));
  addAuditLog("password_changed", ownerEmail, `Password updated and ${revoked} other session(s) revoked.`, "ok");
  res.json({ ok: true, revokedSessions: revoked });
});
app.get("/api/admin/overview", requireOwner, (_req, res) => {
  const store = getStore();
  const activeRelease = store.apks.find((r) => r.isActive) ?? null;
  const totalPageViews = store.analyticsEvents.filter((e) => e.type === "page_view").length;
  const totalModalOpens = store.analyticsEvents.filter((e) => e.type === "download_modal").length;
  const totalDownloads = store.completedDownloadCount;
  const dailySeries = buildDailySeries(14).map((d) => ({
    date: d.date,
    views: d.views,
    downloads: d.downloads
  }));
  const payload = {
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
    recentAudit: [...store.auditLogs].reverse().slice(0, 8)
  };
  res.json(payload);
});
app.get("/api/admin/config", requireOwner, (_req, res) => {
  const store = getStore();
  res.json({
    config: store.config,
    comparisonConfig: store.comparisonConfig
  });
});
app.put("/api/admin/config", requireOwner, (req, res) => {
  const parsed = siteConfigUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid configuration update." });
    return;
  }
  const store = getStore();
  const patch = parsed.data;
  if (patch.discord?.inviteUrl && patch.discord.inviteUrl.startsWith("http")) {
    const check = validateExternalUrlForSSRF(patch.discord.inviteUrl);
    if (!check.ok) {
      res.status(400).json({ error: `Invalid Discord URL: ${check.error}` });
      return;
    }
  }
  store.config = {
    ...store.config,
    ...patch.siteName !== void 0 ? { siteName: patch.siteName } : {},
    ...patch.logoUrl !== void 0 ? { logoUrl: patch.logoUrl } : {},
    ...patch.logoAlt !== void 0 ? { logoAlt: patch.logoAlt } : {},
    ...patch.isCustomLogo !== void 0 ? { isCustomLogo: patch.isCustomLogo } : {},
    ...patch.appearance ? { appearance: patch.appearance } : {},
    ...patch.homepage ? { homepage: patch.homepage } : {},
    ...patch.about ? { about: patch.about } : {},
    ...patch.navigation ? { navigation: patch.navigation } : {},
    ...patch.discord ? { discord: patch.discord } : {},
    ...patch.animation ? { animation: patch.animation } : {},
    ...patch.seo ? { seo: patch.seo } : {},
    ...patch.downloadSettings ? { downloadSettings: patch.downloadSettings } : {},
    ...patch.legal ? { legal: patch.legal } : {}
  };
  saveStore();
  const sections = Object.keys(patch).join(", ");
  addAuditLog("config_updated", getOwnerEmail(req), `Updated sections: ${sections}`, "ok");
  res.json({ config: store.config });
});
app.post("/api/admin/logo/upload", requireOwner, logoUpload.single("logo"), (req, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: "Please select an image file to upload." });
    return;
  }
  const detected = detectImageFormatByMagic(file.path);
  if (!detected.valid) {
    removeFileQuietly(file.path);
    addAuditLog("logo_upload_rejected", getOwnerEmail(req), `Rejected invalid image file (${file.originalname}).`, "warning");
    res.status(400).json({ error: "Invalid logo image format. Only valid PNG, JPEG, or WebP files are accepted." });
    return;
  }
  const finalName = `logo-${crypto2.randomUUID()}${detected.ext}`;
  const finalPath = resolveSafeChildPath(LOGO_STORAGE_DIR, finalName);
  fs2.renameSync(file.path, finalPath);
  const store = getStore();
  if (store.config.logoUrl.startsWith("/api/public/logo/")) {
    const oldName = path2.basename(store.config.logoUrl);
    try {
      removeFileQuietly(resolveSafeChildPath(LOGO_STORAGE_DIR, oldName));
    } catch {
    }
  }
  store.config.logoUrl = `/api/public/logo/${finalName}`;
  store.config.isCustomLogo = true;
  saveStore();
  addAuditLog("logo_uploaded", getOwnerEmail(req), `Uploaded new official logo (${detected.mimeType}).`, "ok");
  res.json({ logoUrl: store.config.logoUrl, isCustomLogo: true });
});
app.post("/api/admin/logo/reset", requireOwner, (req, res) => {
  const store = getStore();
  if (store.config.logoUrl.startsWith("/api/public/logo/")) {
    const oldName = path2.basename(store.config.logoUrl);
    try {
      removeFileQuietly(resolveSafeChildPath(LOGO_STORAGE_DIR, oldName));
    } catch {
    }
  }
  store.config.logoUrl = DEFAULT_LOGO_URL;
  store.config.isCustomLogo = false;
  saveStore();
  addAuditLog("logo_reset", getOwnerEmail(req), "Restored default FLICK CHAT logo.", "ok");
  res.json({ logoUrl: store.config.logoUrl, isCustomLogo: false });
});
function parseVariantOrFallback(raw, filename, format) {
  const parsed = packageVariantSchema.safeParse(typeof raw === "string" ? raw.trim() : "");
  if (parsed.success) return parsed.data;
  return detectVariantFromFilename(filename, format);
}
app.get("/api/admin/apks", requireOwner, (_req, res) => {
  const store = getStore();
  const list = [...store.apks].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map(stripStoredFilename);
  res.json({
    apks: list,
    storageUsedBytes: computeApkStorageUsage(),
    uploadLimits: {
      maxFileSizeMb: store.security.uploadMaxFileSizeMb,
      maxBatchFiles: store.security.uploadMaxBatchFiles,
      supportedFormats: SUPPORTED_PACKAGE_FORMATS
    }
  });
});
app.put("/api/admin/apks/settings", requireOwner, (req, res) => {
  const parsed = uploadLimitsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid upload limit settings." });
    return;
  }
  const store = getStore();
  store.security.uploadMaxFileSizeMb = parsed.data.uploadMaxFileSizeMb;
  store.security.uploadMaxBatchFiles = parsed.data.uploadMaxBatchFiles;
  saveStore();
  addAuditLog(
    "upload_limits_updated",
    getOwnerEmail(req),
    `Updated package upload limits: ${parsed.data.uploadMaxFileSizeMb} MB max/file, ${parsed.data.uploadMaxBatchFiles} files/batch.`,
    "ok"
  );
  res.json({
    uploadLimits: {
      maxFileSizeMb: store.security.uploadMaxFileSizeMb,
      maxBatchFiles: store.security.uploadMaxBatchFiles,
      supportedFormats: SUPPORTED_PACKAGE_FORMATS
    }
  });
});
app.get("/api/admin/apks/:id/download", requireOwner, (req, res) => {
  const store = getStore();
  const release = store.apks.find((r) => r.id === req.params.id);
  if (!release) {
    res.status(404).json({ error: "Package release not found." });
    return;
  }
  streamApkRelease(req, res, release, false, true);
});
app.post("/api/admin/apks/upload", requireOwner, createPackageUpload("single", "apk"), async (req, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: "Please select an Android package file (.apk, .xapk, .apks, .apkm, or .aab) to upload." });
    return;
  }
  const validation = validateAndroidPackage(file.path, file.originalname);
  if (!validation.valid || !validation.format) {
    removeFileQuietly(file.path);
    addAuditLog(
      "package_upload_rejected",
      getOwnerEmail(req),
      `Rejected upload "${file.originalname}": ${validation.error}`,
      "warning"
    );
    res.status(400).json({ error: validation.error });
    return;
  }
  const version = String(req.body?.version || "").trim().slice(0, 40);
  if (!version) {
    removeFileQuietly(file.path);
    res.status(400).json({ error: "Version number is required (for example: 1.0.2)." });
    return;
  }
  const format = validation.format;
  const rawName = String(req.body?.apkFilename || file.originalname || `FLICK_CHAT_v${version}${PACKAGE_FORMAT_META[format].ext}`).trim();
  const apkFilename = sanitizePackageFilename(rawName, format);
  const variant = parseVariantOrFallback(req.body?.variant, apkFilename, format);
  const releaseDate = String(req.body?.releaseDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).trim().slice(0, 40);
  const releaseNotes = String(req.body?.releaseNotes || "").trim().slice(0, 2e3);
  const minAndroidVersion = String(req.body?.minAndroidVersion || "Android 8.0+").trim().slice(0, 40);
  const publishNow = String(req.body?.publishNow || "false") === "true";
  try {
    const stat = fs2.statSync(file.path);
    const sha256 = await computeFileSha256(file.path);
    const storedFilename = `${crypto2.randomUUID()}${PACKAGE_FORMAT_META[format].ext}`;
    const finalPath = resolveSafeChildPath(APK_STORAGE_DIR, storedFilename);
    fs2.renameSync(file.path, finalPath);
    const store = getStore();
    if (publishNow) {
      for (const existing of store.apks) existing.isActive = false;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const record = {
      id: crypto2.randomUUID(),
      version,
      apkFilename,
      packageFormat: format,
      variant,
      directInstallable: validation.directInstallable,
      sourceType: "uploaded",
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
      updatedAt: now
    };
    store.apks.push(record);
    saveStore();
    addAuditLog(
      "package_uploaded",
      getOwnerEmail(req),
      `Uploaded ${format.toUpperCase()} (${variant}) v${version}: ${apkFilename} (${stat.size} bytes, ${validation.entriesCount} entries).`,
      "ok"
    );
    res.status(201).json({ apk: stripStoredFilename(record) });
  } catch (err) {
    removeFileQuietly(file.path);
    console.error("Package upload failed:", err);
    res.status(500).json({ error: "Failed to store verified Android package file." });
  }
});
app.post("/api/admin/apks/upload-batch", requireOwner, createPackageUpload("batch", "packages"), async (req, res) => {
  const files = req.files ?? [];
  if (files.length === 0) {
    res.status(400).json({ error: "Please select at least one Android package file to upload." });
    return;
  }
  const version = String(req.body?.version || "").trim().slice(0, 40);
  if (!version) {
    for (const f of files) removeFileQuietly(f.path);
    res.status(400).json({ error: "Version number is required for batch uploads." });
    return;
  }
  let variantsList = [];
  if (typeof req.body?.variantsJson === "string") {
    try {
      const parsed = JSON.parse(req.body.variantsJson);
      if (Array.isArray(parsed)) variantsList = parsed.map(String);
    } catch {
    }
  }
  const releaseDate = String(req.body?.releaseDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).trim().slice(0, 40);
  const releaseNotes = String(req.body?.releaseNotes || "").trim().slice(0, 2e3);
  const minAndroidVersion = String(req.body?.minAndroidVersion || "Android 8.0+").trim().slice(0, 40);
  const publishFirst = String(req.body?.publishNow || "false") === "true";
  const store = getStore();
  let publishedAny = false;
  const results = [];
  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const validation = validateAndroidPackage(file.path, file.originalname);
    if (!validation.valid || !validation.format) {
      removeFileQuietly(file.path);
      addAuditLog(
        "package_upload_rejected",
        getOwnerEmail(req),
        `Batch rejected "${file.originalname}": ${validation.error}`,
        "warning"
      );
      results.push({ ok: false, originalName: file.originalname, error: validation.error });
      continue;
    }
    const format = validation.format;
    const apkFilename = sanitizePackageFilename(file.originalname, format);
    const variant = parseVariantOrFallback(variantsList[i], apkFilename, format);
    try {
      const stat = fs2.statSync(file.path);
      const sha256 = await computeFileSha256(file.path);
      const storedFilename = `${crypto2.randomUUID()}${PACKAGE_FORMAT_META[format].ext}`;
      const finalPath = resolveSafeChildPath(APK_STORAGE_DIR, storedFilename);
      fs2.renameSync(file.path, finalPath);
      const shouldActivate = publishFirst && !publishedAny || store.apks.length === 0;
      if (shouldActivate) {
        for (const existing of store.apks) existing.isActive = false;
        publishedAny = true;
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const record = {
        id: crypto2.randomUUID(),
        version,
        apkFilename,
        packageFormat: format,
        variant,
        directInstallable: validation.directInstallable,
        sourceType: "uploaded",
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
        updatedAt: now
      };
      store.apks.push(record);
      results.push({ ok: true, originalName: file.originalname, apk: stripStoredFilename(record) });
    } catch {
      removeFileQuietly(file.path);
      results.push({ ok: false, originalName: file.originalname, error: "Failed to persist package file." });
    }
  }
  saveStore();
  const uploadedCount = results.filter((r) => r.ok).length;
  const failedCount = results.length - uploadedCount;
  addAuditLog(
    "package_batch_uploaded",
    getOwnerEmail(req),
    `Batch upload v${version}: ${uploadedCount} succeeded, ${failedCount} rejected.`,
    failedCount > 0 ? "warning" : "ok"
  );
  res.status(uploadedCount > 0 ? 201 : 400).json({ results, uploadedCount, failedCount });
});
app.post("/api/admin/apks/:id/replace", requireOwner, createPackageUpload("single", "apk"), async (req, res) => {
  const file = req.file;
  const store = getStore();
  const target = store.apks.find((r) => r.id === req.params.id);
  if (!target) {
    removeFileQuietly(file?.path);
    res.status(404).json({ error: "Package release not found." });
    return;
  }
  if (!file) {
    res.status(400).json({ error: "Please select a replacement package file (.apk, .xapk, .apks, .apkm, or .aab)." });
    return;
  }
  const validation = validateAndroidPackage(file.path, file.originalname);
  if (!validation.valid || !validation.format) {
    removeFileQuietly(file.path);
    addAuditLog(
      "package_replace_rejected",
      getOwnerEmail(req),
      `Rejected replacement for v${target.version} ("${file.originalname}"): ${validation.error}`,
      "warning"
    );
    res.status(400).json({ error: validation.error });
    return;
  }
  const format = validation.format;
  try {
    const stat = fs2.statSync(file.path);
    const sha256 = await computeFileSha256(file.path);
    const storedFilename = `${crypto2.randomUUID()}${PACKAGE_FORMAT_META[format].ext}`;
    const finalPath = resolveSafeChildPath(APK_STORAGE_DIR, storedFilename);
    fs2.renameSync(file.path, finalPath);
    if (target.storedFilename) {
      try {
        removeFileQuietly(resolveSafeChildPath(APK_STORAGE_DIR, target.storedFilename));
      } catch {
      }
    }
    const nextFilename = sanitizePackageFilename(String(req.body?.apkFilename || file.originalname), format);
    target.sourceType = "uploaded";
    target.storedFilename = storedFilename;
    target.externalUrl = void 0;
    target.packageFormat = format;
    target.directInstallable = validation.directInstallable;
    target.mimeType = getPackageMimeType(format);
    target.apkFilename = nextFilename;
    target.variant = parseVariantOrFallback(req.body?.variant, nextFilename, format);
    target.fileSizeBytes = stat.size;
    target.sha256 = sha256;
    target.androidPackageVerified = validation.valid && validation.hasManifest;
    target.archiveEntriesCount = validation.entriesCount;
    target.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    saveStore();
    addAuditLog(
      "package_replaced",
      getOwnerEmail(req),
      `Replaced package binary for v${target.version} with ${format.toUpperCase()} (${nextFilename}, ${stat.size} bytes).`,
      "ok"
    );
    res.json({ apk: stripStoredFilename(target) });
  } catch (err) {
    removeFileQuietly(file.path);
    console.error("Package replace failed:", err);
    res.status(500).json({ error: "Failed to replace package binary." });
  }
});
app.post("/api/admin/apks/external", requireOwner, (req, res) => {
  const store = getStore();
  if (!store.security.allowExternalApkUrls) {
    res.status(403).json({ error: "External package URLs are disabled in Security Settings." });
    return;
  }
  const parsed = apkExternalCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid external package entry." });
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
  const format = parsed.data.packageFormat ?? getPackageFormatFromFilename(parsed.data.apkFilename) ?? "apk";
  const safeName = sanitizePackageFilename(parsed.data.apkFilename, format);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const record = {
    id: crypto2.randomUUID(),
    version: parsed.data.version,
    apkFilename: safeName,
    packageFormat: format,
    variant: parsed.data.variant ?? detectVariantFromFilename(safeName, format),
    directInstallable: PACKAGE_FORMAT_META[format].directInstallable,
    sourceType: "external",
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
    updatedAt: now
  };
  store.apks.push(record);
  saveStore();
  addAuditLog(
    "package_external_added",
    getOwnerEmail(req),
    `Added external ${format.toUpperCase()} release v${record.version}.`,
    "ok"
  );
  res.status(201).json({ apk: stripStoredFilename(record) });
});
app.put("/api/admin/apks/:id", requireOwner, (req, res) => {
  const store = getStore();
  const target = store.apks.find((r) => r.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: "Package release not found." });
    return;
  }
  const parsed = apkMetadataUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid package metadata." });
    return;
  }
  const data = parsed.data;
  if (data.externalUrl !== void 0 && data.externalUrl !== "") {
    if (!store.security.allowExternalApkUrls) {
      res.status(403).json({ error: "External package URLs are disabled in Security Settings." });
      return;
    }
    const urlCheck = validateExternalUrlForSSRF(data.externalUrl);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    target.externalUrl = data.externalUrl;
    target.sourceType = "external";
  }
  if (data.version !== void 0) target.version = data.version;
  if (data.apkFilename !== void 0) {
    const detectedFormat = getEffectiveFormat(target);
    target.apkFilename = sanitizePackageFilename(data.apkFilename, detectedFormat);
  }
  if (data.variant !== void 0) target.variant = data.variant;
  if (data.releaseDate !== void 0) target.releaseDate = data.releaseDate;
  if (data.releaseNotes !== void 0) target.releaseNotes = data.releaseNotes;
  if (data.minAndroidVersion !== void 0) target.minAndroidVersion = data.minAndroidVersion;
  if (data.available !== void 0) target.available = data.available;
  target.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  saveStore();
  addAuditLog("package_updated", getOwnerEmail(req), `Updated metadata for release v${target.version}.`, "ok");
  res.json({ apk: stripStoredFilename(target) });
});
app.post("/api/admin/apks/:id/publish", requireOwner, (req, res) => {
  const store = getStore();
  const target = store.apks.find((r) => r.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: "Package release not found." });
    return;
  }
  for (const release of store.apks) {
    release.isActive = release.id === target.id;
  }
  target.available = true;
  target.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  saveStore();
  addAuditLog("package_published", getOwnerEmail(req), `Published v${target.version} (${target.apkFilename}) live.`, "ok");
  res.json({ apk: stripStoredFilename(target) });
});
app.delete("/api/admin/apks/:id", requireOwner, (req, res) => {
  const store = getStore();
  const idx = store.apks.findIndex((r) => r.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "APK release not found." });
    return;
  }
  const [removed] = store.apks.splice(idx, 1);
  if (removed.storedFilename) {
    try {
      removeFileQuietly(resolveSafeChildPath(APK_STORAGE_DIR, removed.storedFilename));
    } catch {
    }
  }
  if (removed.isActive && store.apks.length > 0) {
    const newest = [...store.apks].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )[0];
    newest.isActive = true;
  }
  saveStore();
  addAuditLog("apk_deleted", getOwnerEmail(req), `Deleted APK release v${removed.version}.`, "warning");
  res.json({ ok: true });
});
app.get("/api/admin/updates", requireOwner, (_req, res) => {
  const store = getStore();
  res.json({ updates: store.updates });
});
app.post("/api/admin/updates", requireOwner, (req, res) => {
  const parsed = updateEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid update entry." });
    return;
  }
  const store = getStore();
  if (parsed.data.isLatest) {
    for (const u of store.updates) u.isLatest = false;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const entry = {
    id: crypto2.randomUUID(),
    ...parsed.data,
    isLatest: Boolean(parsed.data.isLatest),
    createdAt: now,
    updatedAt: now
  };
  store.updates.unshift(entry);
  saveStore();
  addAuditLog("update_created", getOwnerEmail(req), `Created update entry v${entry.version}.`, "ok");
  res.status(201).json({ update: entry });
});
app.put("/api/admin/updates/:id", requireOwner, (req, res) => {
  const parsed = updateEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid update entry." });
    return;
  }
  const store = getStore();
  const idx = store.updates.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Update entry not found." });
    return;
  }
  if (parsed.data.isLatest) {
    for (const u of store.updates) u.isLatest = false;
  }
  store.updates[idx] = {
    ...store.updates[idx],
    ...parsed.data,
    isLatest: Boolean(parsed.data.isLatest),
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  saveStore();
  addAuditLog("update_modified", getOwnerEmail(req), `Updated changelog v${store.updates[idx].version}.`, "ok");
  res.json({ update: store.updates[idx] });
});
app.delete("/api/admin/updates/:id", requireOwner, (req, res) => {
  const store = getStore();
  const idx = store.updates.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Update entry not found." });
    return;
  }
  const [removed] = store.updates.splice(idx, 1);
  saveStore();
  addAuditLog("update_deleted", getOwnerEmail(req), `Deleted changelog v${removed.version}.`, "warning");
  res.json({ ok: true });
});
app.get("/api/admin/features", requireOwner, (_req, res) => {
  const store = getStore();
  res.json({ features: [...store.features].sort((a, b) => a.order - b.order) });
});
app.post("/api/admin/features", requireOwner, (req, res) => {
  const parsed = featureItemSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid feature item." });
    return;
  }
  const store = getStore();
  const item = { id: crypto2.randomUUID(), ...parsed.data };
  store.features.push(item);
  saveStore();
  addAuditLog("feature_created", getOwnerEmail(req), `Added feature "${item.title}".`, "ok");
  res.status(201).json({ feature: item });
});
app.put("/api/admin/features/:id", requireOwner, (req, res) => {
  const parsed = featureItemSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid feature item." });
    return;
  }
  const store = getStore();
  const idx = store.features.findIndex((f) => f.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Feature not found." });
    return;
  }
  store.features[idx] = { id: store.features[idx].id, ...parsed.data };
  saveStore();
  addAuditLog("feature_updated", getOwnerEmail(req), `Updated feature "${store.features[idx].title}".`, "ok");
  res.json({ feature: store.features[idx] });
});
app.delete("/api/admin/features/:id", requireOwner, (req, res) => {
  const store = getStore();
  const idx = store.features.findIndex((f) => f.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Feature not found." });
    return;
  }
  const [removed] = store.features.splice(idx, 1);
  saveStore();
  addAuditLog("feature_deleted", getOwnerEmail(req), `Deleted feature "${removed.title}".`, "warning");
  res.json({ ok: true });
});
app.get("/api/admin/comparison", requireOwner, (_req, res) => {
  const store = getStore();
  res.json({
    config: store.comparisonConfig,
    entries: [...store.comparisonEntries].sort((a, b) => a.order - b.order)
  });
});
app.put("/api/admin/comparison/config", requireOwner, (req, res) => {
  const parsed = comparisonConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid comparison settings." });
    return;
  }
  const store = getStore();
  store.comparisonConfig = parsed.data;
  saveStore();
  addAuditLog("comparison_config_updated", getOwnerEmail(req), "Updated comparison page header & column labels.", "ok");
  res.json({ config: store.comparisonConfig });
});
app.post("/api/admin/comparison", requireOwner, (req, res) => {
  const parsed = comparisonEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid comparison row." });
    return;
  }
  const store = getStore();
  const entry = { id: crypto2.randomUUID(), ...parsed.data };
  store.comparisonEntries.push(entry);
  saveStore();
  addAuditLog("comparison_row_added", getOwnerEmail(req), `Added comparison row "${entry.feature}".`, "ok");
  res.status(201).json({ entry });
});
app.put("/api/admin/comparison/:id", requireOwner, (req, res) => {
  const parsed = comparisonEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid comparison row." });
    return;
  }
  const store = getStore();
  const idx = store.comparisonEntries.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Comparison entry not found." });
    return;
  }
  store.comparisonEntries[idx] = { id: store.comparisonEntries[idx].id, ...parsed.data };
  saveStore();
  addAuditLog("comparison_row_updated", getOwnerEmail(req), `Updated comparison row "${parsed.data.feature}".`, "ok");
  res.json({ entry: store.comparisonEntries[idx] });
});
app.delete("/api/admin/comparison/:id", requireOwner, (req, res) => {
  const store = getStore();
  const idx = store.comparisonEntries.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Comparison entry not found." });
    return;
  }
  const [removed] = store.comparisonEntries.splice(idx, 1);
  saveStore();
  addAuditLog("comparison_row_deleted", getOwnerEmail(req), `Deleted comparison row "${removed.feature}".`, "warning");
  res.json({ ok: true });
});
app.get("/api/admin/analytics", requireOwner, (_req, res) => {
  const store = getStore();
  const pageMap = /* @__PURE__ */ new Map();
  const platformMap = /* @__PURE__ */ new Map();
  let totalPageViews = 0;
  let totalModalOpens = 0;
  let totalDownloads = 0;
  for (const ev of store.analyticsEvents) {
    if (ev.type === "page_view") {
      totalPageViews += 1;
      pageMap.set(ev.page, (pageMap.get(ev.page) ?? 0) + 1);
    } else if (ev.type === "download_modal") {
      totalModalOpens += 1;
    } else if (ev.type === "download_start") {
      totalDownloads += 1;
    }
    platformMap.set(ev.platform, (platformMap.get(ev.platform) ?? 0) + 1);
  }
  const payload = {
    totalPageViews,
    totalModalOpens,
    totalDownloads,
    pageBreakdown: Array.from(pageMap.entries()).map(([page, count]) => ({ page, count })).sort((a, b) => b.count - a.count),
    platformBreakdown: Array.from(platformMap.entries()).map(([platform, count]) => ({ platform, count })).sort((a, b) => b.count - a.count),
    dailySeries: buildDailySeries(14),
    recentEvents: [...store.analyticsEvents].reverse().slice(0, 25)
  };
  res.json(payload);
});
app.post("/api/admin/analytics/reset", requireOwner, (req, res) => {
  const store = getStore();
  store.analyticsEvents = [];
  saveStore();
  addAuditLog("analytics_reset", getOwnerEmail(req), "Cleared recorded analytics event log.", "warning");
  res.json({ ok: true });
});
app.get("/api/admin/security", requireOwner, (_req, res) => {
  const store = getStore();
  res.json({
    settings: store.security,
    activeSessionCount: countActiveSessions(),
    envManaged: isEnvOwnerConfigured(),
    auditLogs: [...store.auditLogs].reverse().slice(0, 50)
  });
});
app.put("/api/admin/security", requireOwner, (req, res) => {
  const parsed = securitySettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid security settings." });
    return;
  }
  const store = getStore();
  store.security = parsed.data;
  saveStore();
  addAuditLog("security_updated", getOwnerEmail(req), "Updated security, rate-limit, and maintenance controls.", "ok");
  res.json({ settings: store.security });
});
app.post("/api/admin/security/revoke-sessions", requireOwner, (req, res) => {
  const revoked = revokeAllSessions(getSessionTokenFromReq(req));
  addAuditLog("sessions_revoked", getOwnerEmail(req), `Revoked ${revoked} other active session(s).`, "warning");
  res.json({ ok: true, revoked, activeSessionCount: countActiveSessions() });
});
app.get("/api/admin/backup", requireOwner, (req, res) => {
  const store = getStore();
  const payload = {
    schemaVersion: 1,
    exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
    config: store.config,
    updates: store.updates,
    features: store.features,
    comparisonConfig: store.comparisonConfig,
    comparisonEntries: store.comparisonEntries,
    security: store.security
  };
  addAuditLog("backup_exported", getOwnerEmail(req), "Exported full site configuration backup JSON.", "ok");
  res.setHeader("Content-Type", "application/json");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="flick-chat-backup-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json"`
  );
  res.send(JSON.stringify(payload, null, 2));
});
var backupRestoreSchema = z2.object({
  schemaVersion: z2.number().int().min(1).max(10),
  config: siteConfigUpdateSchema,
  updates: z2.array(updateEntrySchema.extend({ id: z2.string(), createdAt: z2.string(), updatedAt: z2.string() })).max(200),
  features: z2.array(featureItemSchema.extend({ id: z2.string() })).max(100),
  comparisonConfig: comparisonConfigSchema,
  comparisonEntries: z2.array(comparisonEntrySchema.extend({ id: z2.string() })).max(100),
  security: securitySettingsSchema.optional()
});
app.post("/api/admin/restore", requireOwner, (req, res) => {
  const parsed = backupRestoreSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: `Invalid backup file: ${parsed.error.issues[0]?.message || "schema mismatch"}` });
    return;
  }
  const store = getStore();
  const incoming = parsed.data;
  store.config = {
    ...DEFAULT_SITE_CONFIG,
    ...store.config,
    ...incoming.config
  };
  store.updates = incoming.updates.map((u) => ({ ...u, isLatest: Boolean(u.isLatest) }));
  store.features = incoming.features;
  store.comparisonConfig = incoming.comparisonConfig;
  store.comparisonEntries = incoming.comparisonEntries;
  if (incoming.security) {
    store.security = incoming.security;
  }
  saveStore();
  addAuditLog("backup_restored", getOwnerEmail(req), "Restored site configuration and content from backup JSON.", "ok");
  res.json({ ok: true, config: store.config });
});
app.use("/api", (err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const store = getStore();
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({
        error: `Uploaded file exceeds the maximum allowed size limit (${store.security.uploadMaxFileSizeMb} MB).`
      });
      return;
    }
    if (err.code === "LIMIT_FILE_COUNT") {
      res.status(400).json({
        error: `Upload exceeds the configured batch limit (${store.security.uploadMaxBatchFiles} files).`
      });
      return;
    }
    res.status(400).json({ error: `Upload error: ${err.message}` });
    return;
  }
  console.error("API Error:", err);
  res.status(500).json({ error: "An unexpected server error occurred." });
});
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
    app.use("*", async (req, res, next) => {
      if (req.originalUrl.startsWith("/api/")) {
        res.status(404).json({ error: "API route not found." });
        return;
      }
      try {
        const indexPath = path2.resolve(process.cwd(), "index.html");
        const template = fs2.readFileSync(indexPath, "utf8");
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(html);
      } catch (e) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    const distDir = path2.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (req, res) => {
      if (req.originalUrl.startsWith("/api/")) {
        res.status(404).json({ error: "API route not found." });
        return;
      }
      res.sendFile(path2.resolve(distDir, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FLICK CHAT OFFICIAL server running on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
