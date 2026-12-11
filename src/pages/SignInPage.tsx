import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '../lib/validation';
import type { PageRoute, SessionUser } from '../types';

interface SignInPageProps {
  onNavigate: (page: PageRoute) => void;
  onGoogleSignIn: () => Promise<{ ok: boolean; error?: string }>;
  onEmailSignIn: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; needsActivation?: boolean }>;
  onResendActivation: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  accountActivated: boolean;
  authReady: boolean;
  currentUser: SessionUser | null;
}

export function SignInPage({
  onNavigate,
  onGoogleSignIn,
  onEmailSignIn,
  onResendActivation,
  accountActivated,
  authReady,
  currentUser,
}: SignInPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [needsActivation, setNeedsActivation] = useState(false);
  const [resendNotice, setResendNotice] = useState('');
  const [isEmailSubmitting, setIsEmailSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isEmailSubmitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !BLUEPRINT_LIMITS.email.pattern.test(trimmedEmail)) {
      setAuthError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setAuthError('Please enter your password.');
      return;
    }

    setAuthError('');
    setResendNotice('');
    setNeedsActivation(false);
    setIsEmailSubmitting(true);
    try {
      const result = await onEmailSignIn(trimmedEmail, password);
      if (!result.ok) {
        setAuthError(result.error || 'Unable to sign in.');
        setNeedsActivation(Boolean(result.needsActivation));
      }
    } finally {
      setIsEmailSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (isResending) return;
    setIsResending(true);
    setResendNotice('');
    try {
      const result = await onResendActivation(email.trim(), password);
      if (result.ok) {
        setAuthError('');
        setNeedsActivation(false);
        setResendNotice(
          `A fresh activation link has been sent to ${email.trim()}. Open it in your inbox, then sign in.`
        );
      } else {
        setAuthError(result.error || 'Unable to resend activation email.');
      }
    } finally {
      setIsResending(false);
    }
  };

  const handleGoogleClick = async () => {
    setAuthError('');
    setNeedsActivation(false);
    setResendNotice('');
    setIsGoogleSubmitting(true);
    try {
      const result = await onGoogleSignIn();
      if (!result.ok) {
        setAuthError(result.error || 'Unable to sign in with Google.');
      }
    } finally {
      setIsGoogleSubmitting(false);
    }
  };

  if (!authReady) {
    return (
      <section className="bg-slate-50 py-16 md:py-24">
        <div className="max-w-md mx-auto px-4 sm:px-6">
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            Checking session status...
          </div>
        </div>
      </section>
    );
  }

  if (currentUser) {
    return (
      <section className="bg-slate-50 py-16 md:py-24">
        <div className="max-w-md mx-auto px-4 sm:px-6">
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Welcome back, {currentUser.fullName}
            </h1>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              Open Dashboard
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-slate-50 py-14 md:py-24">
      <div className="max-w-md mx-auto px-4 sm:px-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-blue-700">travel50X Account</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Sign In
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Enter your email and password or continue with Google to open your travel dashboard.
            </p>
          </div>

          {accountActivated && !authError && !resendNotice && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Your account is activated. Enter your email and password below to sign in.</span>
            </div>
          )}

          {resendNotice && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{resendNotice}</span>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="space-y-2 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{authError}</span>
              </div>
              {needsActivation && (
                <button
                  type="button"
                  disabled={isResending}
                  onClick={() => void handleResend()}
                  className="text-xs font-semibold text-red-900 underline underline-offset-4 hover:text-red-700 cursor-pointer disabled:opacity-60"
                >
                  {isResending ? 'Resending activation link...' : 'Resend activation email'}
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleEmailSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="signin-email" className="block text-sm font-medium text-slate-800 mb-1.5">
                Email Address
              </label>
              <input
                id="signin-email"
                type="email"
                autoComplete="email"
                value={email}
                maxLength={BLUEPRINT_LIMITS.email.max}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
              />
            </div>

            <div>
              <label htmlFor="signin-password" className="block text-sm font-medium text-slate-800 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="signin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full min-h-[44px] pl-3.5 pr-11 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isEmailSubmitting || isGoogleSubmitting}
              className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              {isEmailSubmitting ? 'Signing In...' : 'Sign In with Email'}
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="w-full border-t border-slate-200" />
            <span className="bg-white px-3 text-xs text-slate-500">or</span>
          </div>

          <button
            type="button"
            disabled={isEmailSubmitting || isGoogleSubmitting}
            onClick={handleGoogleClick}
            className="w-full min-h-[44px] px-4 py-2.5 inline-flex items-center justify-center gap-3 text-sm font-semibold text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 disabled:opacity-60 rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{isGoogleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}</span>
          </button>

          <div className="pt-4 border-t border-slate-200 text-sm text-slate-600 text-center">
            New to travel50X?{' '}
            <button
              type="button"
              onClick={() => onNavigate('signup')}
              className="font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-4 cursor-pointer"
            >
              Create an account
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
