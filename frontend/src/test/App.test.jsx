import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import { AuthProvider } from '@/context/AuthContext';
import { AppRoutes } from '@/App';
import { ROLE_NAV_ITEMS } from '@/routes/roleConfig';
import { authApi } from '@/services/endpoints';

function renderWithProviders(initialRoute = '/login') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={[initialRoute]}>
              <AppRoutes />
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('MediCloude Royal Blue & White Auth, Password Assistant & RBAC', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(authApi, 'csrf').mockResolvedValue({ success: true });
  });

  it('renders royal-blue & white login card with branding and validates invalid inputs', async () => {
    const user = userEvent.setup();
    renderWithProviders('/login');

    expect(screen.getByRole('heading', { level: 1, name: /welcome back!/i })).toBeInTheDocument();
    expect(screen.getByText(/access your medicloude healthcare workspace\./i)).toBeInTheDocument();
    expect(screen.getAllByText(/smarter healthcare\. connected care\./i).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();
      expect(screen.getByText(/password must be at least 6 characters/i)).toBeInTheDocument();
    });
  });

  it('shows invalid login error feedback on backend 401', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockRejectedValue({
      response: { data: { message: 'Invalid email or password' } },
    });

    renderWithProviders('/login');
    await user.type(screen.getByLabelText(/email address/i), 'wrong@hospital.org');
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/invalid email or password/i).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('redirects unauthenticated users away from protected dashboards', async () => {
    renderWithProviders('/doctor');
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /welcome back!/i })).toBeInTheDocument();
    });
  });

  it('defines navigation items for all eight roles', () => {
    const roles = [
      'SUPER_ADMIN',
      'HOSPITAL_ADMIN',
      'DOCTOR',
      'RECEPTIONIST',
      'LAB_TECHNICIAN',
      'PHARMACIST',
      'ACCOUNTANT',
      'PATIENT',
    ];
    roles.forEach((role) => {
      expect(ROLE_NAV_ITEMS[role]).toBeDefined();
      expect(ROLE_NAV_ITEMS[role].length).toBeGreaterThanOrEqual(3);
    });
  });

  it('authenticates user and routes to role-appropriate dashboard', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockResolvedValue({
      success: true,
      data: {
        access_token: 'fake-jwt-access',
        refresh_token: 'fake-jwt-refresh',
        active_role: 'PHARMACIST',
        active_hospital_id: 1,
        user: {
          id: 5,
          full_name: 'Ananya Iyer',
          email: 'pharmacy@mumbaicentral.dev',
          memberships: [{ id: 1, hospital_id: 1, hospital_name: 'Mumbai Central', role: 'PHARMACIST' }],
        },
      },
    });

    renderWithProviders('/login');
    await user.type(screen.getByLabelText(/email address/i), 'pharmacy@mumbaicentral.dev');
    await user.type(screen.getByLabelText(/^password$/i), 'SecurePass@2026');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText(/pharmacy & inventory desk/i)).toBeInTheDocument();
    });
  });

  it('evaluates password strength tiers, rejects common/personal passwords, and generates Web Crypto passwords', async () => {
    const user = userEvent.setup();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    renderWithProviders('/register');

    const submitBtn = screen.getByRole('button', { name: /create account/i });
    expect(submitBtn).toBeDisabled();

    await user.type(screen.getByLabelText(/full name/i), 'Riya Patel');
    await user.type(screen.getByLabelText(/email address/i), 'riya.patel@test.dev');
    await user.type(screen.getByLabelText(/mobile number/i), '+919876543210');

    const passwordInput = screen.getByLabelText(/^password$/i);
    const confirmInput = screen.getByLabelText(/confirm password/i);

    // Demo example password rejected as common/example
    await user.type(passwordInput, 'MediCloud@2026!Secure');
    expect(screen.getByTestId('password-strength-label')).toHaveTextContent(/very weak/i);
    expect(screen.getByText(/common or compromised/i)).toBeInTheDocument();

    // Personal info rejected
    await user.clear(passwordInput);
    await user.type(passwordInput, 'RiyaPatel@2026!Sec');
    await waitFor(() => {
      expect(
        screen.getByText(/avoid using your name, email address, or mobile number inside your password\./i)
      ).toBeInTheDocument();
    });

    // Strong 16-char password via Web Crypto generator
    await user.click(screen.getByRole('button', { name: /generate strong password/i }));
    await waitFor(() => {
      expect(passwordInput.value.length).toBeGreaterThanOrEqual(16);
      expect(confirmInput.value).toBe(passwordInput.value);
      expect(screen.getByTestId('password-strength-label')).toHaveTextContent(/very strong|strong/i);
    });

    // Copy generated password
    await user.click(screen.getByRole('button', { name: /copy generated password/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(passwordInput.value);
      expect(screen.getByText(/copied/i)).toBeInTheDocument();
    });

    // Mismatch blocks submission
    await user.type(confirmInput, 'X');
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(submitBtn).toBeDisabled();
  });

  it('completes patient registration and 6-digit OTP verification', async () => {
    const user = userEvent.setup();
    const regSpy = vi.spyOn(authApi, 'registerPatient').mockResolvedValue({
      success: true,
      data: { user: { id: 10, email: 'new.patient@test.dev' } },
    });
    const verifySpy = vi.spyOn(authApi, 'verifyOtp').mockResolvedValue({
      success: true,
      data: { verified: true },
    });

    renderWithProviders('/register');
    expect(screen.getByRole('heading', { level: 1, name: /hello, friend!/i })).toBeInTheDocument();
    expect(screen.getByText(/join medicloude and experience smarter healthcare\./i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/full name/i), 'Riya Patel');
    await user.type(screen.getByLabelText(/email address/i), 'new.patient@test.dev');
    await user.type(screen.getByLabelText(/mobile number/i), '+919876543210');
    await user.type(screen.getByLabelText(/^password$/i), 'V3ry$tr0ng#Health99');
    await user.type(screen.getByLabelText(/confirm password/i), 'V3ry$tr0ng#Health99');
    await user.click(screen.getByRole('checkbox'));

    const createBtn = screen.getByRole('button', { name: /create account/i });
    await waitFor(() => expect(createBtn).toBeEnabled());
    await user.click(createBtn);

    await waitFor(() => {
      expect(regSpy).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText(/we've sent a verification code to your registered contact\./i)
      ).toBeInTheDocument();
    });

    const firstDigit = screen.getByLabelText(/digit 1 of 6/i);
    await user.click(firstDigit);
    await user.keyboard('123456');

    await user.click(screen.getByRole('button', { name: /verify email & activate/i }));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith({
        target: 'new.patient@test.dev',
        otp_code: '123456',
        purpose: 'EMAIL_VERIFY',
      });
      expect(screen.getByText(/account verified & ready/i)).toBeInTheDocument();
    });
  });

  it('validates staff invitation token and completes staff activation', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'validateInvitation').mockResolvedValue({
      success: true,
      data: {
        valid: true,
        email: 'dr.kapoor@hospital.org',
        full_name: 'Dr. Kabir Kapoor',
        role: 'DOCTOR',
        hospital_name: 'Apollo Mumbai',
        hospital_code: 'APOL-MUM',
        expires_at: '2026-12-30T12:00:00Z',
      },
    });
    const acceptSpy = vi.spyOn(authApi, 'acceptInvitation').mockResolvedValue({
      success: true,
      data: { role: 'DOCTOR', hospital_id: 1 },
    });

    renderWithProviders('/accept-invitation?token=VALID-INVITE-TOKEN-123');

    await waitFor(() => {
      expect(screen.getByText('Dr. Kabir Kapoor')).toBeInTheDocument();
      expect(screen.getByText('dr.kapoor@hospital.org')).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/create password/i), 'Doctor$tr0ng#2026!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Doctor$tr0ng#2026!');
    await user.type(screen.getByLabelText(/medical license/i), 'MMC-2026-991');
    await user.click(screen.getByRole('button', { name: /activate staff account/i }));

    await waitFor(() => {
      expect(acceptSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          token: 'VALID-INVITE-TOKEN-123',
          license_number: 'MMC-2026-991',
        })
      );
      expect(screen.getByText(/staff workspace activated/i)).toBeInTheDocument();
    });
  });

  it('completes forgot password -> OTP verification -> password reset workflow', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'forgotPassword').mockResolvedValue({ success: true, data: {} });
    vi.spyOn(authApi, 'verifyOtp').mockResolvedValue({
      success: true,
      data: { verified: true, reset_token: 'secure-reset-token-abc' },
    });
    const resetSpy = vi.spyOn(authApi, 'resetPassword').mockResolvedValue({ success: true });

    renderWithProviders('/forgot-password');
    expect(screen.getByRole('heading', { name: /forgot password\?/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/registered email address/i), 'user@hospital.org');
    await user.click(screen.getByRole('button', { name: /request verification code/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/digit 1 of 6/i)).toBeInTheDocument();
    });

    await user.click(screen.getByLabelText(/digit 1 of 6/i));
    await user.keyboard('654321');
    await user.click(screen.getByRole('button', { name: /verify reset code/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/^new password$/i)).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/^new password$/i), 'Rec0vered$tr0ng#99');
    await user.type(screen.getByLabelText(/confirm new password/i), 'Rec0vered$tr0ng#99');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    await waitFor(() => {
      expect(resetSpy).toHaveBeenCalledWith({
        email: 'user@hospital.org',
        reset_token: 'secure-reset-token-abc',
        new_password: 'Rec0vered$tr0ng#99',
      });
      expect(screen.getByText(/password reset successful/i)).toBeInTheDocument();
    });
  });

  it('respects prefers-reduced-motion mode without errors', () => {
    const spy = vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    renderWithProviders('/login');
    expect(screen.getByRole('heading', { level: 1, name: /welcome back!/i })).toBeInTheDocument();
    spy.mockRestore();
  });

  it('renders public landing page at / with live hospital network and auth CTAs without dashboard previews', async () => {
    vi.spyOn(authApi, 'publicHospitals').mockResolvedValue({
      success: true,
      data: [{ id: 1, name: 'Mumbai Central Hospital', code: 'MCH-01', city: 'Mumbai', state: 'Maharashtra' }],
    });

    renderWithProviders('/');

    expect(
      screen.getByRole('heading', { level: 1, name: /transform healthcare management with one intelligent platform\./i })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /^sign in$/i })[0]).toHaveAttribute('href', '/login');
    expect(screen.getAllByRole('link', { name: /^get started$/i })[0]).toHaveAttribute('href', '/register');
    expect(screen.getByText(/everything your hospital needs\. one platform\./i)).toBeInTheDocument();
    expect(screen.getByText(/designed for every healthcare professional/i)).toBeInTheDocument();
    expect(screen.getByText(/security at the core of connected healthcare/i)).toBeInTheDocument();
    expect(screen.queryByText(/interactive role dashboard previews/i)).not.toBeInTheDocument();

    // Verify live backend hospitals display
    await waitFor(() => {
      expect(screen.getByText('Mumbai Central Hospital')).toBeInTheDocument();
    });
  });
});
