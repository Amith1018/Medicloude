import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Stethoscope,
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
import { useReducedMotionPref } from '@/components/auth/motionUtils';

const acceptSchema = z
  .object({
    password: z.string().min(12, 'Password must be at least 12 characters'),
    confirm_password: z.string().min(1, 'Please confirm your password'),
    phone: z.string().optional(),
    license_number: z.string().optional(),
    qualification: z.string().optional(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

const STEPS = ['Validate Invite', 'Set Password', 'Activated'];

export default function AcceptInvitationPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const reducedMotion = useReducedMotionPref();

  const initialToken = params.get('token') || '';
  const [token, setToken] = useState(initialToken);
  const [invitationInfo, setInvitationInfo] = useState(null);
  const [step, setStep] = useState(1); // 1: Validate | 2: Setup Password | 3: Success
  const [validating, setValidating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(acceptSchema),
    mode: 'onChange',
    defaultValues: {
      password: '',
      confirm_password: '',
      phone: '',
      license_number: '',
      qualification: '',
    },
  });

  const passwordValue = watch('password');
  const confirmPasswordValue = watch('confirm_password');
  const phoneValue = watch('phone');

  const personalInfo = useMemo(
    () => ({
      fullName: invitationInfo?.full_name || '',
      email: invitationInfo?.email || '',
      phone: phoneValue || '',
    }),
    [invitationInfo, phoneValue]
  );

  const passwordEval = useMemo(
    () => evaluatePassword(passwordValue, personalInfo),
    [passwordValue, personalInfo]
  );

  const passwordsMatch =
    Boolean(passwordValue) && Boolean(confirmPasswordValue) && passwordValue === confirmPasswordValue;
  const passwordsMismatch =
    Boolean(confirmPasswordValue) && passwordValue !== confirmPasswordValue;

  const canActivate = passwordEval.isValid && passwordsMatch;

  const handleGeneratedPassword = (generated) => {
    setValue('password', generated, { shouldValidate: true, shouldDirty: true });
    setValue('confirm_password', generated, { shouldValidate: true, shouldDirty: true });
  };

  const validateToken = async (rawToken) => {
    const clean = (rawToken || '').trim();
    if (!clean) {
      setError('Please enter your single-use staff invitation token.');
      return;
    }
    setValidating(true);
    setError('');
    try {
      const res = await authApi.validateInvitation(clean);
      setInvitationInfo(res.data);
      setStep(2);
    } catch (err) {
      setInvitationInfo(null);
      setError(extractErrorMessage(err));
    } finally {
      setValidating(false);
    }
  };

  useEffect(() => {
    if (initialToken) {
      validateToken(initialToken);
    }
  }, [initialToken]);

  const onValidateSubmit = async (e) => {
    e.preventDefault();
    await validateToken(token);
  };

  const onAcceptSubmit = async (values) => {
    setSubmitting(true);
    setError('');
    try {
      await authApi.acceptInvitation({
        token: token.trim(),
        password: values.password,
        phone: values.phone || undefined,
        license_number: values.license_number || undefined,
        qualification: values.qualification || undefined,
      });
      setStep(3);
      toast({
        title: 'Staff account activated',
        description: 'Your hospital workspace membership is ready.',
        variant: 'success',
      });
    } catch (err) {
      const msg = extractErrorMessage(err);
      setError(msg);
      toast({ title: 'Activation failed', description: msg, variant: 'error' });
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
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-700">
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            Staff Invitation Acceptance
          </span>
          <Link
            to="/register"
            className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 transition-colors"
          >
            Patient Sign Up →
          </Link>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Join Your Hospital Team
        </h1>
        <p className="text-sm text-slate-600">
          Validate your single-use invitation link to receive your verified hospital role.
        </p>
      </div>

      <AuthStepper steps={STEPS} currentStep={step} />

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.form
            key="inv-step-1"
            {...stepVariants}
            transition={{ duration: 0.22 }}
            onSubmit={onValidateSubmit}
            className="space-y-4"
            noValidate
          >
            {error && <AuthAlert variant="error" title="Invalid or expired invitation" message={error} />}

            <AuthField
              id="inv-token"
              label="Invitation Token"
              icon={KeyRound}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste single-use invitation token"
              hint="Issued by an authorized Hospital Admin or Platform Super Admin. Roles are assigned automatically."
              required
            />

            <AuthButton type="submit" loading={validating} loadingText="Validating invitation...">
              <span>Verify Invitation Token</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </AuthButton>
          </motion.form>
        )}

        {step === 2 && invitationInfo && (
          <motion.form
            key="inv-step-2"
            {...stepVariants}
            transition={{ duration: 0.22 }}
            onSubmit={handleSubmit(onAcceptSubmit)}
            className="space-y-3.5"
            noValidate
          >
            {error && <AuthAlert variant="error" title="Activation failed" message={error} />}

            {/* Verified Read-Only Invitation Summary */}
            <div className="rounded-2xl border border-blue-200 bg-blue-50/75 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900">{invitationInfo.full_name}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold tracking-wide">
                  {invitationInfo.role.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-700">
                <Mail className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                <span>{invitationInfo.email}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  {invitationInfo.hospital_name} ({invitationInfo.hospital_code})
                </span>
                {invitationInfo.expires_at && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    Single-use
                  </span>
                )}
              </div>
            </div>

            <AuthField
              id="inv-password"
              label="Create Password"
              type="password"
              icon={Lock}
              togglePassword
              autoComplete="new-password"
              placeholder="Minimum 12 characters"
              error={errors.password?.message}
              {...register('password')}
            />

            <PasswordStrengthAssistant
              password={passwordValue}
              personalInfo={personalInfo}
              onGeneratePassword={handleGeneratedPassword}
            />

            <div className="space-y-1.5">
              <AuthField
                id="inv-confirm-password"
                label="Confirm Password"
                type="password"
                icon={ShieldCheck}
                togglePassword
                autoComplete="new-password"
                placeholder="Re-enter password"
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

            <AuthField
              id="inv-phone"
              label="Mobile Number (Optional)"
              type="tel"
              icon={Phone}
              placeholder="+91 98765 43210"
              error={errors.phone?.message}
              {...register('phone')}
            />

            {invitationInfo.role === 'DOCTOR' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <AuthField
                  id="inv-license"
                  label="Medical License"
                  icon={Stethoscope}
                  placeholder="MMC-2026-..."
                  {...register('license_number')}
                />
                <AuthField
                  id="inv-qual"
                  label="Qualification"
                  placeholder="MBBS, MD"
                  {...register('qualification')}
                />
              </div>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setError('');
                }}
                className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-colors inline-flex items-center gap-1.5 shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Change Token
              </button>
              <AuthButton
                type="submit"
                loading={submitting}
                loadingText="Activating workspace..."
                disabled={!canActivate}
              >
                <span>Activate Staff Account</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </AuthButton>
            </div>
          </motion.form>
        )}

        {step === 3 && (
          <motion.div key="inv-step-3" {...stepVariants} transition={{ duration: 0.22 }}>
            <SuccessStatePanel
              title="Staff Workspace Activated"
              description={`Your ${invitationInfo?.role?.replace(/_/g, ' ') || 'staff'} account at ${
                invitationInfo?.hospital_name || 'your hospital'
              } is now active.`}
            >
              <div className="pt-2">
                <AuthButton type="button" onClick={() => navigate('/login')}>
                  <span>Sign In to Workspace</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </AuthButton>
              </div>
            </SuccessStatePanel>
          </motion.div>
        )}
      </AnimatePresence>

      {step < 3 && (
        <div className="mt-6 pt-5 border-t border-slate-200 text-center text-xs text-slate-600">
          Already activated?{' '}
          <Link to="/login" className="text-blue-600 font-semibold hover:text-blue-800 transition-colors">
            Return to Sign In
          </Link>
        </div>
      )}
    </AuthCard>
  );
}
