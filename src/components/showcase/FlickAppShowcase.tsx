import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Camera,
  Check,
  CheckCheck,
  ChevronLeft,
  Coins,
  FolderOpen,
  Gift,
  Hash,
  Home,
  Lock,
  Mic,
  MicOff,
  Monitor,
  PhoneOff,
  Pin,
  Plus,
  Search,
  Send,
  Settings,
  Shield,
  ShoppingBag,
  Smile,
  Sparkles,
  User,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import {
  FLICK_SHARK_LOGO_URL,
  VERIFIED_SHOP_DECORATIONS,
  type RealShowcaseScreenId,
} from '../../data/repoAuditData.ts';

export const SHOWCASE_TABS: Array<{ id: RealShowcaseScreenId; label: string; source: string }> = [
  { id: 'home', label: 'Home Workspace', source: 'HomeWorkspace.tsx' },
  { id: 'chat', label: 'Chat Thread', source: 'ChatThread.tsx' },
  { id: 'channels', label: 'Groups & Channels', source: 'CategoryChannelsView.tsx' },
  { id: 'profile', label: 'Profile', source: 'ProfileView.tsx' },
  { id: 'notifications', label: 'Notifications', source: 'NotificationsView.tsx' },
  { id: 'shop', label: 'FLICK Shop', source: 'ShopView.tsx' },
  { id: 'call', label: 'Calls & Voice', source: 'CallOverlay.tsx · VoiceRoomView.tsx' },
  { id: 'moderation', label: 'Group Admin', source: 'SecurityModerationPanel.tsx' },
];

