import type {
  ComparisonConfig,
  ComparisonEntry,
  FeatureItem,
  SecuritySettings,
  SiteConfig,
  UpdateEntry,
} from '../shared/types.ts';

// Authentic official FLICK CHAT Shark logo asset attached by the user
export const DEFAULT_LOGO_URL = './assets/aistudio/ic_launcher_ef16f6fb.png';
export const DEFAULT_FAVICON_URL = './favicon.svg';
export const OFFICIAL_WEB_APP_URL = 'https://flick-chat.ethiodeploy.app';

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  siteName: 'FLICK CHAT',
  logoUrl: DEFAULT_LOGO_URL,
  logoAlt: 'FLICK CHAT official Shark logo',
  isCustomLogo: false,
  appearance: {
    primaryBackground: '#050505',
    secondaryBackground: '#0A0A0A',
    cardBackground: '#111114',
    borderOpacity: 0.14,
    borderRadius: 'rounded',
    accentMode: 'monochrome',
    showSubtleGrid: false,
  },
  homepage: {
    title: 'Your Space. Your People. Your FLICK.',
    tagline: 'Real-time messaging, communities, voice rooms, and customization built for Android and Web.',
    subtitle:
      'Explore authentic FLICK CHAT interfaces, join group communities with custom roles, and customize your profile with animated avatar decorations.',
    primaryCtaLabel: 'Download APK',
    secondaryCtaLabel: 'Open Web App',
    showcaseImageUrl: DEFAULT_LOGO_URL,
    showAboutSection: true,
    showInfoCards: true,
    showFeaturePreview: true,
    showLatestUpdateBanner: true,
  },
  about: {
    heading: 'Built around direct conversations and structured communities.',
    lead: 'FLICK CHAT is a modern communication platform founded by FLICK BLAZE for Android and the web, uniting private chats, organized group communities, voice rooms, video calls, and expressive profile customization inside a deep black interface.',
    paragraphs: [
      'Inside the app, members move cleanly between Friends, Chats, and Groups, join voice rooms with screen sharing, customize profiles with avatar decorations and profile effects, and manage communities with custom roles, permissions, and moderation controls.',
      'This official website showcases genuine FLICK CHAT interfaces sourced directly from the application codebase and tracks verified updates as releases ship.',
    ],
    platformLabel: 'Android & Web Platform',
    supportNote: 'Official web app: https://flick-chat.ethiodeploy.app · Android package: com.flickchat.app',
  },
  navigation: [
    { id: 'home', label: 'HOME', pageId: 'home', enabled: true, order: 0 },
    { id: 'updates', label: 'UPDATES', pageId: 'updates', enabled: true, order: 1 },
    { id: 'features', label: 'FEATURES', pageId: 'features', enabled: true, order: 2 },
    { id: 'download', label: 'DOWNLOAD', pageId: 'download', enabled: true, order: 3 },
    { id: 'compare', label: 'COMPARE', pageId: 'compare', enabled: true, order: 4 },
  ],
  discord: {
    enabled: true,
    label: 'Join Discord',
    inviteUrl: '',
    description: 'Configure your official Discord community invite URL in the Owner Panel under Discord Settings.',
  },
  animation: {
    introEnabled: true,
    introOncePerSession: true,
    introDurationMs: 2200,
    introTitle: 'FLICK CHAT',
    allowSkipIntro: true,
    microInteractionsEnabled: true,
    pageTransitionsEnabled: true,
  },
  seo: {
    siteName: 'FLICK CHAT',
    metaTitle: 'FLICK CHAT — Your Space. Your People. Your FLICK.',
    metaDescription:
      'Official FLICK CHAT website. Explore real messaging, voice rooms, video calls, communities, and download for Android or Web.',
    ogTitle: 'FLICK CHAT — Official Website',
    ogDescription: 'Your Space. Your People. Your FLICK.',
    ogImageUrl: DEFAULT_LOGO_URL,
    keywords: 'FLICK CHAT, FLICK BLAZE, Android APK, messaging app, voice rooms, community chat',
  },
  downloadSettings: {
    downloadsEnabled: true,
    appDisplayName: 'FLICK CHAT',
    appShortDescription:
      'Official Android application (com.flickchat.app) and live web application at flick-chat.ethiodeploy.app.',
    installSteps: [
      'Open Download APK once a signed release APK is published from the Owner Panel or GitHub Releases.',
      'Open the downloaded Flick-chat.apk file from your Android notifications or Files app.',
      'Allow your browser to install apps from this source if prompted by Android.',
      'Sign in or open the Web App instantly at https://flick-chat.ethiodeploy.app.',
    ],
    unavailableMessage:
      'No verified public APK release URL is currently published on GitHub Releases (builds are produced in CI as artifacts). Upload a signed Flick-chat.apk in the Owner Panel to enable direct downloads, or use Open Web App right now.',
    modalNotice:
      'Only install official com.flickchat.app packages downloaded from this platform. Verify the SHA-256 digest when published.',
    showChecksum: true,
    showReleaseHistory: true,
    minAndroidVersion: 'Android (com.flickchat.app)',
    architectureNote: 'Verified source v1.0.2 (code 3)',
  },
  legal: {
    footerTagline: 'Founded by FLICK BLAZE · Official Android & Web platform.',
    copyrightText: '© 2026 FLICK CHAT. All rights reserved.',
    privacyTitle: 'Privacy Policy',
    privacyContent:
      'This official FLICK CHAT website records only aggregate, non-personal page view and download counts to help maintain release reliability.\n\nNo advertising trackers or third-party data brokers are loaded on this website.',
    termsTitle: 'Terms of Service',
    termsContent:
      'By downloading or using FLICK CHAT through this official website or https://flick-chat.ethiodeploy.app, you agree to use only unmodified official builds.\n\nRedistribution of altered APK files under the FLICK CHAT name is not authorized.',
  },
};

