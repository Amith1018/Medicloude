import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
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

const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
    email: z.string().trim().email('Enter a valid email address'),
    phone: z
      .string()
      .trim()
      .min(7, 'Enter a valid mobile number')
      .regex(/^[+\d][\d\s-]{6,20}$/, 'Enter a valid mobile number'),
    password: z.string().min(12, 'Password must be at least 12 characters'),
    confirm_password: z.string().min(1, 'Please confirm your password'),
    terms_accepted: z.boolean().refine((val) => val === true, {
      message: 'You must accept the Terms & Conditions',
    }),
  })
  .superRefine((data, ctx) => {
    const evaluation = evaluatePassword(data.password, {
      fullName: data.full_name,
      email: data.email,
      phone: data.phone,
    });
    if (!evaluation.checks.uppercase) {
      ctx.addIssue({ code: 'custom', path: ['password'], message: 'Include at least one uppercase letter' });
    } else if (!evaluation.checks.lowercase) {
      ctx.addIssue({ code: 'custom', path: ['password'], message: 'Include at least one lowercase letter' });
    } else if (!evaluation.checks.number) {
      ctx.addIssue({ code: 'custom', path: ['password'], message: 'Include at least one number' });
    } else if (!evaluation.checks.special) {
      ctx.addIssue({ code: 'custom', path: ['password'], message: 'Include at least one special character' });
    } else if (!evaluation.checks.notCommon) {
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Common or compromised password detected. Choose a stronger password',
      });
    } else if (!evaluation.checks.noPersonalInfo) {
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Password must not contain your name, email, or mobile number',
      });
    }

    if (data.password !== data.confirm_password) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirm_password'],
        message: 'Passwords do not match',
      });
    }
  });

const STEPS = ['Account Details', 'Verify Email', 'Ready'];

