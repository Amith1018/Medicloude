import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';
import { useReducedMotionPref } from './motionUtils';

export function AuthCard({ children, className }) {
  return <div className={cn('w-full', className)}>{children}</div>;
}

export const AuthField = React.forwardRef(
  (
    {
      id,
      label,
      icon: Icon,
      type = 'text',
      error,
      hint,
      rightSlot,
      className,
      togglePassword = false,
      ...props
    },
    ref
  ) => {
    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === 'password' && togglePassword;
    const effectiveType = isPassword ? (showPassword ? 'text' : 'password') : type;
    const errorId = error ? `${id}-error` : undefined;
    const hintId = hint ? `${id}-hint` : undefined;

    return (
      <div className="space-y-1.5">
        {(label || rightSlot) && (
          <div className="flex items-center justify-between gap-2">
            {label && (
              <label htmlFor={id} className="text-xs font-semibold tracking-wide text-slate-700">
                {label}
              </label>
            )}
            {rightSlot}
          </div>
        )}
        <div className="relative group">
          {Icon && (
            <Icon
              className={cn(
                'h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors duration-200 pointer-events-none',
                error ? 'text-red-500' : 'text-slate-400 group-focus-within:text-blue-600'
              )}
              aria-hidden="true"
            />
          )}
          <input
            ref={ref}
            id={id}
            type={effectiveType}
            aria-invalid={Boolean(error)}
            aria-describedby={[errorId, hintId].filter(Boolean).join(' ') || undefined}
            className={cn(
              'w-full h-11 rounded-xl border bg-slate-50/70 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-200',
              'focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/12',
              'disabled:opacity-60 disabled:cursor-not-allowed',
              Icon ? 'pl-10' : 'pl-3.5',
              isPassword ? 'pr-10' : 'pr-3.5',
              error
                ? 'border-red-400 bg-red-50/40 focus:border-red-500 focus:ring-red-500/15'
                : 'border-slate-200 hover:border-slate-300',
              className
            )}
            {...props}
          />
          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition-colors p-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          )}
        </div>
        {hint && !error && (
          <p id={hintId} className="text-[11px] text-slate-500">
            {hint}
          </p>
        )}
        {error && (
          <p id={errorId} role="alert" className="text-xs text-red-600 flex items-center gap-1.5 font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
      </div>
    );
  }
);
AuthField.displayName = 'AuthField';

export const AuthSelect = React.forwardRef(({ id, label, error, children, className, ...props }, ref) => {
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="text-xs font-semibold tracking-wide text-slate-700">
          {label}
        </label>
      )}
      <select
        ref={ref}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={errorId}
        className={cn(
          'w-full h-11 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-900 transition-all duration-200',
          'focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/12 hover:border-slate-300',
          'disabled:opacity-60 disabled:cursor-not-allowed',
          className
        )}
        {...props}
      >
        {children}
      </select>
      {error && (
        <p id={errorId} role="alert" className="text-xs text-red-600 font-medium">
          {error}
        </p>
      )}
    </div>
  );
});
AuthSelect.displayName = 'AuthSelect';

export function AuthButton({ children, loading = false, loadingText, className, disabled, ...props }) {
  const reducedMotion = useReducedMotionPref();
  return (
    <motion.button
      whileHover={reducedMotion || disabled || loading ? undefined : { y: -1, scale: 1.005 }}
      whileTap={reducedMotion || disabled || loading ? undefined : { scale: 0.99 }}
      disabled={disabled || loading}
      className={cn(
        'mc-royal-btn w-full h-11 rounded-xl px-5 text-sm inline-flex items-center justify-center gap-2',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white',
        className
      )}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>{loadingText || 'Processing...'}</span>
        </>
      ) : (
        children
      )}
    </motion.button>
  );
}

export function AuthAlert({ variant = 'error', title, message, className }) {
  if (!message && !title) return null;
  const styles = {
    error: 'border-red-200 bg-red-50 text-red-800',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    info: 'border-blue-200 bg-blue-50 text-blue-900',
  };
  const iconColor = {
    error: 'text-red-600',
    success: 'text-emerald-600',
    info: 'text-blue-600',
  };
  const Icon = variant === 'success' ? CheckCircle2 : AlertCircle;

  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live="polite"
      className={cn('rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2.5', styles[variant], className)}
    >
      <Icon className={cn('h-4 w-4 shrink-0 mt-0.5', iconColor[variant])} aria-hidden="true" />
      <div className="space-y-0.5 min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {message && <p className="opacity-90 leading-relaxed break-words">{message}</p>}
      </div>
    </motion.div>
  );
}

export function AuthStepper({ steps, currentStep }) {
  return (
    <nav aria-label="Progress" className="mb-5">
      <ol className="flex items-center justify-between gap-2">
        {steps.map((label, index) => {
          const stepNum = index + 1;
          const isCompleted = stepNum < currentStep;
          const isActive = stepNum === currentStep;
          return (
            <li key={label} className="flex-1 flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <div
                  className={cn(
                    'h-6 w-6 rounded-full text-[11px] font-bold flex items-center justify-center transition-all duration-300 shrink-0',
                    isCompleted && 'bg-emerald-600 text-white shadow-sm',
                    isActive && 'bg-blue-600 text-white ring-4 ring-blue-600/15 shadow-sm',
                    !isCompleted && !isActive && 'bg-slate-100 border border-slate-200 text-slate-400'
                  )}
                >
                  {isCompleted ? '✓' : stepNum}
                </div>
                {index < steps.length - 1 && (
                  <div className="h-[2px] flex-1 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={cn(
                        'h-full transition-all duration-300',
                        isCompleted ? 'w-full bg-emerald-500' : 'w-0'
                      )}
                    />
                  </div>
                )}
              </div>
              <span
                className={cn(
                  'text-[10px] font-semibold truncate',
                  isActive ? 'text-blue-700' : isCompleted ? 'text-emerald-700' : 'text-slate-400'
                )}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function SuccessStatePanel({ title, description, children }) {
  const reducedMotion = useReducedMotionPref();
  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="text-center py-4 space-y-4"
    >
      <div className="mx-auto h-16 w-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center shadow-[0_10px_28px_-8px_rgba(16,185,129,0.35)]">
        <CheckCircle2 className="h-8 w-8 text-emerald-600" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-xl font-bold text-slate-900">{title}</h2>
        <p className="text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">{description}</p>
      </div>
      {children}
    </motion.div>
  );
}
