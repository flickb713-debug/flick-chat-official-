import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { AnimationSettings } from '../../shared/types.ts';
import { BrandLogo } from './ui/BrandLogo.tsx';

interface IntroSplashProps {
  logoUrl: string;
  logoAlt: string;
  animation: AnimationSettings;
  visible: boolean;
  onComplete: () => void;
}

export function IntroSplash({ logoUrl, logoAlt, animation, visible, onComplete }: IntroSplashProps) {
  const [phase, setPhase] = useState<'logo' | 'text'>('logo');
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!visible) return;
    setPhase('logo');

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      onCompleteRef.current();
    };

    const duration = Math.min(2600, Math.max(1100, animation.introDurationMs || 1800));
    const textTimer = window.setTimeout(() => setPhase('text'), 160);
    const doneTimer = window.setTimeout(finish, duration);

    const handleKey = (e: KeyboardEvent) => {
      if (animation.allowSkipIntro && (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter')) {
        finish();
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.clearTimeout(textTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [visible, animation.introDurationMs, animation.allowSkipIntro]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="flick-intro"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          onClick={() => {
            if (animation.allowSkipIntro) {
              onCompleteRef.current();
            }
          }}
          className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black px-6 ${
            animation.allowSkipIntro ? 'cursor-pointer' : ''
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Opening animation"
        >
          {/* Subtle radial monochrome glow behind emblem */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0.12, scale: 0.85 }}
            animate={{ opacity: 0.24, scale: 1.08 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute h-72 w-72 rounded-full bg-white blur-[110px]"
          />

          <div className="relative flex flex-col items-center text-center">
            <motion.div
              initial={{ opacity: 0.85, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            >
              <BrandLogo
                src={logoUrl}
                alt={logoAlt}
                className="h-24 w-24 sm:h-28 sm:w-28"
                roundedClass="rounded-3xl"
              />
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={phase === 'text' ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="mt-7 font-display text-2xl font-semibold tracking-[0.14em] text-white sm:text-3xl"
            >
              {animation.introTitle || 'FLICK CHAT'}
            </motion.p>

            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={phase === 'text' ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="mt-5 h-px w-32 origin-center bg-gradient-to-r from-transparent via-white/70 to-transparent"
            />
          </div>

          {animation.allowSkipIntro && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCompleteRef.current();
              }}
              className="absolute right-6 bottom-6 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-neutral-300 transition-colors hover:border-white/35 hover:bg-white/10 hover:text-white"
            >
              Skip intro
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
