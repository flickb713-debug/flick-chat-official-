// Verified facts audited directly from github.com/flickb713-debug/flick-chat (commit 0689fb8, 2026-12-27)

export const FLICK_OFFICIAL_WEB_URL = 'https://flick-chat.ethiodeploy.app';
export const FLICK_OFFICIAL_REPO_URL = 'https://github.com/flickb713-debug/flick-chat';
export const FLICK_SHARK_LOGO_URL = './assets/aistudio/ic_launcher_ef16f6fb.png';
export const FLICK_SHARK_FAVICON_URL = './favicon.svg';
export const FLICK_ANDROID_PACKAGE_ID = 'com.flickchat.app';
export const FLICK_VERIFIED_VERSION_NAME = '1.0.2';
export const FLICK_VERIFIED_VERSION_CODE = 3;
export const FLICK_FOUNDER_NAME = 'FLICK BLAZE';
export const FLICK_BRAND_NAME = 'FLICK CHAT';

export type RealShowcaseScreenId =
  | 'home'
  | 'chat'
  | 'channels'
  | 'profile'
  | 'notifications'
  | 'shop'
  | 'call'
  | 'moderation';

export interface VerifiedShopItem {
  id: string;
  name: string;
  priceCoins: number;
  rarity: string;
  imageUrl: string;
}

export const VERIFIED_SHOP_DECORATIONS: VerifiedShopItem[] = [
  {
    id: 'inferno_aura',
    name: 'Inferno Aura',
    priceCoins: 3800,
    rarity: 'mythic',
    imageUrl: './assets/decorations/inferno_aura.png',
  },
  {
    id: 'thunder_soul',
    name: 'Thunder Soul',
    priceCoins: 3800,
    rarity: 'mythic',
    imageUrl: './assets/decorations/thunder_soul.png',
  },
  {
    id: 'frost_phantom',
    name: 'Frost Phantom',
    priceCoins: 4100,
    rarity: 'legendary',
    imageUrl: './assets/decorations/frost_phantom.png',
  },
  {
    id: 'divine_crown',
    name: 'Divine Crown',
    priceCoins: 4400,
    rarity: 'exclusive',
    imageUrl: './assets/decorations/divine_crown.png',
  },
  {
    id: 'galaxy_soul',
    name: 'Galaxy Soul',
    priceCoins: 4400,
    rarity: 'exclusive',
    imageUrl: './assets/decorations/galaxy_soul.png',
  },
  {
    id: 'cyber_phantom',
    name: 'Cyber Phantom',
    priceCoins: 4400,
    rarity: 'exclusive',
    imageUrl: './assets/decorations/cyber_phantom.png',
  },
];

export interface VerifiedFeatureEntry {
  id: string;
  title: string;
  category: 'Messaging' | 'Communities' | 'Voice & Video' | 'Customization' | 'Economy';
  status: 'Implemented' | 'Partial';
  description: string;
  sourceRef: string;
  showcaseScreen: RealShowcaseScreenId;
  iconKey:
    | 'message'
    | 'users'
    | 'folder'
    | 'shield'
    | 'mic'
    | 'video'
    | 'radio'
    | 'monitor'
    | 'smile'
    | 'bell'
    | 'user'
    | 'sparkles'
    | 'coins'
    | 'bag'
    | 'link'
    | 'lock';
}

