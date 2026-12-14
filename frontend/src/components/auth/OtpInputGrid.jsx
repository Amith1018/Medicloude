import React, { useEffect, useRef, useState } from 'react';
import { Clock, RefreshCw, ShieldCheck } from 'lucide-react';
import { cn } from '@/utils/cn';
import { AuthAlert, AuthButton } from './AuthFormPrimitives';

const OTP_LENGTH = 6;
const DEFAULT_EXPIRY_SECONDS = 600; // 10 minutes matching backend OTP_EXPIRY_MINUTES

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function OtpInputGrid({
  contactLabel,
  onVerify,
  onResend,
  loading = false,
  resending = false,
  error = '',
  initialCooldown = 60,
  expirySeconds = DEFAULT_EXPIRY_SECONDS,
  submitLabel = 'Verify Code',
}) {
  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(''));
  const [cooldown, setCooldown] = useState(initialCooldown);
  const [remainingExpiry, setRemainingExpiry] = useState(expirySeconds);
  const inputRefs = useRef([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (remainingExpiry <= 0) return undefined;
    const timer = setInterval(() => {
      setRemainingExpiry((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [remainingExpiry]);

  const code = digits.join('');

  const handleChange = (index, rawValue) => {
    const clean = rawValue.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    if (clean.length > 1) {
      const pasted = clean.slice(0, OTP_LENGTH).split('');
      const next = Array(OTP_LENGTH).fill('');
      pasted.forEach((char, i) => {
        next[i] = char;
      });
      setDigits(next);
      const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean[0];
    setDigits(next);
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        setDigits(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const text = e.clipboardData?.getData('text') || '';
    const clean = text.replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!clean) return;
    e.preventDefault();
    const next = Array(OTP_LENGTH).fill('');
    clean.split('').forEach((char, i) => {
      next[i] = char;
    });
    setDigits(next);
    const focusIdx = Math.min(clean.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (code.length === OTP_LENGTH) {
      onVerify(code);
    }
  };

  const handleResendClick = async () => {
    if (cooldown > 0 || resending || !onResend) return;
    await onResend();
    setDigits(Array(OTP_LENGTH).fill(''));
    setCooldown(60);
    setRemainingExpiry(expirySeconds);
    inputRefs.current[0]?.focus();
  };

  const isExpiredError = /expired/i.test(error) || remainingExpiry === 0;

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs text-slate-700 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-blue-600" aria-hidden="true" />
            Single-use verification code sent
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 font-mono font-semibold text-[11px]',
              remainingExpiry <= 60 ? 'text-red-600' : 'text-blue-700'
            )}
          >
            <Clock className="h-3 w-3" aria-hidden="true" />
            {remainingExpiry > 0 ? formatTime(remainingExpiry) : 'Expired'}
          </span>
        </div>
        <p className="text-slate-600">
          We&apos;ve sent a verification code to your registered contact.
        </p>
        {contactLabel && (
          <p className="text-slate-600">
            Destination: <span className="text-blue-700 font-semibold">{contactLabel}</span>
          </p>
        )}
      </div>

      {error && (
        <AuthAlert
          variant="error"
          title={isExpiredError ? 'Verification code expired' : 'Verification failed'}
          message={error}
        />
      )}

      <div className="space-y-2">
        <label className="block text-xs font-semibold text-slate-700">
          Enter 6-digit verification code
        </label>
        <div
          className="grid grid-cols-6 gap-2 sm:gap-2.5"
          role="group"
          aria-label="6-digit one-time verification code"
        >
          {digits.map((digit, idx) => (
            <input
              key={idx}
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={idx === 0 ? 'one-time-code' : 'off'}
              maxLength={6}
              value={digit}
              onChange={(e) => handleChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onPaste={handlePaste}
              aria-label={`Digit ${idx + 1} of ${OTP_LENGTH}`}
              className={cn(
                'h-12 sm:h-14 w-full text-center text-lg sm:text-xl font-bold font-mono rounded-xl border bg-slate-50/80 text-slate-900 transition-all duration-200',
                'focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/15',
                error ? 'border-red-400 bg-red-50/40' : digit ? 'border-blue-500 bg-blue-50/40' : 'border-slate-200'
              )}
            />
          ))}
        </div>
        <p className="text-[11px] text-slate-500">
          Codes expire after 10 minutes, allow up to 5 attempts, and are strictly single-use.
        </p>
      </div>

      <AuthButton
        type="submit"
        loading={loading}
        loadingText="Verifying code..."
        disabled={code.length !== OTP_LENGTH}
      >
        {submitLabel}
      </AuthButton>

      {onResend && (
        <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
          <span>Didn&apos;t receive the code?</span>
          <button
            type="button"
            onClick={handleResendClick}
            disabled={cooldown > 0 || resending}
            className={cn(
              'inline-flex items-center gap-1.5 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1.5 py-0.5',
              cooldown > 0 || resending
                ? 'text-slate-400 cursor-not-allowed'
                : 'text-blue-600 hover:text-blue-800'
            )}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', resending && 'animate-spin')} aria-hidden="true" />
            {resending ? 'Sending...' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
          </button>
        </div>
      )}
    </form>
  );
}
