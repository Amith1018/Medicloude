import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, ArrowRight, CheckCircle2, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { authApi } from '@/services/endpoints';
import { extractErrorMessage } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import { evaluatePassword } from '@/utils/passwordSecurity';
import {
  AuthAlert,
  AuthButton,
  AuthCard,
  AuthField,
  SuccessStatePanel,
} from '@/components/auth/AuthFormPrimitives';
import PasswordStrengthAssistant from '@/components/auth/PasswordStrengthAssistant';

const schema = z
  .object({
    email: z.string().trim().email('Enter a valid email address'),
    otp_or_token: z.string().trim().min(6, 'Enter your 6-digit OTP or reset token'),
    new_password: z.string().min(12, 'Password must be at least 12 characters'),
    confirm_password: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

export default function ResetPasswordPage() {
  const location = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const prefilledEmail = location.state?.email || params.get('email') || '';
  const prefilledToken = location.state?.resetToken || params.get('token') || '';

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completed, setCompleted] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues: {
      email: prefilledEmail,
      otp_or_token: prefilledToken,
      new_password: '',
      confirm_password: '',
    },
  });

  const emailValue = watch('email');
  const newPasswordValue = watch('new_password');
  const confirmPasswordValue = watch('confirm_password');

  const personalInfo = useMemo(() => ({ email: emailValue }), [emailValue]);
  const passwordEval = useMemo(
    () => evaluatePassword(newPasswordValue, personalInfo),
    [newPasswordValue, personalInfo]
  );

  const passwordsMatch =
    Boolean(newPasswordValue) && Boolean(confirmPasswordValue) && newPasswordValue === confirmPasswordValue;
  const passwordsMismatch =
    Boolean(confirmPasswordValue) && newPasswordValue !== confirmPasswordValue;

  const canReset = passwordEval.isValid && passwordsMatch;

  const handleGeneratedPassword = (generated) => {
    setValue('new_password', generated, { shouldValidate: true, shouldDirty: true });
    setValue('confirm_password', generated, { shouldValidate: true, shouldDirty: true });
  };

  const onSubmit = async (values) => {
    setSubmitting(true);
    setError('');
    const credential = values.otp_or_token.trim();
    const isNumericOtp = /^\d{4,12}$/.test(credential);

    try {
      await authApi.resetPassword({
        email: values.email.trim().toLowerCase(),
        ...(isNumericOtp ? { otp_code: credential } : { reset_token: credential }),
        new_password: values.new_password,
      });
      setCompleted(true);
      toast({
        title: 'Password updated',
        description: 'You can now sign in with your new password.',
        variant: 'success',
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCard>
      <div className="space-y-2 mb-5">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-700">
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          Set New Credentials
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Reset Password
        </h1>
        <p className="text-sm text-slate-600">
          Create a strong new password to restore access to your MediCloude workspace.
        </p>
      </div>

      {completed ? (
        <SuccessStatePanel
          title="Password Reset Successful"
          description="Your credentials have been updated and all prior sessions have been invalidated."
        >
          <div className="pt-2">
            <AuthButton type="button" onClick={() => navigate('/login')}>
              <span>Continue to Sign In</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </AuthButton>
          </div>
        </SuccessStatePanel>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {error && <AuthAlert variant="error" title="Password reset failed" message={error} />}

          <AuthField
            id="rp-email"
            label="Registered Email"
            type="email"
            icon={Mail}
            autoComplete="email"
            placeholder="name@hospital.org"
            error={errors.email?.message}
            {...register('email')}
          />

          {!prefilledToken && (
            <AuthField
              id="rp-token"
              label="Verification OTP or Reset Token"
              icon={KeyRound}
              placeholder="6-digit OTP or reset token"
              error={errors.otp_or_token?.message}
              {...register('otp_or_token')}
            />
          )}

          <AuthField
            id="rp-password"
            label="New Password"
            type="password"
            icon={Lock}
            togglePassword
            autoComplete="new-password"
            placeholder="Minimum 12 characters"
            error={errors.new_password?.message}
            {...register('new_password')}
          />

          <PasswordStrengthAssistant
            password={newPasswordValue}
            personalInfo={personalInfo}
            onGeneratePassword={handleGeneratedPassword}
          />

          <div className="space-y-1.5">
            <AuthField
              id="rp-confirm"
              label="Confirm New Password"
              type="password"
              icon={ShieldCheck}
              togglePassword
              autoComplete="new-password"
              placeholder="Re-enter new password"
              error={errors.confirm_password?.message}
              {...register('confirm_password')}
            />

            {confirmPasswordValue && !errors.confirm_password && passwordsMatch && (
              <p className="text-xs text-green-700 font-medium flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-600 shrink-0" aria-hidden="true" />
                <span>Passwords match</span>
              </p>
            )}

            {passwordsMismatch && !errors.confirm_password && (
              <p role="alert" className="text-xs text-red-600 font-medium flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Passwords do not match</span>
              </p>
            )}
          </div>

          <AuthButton
            type="submit"
            loading={submitting}
            loadingText="Resetting password..."
            disabled={!canReset}
          >
            <span>Reset Password</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </AuthButton>
        </form>
      )}

      {!completed && (
        <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <Link to="/forgot-password" className="text-blue-600 font-medium hover:text-blue-800 transition-colors">
            Request new OTP
          </Link>
          <Link to="/login" className="text-blue-600 font-semibold hover:text-blue-800 transition-colors">
            Back to Sign In
          </Link>
        </div>
      )}
    </AuthCard>
  );
}
