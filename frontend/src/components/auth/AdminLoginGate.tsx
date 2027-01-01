import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { GoogleGLogo } from '@/components/brand/GoogleGLogo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

const adminLoginSchema = z.object({
  email: z.string().email('Enter a valid administrator email'),
  password: z.string().min(6, 'Enter your password'),
});

type AdminLoginValues = z.infer<typeof adminLoginSchema>;

/**
 * Dedicated hidden Admin Sign-In rendered directly at /admin.
 * Uses Firebase Auth strictly, verifies server-side admin role, and has NO admin signup.
 */
export function AdminLoginGate() {
  const { user, signInWithEmail, signInWithGoogle, logout } = useAuth();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const form = useForm<AdminLoginValues>({ resolver: zodResolver(adminLoginSchema) });

  const verifyAdminOrReject = async (profile: { is_admin: boolean }) => {
    if (!profile.is_admin) {
      toast({
        title: 'Administrator access required',
        description: 'This account does not have server-side administrator permissions.',
        variant: 'error',
      });
    } else {
      toast({ title: 'Administrator verified', variant: 'success' });
    }
  };

  const handleEmailSignIn = async (values: AdminLoginValues) => {
    setBusy(true);
    try {
      const profile = await signInWithEmail(values.email, values.password);
      await verifyAdminOrReject(profile);
    } catch (err: any) {
      toast({
        title: 'Admin sign in failed',
        description: err?.message || 'Check your credentials and Firebase configuration.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    try {
      const profile = await signInWithGoogle();
      await verifyAdminOrReject(profile);
    } catch (err: any) {
      toast({
        title: 'Google Sign-In failed',
        description: err?.message || 'Check your Firebase configuration.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  // Signed in via Firebase, but server reports non-admin customer account
  if (user && !user.is_admin) {
    return (
      <div className="page-shell flex min-h-[calc(100svh-9rem)] items-center justify-center py-12">
        <div className="surface-card w-full max-w-md rounded-3xl p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF2F2] text-[#DC2626]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-serif text-2xl font-bold text-[#1F2A44]">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-[#5B6578]">
            You are signed in as <strong className="text-[#1F2A44]">{user.email}</strong>, which
            does not have administrator privileges on the server.
          </p>
          <Button type="button" variant="secondary" onClick={logout} className="mt-6 w-full">
            <LogOut className="h-4 w-4" />
            Sign Out and Switch Account
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell flex min-h-[calc(100svh-9rem)] items-center justify-center py-12">
      <div className="surface-card w-full max-w-md rounded-2xl p-5 sm:rounded-3xl sm:p-9">
        <div className="flex flex-col items-center text-center">
          <BrandLogo variant="compact" />
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#DCE5FA] bg-[#EEF4FF] px-3 py-1 text-xs font-semibold text-[#3457C9]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Restricted Administrator Access
          </div>
          <h1 className="mt-4 font-serif text-3xl font-bold text-[#1F2A44]">Admin Sign In</h1>
          <p className="mt-1.5 text-sm text-[#5B6578]">
            Sign in with your provisioned administrator Firebase account. Public registration is
            disabled.
          </p>
        </div>

        <div className="mt-6 space-y-4">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            className="w-full"
            onClick={handleGoogleSignIn}
          >
            <GoogleGLogo className="h-[18px] w-[18px] shrink-0" />
            Continue with Google
          </Button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#E6E8EF]" />
            <span className="mx-3 text-[11px] font-medium uppercase tracking-wider text-[#5B6578]">
              or admin email
            </span>
            <div className="flex-grow border-t border-[#E6E8EF]" />
          </div>

          <form onSubmit={form.handleSubmit(handleEmailSignIn)} noValidate className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                Administrator Email
              </label>
              <Input
                id="admin-email"
                type="email"
                placeholder="admin@yourdomain.com"
                {...form.register('email')}
              />
              {form.formState.errors.email && (
                <p className="mt-1 text-xs text-[#DC2626]">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                Password
              </label>
              <Input
                id="admin-password"
                type="password"
                placeholder="••••••••"
                {...form.register('password')}
              />
              {form.formState.errors.password && (
                <p className="mt-1 text-xs text-[#DC2626]">
                  {form.formState.errors.password.message}
                </p>
              )}
            </div>

            <Button type="submit" disabled={busy} className="w-full">
              <KeyRound className="h-4 w-4" />
              Sign In to Admin
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
