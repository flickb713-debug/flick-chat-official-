import { motion } from 'framer-motion';

const PARTICLES = [
  { left: '12%', top: '16%', size: 1.5, duration: 13, delay: 0 },
  { left: '28%', top: '64%', size: 2, duration: 16, delay: 1.4 },
  { left: '52%', top: '14%', size: 1.5, duration: 15, delay: 0.7 },
  { left: '74%', top: '42%', size: 2, duration: 14, delay: 2.0 },
  { left: '86%', top: '20%', size: 1.5, duration: 17, delay: 1.1 },
  { left: '18%', top: '82%', size: 1.5, duration: 15, delay: 1.8 },
];

export function AmbientBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#000000]">
      {/* Controlled soft-white overhead reflection */}
      <div
        className="absolute inset-x-0 -top-44 h-[520px] opacity-70"
        style={{
          background:
            'radial-gradient(58% 52% at 50% 0%, rgba(255,255,255,0.12) 0%, rgba(200,200,210,0.04) 42%, transparent 100%)',
        }}
      />

      {/* Subtle architectural dot matrix */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.9) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Lightweight GPU-only ambient particles (6 nodes for low-end Android smoothness) */}
      {PARTICLES.map((p, idx) => (
        <motion.span
          key={idx}
          initial={{ y: 0, opacity: 0.1 }}
          animate={{ y: [-10, 10, -10], opacity: [0.08, 0.26, 0.08] }}
          transition={{ duration: p.duration, delay: p.delay, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute rounded-full bg-white will-change-transform"
          style={{
            left: p.left,
            top: p.top,
            width: p.size,
            height: p.size,
          }}
        />
      ))}
    </div>
  );
}