export default function RegisterPatientPage() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPref();

  const [step, setStep] = useState(1); // 1: Registration | 2: OTP | 3: Success
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [otpError, setOtpError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isValid },
  } = useForm({
    resolver: zodResolver(registerSchema),
    mode: 'onChange',
    defaultValues: {
      full_name: '',
      email: '',
      phone: '',
      password: '',
      confirm_password: '',
      terms_accepted: false,
    },
  });

  const fullNameValue = watch('full_name');
  const emailValue = watch('email');
  const phoneValue = watch('phone');
  const passwordValue = watch('password');
  const confirmPasswordValue = watch('confirm_password');
  const termsAccepted = watch('terms_accepted');

  const personalInfo = useMemo(
    () => ({ fullName: fullNameValue, email: emailValue, phone: phoneValue }),
    [fullNameValue, emailValue, phoneValue]
  );

  const passwordEval = useMemo(
    () => evaluatePassword(passwordValue, personalInfo),
    [passwordValue, personalInfo]
  );

  const passwordsMatch =
    Boolean(passwordValue) && Boolean(confirmPasswordValue) && passwordValue === confirmPasswordValue;
  const passwordsMismatch =
    Boolean(confirmPasswordValue) && passwordValue !== confirmPasswordValue;

  const canCreateAccount = isValid && passwordEval.isValid && passwordsMatch && Boolean(termsAccepted);

  const handleGeneratedPassword = (generated) => {
    setValue('password', generated, { shouldValidate: true, shouldDirty: true });
    setValue('confirm_password', generated, { shouldValidate: true, shouldDirty: true });
  };

  const onRegisterSubmit = async (values) => {
    setSubmitting(true);
    setFormError('');
    try {
      await authApi.registerPatient({
        full_name: values.full_name,
        email: values.email,
        phone: values.phone,
        password: values.password,
        terms_accepted: values.terms_accepted,
      });
      setRegisteredEmail(values.email.trim().toLowerCase());
      setStep(2);
      toast({
        title: 'Account created',
        description: 'Please enter the 6-digit verification code sent to your email.',
        variant: 'success',
      });
    } catch (err) {
      const msg = extractErrorMessage(err);
      setFormError(msg);
      toast({ title: 'Registration failed', description: msg, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (otpCode) => {
    setSubmitting(true);
    setOtpError('');
    try {
      await authApi.verifyOtp({
        target: registeredEmail,
        otp_code: otpCode,
        purpose: 'EMAIL_VERIFY',
      });
      setStep(3);
      toast({
        title: 'Email verified',
        description: 'Your MediCloude patient account is now active.',
        variant: 'success',
      });
    } catch (err) {
      setOtpError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setResending(true);
    setOtpError('');
    try {
      await authApi.resendOtp({
        email: registeredEmail,
        channel: 'EMAIL',
        purpose: 'EMAIL_VERIFY',
      });
      toast({
        title: 'Verification code resent',
        description: 'A new 6-digit code has been dispatched to your email.',
        variant: 'success',
      });
    } catch (err) {
      setOtpError(extractErrorMessage(err));
    } finally {
      setResending(false);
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
      <div className="space-y-1.5 mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-700">
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Patient Registration
          </span>
          <Link
            to="/accept-invitation"
            className="text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors"
          >
            Staff Invitation →
          </Link>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Hello, Friend!
        </h1>
        <p className="text-sm text-slate-600">
          Join MediCloude and experience smarter healthcare.
        </p>
      </div>

      {step > 1 && <AuthStepper steps={STEPS} currentStep={step} />}

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.form
            key="reg-step-1"
            {...stepVariants}
            transition={{ duration: 0.22 }}
            onSubmit={handleSubmit(onRegisterSubmit)}
            className="space-y-3"
            noValidate
          >
            {formError && <AuthAlert variant="error" title="Registration error" message={formError} />}

            {/* Row 1: Full Name & Mobile Number aligned cleanly side by side */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <AuthField
                id="reg-full-name"
                label="Full Name"
                placeholder="Aarav Sharma"
                icon={User}
                autoComplete="name"
                error={errors.full_name?.message}
                {...register('full_name')}
              />

              <AuthField
                id="reg-phone"
                label="Mobile Number"
                type="tel"
                placeholder="+91 98765 43210"
                icon={Phone}
                autoComplete="tel"
                error={errors.phone?.message}
                {...register('phone')}
              />
            </div>

            {/* Row 2: Full-width Email Address */}
            <AuthField
              id="reg-email"
              label="Email Address"
              type="email"
              placeholder="patient@example.com"
              icon={Mail}
              autoComplete="email"
              error={errors.email?.message}
              {...register('email')}
            />

            {/* Row 3: Password & Confirm Password aligned cleanly side by side */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <AuthField
                id="reg-password"
                label="Password"
                type="password"
                placeholder="Min 12 characters"
                icon={Lock}
                togglePassword
                autoComplete="new-password"
                error={errors.password?.message}
                {...register('password')}
              />

              <div className="space-y-1">
                <AuthField
                  id="reg-confirm-password"
                  label="Confirm Password"
                  type="password"
                  placeholder="Re-enter password"
                  icon={ShieldCheck}
                  togglePassword
                  autoComplete="new-password"
                  error={errors.confirm_password?.message}
                  {...register('confirm_password')}
                />

                {confirmPasswordValue && !errors.confirm_password && passwordsMatch && (
                  <p className="text-[11px] text-green-700 font-medium flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600 shrink-0" aria-hidden="true" />
                    <span>Passwords match</span>
                  </p>
                )}

                {passwordsMismatch && !errors.confirm_password && (
                  <p role="alert" className="text-[11px] text-red-600 font-medium flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Passwords do not match</span>
                  </p>
                )}
              </div>
            </div>

            {/* Row 4: Interactive Strong Password Assistant */}
            <PasswordStrengthAssistant
              password={passwordValue}
              personalInfo={personalInfo}
              onGeneratePassword={handleGeneratedPassword}
            />

            {/* Row 5: Terms & Conditions */}
            <div className="space-y-1 pt-0.5">
              <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-600">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-2 focus:ring-blue-600/30 shrink-0"
                  {...register('terms_accepted')}
                />
                <span>
                  I accept the{' '}
                  <span className="text-blue-600 font-semibold">Terms &amp; Conditions</span> and{' '}
                  <span className="text-blue-600 font-semibold">Healthcare Privacy Policy</span>.
                </span>
              </label>
              {errors.terms_accepted && (
                <p role="alert" className="text-xs text-red-600 font-medium">
                  {errors.terms_accepted.message}
                </p>
              )}
            </div>

            {/* Row 6: Interactive Submit CTA + Live Readiness Status */}
            <div className="space-y-1.5 pt-0.5">
              <AuthButton
                type="submit"
                loading={submitting}
                loadingText="Creating Account..."
                disabled={!canCreateAccount}
              >
                <span>Create Account</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </AuthButton>

              <p
                className={`text-[11px] text-center font-medium transition-colors ${
                  canCreateAccount ? 'text-green-700' : 'text-slate-400'
                }`}
              >
                {canCreateAccount
                  ? 'All checks passed — ready to create your account'
                  : 'Complete all fields, strong password rules, and accept terms to continue'}
              </p>
            </div>
          </motion.form>
        )}

        {step === 2 && (
          <motion.div key="reg-step-2" {...stepVariants} transition={{ duration: 0.22 }}>
            <OtpInputGrid
              contactLabel={registeredEmail}
              onVerify={handleVerifyOtp}
              onResend={handleResendOtp}
              loading={submitting}
              resending={resending}
              error={otpError}
              submitLabel="Verify Email & Activate"
            />
          </motion.div>
        )}

        {step === 3 && (
          <motion.div key="reg-step-3" {...stepVariants} transition={{ duration: 0.22 }}>
            <SuccessStatePanel
              title="Account Verified & Ready"
              description="Your MediCloude patient identity is verified. Sign in to book appointments, view diagnostic reports, and manage your healthcare records."
            >
              <div className="pt-2">
                <AuthButton type="button" onClick={() => navigate('/login')}>
                  <span>Continue to Sign In</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </AuthButton>
              </div>
            </SuccessStatePanel>
          </motion.div>
        )}
      </AnimatePresence>

      {step < 3 && (
        <div className="mt-4 pt-3.5 border-t border-slate-200 text-center text-xs text-slate-600">
          Already have an account?{' '}
          <Link to="/login" className="text-blue-600 font-semibold hover:text-blue-800 transition-colors">
            Sign In
          </Link>
        </div>
      )}
    </AuthCard>
  );
}