export const DEFAULT_FEATURES: FeatureItem[] = [
  {
    id: 'feat-realtime',
    title: 'Real-time messaging',
    category: 'Messaging',
    description: 'Instant DMs and channel threads with replies, reactions, pins, forwarding, read receipts, and streaks.',
    detail: 'Source: ChatThread.tsx · readReceipts.ts · ChatStreakModal.tsx',
    iconKey: 'message',
    featured: true,
    published: true,
    order: 0,
  },
  {
    id: 'feat-friends',
    title: 'Friends system',
    category: 'Messaging',
    description: 'Friends workspace tab with username-only discovery, friend requests, and DM privacy gating.',
    detail: 'Source: HomeWorkspace.tsx · 012_username_only_search_fix.sql',
    iconKey: 'users',
    featured: true,
    published: true,
    order: 1,
  },
  {
    id: 'feat-voice-video',
    title: 'Voice rooms & video calls',
    category: 'Voice & Video',
    description: 'WebRTC 1:1 voice and video calls, group voice rooms, mute/deafen controls, and screen sharing.',
    detail: 'Source: CallOverlay.tsx · VoiceRoomView.tsx · screenShareBridge.ts',
    iconKey: 'video',
    featured: true,
    published: true,
    order: 2,
  },
  {
    id: 'feat-communities',
    title: 'Communities, roles & moderation',
    category: 'Community',
    description: 'Categories, locked channels, custom roles, per-channel permission overrides, verification levels, and auto-mod.',
    detail: 'Source: CategoryChannelsView.tsx · RoleCreationWizard.tsx · SecurityModerationPanel.tsx',
    iconKey: 'shield',
    featured: true,
    published: true,
    order: 3,
  },
  {
    id: 'feat-shop',
    title: 'Avatar decorations, Coins & Shop',
    category: 'Customization',
    description: '16 built-in avatar decorations, profile effects, name plates, daily login coin rewards, and gifting.',
    detail: 'Source: ShopView.tsx · shopCatalog.ts · AnimatedAvatarDecoration.tsx',
    iconKey: 'sparkles',
    featured: true,
    published: true,
    order: 4,
  },
  {
    id: 'feat-notifications',
    title: 'Categorized notifications & push',
    category: 'Experience',
    description: 'Filter messages, message requests, friend requests, group invites, mentions, and native Android push alerts.',
    detail: 'Source: NotificationsView.tsx · @capacitor/push-notifications',
    iconKey: 'bell',
    featured: false,
    published: true,
    order: 5,
  },
];