export const VERIFIED_APP_FEATURES: VerifiedFeatureEntry[] = [
  {
    id: 'realtime-messaging',
    title: 'Real-time messaging',
    category: 'Messaging',
    status: 'Implemented',
    description:
      'Direct and channel text messaging with replies, message edits, deletion, emoji reactions, pinned messages, forwarding, typing indicators, read receipts, and chat streaks.',
    sourceRef: 'ChatThread.tsx · readReceipts.ts · ChatStreakModal.tsx',
    showcaseScreen: 'chat',
    iconKey: 'message',
  },
  {
    id: 'friends-system',
    title: 'Friends system',
    category: 'Messaging',
    status: 'Implemented',
    description:
      'Dedicated Friends tab in HomeWorkspace with username-only discovery, friend requests, acceptance controls, and DM privacy gating.',
    sourceRef: 'HomeWorkspace.tsx · 012_username_only_search_fix.sql',
    showcaseScreen: 'home',
    iconKey: 'users',
  },
  {
    id: 'group-communities',
    title: 'Group communities',
    category: 'Communities',
    status: 'Implemented',
    description:
      'Create and join public or private group communities with announcements, community events, overview panels, and community boosts.',
    sourceRef: 'CreateCommunityWizard.tsx · CommunityEventsModal.tsx',
    showcaseScreen: 'channels',
    iconKey: 'users',
  },
  {
    id: 'categories-channels',
    title: 'Categories and channels',
    category: 'Communities',
    status: 'Implemented',
    description:
      'Organize communities with collapsible categories, private locked categories, text channels, and voice channels with channel detail pages.',
    sourceRef: 'CategoryChannelsView.tsx · CategoryManagementPage.tsx',
    showcaseScreen: 'channels',
    iconKey: 'folder',
  },
  {
    id: 'custom-roles-permissions',
    title: 'Custom roles and permissions',
    category: 'Communities',
    status: 'Implemented',
    description:
      'Create custom roles via a guided wizard with colored role badges, member assignment, and granular channel-level permission overrides.',
    sourceRef: 'RoleCreationWizard.tsx · PermissionsEditor.tsx · rolePermissions.ts',
    showcaseScreen: 'moderation',
    iconKey: 'lock',
  },
  {
    id: 'group-moderation',
    title: 'Group moderation',
    category: 'Communities',
    status: 'Implemented',
    description:
      'Verification levels (none to highest), live security alerts, auto-mod controls, bans, member editing, and report workflows inside Group Settings.',
    sourceRef: 'SecurityModerationPanel.tsx · ReportModal.tsx',
    showcaseScreen: 'moderation',
    iconKey: 'shield',
  },
  {
    id: 'voice-calls',
    title: 'Voice calls',
    category: 'Voice & Video',
    status: 'Implemented',
    description:
      'Direct WebRTC audio calls with mute, incoming/outgoing call overlay, connection state notices, and local call history logging.',
    sourceRef: 'callManager.ts · CallOverlay.tsx',
    showcaseScreen: 'call',
    iconKey: 'mic',
  },
  {
    id: 'video-calls',
    title: 'Video calls',
    category: 'Voice & Video',
    status: 'Implemented',
    description:
      'One-to-one video calls with configurable video quality tiers, camera switching, camera toggle, and WebRTC media track replacement.',
    sourceRef: 'callManager.ts · CallOverlay.tsx · appPreferences.ts',
    showcaseScreen: 'call',
    iconKey: 'video',
  },
  {
    id: 'voice-rooms',
    title: 'Voice rooms',
    category: 'Voice & Video',
    status: 'Implemented',
    description:
      'Persistent group voice channels with active participant lists, mute/deafen controls, privacy-safe speaking indicators, and invite actions.',
    sourceRef: 'VoiceRoomView.tsx · voiceRoom.ts',
    showcaseScreen: 'call',
    iconKey: 'radio',
  },
  {
    id: 'screen-sharing',
    title: 'Screen sharing',
    category: 'Voice & Video',
    status: 'Implemented',
    description:
      'Share your screen during calls and voice rooms using the unified screenShareBridge supporting web display capture and native Android integration.',
    sourceRef: 'screenShareBridge.ts · CallOverlay.tsx · VoiceRoomView.tsx',
    showcaseScreen: 'call',
    iconKey: 'monitor',
  },
  {
    id: 'voice-messages',
    title: 'Voice messages',
    category: 'Messaging',
    status: 'Implemented',
    description:
      'Record, preview, send, and play back audio voice notes directly inside threads with waveform peak visualization.',
    sourceRef: 'VoiceMessageBubble.tsx · voiceRecorderBridge.ts',
    showcaseScreen: 'chat',
    iconKey: 'mic',
  },
  {
    id: 'gifs-stickers',
    title: 'GIFs and stickers',
    category: 'Messaging',
    status: 'Implemented',
    description:
      'Dedicated media picker supporting GIF and sticker message types alongside image and video attachments.',
    sourceRef: 'ChatMediaPicker.tsx · 026_allow_gif_sticker_message_types.sql',
    showcaseScreen: 'chat',
    iconKey: 'smile',
  },
  {
    id: 'notifications',
    title: 'Notifications',
    category: 'Messaging',
    status: 'Implemented',
    description:
      'Categorized inbox for Messages, Message Requests, Friend Requests, Group Invitations, Mentions, and System alerts, plus native Android push channels.',
    sourceRef: 'NotificationsView.tsx · @capacitor/push-notifications',
    showcaseScreen: 'notifications',
    iconKey: 'bell',
  },
  {
    id: 'user-profiles',
    title: 'User profiles',
    category: 'Customization',
    status: 'Implemented',
    description:
      'Rich dark profile pages with avatars, status indicators, profile effects, gifting history, account switching, and full Settings system.',
    sourceRef: 'ProfileView.tsx · MemberProfilePanel.tsx · SettingsSystem.tsx',
    showcaseScreen: 'profile',
    iconKey: 'user',
  },
  {
    id: 'avatar-decorations',
    title: 'Avatar decorations',
    category: 'Customization',
    status: 'Implemented',
    description:
      'Animated and static avatar frame overlays shipped with 16 built-in PNG decorations such as Inferno Aura, Thunder Soul, Divine Crown, and Cyber Phantom.',
    sourceRef: 'AnimatedAvatarDecoration.tsx · public/assets/decorations/',
    showcaseScreen: 'profile',
    iconKey: 'sparkles',
  },
  {
    id: 'coin-system',
    title: 'Coin system',
    category: 'Economy',
    status: 'Implemented',
    description:
      'In-app Coins wallet starting at 0 with daily login rewards (50 Coins), tasks, 1000-day streak rewards, leaderboard, and Shards support.',
    sourceRef: 'CoinCenterView.tsx · CoinLeaderboardView.tsx · ShardsView.tsx',
    showcaseScreen: 'shop',
    iconKey: 'coins',
  },
  {
    id: 'flick-shop',
    title: 'FLICK CHAT Shop',
    category: 'Economy',
    status: 'Implemented',
    description:
      'Purchase, equip, and gift avatar decorations, profile effects, and name plates using Coins with gift receive popups and history.',
    sourceRef: 'ShopView.tsx · shopCatalog.ts · GiftModal.tsx',
    showcaseScreen: 'shop',
    iconKey: 'bag',
  },
  {
    id: 'group-invitations',
    title: 'Group invitations',
    category: 'Communities',
    status: 'Implemented',
    description:
      'Shareable FLK- invite codes and dedicated invite landing pages allowing members to preview and accept or decline group invitations.',
    sourceRef: 'InviteLandingPage.tsx · ServerInviteView.tsx',
    showcaseScreen: 'notifications',
    iconKey: 'link',
  },
];

