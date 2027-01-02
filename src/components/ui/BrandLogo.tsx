import {
  Bell,
  Coins,
  FolderOpen,
  Link2,
  Lock,
  MessageSquare,
  Mic,
  Monitor,
  Moon,
  Palette,
  Radio,
  ShieldCheck,
  ShoppingBag,
  Smile,
  Sparkles,
  User,
  Users,
  Video,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { AppearanceSettings } from '../../../shared/types.ts';
import { FLICK_SHARK_LOGO_URL } from '../../data/repoAuditData.ts';

interface BrandLogoProps {
  src?: string;
  alt: string;
  className?: string;
  roundedClass?: string;
}

export function BrandLogo({
  src = FLICK_SHARK_LOGO_URL,
  alt,
  className = 'h-9 w-9',
  roundedClass = 'rounded-xl',
}: BrandLogoProps) {
  const [fallbackStep, setFallbackStep] = useState(0);
  const resolvedSrc = fallbackStep === 0 ? src || FLICK_SHARK_LOGO_URL : './favicon.svg';

  if (fallbackStep >= 2) {
    return (
      <div
        className={`${className} ${roundedClass} flex shrink-0 items-center justify-center border border-white/20 bg-[#050505] text-white`}
        aria-label={alt}
      >
        <span className="font-display text-xs font-bold">FC</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFallbackStep((s) => s + 1)}
      className={`${className} ${roundedClass} shrink-0 border border-white/15 bg-[#050505] object-cover`}
    />
  );
}

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-3 border border-white/10 bg-[#0A0A0A] p-6 text-center ${className}`}
      >
        <Zap className="h-7 w-7 text-white/40" strokeWidth={1.6} />
        {fallbackLabel && <span className="text-xs text-neutral-400">{fallbackLabel}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function getRadiusClasses(mode: AppearanceSettings['borderRadius']): {
  card: string;
  button: string;
  input: string;
  modal: string;
} {
  if (mode === 'sharp') {
    return {
      card: 'rounded-lg',
      button: 'rounded-md',
      input: 'rounded-md',
      modal: 'rounded-xl',
    };
  }
  if (mode === 'soft') {
    return {
      card: 'rounded-3xl',
      button: 'rounded-full',
      input: 'rounded-2xl',
      modal: 'rounded-3xl',
    };
  }
  return {
    card: 'rounded-2xl',
    button: 'rounded-xl',
    input: 'rounded-xl',
    modal: 'rounded-2xl',
  };
}

export type AppIconKey =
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
  | 'zap'
  | 'folder'
  | 'radio'
  | 'monitor'
  | 'user'
  | 'coins'
  | 'bag'
  | 'link';

export function FeatureIcon({ iconKey, className = 'h-5 w-5' }: { iconKey: AppIconKey; className?: string }) {
  switch (iconKey) {
    case 'message':
      return <MessageSquare className={className} strokeWidth={1.75} />;
    case 'lock':
      return <Lock className={className} strokeWidth={1.75} />;
    case 'users':
      return <Users className={className} strokeWidth={1.75} />;
    case 'folder':
      return <FolderOpen className={className} strokeWidth={1.75} />;
    case 'mic':
      return <Mic className={className} strokeWidth={1.75} />;
    case 'video':
      return <Video className={className} strokeWidth={1.75} />;
    case 'radio':
      return <Radio className={className} strokeWidth={1.75} />;
    case 'monitor':
      return <Monitor className={className} strokeWidth={1.75} />;
    case 'smile':
      return <Smile className={className} strokeWidth={1.75} />;
    case 'palette':
      return <Palette className={className} strokeWidth={1.75} />;
    case 'sparkles':
      return <Sparkles className={className} strokeWidth={1.75} />;
    case 'bell':
      return <Bell className={className} strokeWidth={1.75} />;
    case 'moon':
      return <Moon className={className} strokeWidth={1.75} />;
    case 'shield':
      return <ShieldCheck className={className} strokeWidth={1.75} />;
    case 'user':
      return <User className={className} strokeWidth={1.75} />;
    case 'coins':
      return <Coins className={className} strokeWidth={1.75} />;
    case 'bag':
      return <ShoppingBag className={className} strokeWidth={1.75} />;
    case 'link':
      return <Link2 className={className} strokeWidth={1.75} />;
    case 'zap':
    default:
      return <Zap className={className} strokeWidth={1.75} />;
  }
}

export function isValidSafeHref(raw: string | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if ((trimmed.startsWith('/') || trimmed.startsWith('./')) && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
