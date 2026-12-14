import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { authApi } from '@/services/endpoints';
import { extractErrorMessage } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import { evaluatePassword } from '@/utils/passwordSecurity';
import {
  AuthAlert,
  AuthButton,
  AuthCard,
  AuthField,
  AuthStepper,
  SuccessStatePanel,
} from '@/components/auth/AuthFormPrimitives';
import PasswordStrengthAssistant from '@/components/auth/PasswordStrengthAssistant';
import OtpInputGrid from '@/components/auth/OtpInputGrid';
import { useReducedMotionPref } from '@/components/auth/motionUtils';

const emailSchema = z.object({
  email: z.string().trim().email('Enter a valid registered email address'),
});

const resetPasswordSchema = z
  .object({
    new_password: z.string().min(12, 'Password must be at least 12 characters'),
    confirm_password: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

const STEPS = ['Account Email', 'Verify OTP', 'New Password', 'Complete'];

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPref();

  const [step, setStep] = useState(1); // 1: Email | 2: Verify OTP | 3: Reset Password | 4: Success
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const emailForm = useForm({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: '' },
  });

  const passwordForm = useForm({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onChange',
    defaultValues: { new_password: '', confirm_password: '' },
  });

  const newPasswordValue = passwordForm.watch('new_password');
  const confirmPasswordValue = passwordForm.watch('confirm_password');

  const personalInfo = useMemo(() => ({ email }), [email]);
  const passwordEval = useMemo(
    () => evaluatePassword(newPasswordValue, personalInfo),
    [newPasswordValue, personalInfo]
  );

  const passwordsMatch =
    Boolean(newPasswordValue) && Boolean(confirmPasswordValue) && newPasswordValue === confirmPasswordValue;
  const passwordsMismatch =
    Boolean(confirmPasswordValue) && newPasswordValue !== confirmPasswordValue;

  const canSubmitReset = passwordEval.isValid && passwordsMatch;

  const handleGeneratedPassword = (generated) => {
    passwordForm.setValue('new_password', generated, { shouldValidate: true, shouldDirty: true });
    passwordForm.setValue('confirm_password', generated, { shouldValidate: true, shouldDirty: true });
  };

  const handleRequestOtp = async (values) => {
    setSubmitting(true);
    setError('');
    const cleanEmail = values.email.trim().toLowerCase();
    try {
      await authApi.forgotPassword(cleanEmail);
      setEmail(cleanEmail);
      setStep(2);
      toast({
        title: 'Verification code dispatched',
        description: "We've sent a verification code to your registered contact.",
        variant: 'success',
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyResetOtp = async (otpCode) => {
    setSubmitting(true);
    setError('');
    try {
      const res = await authApi.verifyOtp({
        target: email,
        otp_code: otpCode,
        purpose: 'PASSWORD_RESET',
      });
      if (!res.data?.reset_token) {
        throw new Error('Unable to initialize secure reset session. Please request a new code.');
      }
      setResetToken(res.data.reset_token);
      setStep(3);
      toast({
        title: 'Identity verified',
        description: 'Please create your new password.',
        variant: 'success',
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setResending(true);
    setError('');
    try {
      await authApi.resendOtp({
        email,
        channel: 'EMAIL',
        purpose: 'PASSWORD_RESET',
      });
      toast({
        title: 'Reset code resent',
        description: 'A fresh 6-digit code has been sent to your email.',
        variant: 'success',
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  const handleResetPassword = async (values) => {
    setSubmitting(true);
    setError('');
    try {
      await authApi.resetPassword({
        email,
        reset_token: resetToken,
        new_password: values.new_password,
      });
      setStep(4);
      toast({
        title: 'Password updated',
        description: 'Your MediCloude password has been securely reset.',
        variant: 'success',
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const stepVariants = reducedMotion
    ? {}
    : {
        initial: { opacity: 0, x: 16 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: -16 },
      };

  return (
    <AuthCard>
      <div className="space-y-2 mb-5">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-700">
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          Account Recovery
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Forgot Password?
        </h1>
        <p className="text-sm text-slate-600">
          Verify your identity with a one-time security code to set a new password.
        </p>
      </div>

      <AuthStepper steps={STEPS} currentStep={step} />

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.form
            key="fp-step-1"
            {...stepVariants}
            transition={{ duration: 0.22 }}
            onSubmit={emailForm.handleSubmit(handleRequestOtp)}
            className="space-y-4"
            noValidate
          >
            {error && <AuthAlert variant="error" title="Recovery request failed" message={error} />}

            <AuthField
              id="fp-email"
              label="Registered Email Address"
              type="email"
              icon={Mail}
              autoComplete="email"
              placeholder="name@hospital.org"
              error={emailForm.formState.errors.email?.message}
              {...emailForm.register('email')}
            />

            <AuthButton type="submit" loading={submitting} loadingText="Sending verification code...">
              <span>Request Verification Code</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </AuthButton>
          </motion.form>
        )}

        {step === 2 && (
          <motion.div key="fp-step-2" {...stepVariants} transition={{ duration: 0.22 }} className="space-y-4">
            <OtpInputGrid
              contactLabel={email}
              onVerify={handleVerifyResetOtp}
              onResend={handleResendOtp}
              loading={submitting}
              resending={resending}
              error={error}
              submitLabel="Verify Reset Code"
            />
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setError('');
              }}
              className="text-xs font-medium text-slate-500 hover:text-blue-600 inline-flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Use a different email
            </button>
          </motion.div>
        )}

        {step === 3 && (
          <motion.form
            key="fp-step-3"
            {...stepVariants}
            transition={{ duration: 0.22 }}
            onSubmit={passwordForm.handleSubmit(handleResetPassword)}
            className="space-y-4"
            noValidate
          >
            {error && <AuthAlert variant="error" title="Password reset failed" message={error} />}

            <AuthField
              id="fp-new-password"
              label="New Password"
              type="password"
              icon={Lock}
              togglePassword
              autoComplete="new-password"
              placeholder="Minimum 12 characters"
              error={passwordForm.formState.errors.new_password?.message}
              {...passwordForm.register('new_password')}
            />

            <PasswordStrengthAssistant
              password={newPasswordValue}
              personalInfo={personalInfo}
              onGeneratePassword={handleGeneratedPassword}
            />

            <div className="space-y-1.5">
              <AuthField
                id="fp-confirm-password"
                label="Confirm New Password"
                type="password"
                icon={ShieldCheck}
                togglePassword
                autoComplete="new-password"
                placeholder="Re-enter new password"
                error={passwordForm.formState.errors.confirm_password?.message}
                {...passwordForm.register('confirm_password')}
              />

              {confirmPasswordValue && !passwordForm.formState.errors.confirm_password && passwordsMatch && (
                <p className="text-xs text-green-700 font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-green-600 shrink-0" aria-hidden="true" />
                  <span>Passwords match</span>
                </p>
              )}

              {passwordsMismatch && !passwordForm.formState.errors.confirm_password && (
                <p role="alert" className="text-xs text-red-600 font-medium flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Passwords do not match</span>
                </p>
              )}
            </div>

            <AuthButton
              type="submit"
              loading={submitting}
              loadingText="Updating password..."
              disabled={!canSubmitReset}
            >
              <span>Update Password</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </AuthButton>
          </motion.form>
        )}

        {step === 4 && (
          <motion.div key="fp-step-4" {...stepVariants} transition={{ duration: 0.22 }}>
            <SuccessStatePanel
              title="Password Reset Successful"
              description="Your password has been updated and all prior active sessions were safely invalidated."
            >
              <div className="pt-2">
                <AuthButton type="button" onClick={() => navigate('/login')}>
                  <span>Sign In with New Password</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </AuthButton>
              </div>
            </SuccessStatePanel>
          </motion.div>
        )}
      </AnimatePresence>

      {step < 4 && (
        <div className="mt-6 pt-5 border-t border-slate-200 text-center text-xs text-slate-600">
          Remembered your password?{' '}
          <Link to="/login" className="text-blue-600 font-semibold hover:text-blue-800 transition-colors">
            Back to Sign In
          </Link>
        </div>
      )}
    </AuthCard>
  );
}