export interface MultiAppComparisonRow {
  category: string;
  flickChat: string;
  discord: string;
  whatsapp: string;
  tiktok: string;
  snapchat: string;
}

export const MULTI_APP_COMPARISON: MultiAppComparisonRow[] = [
  {
    category: 'Messaging',
    flickChat: 'Real-time DMs, replies, reactions, pins, streaks, voice notes',
    discord: 'Real-time DMs, threads, reactions, pins, replies',
    whatsapp: 'Real-time E2EE DMs, reactions, replies, voice notes',
    tiktok: 'Direct messages inside social app',
    snapchat: 'Ephemeral & saved chats, streaks, voice notes',
  },
  {
    category: 'Group communities',
    flickChat: 'Public & private groups with boosts, events & invites',
    discord: 'Servers with events, boosts & community discovery',
    whatsapp: 'Groups & Communities with announcement channels',
    tiktok: 'Group chats (no server-style communities)',
    snapchat: 'Group chats & private stories',
  },
  {
    category: 'Voice communication',
    flickChat: '1:1 WebRTC voice calls & group voice rooms',
    discord: '1:1 calls, group calls & persistent voice channels',
    whatsapp: '1:1 and group voice calls & voice chats',
    tiktok: 'Not focused on persistent voice rooms',
    snapchat: '1:1 and group voice calls',
  },
  {
    category: 'Video communication',
    flickChat: '1:1 video calls & screen sharing',
    discord: '1:1 & group video calls with screen sharing',
    whatsapp: '1:1 & group video calls with screen sharing',
    tiktok: 'Live streaming (not group calling)',
    snapchat: '1:1 & group video calls with lenses',
  },
  {
    category: 'Community channels',
    flickChat: 'Categories, locked categories, text & voice channels',
    discord: 'Categories, text, voice, forum & stage channels',
    whatsapp: 'Broadcast Channels & Community sub-groups',
    tiktok: 'Not supported',
    snapchat: 'Not supported',
  },
  {
    category: 'Custom roles',
    flickChat: 'Role wizard, colored badges & per-channel overrides',
    discord: 'Full role hierarchy & granular permission matrix',
    whatsapp: 'Admin / member roles only',
    tiktok: 'Not applicable',
    snapchat: 'Not applicable',
  },
  {
    category: 'Moderation',
    flickChat: 'Verification levels, security alerts, auto-mod & reports',
    discord: 'AutoMod, timeouts, bans, audit log & safety tools',
    whatsapp: 'Admin approvals, kick, report & group controls',
    tiktok: 'Comment filters & live moderation tools',
    snapchat: 'Block/report & member removal',
  },
  {
    category: 'Profile customization',
    flickChat: 'Avatars, 16+ PNG decorations, profile effects & name plates',
    discord: 'Avatars, banners, decorations, effects (Nitro/Shop)',
    whatsapp: 'Profile photo, bio & status updates',
    tiktok: 'Profile photo, bio & video grid',
    snapchat: 'Bitmoji avatars, backgrounds & badges',
  },
  {
    category: 'Short-form video & social feed',
    flickChat: 'Not implemented (in-chat video messages only)',
    discord: 'Not a public short-form video feed',
    whatsapp: 'Status updates & Channels (no FYP feed)',
    tiktok: 'Core feature (For You algorithmic video feed)',
    snapchat: 'Core feature (Spotlight & Stories)',
  },
  {
    category: 'Monetization & virtual items',
    flickChat: 'Coins, daily login streaks, Shards & Shop gifting',
    discord: 'Nitro subscriptions, Shop collectibles & server boosts',
    whatsapp: 'Business tools (no consumer collectibles shop)',
    tiktok: 'Creator gifts, coins & TikTok Shop',
    snapchat: 'Snapchat+ subscription',
  },
];