export const DEFAULT_UPDATES: UpdateEntry[] = [
  {
    id: 'upd-karla-2027',
    version: 'v1.0.3 (Karla)',
    title: 'Karla release & verified multi-format APK distribution',
    releaseDate: '2027-01-01',
    summary: 'Karla official update released January 1 2027 with multi-format Android package distribution and unique downloader stats.',
    newFeatures: [
      'Karla platform enhancements and verified APK, XAPK, APKS, APKM, and AAB support.',
      'Live unique downloader counting and daily login rewards.',
    ],
    bugFixes: [],
    improvements: [
      'Improved Android release build configurations and floating bottom navigation responsiveness.',
    ],
    published: true,
    isLatest: true,
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
  },
  {
    id: 'upd-ef04f3e',
    version: 'Commit ef04f3e',
    title: 'Push notifications & native Android auth stability',
    releaseDate: '2026-12-26',
    summary: 'Verified commits ef04f3e and eb90d51.',
    newFeatures: ['Push notification service and native Android notification channels.'],
    bugFixes: ['Enhanced native Android authentication and app startup stability.'],
    improvements: [],
    published: true,
    isLatest: false,
    createdAt: '2026-12-26T00:00:00.000Z',
    updatedAt: '2026-12-26T00:00:00.000Z',
  },
];

export const DEFAULT_COMPARISON_CONFIG: ComparisonConfig = {
  heading: 'FLICK CHAT vs Other Platforms',
  subtitle: 'Honest, neutral comparison across Discord, WhatsApp, TikTok, and Snapchat.',
  disclaimer:
    'Competitor capabilities reflect publicly available product features. FLICK CHAT features are verified directly against github.com/flickb713-debug/flick-chat.',
  appOneLabel: 'Discord',
  appTwoLabel: 'WhatsApp',
};

export const DEFAULT_COMPARISON_ENTRIES: ComparisonEntry[] = [
  {
    id: 'cmp-messaging',
    feature: 'Messaging',
    description: 'Direct chats, replies, reactions & voice notes',
    flickChat: 'Supported',
    otherAppOneName: 'Discord',
    otherAppOneValue: 'Supported',
    otherAppTwoName: 'WhatsApp',
    otherAppTwoValue: 'Supported (E2EE)',
    order: 0,
    published: true,
  },
  {
    id: 'cmp-short-video',
    feature: 'Short-form video feed',
    description: 'Public algorithmic video feed like TikTok',
    flickChat: 'Not implemented',
    otherAppOneName: 'Discord',
    otherAppOneValue: 'No public FYP feed',
    otherAppTwoName: 'WhatsApp',
    otherAppTwoValue: 'Status updates only',
    order: 1,
    published: true,
  },
];

export const DEFAULT_SECURITY_SETTINGS: SecuritySettings = {
  maxLoginAttempts: 5,
  lockoutMinutes: 15,
  sessionTtlHours: 24,
  publicApiRateLimitPerMin: 120,
  downloadRateLimitPerMin: 30,
  maintenanceMode: false,
  maintenanceMessage:
    'FLICK CHAT is temporarily undergoing maintenance. Please check back shortly.',
  allowExternalApkUrls: true,
  uploadMaxFileSizeMb: 250,
  uploadMaxBatchFiles: 8,
};
