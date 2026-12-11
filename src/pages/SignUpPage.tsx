import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Mail } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '../lib/validation';
import type { PageRoute, SessionUser, TravelerSegment } from '../types';

interface SignUpPageProps {
  onNavigate: (page: PageRoute) => void;
  onEmailSignUp: (payload: {
    fullName: string;
    email: string;
    travelerType: TravelerSegment;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; activationSent?: boolean }>;
  authReady: boolean;
  currentUser: SessionUser | null;
}

export function SignUpPage({
  onNavigate,
  onEmailSignUp,
  authReady,
  currentUser,
}: SignUpPageProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [travelerType, setTravelerType] = useState<TravelerSegment>('students');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isEmailSubmitting, setIsEmailSubmitting] = useState(false);
  const [activationEmailSentTo, setActivationEmailSentTo] = useState<string | null>(null);

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isEmailSubmitting) return;

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || trimmedName.length > BLUEPRINT_LIMITS.fullName.max) {
      setErrorMessage(`Please enter your full name (1–${BLUEPRINT_LIMITS.fullName.max} characters).`);
      return;
    }
    if (
      !trimmedEmail ||
      trimmedEmail.length > BLUEPRINT_LIMITS.email.max ||
      !BLUEPRINT_LIMITS.email.pattern.test(trimmedEmail)
    ) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setErrorMessage('');
    setIsEmailSubmitting(true);
    try {
      const result = await onEmailSignUp({
        fullName: trimmedName,
        email: trimmedEmail,
        travelerType,
        password,
      });
      if (!result.ok) {
        setErrorMessage(result.error || 'Could not create account.');
        return;
      }
      if (result.activationSent) {
        setActivationEmailSentTo(trimmedEmail);
      }
    } finally {
      setIsEmailSubmitting(false);
    }
  };

  return (
    <section className="bg-slate-50 py-14 md:py-20">
      <div className="max-w-md mx-auto px-4 sm:px-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          {!authReady ? (
            <p className="text-sm text-slate-600 text-center py-6">Checking session status...</p>
          ) : activationEmailSentTo ? (
            <div role="status" className="space-y-5 text-center py-4">
              <Mail className="w-12 h-12 text-blue-700 mx-auto" aria-hidden="true" />
              <div className="space-y-2">
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Check Your Email to Activate
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  We sent an activation link to{' '}
                  <span className="font-semibold text-slate-900">{activationEmailSentTo}</span>.
                  Click the link in your email to activate your account, then enter your credentials on the Sign In page.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('signin')}
                  className="flex-1 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Go to Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="flex-1 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Back to Home
                </button>
              </div>
            </div>
          ) : currentUser ? (
            <div className="space-y-5 text-center py-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" aria-hidden="true" />
              <div className="space-y-2">
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Account Ready
                </h1>
                <p className="text-sm text-slate-600">
                  Welcome to travel50X, {currentUser.fullName}. Your profile is saved in Firestore and ready for digital trip planning.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="flex-1 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Open Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="flex-1 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Go to Home
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <p className="text-xs font-medium text-blue-700">Get Started with travel50X</p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Create Account
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Register with your email and password. We&apos;ll send an activation link to your email before you sign in.
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
                >
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleEmailSubmit} noValidate className="space-y-4">
                <div>
                  <label htmlFor="signup-name" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    maxLength={BLUEPRINT_LIMITS.fullName.max}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                  />
                </div>

                <div>
                  <label htmlFor="signup-email" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="signup-email"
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
                  <label htmlFor="signup-role" className="block text-sm font-medium text-slate-800 mb-1.5">
                    I travel mostly as a
                  </label>
                  <select
                    id="signup-role"
                    value={travelerType}
                    onChange={(e) => setTravelerType(e.target.value as TravelerSegment)}
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                  >
                    <option value="students">Student</option>
                    <option value="employees">Employee</option>
                    <option value="everyone">Everyday Traveler</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="signup-password" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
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

                <div>
                  <label htmlFor="signup-confirm" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    id="signup-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isEmailSubmitting}
                  className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                >
                  {isEmailSubmitting ? 'Sending Activation Link...' : 'Create Account'}
                </button>
              </form>

              <div className="pt-4 border-t border-slate-200 text-sm text-slate-600 text-center">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('signin')}
                  className="font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-4 cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
