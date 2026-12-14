import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { ArrowRight, Building2, Lock, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { ROLE_HOME_ROUTES, useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { extractErrorMessage } from '@/services/api';
import {
  AuthAlert,
  AuthButton,
  AuthCard,
  AuthField,
} from '@/components/auth/AuthFormPrimitives';
import { useReducedMotionPref } from '@/components/auth/motionUtils';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  remember_me: z.boolean().optional(),
});

export default function LoginPage() {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const reducedMotion = useReducedMotionPref();

  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      remember_me: true,
    },
  });

  const onSubmit = async (values) => {
    setSubmitting(true);
    setAuthError('');
    setAuthSuccess('');
    try {
      const data = await login({
        email: values.email,
        password: values.password,
        remember_me: Boolean(values.remember_me),
      });
      const roleHome = ROLE_HOME_ROUTES[data.active_role] || '/';
      const requestedFrom = location.state?.from?.pathname;
      const targetRoute =
        requestedFrom && requestedFrom.startsWith(roleHome) ? requestedFrom : roleHome;

      setAuthSuccess(`Authenticated as ${data.active_role.replace(/_/g, ' ')}. Redirecting...`);
      toast({
        title: `Welcome back, ${data.user.full_name}`,
        description: `Signed in as ${data.active_role.replace(/_/g, ' ')}`,
        variant: 'success',
      });
      navigate(targetRoute, { replace: true });
    } catch (err) {
      const msg = extractErrorMessage(err);
      setAuthError(msg);
      toast({
        title: 'Authentication failed',
        description: msg,
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const itemMotion = (delay = 0) =>
    reducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.28, delay },
        };

  return (
    <AuthCard className="max-w-[420px] mx-auto">
      <motion.div {...itemMotion(0.02)} className="space-y-2 mb-6">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-700">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Role-Based Healthcare Sign In
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Welcome Back!
        </h1>
        <p className="text-sm text-slate-600">
          Access your MediCloude healthcare workspace.
        </p>
      </motion.div>

      <div className="space-y-4">
        {authError && <AuthAlert variant="error" title="Unable to sign in" message={authError} />}
        {authSuccess && <AuthAlert variant="success" title="Access granted" message={authSuccess} />}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <motion.div {...itemMotion(0.06)}>
            <AuthField
              id="login-email"
              label="Email Address"
              type="email"
              autoComplete="email"
              placeholder="name@hospital.org"
              icon={Mail}
              error={errors.email?.message}
              {...register('email')}
            />
          </motion.div>

          <motion.div {...itemMotion(0.1)}>
            <AuthField
              id="login-password"
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              icon={Lock}
              togglePassword
              error={errors.password?.message}
              rightSlot={
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  Forgot password?
                </Link>
              }
              {...register('password')}
            />
          </motion.div>

          <motion.div {...itemMotion(0.14)} className="flex items-center justify-between pt-0.5">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none text-xs text-slate-600">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-2 focus:ring-blue-600/30"
                {...register('remember_me')}
              />
              <span>Remember me</span>
            </label>
          </motion.div>

          <motion.div {...itemMotion(0.18)} className="pt-1">
            <AuthButton type="submit" loading={submitting} loadingText="Signing in...">
              <span>Sign In</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </AuthButton>
          </motion.div>
        </form>
      </div>

      <motion.div
        {...itemMotion(0.22)}
        className="mt-6 pt-5 border-t border-slate-200 space-y-2.5 text-xs text-center text-slate-600"
      >
        <p>
          New to MediCloude?{' '}
          <Link
            to="/register"
            className="text-blue-600 font-semibold hover:text-blue-800 transition-colors inline-flex items-center gap-1"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Create an Account
          </Link>
        </p>
        <p>
          Hospital staff member?{' '}
          <Link
            to="/accept-invitation"
            className="text-slate-700 font-semibold hover:text-blue-700 transition-colors inline-flex items-center gap-1"
          >
            <Building2 className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            Accept staff invitation
          </Link>
        </p>
      </motion.div>
    </AuthCard>
  );
}
