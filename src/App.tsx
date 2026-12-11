import { useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { auth, googleProvider } from './firebase';
import { AboutPage } from './pages/AboutPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AssistantPage } from './pages/AssistantPage';
import { ContactPage } from './pages/ContactPage';
import { DashboardPage } from './pages/DashboardPage';
import { HomePage } from './pages/HomePage';
import { SignInPage } from './pages/SignInPage';
import { SignUpPage } from './pages/SignUpPage';
import { isAdminUser } from './lib/admin';
import { ensureUserProfile } from './services/travelService';
import type { PageRoute, SessionUser, TravelerSegment } from './types';

const VALID_ROUTES: PageRoute[] = [
  'home',
  'about',
  'contact',
  'assistant',
  'signin',
  'signup',
  'dashboard',
  'admin',
];

function getRouteFromHash(): PageRoute {
  const hashPath = window.location.hash
    .split('?')[0]
    .replace(/^#\/?/, '')
    .toLowerCase() as PageRoute;
  return VALID_ROUTES.includes(hashPath) ? hashPath : 'home';
}

function hasActivatedFlag(): boolean {
  return (
    window.location.search.includes('activated=1') ||
    window.location.hash.includes('activated=1')
  );
}

function isPasswordProviderOnly(user: User): boolean {
  return (
    user.providerData.length > 0 &&
    user.providerData.every((provider) => provider.providerId === 'password')
  );
}

async function sendActivationEmail(user: User): Promise<void> {
  const continueUrl = `${window.location.origin}/#signin?activated=1`;
  try {
    await sendEmailVerification(user, {
      url: continueUrl,
      handleCodeInApp: false,
    });
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    if (
      raw.includes('auth/unauthorized-continue-uri') ||
      raw.includes('auth/invalid-continue-uri')
    ) {
      await sendEmailVerification(user);
      return;
    }
    throw error;
  }
}

function mapFirebaseAuthError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in popup was closed before finishing.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (raw.includes('auth/user-not-found')) {
    return 'No account found with this email. Please create an account first.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password is too weak. Please use at least 8 characters.';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'This sign-in provider is not enabled yet in Firebase Authentication Console.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  return raw;
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageRoute>(() => getRouteFromHash());
  const [accountActivated, setAccountActivated] = useState<boolean>(() => hasActivatedFlag());
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const pendingSignupRef = useRef<{
    fullName?: string;
    travelerType?: TravelerSegment;
  } | null>(null);
  const isRegisteringRef = useRef(false);

  useEffect(() => {
    const handleHashChange = () => {
      setCurrentPage(getRouteFromHash());
      if (hasActivatedFlag()) {
        setAccountActivated(true);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser || isRegisteringRef.current) {
        if (!firebaseUser) {
          setCurrentUser(null);
        }
        setAuthReady(true);
        return;
      }

      if (isPasswordProviderOnly(firebaseUser) && !firebaseUser.emailVerified) {
        setCurrentUser(null);
        setAuthReady(true);
        return;
      }

      try {
        const pending = pendingSignupRef.current;
        pendingSignupRef.current = null;
        const profile = await ensureUserProfile(
          firebaseUser,
          pending?.travelerType,
          pending?.fullName
        );
        setCurrentUser(profile);
      } catch (error) {
        console.error('Failed to load or create user profile in Firestore:', error);
        setCurrentUser({
          uid: firebaseUser.uid,
          fullName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Traveler',
          email: firebaseUser.email || '',
          travelerType: 'everyone',
          emailVerified: firebaseUser.emailVerified,
        });
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleNavigate = (page: PageRoute) => {
    setCurrentPage(page);
    if (page !== 'signin') {
      setAccountActivated(false);
    }
    const targetHash = page === 'home' ? '#home' : `#${page}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoogleAuth = async (
    preferredSegment?: TravelerSegment
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      pendingSignupRef.current = preferredSegment ? { travelerType: preferredSegment } : null;
      const credential = await signInWithPopup(auth, googleProvider);
      const profile = await ensureUserProfile(credential.user, preferredSegment);
      setCurrentUser(profile);
      handleNavigate('dashboard');
      return { ok: true };
    } catch (error) {
      pendingSignupRef.current = null;
      return { ok: false, error: mapFirebaseAuthError(error) };
    }
  };

  const handleEmailSignIn = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string; needsActivation?: boolean }> => {
    try {
      pendingSignupRef.current = null;
      const credential = await signInWithEmailAndPassword(auth, email, password);
      await credential.user.reload();

      if (!credential.user.emailVerified) {
        await signOut(auth);
        setCurrentUser(null);
        return {
          ok: false,
          needsActivation: true,
          error:
            'Your account is not activated yet. Please open the activation link sent to your email first.',
        };
      }

      const profile = await ensureUserProfile(credential.user);
      setCurrentUser(profile);
      setAccountActivated(false);
      handleNavigate('dashboard');
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapFirebaseAuthError(error) };
    }
  };

  const handleResendActivation = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      isRegisteringRef.current = true;
      const credential = await signInWithEmailAndPassword(auth, email, password);
      await sendActivationEmail(credential.user);
      await signOut(auth);
      setCurrentUser(null);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapFirebaseAuthError(error) };
    } finally {
      isRegisteringRef.current = false;
    }
  };

  const handleEmailSignUp = async (payload: {
    fullName: string;
    email: string;
    travelerType: TravelerSegment;
    password: string;
  }): Promise<{ ok: boolean; error?: string; activationSent?: boolean }> => {
    isRegisteringRef.current = true;
    try {
      pendingSignupRef.current = {
        fullName: payload.fullName,
        travelerType: payload.travelerType,
      };
      const credential = await createUserWithEmailAndPassword(
        auth,
        payload.email,
        payload.password
      );
      await updateProfile(credential.user, { displayName: payload.fullName });
      await ensureUserProfile(credential.user, payload.travelerType, payload.fullName);
      await sendActivationEmail(credential.user);
      await signOut(auth);
      pendingSignupRef.current = null;
      setCurrentUser(null);
      return { ok: true, activationSent: true };
    } catch (error) {
      pendingSignupRef.current = null;
      return { ok: false, error: mapFirebaseAuthError(error) };
    } finally {
      isRegisteringRef.current = false;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setCurrentUser(null);
    if (currentPage === 'dashboard' || currentPage === 'admin') {
      handleNavigate('home');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        currentPage={currentPage}
        onNavigate={handleNavigate}
        currentUser={currentUser}
        onSignOut={() => void handleSignOut()}
      />

      <main className="flex-1">
        {currentPage === 'home' && (
          <HomePage onNavigate={handleNavigate} currentUser={currentUser} />
        )}
        {currentPage === 'about' && <AboutPage onNavigate={handleNavigate} />}
        {currentPage === 'contact' && (
          <ContactPage onNavigate={handleNavigate} currentUser={currentUser} />
        )}
        {currentPage === 'assistant' && (
          <AssistantPage
            currentUser={currentUser}
            authReady={authReady}
            onNavigate={handleNavigate}
          />
        )}
        {currentPage === 'dashboard' && (
          !authReady ? (
            <section className="py-16 text-center text-sm text-slate-600">
              Loading your dashboard...
            </section>
          ) : currentUser ? (
            <DashboardPage
              currentUser={currentUser}
              authReady={authReady}
              onProfileUpdated={setCurrentUser}
              onNavigate={handleNavigate}
              onSignOut={handleSignOut}
            />
          ) : (
            <SignInPage
              onNavigate={handleNavigate}
              onGoogleSignIn={() => handleGoogleAuth()}
              onEmailSignIn={handleEmailSignIn}
              onResendActivation={handleResendActivation}
              accountActivated={accountActivated}
              authReady={authReady}
              currentUser={currentUser}
            />
          )
        )}
        {currentPage === 'admin' && (
          !authReady ? (
            <section className="py-16 text-center text-sm text-slate-600">
              Checking administrator permissions...
            </section>
          ) : currentUser ? (
            isAdminUser(currentUser) ? (
              <AdminDashboardPage
                currentUser={currentUser}
                authReady={authReady}
                onNavigate={handleNavigate}
                onSignOut={handleSignOut}
              />
            ) : (
              <section className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Administrator Access Restricted
                </h1>
                <p className="text-sm text-slate-600">
                  Only the travel50X project administrator can access this dashboard.
                </p>
                <button
                  type="button"
                  onClick={() => handleNavigate('dashboard')}
                  className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                >
                  Return to My Dashboard
                </button>
              </section>
            )
          ) : (
            <SignInPage
              onNavigate={handleNavigate}
              onGoogleSignIn={() => handleGoogleAuth()}
              onEmailSignIn={handleEmailSignIn}
              onResendActivation={handleResendActivation}
              accountActivated={accountActivated}
              authReady={authReady}
              currentUser={currentUser}
            />
          )
        )}
        {currentPage === 'signin' && (
          currentUser ? (
            <DashboardPage
              currentUser={currentUser}
              authReady={authReady}
              onProfileUpdated={setCurrentUser}
              onNavigate={handleNavigate}
              onSignOut={handleSignOut}
            />
          ) : (
            <SignInPage
              onNavigate={handleNavigate}
              onGoogleSignIn={() => handleGoogleAuth()}
              onEmailSignIn={handleEmailSignIn}
              onResendActivation={handleResendActivation}
              accountActivated={accountActivated}
              authReady={authReady}
              currentUser={currentUser}
            />
          )
        )}
        {currentPage === 'signup' && (
          currentUser ? (
            <DashboardPage
              currentUser={currentUser}
              authReady={authReady}
              onProfileUpdated={setCurrentUser}
              onNavigate={handleNavigate}
              onSignOut={handleSignOut}
            />
          ) : (
            <SignUpPage
              onNavigate={handleNavigate}
              onEmailSignUp={handleEmailSignUp}
              authReady={authReady}
              currentUser={currentUser}
            />
          )
        )}
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
