import React from 'react';
import { motion } from 'framer-motion';
import { useReducedMotionPref } from './motionUtils';

const VIEWPORT_SPHERES = [
  {
    id: 'vp-top-left',
    className: 'w-44 h-44 sm:w-56 sm:h-56 -top-12 -left-12 opacity-85',
    animate: { y: [0, 18, 0], x: [0, 10, 0], scale: [1, 1.03, 1] },
    duration: 14,
  },
  {
    id: 'vp-bottom-left',
    className: 'w-28 h-28 sm:w-36 sm:h-36 bottom-10 left-[6%] opacity-80',
    animate: { y: [0, -16, 0], x: [0, 12, 0] },
    duration: 11,
  },
  {
    id: 'vp-top-right',
    className: 'w-32 h-32 sm:w-44 sm:h-44 top-8 -right-10 opacity-85',
    animate: { y: [0, 16, 0], x: [0, -12, 0] },
    duration: 13,
  },
  {
    id: 'vp-bottom-right',
    className: 'w-52 h-52 sm:w-64 sm:h-64 -bottom-20 -right-16 opacity-80',
    animate: { y: [0, -14, 0], x: [0, -10, 0], scale: [1, 1.02, 1] },
    duration: 16,
  },
  {
    id: 'vp-mid-right',
    className: 'hidden md:block w-16 h-16 top-[46%] right-[5%] opacity-75',
    animate: { y: [0, -12, 0], x: [0, 8, 0] },
    duration: 9,
  },
  {
    id: 'vp-mid-left',
    className: 'hidden md:block w-14 h-14 top-[38%] left-[4%] opacity-70',
    animate: { y: [0, 12, 0], x: [0, -6, 0] },
    duration: 10,
  },
];

const PANEL_SPHERES = [
  {
    id: 'pnl-lg-top',
    className: 'w-32 h-32 -top-10 -right-8 opacity-90',
    animate: { y: [0, 12, 0], x: [0, -8, 0] },
    duration: 12,
  },
  {
    id: 'pnl-md-bottom',
    className: 'w-24 h-24 bottom-6 -left-8 opacity-85',
    animate: { y: [0, -12, 0], x: [0, 8, 0] },
    duration: 10,
  },
  {
    id: 'pnl-sm-mid',
    className: 'w-12 h-12 top-[34%] right-8 opacity-85',
    animate: { y: [0, -10, 0], scale: [1, 1.06, 1] },
    duration: 8.5,
  },
  {
    id: 'pnl-xs-low',
    className: 'w-8 h-8 bottom-[24%] right-14 opacity-75',
    animate: { y: [0, 9, 0], x: [0, -6, 0] },
    duration: 7.5,
  },
];

function GlossySphere({ className, animate, duration, reducedMotion }) {
  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none absolute mc-sphere-3d ${className}`}
      animate={reducedMotion ? undefined : animate}
      transition={
        reducedMotion
          ? undefined
          : {
              duration,
              repeat: Infinity,
              repeatType: 'mirror',
              ease: 'easeInOut',
            }
      }
    >
      {/* Secondary glass specular highlight */}
      <span
        className="absolute top-[14%] left-[18%] w-[28%] h-[18%] rounded-full bg-white/65 blur-[1px] -rotate-12"
      />
      <span
        className="absolute bottom-[14%] right-[18%] w-[22%] h-[12%] rounded-full bg-blue-200/35 blur-[2px]"
      />
    </motion.div>
  );
}

export function ViewportSpheres() {
  const reducedMotion = useReducedMotionPref();
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
      {VIEWPORT_SPHERES.map((sphere) => (
        <GlossySphere key={sphere.id} {...sphere} reducedMotion={reducedMotion} />
      ))}
    </div>
  );
}

export function PanelSpheres() {
  const reducedMotion = useReducedMotionPref();
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden z-0" aria-hidden="true">
      {PANEL_SPHERES.map((sphere) => (
        <GlossySphere key={sphere.id} {...sphere} reducedMotion={reducedMotion} />
      ))}
    </div>
  );
}
