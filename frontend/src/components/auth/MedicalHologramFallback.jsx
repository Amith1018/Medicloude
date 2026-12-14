import React from 'react';
import { motion } from 'framer-motion';

/**
 * Lightweight holographic SVG & CSS visual used as:
 * - Suspense loading fallback for the 3D WebGL scene
 * - WebGL-unsupported fallback
 * - Reduced-motion accessible visual
 * - Mobile / low-power device optimized visual
 */
export default function MedicalHologramFallback({ reducedMotion = false, compact = false }) {
  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Ambient radial glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(0, 217, 255, 0.16) 0%, rgba(0, 224, 198, 0.08) 32%, rgba(5, 11, 24, 0) 68%)',
        }}
      />

      {/* Subtle perspective grid */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(0, 217, 255, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 217, 255, 0.12) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 78%)',
          WebkitMaskImage: 'radial-gradient(ellipse at center, black 30%, transparent 78%)',
        }}
      />

      {/* Holographic Rings + Medical Cross + DNA SVG */}
      <div className={`relative flex items-center justify-center ${compact ? 'w-44 h-44' : 'w-80 h-80 xl:w-96 xl:h-96'}`}>
        {/* Outer scanning ring */}
        <motion.div
          animate={reducedMotion ? undefined : { rotate: 360 }}
          transition={reducedMotion ? undefined : { duration: 28, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-0 rounded-full border border-cyan-400/25 border-dashed"
        />

        {/* Middle orbital ring */}
        <motion.div
          animate={reducedMotion ? undefined : { rotate: -360 }}
          transition={reducedMotion ? undefined : { duration: 20, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-5 rounded-full border border-teal-400/30"
          style={{
            boxShadow: '0 0 25px rgba(0, 217, 255, 0.12), inset 0 0 25px rgba(0, 224, 198, 0.08)',
          }}
        >
          <span className="absolute -top-1 left-1/2 -translate-x-1/2 h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_12px_#00D9FF]" />
          <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-1.5 w-1.5 rounded-full bg-teal-300 shadow-[0_0_10px_#00E0C6]" />
        </motion.div>

        {/* Inner pulse ring */}
        <div className="absolute inset-12 rounded-full border border-sky-400/20 bg-cyan-500/[0.03]" />

        {/* Central Medical Cross + Helix Vector */}
        <svg
          viewBox="0 0 200 200"
          className="relative z-10 w-3/5 h-3/5 drop-shadow-[0_0_24px_rgba(0,217,255,0.45)]"
          fill="none"
        >
          <defs>
            <linearGradient id="mcHoloGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00D9FF" />
              <stop offset="50%" stopColor="#00E0C6" />
              <stop offset="100%" stopColor="#57A8FF" />
            </linearGradient>
          </defs>

          {/* Stylized DNA helix arcs */}
          <path
            d="M46 42 C 74 68, 126 68, 154 96 C 126 124, 74 124, 46 158"
            stroke="#57A8FF"
            strokeOpacity="0.45"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M154 42 C 126 68, 74 68, 46 96 C 74 124, 126 124, 154 158"
            stroke="#00E0C6"
            strokeOpacity="0.45"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Glowing Medical Cross */}
          <path
            d="M84 44 H116 V84 H156 V116 H116 V156 H84 V116 H44 V84 H84 Z"
            fill="rgba(0, 217, 255, 0.12)"
            stroke="url(#mcHoloGrad)"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M92 56 H108 V92 H144 V108 H108 V144 H92 V108 H56 V92 H92 Z"
            fill="url(#mcHoloGrad)"
            fillOpacity="0.22"
          />
        </svg>
      </div>
    </div>
  );
}