export interface RepoCommitUpdate {
  hash: string;
  date: string;
  category: 'New Feature' | 'Improvement' | 'Bug Fix' | 'Android Build';
  title: string;
  detail: string;
}

export const VERIFIED_REPO_UPDATES: RepoCommitUpdate[] = [
  {
    hash: '0689fb8',
    date: '2026-12-27',
    category: 'Android Build',
    title: 'Android release and build configuration updates',
    detail: 'Improved Android release and build setup for com.flickchat.app (versionName 1.0.2, versionCode 3).',
  },
  {
    hash: 'a7300c6',
    date: '2026-12-27',
    category: 'New Feature',
    title: 'Initial coin balance update and DM privacy gating',
    detail: 'Updated starting Coins to 0 with daily login rewards and added direct message privacy gating controls.',
  },
  {
    hash: 'ef04f3e',
    date: '2026-12-26',
    category: 'New Feature',
    title: 'Push notification service & native Android channels',
    detail: 'Integrated push notification delivery and native Android notification channels.',
  },
  {
    hash: 'eb90d51',
    date: '2026-12-26',
    category: 'Bug Fix',
    title: 'Native auth and startup stability improvements',
    detail: 'Resolved Android startup and authentication stability issues during initialization.',
  },
  {
    hash: 'b8b5b19',
    date: '2026-12-25',
    category: 'Improvement',
    title: 'Google sign-in & native browser handoff flow',
    detail: 'Improved native Android Google sign-in handoff, cancellation handling, and startup speed.',
  },
  {
    hash: '1d62e89',
    date: '2026-12-25',
    category: 'Android Build',
    title: 'Capacitor live server & offline fallback page',
    detail: 'Configured Capacitor Android client to load https://flick-chat.ethiodeploy.app with bundled offline.html fallback.',
  },
  {
    hash: 'ad3e2ce',
    date: '2026-12-24',
    category: 'New Feature',
    title: 'Shop gift receiving & S2S reward logging',
    detail: 'Added pending gift receiving flows, Unity Ads plugin integration, and WebRTC configuration updates.',
  },
  {
    hash: '0197cc1',
    date: '2026-12-19',
    category: 'New Feature',
    title: 'Message metadata endpoints & read receipts',
    detail: 'Added read receipt tracking and backend message metadata endpoints.',
  },
  {
    hash: '7032970',
    date: '2026-12-17',
    category: 'New Feature',
    title: 'Native Google Credential Manager & screen share',
    detail: 'Added native Android Credential Manager authentication and screen sharing bridge support.',
  },
  {
    hash: 'fb54c74',
    date: '2026-12-14',
    category: 'Improvement',
    title: 'Startup configuration diagnostics',
    detail: 'Added startup diagnostics and documentation for secure release builds.',
  },
];
