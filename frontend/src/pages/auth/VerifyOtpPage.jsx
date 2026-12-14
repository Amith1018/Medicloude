import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Mail, ShieldCheck } from 'lucide-react';
import { authApi } from '@/services/endpoints';
import { extractErrorMessage } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import {
  AuthButton,
  AuthCard,
  AuthField,
  SuccessStatePanel,
} from '@/components/auth/AuthFormPrimitives';
import OtpInputGrid from '@/components/auth/OtpInputGrid';

export default function VerifyOtpPage() {
  const location = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const initialEmail = location.state?.email || params.get('email') || '';
  const purpose = location.state?.purpose || params.get('purpose') || 'EMAIL_VERIFY';

  const [targetEmail, setTargetEmail] = useState(initialEmail);
  const [contactConfirmed, setContactConfirmed] = useState(Boolean(initialEmail));
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [verified, setVerified] = useState(false);

  const handleConfirmTarget = async (e) => {
    e.preventDefault();
    if (!targetEmail.trim()) return;
    setLoading(true);
    setError('');
    try {
      await authApi.resendOtp({ email: targetEmail.trim(), channel: 'EMAIL', purpose });
      setContactConfirmed(true);
      toast({
        title: 'Verification code sent',
        description: "We've sent a verification code to your registered contact.",
        variant: 'success',
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (otpCode) => {
    setLoading(true);
    setError('');
    try {
      const res = await authApi.verifyOtp({
        target: targetEmail.trim().toLowerCase(),
        otp_code: otpCode,
        purpose,
      });
      setVerified(true);
      toast({ title: 'Verification successful', variant: 'success' });

      if (purpose === 'PASSWORD_RESET' && res.data?.reset_token) {
        setTimeout(() => {
          navigate('/reset-password', {
            state: { email: targetEmail.trim().toLowerCase(), resetToken: res.data.reset_token },
          });
        }, 700);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError('');
    try {
      await authApi.resendOtp({
        email: targetEmail.trim().toLowerCase(),
        channel: 'EMAIL',
        purpose,
      });
      toast({
        title: 'New verification code sent',
        description: 'Check your inbox for the latest 6-digit code.',
        variant: 'success',
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthCard>
      <div className="space-y-2 mb-6">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-700">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Email &amp; OTP Verification
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Verify Your Identity
        </h1>
        <p className="text-sm text-slate-600">
          Enter the 6-digit security code dispatched to your registered email address.
        </p>
      </div>

      {verified ? (
        <SuccessStatePanel
          title="Verification Confirmed"
          description={
            purpose === 'PASSWORD_RESET'
              ? 'Identity confirmed. Redirecting to password reset...'
              : 'Your email has been verified successfully. You may now sign in.'
          }
        >
          <div className="pt-2">
            <AuthButton type="button" onClick={() => navigate('/login')}>
              <span>Proceed to Sign In</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </AuthButton>
          </div>
        </SuccessStatePanel>
      ) : !contactConfirmed ? (
        <form onSubmit={handleConfirmTarget} className="space-y-4">
          <AuthField
            id="otp-email"
            label="Registered Email Address"
            type="email"
            icon={Mail}
            value={targetEmail}
            onChange={(e) => setTargetEmail(e.target.value)}
            placeholder="name@example.com"
            error={error}
            required
          />
          <AuthButton type="submit" loading={loading} loadingText="Sending code...">
            <span>Send Verification Code</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </AuthButton>
        </form>
      ) : (
        <OtpInputGrid
          contactLabel={targetEmail}
          onVerify={handleVerify}
          onResend={handleResend}
          loading={loading}
          resending={resending}
          error={error}
          submitLabel="Verify Code"
        />
      )}

      {!verified && (
        <div className="mt-6 pt-5 border-t border-slate-200 text-center text-xs text-slate-600">
          <Link to="/login" className="text-blue-600 font-semibold hover:text-blue-800 transition-colors">
            Back to Sign In
          </Link>
        </div>
      )}
    </AuthCard>
  );
}
