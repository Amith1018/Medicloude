import React, { Component, Suspense, lazy, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, Cpu, Network, ShieldCheck } from 'lucide-react';
import MedicalHologramFallback from './MedicalHologramFallback';

const LazyMedicalHologramCanvas = lazy(() => import('./MedicalHologramCanvas'));

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function detectWebGLSupport() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export function useReducedMotionPref() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReduced(e.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return reduced;
}

/**
 * Animated medical ECG heartbeat waveform overlay (lightweight SVG path animation).
 */
function HeartbeatWaveform({ reducedMotion }) {
  return (
    <svg viewBox="0 0 240 44" className="w-full h-9 overflow-visible" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="ecgLine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#00D9FF" stopOpacity="0.2" />
          <stop offset="50%" stopColor="#00E0C6" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#00D9FF" stopOpacity="1" />
        </linearGradient>
      </defs>
      <path
        d="M0 24 H42 L52 24 L59 12 L66 34 L74 6 L83 38 L90 24 H132 L140 16 L147 29 L154 24 H240"
        stroke="rgba(0, 217, 255, 0.16)"
        strokeWidth="1.5"
      />
      <motion.path
        d="M0 24 H42 L52 24 L59 12 L66 34 L74 6 L83 38 L90 24 H132 L140 16 L147 29 L154 24 H240"
        stroke="url(#ecgLine)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: reducedMotion ? 1 : 0.25, pathOffset: 0 }}
        animate={reducedMotion ? undefined : { pathLength: [0.35, 0.9, 0.35], pathOffset: [0, 0.5, 1] }}
        transition={reducedMotion ? undefined : { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
      />
    </svg>
  );
}

export default function MedicalHologramScene({ compact = false }) {
  const reducedMotion = useReducedMotionPref();
  const [webglReady, setWebglReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [isLowPowerOrMobile, setIsLowPowerOrMobile] = useState(false);

  useEffect(() => {
    const checkEnv = () => {
      const narrow = window.innerWidth < 1024;
      const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 2;
      const saveData = Boolean(navigator.connection?.saveData);
      setIsLowPowerOrMobile(narrow || lowCores || saveData);
    };
    checkEnv();
    setWebglReady(detectWebGLSupport());
    window.addEventListener('resize', checkEnv);
    return () => window.removeEventListener('resize', checkEnv);
  }, []);

  const shouldRender3D = webglReady && !webglFailed && !reducedMotion && !isLowPowerOrMobile;
  const fallbackNode = <MedicalHologramFallback reducedMotion={reducedMotion} compact={compact} />;

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Subtle circular HUD scanner sweep */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
        aria-hidden="true"
      >
        <div className="w-[460px] h-[460px] xl:w-[540px] xl:h-[540px] rounded-full border border-cyan-400/10 relative">
          {!reducedMotion && (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-0 rounded-full"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(0, 217, 255, 0.16) 0deg, rgba(0, 217, 255, 0) 58deg, transparent 360deg)',
                maskImage: 'radial-gradient(circle, transparent 58%, black 60%, black 100%)',
                WebkitMaskImage: 'radial-gradient(circle, transparent 58%, black 60%, black 100%)',
              }}
            />
          )}
        </div>
      </div>

      {/* 3D Canvas or Optimized Fallback */}
      <div className="absolute inset-0">
        {shouldRender3D ? (
          <WebGLErrorBoundary fallback={fallbackNode}>
            <Suspense fallback={fallbackNode}>
              <LazyMedicalHologramCanvas
                compact={compact}
                onWebGLError={() => setWebglFailed(true)}
              />
            </Suspense>
          </WebGLErrorBoundary>
        ) : (
          fallbackNode
        )}
      </div>

      {/* Floating Translucent Medical Telemetry Cards (Desktop / Tablet) */}
      {!compact && (
        <>
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="hidden lg:block absolute top-24 right-8 w-56 rounded-2xl border border-cyan-400/20 bg-[#081426]/70 backdrop-blur-xl p-3.5 shadow-[0_14px_38px_-12px_rgba(0,217,255,0.28)] pointer-events-none"
          >
            <div className="flex items-center justify-between text-[11px] text-[#A7B8CE] mb-1.5">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#F5FAFF]">
                <Activity className="h-3.5 w-3.5 text-[#00D9FF]" />
                Biometric Telemetry
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] text-[#00E0C6]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00E0C6] animate-pulse" />
                LIVE
              </span>
            </div>
            <HeartbeatWaveform reducedMotion={reducedMotion} />
            <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#A7B8CE]">
              <span>Pulse Sync</span>
              <span className="font-mono text-[#00D9FF]">72 BPM • 99% SpO₂</span>
            </div>
          </motion.div>

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="hidden xl:block absolute top-28 left-8 w-60 rounded-2xl border border-sky-400/20 bg-[#081426]/70 backdrop-blur-xl p-3.5 shadow-[0_14px_38px_-12px_rgba(0,0,0,0.6)] pointer-events-none"
          >
            <div className="flex items-center gap-2 text-[11px] font-medium text-[#F5FAFF] mb-2">
              <Network className="h-3.5 w-3.5 text-[#57A8FF]" />
              Hospital Mesh Node
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div className="rounded-lg bg-[#0D1B30]/90 border border-white/5 px-2.5 py-1.5">
                <p className="text-[#A7B8CE]">Encryption</p>
                <p className="font-semibold text-[#00E0C6] mt-0.5 flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3" /> AES-256
                </p>
              </div>
              <div className="rounded-lg bg-[#0D1B30]/90 border border-white/5 px-2.5 py-1.5">
                <p className="text-[#A7B8CE]">Cloud Core</p>
                <p className="font-semibold text-[#00D9FF] mt-0.5 flex items-center gap-1">
                  <Cpu className="h-3 w-3" /> Multi-Tenant
                </p>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </div>
  );
}
