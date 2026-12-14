import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Check, CheckCircle2, Copy, ShieldAlert, Sparkles } from 'lucide-react';
import { cn } from '@/utils/cn';
import { evaluatePassword, generateSecurePassword } from '@/utils/passwordSecurity';
import { useReducedMotionPref } from './motionUtils';

const REQUIREMENT_ITEMS = [
  { key: 'minLength', label: '12+ chars' },
  { key: 'uppercase', label: 'A–Z' },
  { key: 'lowercase', label: 'a–z' },
  { key: 'number', label: '0–9' },
  { key: 'special', label: 'Symbol' },
  { key: 'notCommon', label: 'Not common' },
  { key: 'noPersonalInfo', label: 'No personal info' },
];

export default function PasswordStrengthAssistant({
  password = '',
  personalInfo = {},
  onGeneratePassword,
  showControls = true,
}) {
  const reducedMotion = useReducedMotionPref();
  const [copied, setCopied] = useState(false);
  const [generatedNotice, setGeneratedNotice] = useState(false);

  const evaluation = useMemo(
    () => evaluatePassword(password, personalInfo),
    [password, personalInfo]
  );

  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  useEffect(() => {
    if (!generatedNotice) return undefined;
    const t = setTimeout(() => setGeneratedNotice(false), 2600);
    return () => clearTimeout(t);
  }, [generatedNotice]);

  const handleGenerate = () => {
    const generated = generateSecurePassword(16, personalInfo);
    if (generated && onGeneratePassword) {
      onGeneratePassword(generated);
      setGeneratedNotice(true);
      setCopied(false);
    }
  };

  const handleCopy = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="rounded-2xl border border-slate-200 bg-slate-50/85 p-3 space-y-2.5"
      aria-live="polite"
    >
      {/* Top Row: Generate / Copy + Strength Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {showControls ? (
          <div className="flex items-center gap-1.5">
            <motion.button
              type="button"
              whileHover={reducedMotion ? undefined : { scale: 1.02 }}
              whileTap={reducedMotion ? undefined : { scale: 0.97 }}
              onClick={handleGenerate}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Generate Strong Password
            </motion.button>

            {password && (
              <motion.button
                type="button"
                whileTap={reducedMotion ? undefined : { scale: 0.96 }}
                onClick={handleCopy}
                aria-label="Copy generated password"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-green-600" aria-hidden="true" />
                    <span className="text-green-700 font-semibold">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </motion.button>
            )}
          </div>
        ) : (
          <span className="text-[11px] font-medium text-slate-600">Password strength</span>
        )}

        <span
          data-testid="password-strength-label"
          className={cn(
            'px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-colors',
            password ? evaluation.badgeClass : 'bg-white text-slate-500 border-slate-200'
          )}
        >
          {password ? evaluation.label : 'Strength meter'}
        </span>
      </div>

      {/* Live Strength Bar */}
      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
        <motion.div
          initial={false}
          animate={{ width: `${evaluation.percent}%` }}
          transition={reducedMotion ? { duration: 0 } : { duration: 0.25, ease: 'easeOut' }}
          className={cn(
            'h-full rounded-full transition-colors duration-200',
            password ? evaluation.barClass : 'bg-slate-300'
          )}
        />
      </div>

      {generatedNotice && (
        <p className="text-[11px] font-medium text-blue-700 flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 shrink-0" aria-hidden="true" />
          Cryptographically random password generated via Web Crypto API.
        </p>
      )}

      {/* Warning Banners for Common/Personal */}
      <AnimatePresence>
        {password && evaluation.isCommonCompromised && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-[11px] text-red-700 flex items-center gap-1.5"
          >
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Commonly used or example password detected. Choose a unique password.</span>
          </motion.div>
        )}

        {password && evaluation.containsPersonalInfo && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] text-amber-800 flex items-center gap-1.5"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Avoid using your name, email address, or mobile number inside your password.</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compact Interactive Requirement Pills */}
      <ul className="flex flex-wrap gap-1.5">
        {REQUIREMENT_ITEMS.map((item) => {
          const met = Boolean(password) && evaluation.checks[item.key];
          return (
            <motion.li
              key={item.key}
              animate={reducedMotion || !met ? undefined : { scale: [0.95, 1.04, 1] }}
              transition={{ duration: 0.2 }}
              className={cn(
                'inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] transition-colors',
                met
                  ? 'bg-green-50 border-green-200 text-green-700 font-semibold'
                  : 'bg-white border-slate-200 text-slate-500'
              )}
            >
              {met ? (
                <CheckCircle2 className="h-3 w-3 text-green-600 shrink-0" aria-hidden="true" />
              ) : (
                <span
                  className="h-2.5 w-2.5 rounded-full border border-slate-300 bg-slate-50 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>{item.label}</span>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
