import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';
import { useReducedMotionPref } from './motionUtils';

export default function MediCloudeLogo({ variant = 'light', compact = false, className }) {
  const reducedMotion = useReducedMotionPref();
  const isLight = variant === 'light';

  return (
    <div className={cn('inline-flex items-center gap-3 select-none', className)}>
      <motion.div
        whileHover={reducedMotion ? undefined : { scale: 1.05 }}
        transition={{ type: 'spring', stiffness: 320, damping: 20 }}
        className={cn(
          'relative flex items-center justify-center rounded-2xl shrink-0',
          compact ? 'h-10 w-10' : 'h-12 w-12',
          isLight
            ? 'bg-white/15 border border-white/30 backdrop-blur-md shadow-[0_12px_28px_-8px_rgba(3,12,48,0.45),inset_0_1px_0_rgba(255,255,255,0.4)]'
            : 'bg-gradient-to-br from-blue-600 to-blue-800 border border-blue-500/20 shadow-[0_10px_24px_-8px_rgba(37,99,235,0.55)]'
        )}
      >
        <svg
          viewBox="0 0 36 36"
          className={cn(compact ? 'h-6 w-6' : 'h-7 w-7')}
          fill="none"
          aria-hidden="true"
        >
          {/* Cloud Silhouette */}
          <path
            d="M10.5 26.5H25.2C28.1 26.5 30.5 24.2 30.5 21.3C30.5 18.7 28.6 16.5 26.1 16.1C25.3 11.9 21.6 8.8 17.2 8.8C12.3 8.8 8.3 12.7 8.2 17.6C6.1 18.3 4.5 20.3 4.5 22.7C4.5 24.8 6.2 26.5 8.5 26.5H10.5Z"
            fill="rgba(255,255,255,0.22)"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Medical Cross + Pulse */}
          <path
            d="M17.5 14V22M13.5 18H21.5"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {!reducedMotion && (
            <motion.circle
              cx="26.5"
              cy="11.5"
              r="2.2"
              fill="#93C5FD"
              animate={{ opacity: [0.45, 1, 0.45], scale: [0.9, 1.15, 0.9] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
        </svg>
      </motion.div>

      <div className="leading-tight">
        <span
          className={cn(
            'block font-bold tracking-tight',
            compact ? 'text-base' : 'text-xl',
            isLight ? 'text-white' : 'text-slate-900'
          )}
        >
          MediCloude
        </span>
        <span
          className={cn(
            'block font-medium tracking-wide',
            compact ? 'text-[10px]' : 'text-[11px]',
            isLight ? 'text-blue-100/90' : 'text-blue-600'
          )}
        >
          Smarter Healthcare. Connected Care.
        </span>
      </div>
    </div>
  );
}
