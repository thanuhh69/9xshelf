import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, KeyRound, UserPlus } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { GoogleGLogo } from '@/components/brand/GoogleGLogo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const signupSchema = z
  .object({
    fullName: z.string().min(2, 'Enter your full name'),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(8, 'Use at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type LoginValues = z.infer<typeof loginSchema>;
type SignupValues = z.infer<typeof signupSchema>;

/**
 * Customer-only Sign In & Sign Up (/login and /signup).
 * Centered cleanly on desktop and mobile; zero mention of admin or dev bypasses.
 */
export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next') || '/dashboard';
  const navigate = useNavigate();
  const { user, signInWithEmail, signUpWithEmail, signInWithGoogle, resetPassword } = useAuth();
  const { toast } = useToast();

  const [busy, setBusy] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');

  useEffect(() => {
    document.title =
      mode === 'login'
        ? 'Sign In — 9X Shelf by Quantum9X'
        : 'Create Account — 9X Shelf by Quantum9X';
  }, [mode]);

  useEffect(() => {
    if (user) {
      navigate(nextPath, { replace: true });
    }
  }, [user, navigate, nextPath]);

  const loginForm = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });
  const signupForm = useForm<SignupValues>({ resolver: zodResolver(signupSchema) });

  const handleLogin = async (values: LoginValues) => {
    setBusy(true);
    try {
      await signInWithEmail(values.email, values.password);
      toast({ title: 'Signed in to 9X Shelf', variant: 'success' });
      navigate(nextPath, { replace: true });
    } catch (err: any) {
      toast({
        title: 'Sign in failed',
        description: err?.message || 'Check your email and password and try again.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSignup = async (values: SignupValues) => {
    setBusy(true);
    try {
      await signUpWithEmail(values.fullName, values.email, values.password);
      toast({
        title: 'Welcome to 9X Shelf!',
        description: 'Your account is ready. Please check your inbox to verify your email.',
        variant: 'success',
      });
      navigate(nextPath, { replace: true });
    } catch (err: any) {
      toast({
        title: 'Could not create account',
        description: err?.message || 'Please try again.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
      toast({ title: 'Signed in with Google', variant: 'success' });
      navigate(nextPath, { replace: true });
    } catch (err: any) {
      toast({
        title: 'Google Sign-In unavailable',
        description: err?.message || 'Could not complete Google authentication.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.includes('@')) {
      toast({ title: 'Enter a valid email address', variant: 'error' });
      return;
    }
    setBusy(true);
    try {
      await resetPassword(forgotEmail);
      toast({
        title: 'Password reset email sent',
        description: `Check ${forgotEmail} for your password reset link.`,
        variant: 'success',
      });
      setForgotMode(false);
    } catch (err: any) {
      toast({
        title: 'Reset email failed',
        description: err?.message || 'Please verify your email address and try again.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-shell flex min-h-[calc(100svh-9rem)] items-center justify-center py-10 pb-24 sm:py-14 md:pb-16">
      <div className="w-full max-w-md perspective-1200">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${mode}-${forgotMode}`}
            initial={{ opacity: 0, rotateY: mode === 'login' ? -8 : 8, y: 8 }}
            animate={{ opacity: 1, rotateY: 0, y: 0 }}
            exit={{ opacity: 0, rotateY: mode === 'login' ? 8 : -8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="surface-card w-full rounded-2xl p-5 sm:rounded-3xl sm:p-9"
          >
            <div className="flex flex-col items-center text-center">
              <BrandLogo variant="compact" />
              <h1 className="mt-5 font-serif text-3xl font-bold text-[#1F2A44]">
                {forgotMode
                  ? 'Reset Password'
                  : mode === 'login'
                    ? 'Welcome Back'
                    : 'Create Your Shelf'}
              </h1>
              <p className="mt-1.5 text-sm text-[#5B6578]">
                {forgotMode
                  ? 'Enter your email address to receive a password reset link.'
                  : mode === 'login'
                    ? 'Sign in to purchase books, track UPI orders, and open My Library.'
                    : 'Create a reader account to save wishlists and access your digital library.'}
              </p>
            </div>

            {forgotMode ? (
              <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="reset-email" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                    Email Address
                  </label>
                  <Input
                    id="reset-email"
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="you@college.edu"
                    required
                  />
                </div>
                <Button type="submit" disabled={busy} className="w-full">
                  Send Reset Email
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => setForgotMode(false)}
                >
                  Back to Sign In
                </Button>
              </form>
            ) : mode === 'login' ? (
              <div className="mt-6 space-y-4">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  className="w-full"
                  onClick={handleGoogle}
                >
                  <GoogleGLogo className="h-[18px] w-[18px] shrink-0" />
                  Continue with Google
                </Button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-[#E6E8EF]" />
                  <span className="mx-3 text-[11px] font-medium uppercase tracking-wider text-[#5B6578]">
                    or with email
                  </span>
                  <div className="flex-grow border-t border-[#E6E8EF]" />
                </div>

                <form onSubmit={loginForm.handleSubmit(handleLogin)} noValidate className="space-y-4">
                  <div>
                    <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                      Email Address
                    </label>
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="you@college.edu"
                      {...loginForm.register('email')}
                    />
                    {loginForm.formState.errors.email && (
                      <p className="mt-1 text-xs text-[#DC2626]">
                        {loginForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="login-password" className="text-xs font-semibold text-[#1F2A44]">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => setForgotMode(true)}
                        className="text-xs font-semibold text-[#3457C9] hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <Input
                      id="login-password"
                      type="password"
                      placeholder="••••••••"
                      {...loginForm.register('password')}
                    />
                    {loginForm.formState.errors.password && (
                      <p className="mt-1 text-xs text-[#DC2626]">
                        {loginForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  <Button type="submit" disabled={busy} className="w-full">
                    <KeyRound className="h-4 w-4" />
                    Sign In with Email
                  </Button>
                </form>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  className="w-full"
                  onClick={handleGoogle}
                >
                  <GoogleGLogo className="h-[18px] w-[18px] shrink-0" />
                  Sign Up with Google
                </Button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-[#E6E8EF]" />
                  <span className="mx-3 text-[11px] font-medium uppercase tracking-wider text-[#5B6578]">
                    or with email
                  </span>
                  <div className="flex-grow border-t border-[#E6E8EF]" />
                </div>

                <form onSubmit={signupForm.handleSubmit(handleSignup)} noValidate className="space-y-4">
                  <div>
                    <label htmlFor="signup-name" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                      Full Name
                    </label>
                    <Input
                      id="signup-name"
                      placeholder="Your full name"
                      {...signupForm.register('fullName')}
                    />
                    {signupForm.formState.errors.fullName && (
                      <p className="mt-1 text-xs text-[#DC2626]">
                        {signupForm.formState.errors.fullName.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="signup-email" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                      Email Address
                    </label>
                    <Input
                      id="signup-email"
                      type="email"
                      placeholder="you@college.edu"
                      {...signupForm.register('email')}
                    />
                    {signupForm.formState.errors.email && (
                      <p className="mt-1 text-xs text-[#DC2626]">
                        {signupForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="signup-password" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                      Password
                    </label>
                    <Input
                      id="signup-password"
                      type="password"
                      placeholder="At least 8 characters"
                      {...signupForm.register('password')}
                    />
                    {signupForm.formState.errors.password && (
                      <p className="mt-1 text-xs text-[#DC2626]">
                        {signupForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="signup-confirm" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                      Confirm Password
                    </label>
                    <Input
                      id="signup-confirm"
                      type="password"
                      placeholder="Re-enter password"
                      {...signupForm.register('confirmPassword')}
                    />
                    {signupForm.formState.errors.confirmPassword && (
                      <p className="mt-1 text-xs text-[#DC2626]">
                        {signupForm.formState.errors.confirmPassword.message}
                      </p>
                    )}
                  </div>

                  <Button type="submit" disabled={busy} className="w-full">
                    <UserPlus className="h-4 w-4" />
                    Create Account
                  </Button>
                </form>
              </div>
            )}

            <div className="mt-6 border-t border-[#E6E8EF] pt-5 text-center text-xs text-[#5B6578]">
              {mode === 'login' ? (
                <p>
                  New to 9X Shelf?{' '}
                  <Link
                    to={`/signup?next=${encodeURIComponent(nextPath)}`}
                    className="font-semibold text-[#3457C9] hover:underline"
                  >
                    Create an account
                  </Link>
                </p>
              ) : (
                <p>
                  Already have an account?{' '}
                  <Link
                    to={`/login?next=${encodeURIComponent(nextPath)}`}
                    className="font-semibold text-[#3457C9] hover:underline"
                  >
                    Sign in
                  </Link>
                </p>
              )}
              <Link
                to="/books"
                className="mt-3 inline-flex items-center gap-1 font-medium text-[#5B6578] hover:text-[#3457C9]"
              >
                Continue browsing
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