// ---------- 1. HomeWorkspace.tsx ----------
function HomeWorkspaceScreen() {
  const [tab, setTab] = useState<'friends' | 'chats' | 'groups'>('chats');
  return (
    <div className="flex h-full flex-col bg-[#000000] text-white">
      <header className="flex items-center justify-between border-b border-[#303030] bg-[#000000] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <img
            src={FLICK_SHARK_LOGO_URL}
            alt="FLICK CHAT Shark logo"
            className="h-7 w-7 rounded-lg border border-white/15 object-cover"
          />
          <span className="flex items-center gap-1.5 font-display text-sm font-bold tracking-tight">
            <span className="text-white">FLICK</span>
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-white/80" />
            <span className="text-[#B3B3B3]">CHAT</span>
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="inline-flex h-8 items-center gap-1 rounded-[14px] border border-[#303030] bg-[#151515] px-2.5 text-[11px] font-bold tabular-nums">
            <Coins className="h-3.5 w-3.5 text-white" />
            <span>50</span>
          </div>
          <div className="relative flex h-8 w-8 items-center justify-center rounded-[14px] border border-[#303030] bg-[#151515]">
            <Bell className="h-3.5 w-3.5" />
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 font-mono text-[9px] font-bold text-black">
              2
            </span>
          </div>
          <div className="relative h-8 w-8 rounded-full border border-white/25 bg-[#1C1C22] flex items-center justify-center text-[10px] font-bold">
            FB
            <img
              src="./assets/decorations/galaxy_soul.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1.5 h-11 w-11 max-w-none object-contain"
            />
          </div>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-hidden px-4 py-3.5">
        <nav className="grid grid-cols-3 gap-1 rounded-[18px] border border-[#303030] bg-[#151515] p-1">
          {(['friends', 'chats', 'groups'] as const).map((item) => {
            const active = tab === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                className={`min-h-[34px] rounded-[13px] text-[11px] font-bold capitalize transition-colors ${
                  active ? 'bg-white text-black' : 'text-[#A0A0A0] hover:text-white'
                }`}
              >
                {item}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-[14px] border border-white/15 bg-[#111111] px-3 py-2 text-[11px] text-[#71717A]">
            <Search className="h-3.5 w-3.5 text-neutral-400" />
            <span>Search {tab}...</span>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-[14px] bg-white text-black">
            <Plus className="h-4 w-4" />
          </div>
        </div>

        <div className="space-y-2">
          {tab === 'chats' &&
            [
              { name: 'FLICK Squad', msg: 'Voice room open in General', time: '2m', unread: 2, initials: 'FS' },
              { name: 'Nova', msg: 'Sent a voice message · 0:14', time: '9m', unread: 0, initials: 'NV' },
              { name: 'Kai', msg: 'Check the new Galaxy Soul frame', time: '24m', unread: 0, initials: 'KI' },
            ].map((row) => (
              <div
                key={row.name}
                className="flex items-center gap-3 rounded-[18px] border border-[#262626] bg-[#0E0E10] px-3 py-2.5"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#18181D] text-xs font-bold">
                  {row.initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-white">{row.name}</span>
                    <span className="font-mono text-[10px] text-neutral-500">{row.time}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-neutral-400">{row.msg}</p>
                </div>
                {row.unread > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 font-mono text-[10px] font-bold text-black">
                    {row.unread}
                  </span>
                )}
              </div>
            ))}

          {tab === 'friends' &&
            [
              { name: 'Nova', handle: '@nova', status: 'Online' },
              { name: 'Kai', handle: '@kai_fc', status: 'In voice room' },
              { name: 'Ryu', handle: '@ryu', status: 'Idle' },
            ].map((fr) => (
              <div
                key={fr.handle}
                className="flex items-center justify-between rounded-[18px] border border-[#262626] bg-[#0E0E10] px-3 py-2.5"
              >
                <div>
                  <p className="text-xs font-semibold text-white">{fr.name}</p>
                  <p className="font-mono text-[10px] text-neutral-500">
                    {fr.handle} · {fr.status}
                  </p>
                </div>
                <span className="rounded-xl border border-white/15 bg-[#151515] px-2.5 py-1 text-[10px] font-semibold text-white">
                  Message
                </span>
              </div>
            ))}

          {tab === 'groups' &&
            [
              { name: 'FLICK Official Hub', meta: 'Categories · Voice Rooms · Roles' },
              { name: 'Night Squad', meta: 'Private community · 4 channels' },
            ].map((grp) => (
              <div
                key={grp.name}
                className="flex items-center justify-between rounded-[18px] border border-[#262626] bg-[#0E0E10] px-3 py-3"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#18181D]">
                    <Users className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white">{grp.name}</p>
                    <p className="text-[10px] text-neutral-500">{grp.meta}</p>
                  </div>
                </div>
              </div>
            ))}
        </div>
      </div>

      {/* Exact BottomNav.tsx floating container */}
      <div className="border-t border-white/5 bg-[#050505] px-3 py-2.5">
        <div className="grid h-12 grid-cols-3 items-center rounded-[20px] border border-[#292929] bg-[#0A0A0A] px-1.5">
          {[
            { icon: Home, label: 'Home', active: true },
            { icon: Bell, label: 'Alerts', active: false },
            { icon: User, label: 'Profile', active: false },
          ].map(({ icon: Icon, label, active }) => (
            <div
              key={label}
              className={`flex h-9 flex-col items-center justify-center rounded-[14px] text-[9px] font-semibold ${
                active ? 'border border-white/25 bg-[#181818] text-white' : 'text-[#777777]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="mt-0.5">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- 2. ChatThread.tsx + VoiceMessageBubble.tsx ----------
function ChatThreadScreen() {
  return (
    <div className="flex h-full flex-col bg-[#050505] text-white">
      <header className="flex items-center justify-between border-b border-white/10 bg-[#0A0A0A] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <ChevronLeft className="h-4 w-4 text-neutral-400" />
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-[#151515]">
            <Hash className="h-4 w-4 text-white" />
          </div>
          <div>
            <p className="text-xs font-semibold text-white">general-chat</p>
            <p className="text-[10px] text-neutral-500">Real-time · Read receipts on</p>
          </div>
        </div>
        <Pin className="h-3.5 w-3.5 text-neutral-400" />
      </header>

      <div className="flex-1 space-y-3 overflow-hidden px-4 py-4">
        <div className="rounded-xl border border-white/10 bg-[#111114] px-3 py-2 text-[10px] text-neutral-300">
          Pinned: Use <span className="font-mono text-white">FLK-</span> invites inside the Groups tab.
        </div>

        <div className="flex items-start gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1C1C22] text-[10px] font-bold">
            NV
          </div>
          <div className="max-w-[78%] rounded-2xl rounded-tl-md border border-white/10 bg-[#111114] px-3.5 py-2.5">
            <p className="text-[11px] leading-relaxed text-neutral-100">
              Voice room is live now — screen sharing works smoothly on Android too.
            </p>
            <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-neutral-400">
              <span className="rounded-md border border-white/15 bg-black px-1.5 py-0.5 text-white">👍 3</span>
              <span className="font-mono text-[9px] text-neutral-500">12:04</span>
            </div>
          </div>
        </div>

        {/* VoiceMessageBubble.tsx reproduction */}
        <div className="flex justify-end">
          <div className="flex max-w-[82%] items-center gap-2.5 rounded-2xl rounded-tr-md bg-white px-3.5 py-2.5 text-black">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black text-white">
              <Mic className="h-3.5 w-3.5" />
            </div>
            <div className="flex items-end gap-[3px]">
              {[8, 14, 20, 12, 18, 22, 10, 16, 12, 8, 14, 9].map((h, i) => (
                <span key={i} className="w-[3px] rounded-full bg-black/80" style={{ height: h }} />
              ))}
            </div>
            <span className="ml-1 font-mono text-[10px] font-semibold tabular-nums">0:14</span>
            <CheckCheck className="h-3.5 w-3.5 text-black/70" />
          </div>
        </div>

        <div className="flex justify-end">
          <div className="max-w-[78%] rounded-2xl rounded-tr-md border border-white/20 bg-[#18181D] px-3.5 py-2.5">
            <p className="border-b border-white/10 pb-1.5 text-[10px] text-neutral-400">
              Replying to Nova · “Voice room is live now”
            </p>
            <p className="mt-1.5 text-[11px] text-white">Joining in 30 seconds.</p>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 bg-[#0A0A0A] px-3 py-2.5">
        <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-[#151515] px-3 py-2">
          <Smile className="h-4 w-4 text-neutral-400" />
          <span className="flex-1 text-[11px] text-neutral-500">Message #general-chat</span>
          <Mic className="h-4 w-4 text-neutral-400" />
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-white text-black">
            <Send className="h-3.5 w-3.5" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- 3. CategoryChannelsView.tsx ----------
function ChannelsScreen() {
  return (
    <div className="flex h-full flex-col bg-[#050505] text-white">
      <header className="flex items-center justify-between border-b border-white/10 bg-[#0A0A0A] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <img src={FLICK_SHARK_LOGO_URL} alt="" className="h-7 w-7 rounded-lg border border-white/15 object-cover" />
          <div>
            <p className="text-xs font-semibold text-white">FLICK Official Hub</p>
            <p className="text-[10px] text-neutral-500">Categories · Channels · Roles</p>
          </div>
        </div>
        <Settings className="h-4 w-4 text-neutral-400" />
      </header>
      <div className="flex-1 space-y-4 overflow-hidden px-4 py-4">
        {[
          {
            title: 'COMMUNITY',
            locked: false,
            channels: [
              { name: 'announcements', type: 'text', active: false },
              { name: 'general', type: 'text', active: true },
              { name: 'media-and-clips', type: 'text', active: false },
            ],
          },
          {
            title: 'VOICE ROOMS',
            locked: false,
            channels: [
              { name: 'Lounge', type: 'voice', active: false },
              { name: 'Squad VC', type: 'voice', active: false },
            ],
          },
          {
            title: 'STAFF AREA',
            locked: true,
            channels: [{ name: 'mod-queue', type: 'text', active: false }],
          },
        ].map((cat) => (
          <div key={cat.title}>
            <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-semibold tracking-wider text-neutral-500">
              <FolderOpen className="h-3.5 w-3.5 text-neutral-400" />
              <span>{cat.title}</span>
              {cat.locked && <Lock className="h-3 w-3 text-neutral-500" />}
            </div>
            <div className="space-y-1">
              {cat.channels.map((ch) => (
                <div
                  key={ch.name}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                    ch.active
                      ? 'border border-white/20 bg-[#18181D] font-semibold text-white'
                      : 'text-neutral-400'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {ch.type === 'voice' ? <Volume2 className="h-3.5 w-3.5" /> : <Hash className="h-3.5 w-3.5" />}
                    <span>{ch.name}</span>
                  </span>
                  {ch.type === 'voice' && <span className="font-mono text-[10px] text-neutral-500">Voice</span>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- 4. ProfileView.tsx ----------
function ProfileScreen() {
  return (
    <div className="flex h-full flex-col bg-[#050505] text-white">
      <div className="relative h-24 border-b border-white/10 bg-gradient-to-br from-[#1C1C22] via-[#0F0F12] to-[#050505] px-4 pt-3">
        <div className="flex justify-end">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-black/60">
            <Settings className="h-3.5 w-3.5 text-white" />
          </div>
        </div>
        <div className="absolute -bottom-8 left-4 flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#050505] bg-[#18181D]">
          <img
            src={FLICK_SHARK_LOGO_URL}
            alt="FLICK BLAZE"
            className="h-full w-full rounded-full object-cover"
          />
          <img
            src="./assets/decorations/divine_crown.png"
            alt="Divine Crown avatar decoration"
            className="pointer-events-none absolute -inset-3 h-[88px] w-[88px] max-w-none object-contain"
          />
        </div>
      </div>

      <div className="mt-10 flex-1 space-y-4 px-4 pb-4">
        <div>
          <p className="font-display text-base font-bold text-white">FLICK BLAZE</p>
          <p className="font-mono text-[11px] text-neutral-500">Founder · FLICK CHAT</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-white/12 bg-[#111114] p-3">
            <p className="text-[10px] text-neutral-500">Equipped frame</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-white">
              <Sparkles className="h-3.5 w-3.5" />
              Divine Crown
            </p>
          </div>
          <div className="rounded-2xl border border-white/12 bg-[#111114] p-3">
            <p className="text-[10px] text-neutral-500">Coins wallet</p>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums text-white">
              <Coins className="h-3.5 w-3.5" />
              Daily +50
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {[
            { icon: ShoppingBag, label: 'FLICK CHAT Shop', sub: 'Decorations, effects & gifts' },
            { icon: Sparkles, label: 'Avatar Decoration', sub: '16 built-in PNG frames' },
            { icon: Settings, label: 'Account & App Settings', sub: 'Theme, calls, privacy & language' },
          ].map(({ icon: Icon, label, sub }) => (
            <div
              key={label}
              className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0E0E10] px-3.5 py-2.5"
            >
              <Icon className="h-4 w-4 text-white" />
              <div>
                <p className="text-xs font-semibold text-white">{label}</p>
                <p className="text-[10px] text-neutral-500">{sub}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- 5. NotificationsView.tsx ----------
function NotificationsScreen() {
  return (
    <div className="flex h-full flex-col bg-[#050505] text-white">
      <header className="flex items-center justify-between border-b border-white/10 bg-[#0A0A0A] px-4 py-3">
        <p className="font-display text-sm font-bold text-white">Notifications</p>
        <span className="text-[10px] text-neutral-400">Mark all read</span>
      </header>
      <div className="flex gap-1.5 overflow-x-auto border-b border-white/10 px-4 py-2.5 text-[10px] font-semibold">
        {['All', 'Messages', 'Requests', 'Invites', 'Mentions'].map((c, i) => (
          <span
            key={c}
            className={`shrink-0 rounded-xl px-2.5 py-1 ${
              i === 0 ? 'bg-white text-black' : 'border border-white/15 bg-[#151515] text-neutral-300'
            }`}
          >
            {c}
          </span>
        ))}
      </div>
      <div className="flex-1 space-y-2.5 overflow-hidden px-4 py-3.5">
        <div className="rounded-2xl border border-white/15 bg-[#111114] p-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-semibold text-white">
              <UserPlus className="h-3.5 w-3.5" /> Friend request
            </span>
            <span className="font-mono text-[10px] text-neutral-500">2m</span>
          </div>
          <p className="mt-1 text-[11px] text-neutral-400">@nova wants to connect on FLICK CHAT.</p>
          <div className="mt-2.5 flex gap-2">
            <span className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1 text-[10px] font-bold text-black">
              <Check className="h-3 w-3" /> Accept
            </span>
            <span className="rounded-xl border border-white/15 px-3 py-1 text-[10px] text-neutral-300">Decline</span>
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0E0E10] p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Users className="h-3.5 w-3.5" /> Group invitation
          </div>
          <p className="mt-1 text-[11px] text-neutral-400">You were invited to join Night Squad.</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0E0E10] p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Gift className="h-3.5 w-3.5" /> Gift received
          </div>
          <p className="mt-1 text-[11px] text-neutral-400">Kai gifted you Inferno Aura from the Shop.</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0E0E10] p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <UserCheck className="h-3.5 w-3.5" /> Native push ready
          </div>
          <p className="mt-1 text-[11px] text-neutral-400">Android notification channels active.</p>
        </div>
      </div>
    </div>
  );
}

// ---------- 6. ShopView.tsx ----------
function ShopScreen() {
  return (
    <div className="flex h-full flex-col bg-[#050505] text-white">
      <header className="flex items-center justify-between border-b border-white/10 bg-[#0A0A0A] px-4 py-3">
        <span className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <ShoppingBag className="h-4 w-4" /> FLICK Shop
        </span>
        <span className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#151515] px-2.5 py-1 font-mono text-[10px] font-bold tabular-nums">
          <Coins className="h-3 w-3" /> Coins
        </span>
      </header>
      <div className="grid flex-1 grid-cols-2 gap-2.5 overflow-hidden p-3.5">
        {VERIFIED_SHOP_DECORATIONS.slice(0, 4).map((item) => (
          <div
            key={item.id}
            className="flex flex-col items-center justify-between rounded-2xl border border-white/12 bg-[#111114] p-3 text-center"
          >
            <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-black">
              <div className="h-10 w-10 rounded-full border border-white/15 bg-[#1C1C22]" />
              <img
                src={item.imageUrl}
                alt={item.name}
                className="pointer-events-none absolute inset-0 h-full w-full object-contain"
              />
            </div>
            <div className="mt-2">
              <p className="text-[11px] font-semibold text-white">{item.name}</p>
              <p className="mt-0.5 font-mono text-[10px] tabular-nums text-neutral-400">
                {item.priceCoins.toLocaleString()} Coins
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- 7. CallOverlay.tsx + VoiceRoomView.tsx ----------
function CallScreen() {
  const [muted, setMuted] = useState(false);
  return (
    <div className="flex h-full flex-col justify-between bg-[#050505] p-4 text-white">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-white">Voice & Video Call</p>
          <p className="font-mono text-[10px] text-neutral-500">WebRTC · Screen share enabled</p>
        </div>
        <span className="rounded-lg border border-white/15 bg-[#151515] px-2 py-1 text-[10px] text-neutral-300">
          Voice Room
        </span>
      </div>

      <div className="my-3 grid flex-1 grid-cols-1 gap-2.5">
        <div className="relative flex flex-col items-center justify-center rounded-[22px] border border-white/15 bg-[#0B0B0E] p-4">
          <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#18181D] text-sm font-bold">
            NV
            <img
              src="./assets/decorations/frost_phantom.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -inset-2.5 h-[76px] w-[76px] max-w-none object-contain"
            />
          </div>
          <p className="mt-3 text-xs font-semibold text-white">Nova</p>
          <p className="text-[10px] text-neutral-500">Speaking</p>
        </div>
        <div className="flex items-center justify-between rounded-[18px] border border-white/12 bg-[#111114] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <img src={FLICK_SHARK_LOGO_URL} alt="" className="h-8 w-8 rounded-full border border-white/15 object-cover" />
            <div>
              <p className="text-xs font-semibold text-white">You</p>
              <p className="text-[10px] text-neutral-500">{muted ? 'Muted' : 'Mic active'}</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-black px-2.5 py-1 text-[10px] text-neutral-300">
            <Monitor className="h-3 w-3" /> Share
          </span>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          className={`flex h-11 items-center justify-center rounded-2xl border ${
            muted ? 'border-white bg-white text-black' : 'border-white/15 bg-[#151515] text-white'
          }`}
          aria-label={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <div className="flex h-11 items-center justify-center rounded-2xl border border-white/15 bg-[#151515] text-white">
          <VolumeX className="h-4 w-4" />
        </div>
        <div className="flex h-11 items-center justify-center rounded-2xl border border-white/15 bg-[#151515] text-white">
          <Camera className="h-4 w-4" />
        </div>
        <div className="flex h-11 items-center justify-center rounded-2xl bg-neutral-900 border border-red-500/40 text-red-400">
          <PhoneOff className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}

// ---------- 8. SecurityModerationPanel.tsx ----------
function ModerationScreen() {
  return (
    <div className="flex h-full flex-col bg-[#050505] text-white">
      <header className="flex items-center gap-2.5 border-b border-white/10 bg-[#0A0A0A] px-4 py-3">
        <Shield className="h-4 w-4 text-white" />
        <div>
          <p className="text-xs font-semibold text-white">Security & Moderation</p>
          <p className="text-[10px] text-neutral-500">Group Settings · Roles · Auto-Mod</p>
        </div>
      </header>
      <div className="flex-1 space-y-3 overflow-hidden p-4">
        <div className="rounded-2xl border border-white/12 bg-[#111114] p-3.5">
          <p className="text-[10px] text-neutral-500">Verification Level</p>
          <p className="mt-1 text-xs font-semibold text-white">Medium · Account verification enforced</p>
        </div>

        <div className="rounded-2xl border border-white/12 bg-[#111114] p-3.5">
          <p className="text-[10px] text-neutral-500">Custom Role Badges</p>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-semibold">
            <span className="rounded-lg border border-white/25 bg-white px-2 py-0.5 text-black">Founder</span>
            <span className="rounded-lg border border-white/20 bg-[#1C1C22] px-2 py-0.5 text-white">Moderator</span>
            <span className="rounded-lg border border-white/15 bg-black px-2 py-0.5 text-neutral-300">Member</span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/12 bg-[#111114] p-3.5">
          <p className="text-[10px] text-neutral-500">Controls in GroupSettingsModal</p>
          <ul className="mt-2 space-y-1.5 text-[11px] text-neutral-300">
            <li>• RoleCreationWizard & permission overrides</li>
            <li>• Security alerts log & resolve actions</li>
            <li>• Bans, member edits & report queue</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export function RealFlickScreen({ screen }: { screen: RealShowcaseScreenId }) {
  switch (screen) {
    case 'home':
      return <HomeWorkspaceScreen />;
    case 'chat':
      return <ChatThreadScreen />;
    case 'channels':
      return <ChannelsScreen />;
    case 'profile':
      return <ProfileScreen />;
    case 'notifications':
      return <NotificationsScreen />;
    case 'shop':
      return <ShopScreen />;
    case 'call':
      return <CallScreen />;
    case 'moderation':
      return <ModerationScreen />;
  }
}

export function FlickAppShowcase({
  initialScreen = 'home',
  showTabs = true,
  compact = false,
}: {
  initialScreen?: RealShowcaseScreenId;
  showTabs?: boolean;
  compact?: boolean;
}) {
  const [active, setActive] = useState<RealShowcaseScreenId>(initialScreen);
  const meta = SHOWCASE_TABS.find((t) => t.id === active) ?? SHOWCASE_TABS[0];

  return (
    <div className="w-full">
      {showTabs && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {SHOWCASE_TABS.map((tab) => {
            const isActive = tab.id === active;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActive(tab.id)}
                className={`relative rounded-full px-3.5 py-1.5 text-[11px] font-medium transition-all whitespace-nowrap active:scale-[0.97] ${
                  isActive
                    ? 'bg-white text-black shadow-[0_2px_12px_rgba(255,255,255,0.22)]'
                    : 'border border-white/14 bg-white/[0.03] text-neutral-400 hover:border-white/30 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Authentic Phone Frame */}
      <div className="relative mx-auto w-full max-w-[360px] rounded-[36px] border border-white/22 bg-[#050506] p-2.5 shadow-[0_30px_80px_-24px_rgba(255,255,255,0.16),inset_0_1px_0_0_rgba(255,255,255,0.18)]">
        <div
          className={`overflow-hidden rounded-[28px] border border-white/10 bg-[#000000] ${
            compact ? 'h-[360px]' : 'h-[430px]'
          }`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="h-full"
            >
              <RealFlickScreen screen={active} />
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="mt-2.5 flex items-center justify-between px-3 pb-0.5 text-[10px] text-neutral-500">
          <span className="truncate font-mono">{meta.source}</span>
          <span>Live app UI</span>
        </div>
      </div>
    </div>
  );
}
