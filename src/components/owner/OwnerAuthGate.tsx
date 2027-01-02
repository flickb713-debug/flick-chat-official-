import { AlertCircle, ArrowLeft, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { isUsingFirebaseBackend, loginOwner, loginOwnerWithGoogle, setupOwnerAccount } from '../../lib/api.ts';
import { BrandLogo } from '../ui/BrandLogo.tsx';
import { useToast } from '../ui/ToastProvider.tsx';

interface OwnerAuthGateProps {
  logoUrl: string;
  logoAlt: string;
  setupRequired: boolean;
  envManaged: boolean;
  onAuthenticated: (email: string, expiresAt: string) => void;
  onBackToSite: () => void;
}

export function OwnerAuthGate({
  logoUrl,
  logoAlt,
  setupRequired,
  envManaged,
  onAuthenticated,
  onBackToSite,
}: OwnerAuthGateProps) {
  const { notify } = useToast();
  const firebaseActive = isUsingFirebaseBackend();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState('');

  const busy = submitting || googleSubmitting;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (setupRequired) {
      if (password.length < 8) {
        setError('Please choose a password with at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = setupRequired
        ? await setupOwnerAccount(email, password)
        : await loginOwner(email, password);
      notify(
        setupRequired ? 'Owner account created' : 'Signed in to Owner Panel',
        'success',
        result.ownerEmail
      );
      onAuthenticated(result.ownerEmail, result.sessionExpiresAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleSubmitting(true);
    try {
      const result = await loginOwnerWithGoogle();
      notify(
        setupRequired ? 'Owner account claimed with Google' : 'Signed in to Owner Panel',
        'success',
        result.ownerEmail
      );
      onAuthenticated(result.ownerEmail, result.sessionExpiresAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-black px-5 py-12 text-white">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0A0A0A] p-7 sm:p-9">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo src={logoUrl} alt={logoAlt} className="h-10 w-10" roundedClass="rounded-xl" />
            <div>
              <h1 className="font-display text-lg font-semibold text-white">Owner Panel</h1>
              <p className="text-xs text-neutral-400">
                {setupRequired
                  ? 'First-run owner setup'
                  : firebaseActive
                    ? 'Firebase-verified sign-in'
                    : 'Server-verified sign-in'}
              </p>
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black text-white">
            {setupRequired ? <ShieldCheck className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-neutral-400">
          {setupRequired
            ? 'No owner account has claimed this Firebase project yet. Create your owner email and password (or continue with Google) to lock admin access to your account.'
            : firebaseActive
              ? 'Sign in with your Firebase Authentication owner account to manage releases, website content, and security controls.'
              : envManaged
                ? 'Sign in with your configured server OWNER_EMAIL and OWNER_PASSWORD environment credentials.'
                : 'Sign in with your authorized owner credentials to manage releases, website content, and security controls.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="owner-email" className="block text-xs font-medium text-neutral-300">
              Owner email
            </label>
            <input
              id="owner-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@example.com"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:border-white/50 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="owner-password" className="block text-xs font-medium text-neutral-300">
              Password
            </label>
            <input
              id="owner-password"
              type="password"
              required
              autoComplete={setupRequired ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={setupRequired ? 'Minimum 8 characters' : 'Enter your password'}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:border-white/50 focus:outline-none"
            />
          </div>

          {setupRequired && (
            <div>
              <label htmlFor="owner-password-confirm" className="block text-xs font-medium text-neutral-300">
                Confirm password
              </label>
              <input
                id="owner-password-confirm"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:border-white/50 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black transition-all hover:bg-neutral-200 active:scale-[0.99] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{setupRequired ? 'Create Owner Account' : 'Sign In'}</span>
          </button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[11px] uppercase tracking-wider text-neutral-500">or</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGoogleSignIn()}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-white/20 bg-black px-5 py-2.5 text-sm font-medium text-white transition-all hover:border-white/40 hover:bg-white/5 active:scale-[0.99] disabled:opacity-60"
        >
          {googleSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.24-.92 2.29-1.96 2.99v2.48h3.17c1.86-1.71 2.93-4.23 2.93-7.21 0-.42-.04-.84-.24-1.24Z"
              />
              <path
                fill="currentColor"
                d="M12.18 22c2.65 0 4.88-.88 6.51-2.38l-3.17-2.48c-.88.59-2 .94-3.34.94-2.57 0-4.74-1.73-5.52-4.06H3.39v2.56A9.82 9.82 0 0 0 12.18 22Z"
              />
              <path
                fill="currentColor"
                d="M6.66 14.02A5.88 5.88 0 0 1 6.35 12c0-.7.12-1.38.31-2.02V7.42H3.39A9.82 9.82 0 0 0 2.36 12c0 1.58.38 3.08 1.03 4.58l3.27-2.56Z"
              />
              <path
                fill="currentColor"
                d="M12.18 5.92c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.05 2.98 14.83 2 12.18 2a9.82 9.82 0 0 0-8.79 5.42l3.27 2.56c.78-2.33 2.95-4.06 5.52-4.06Z"
              />
            </svg>
          )}
          <span>Continue with Google</span>
        </button>

        <button
          type="button"
          onClick={onBackToSite}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-xs font-medium text-neutral-400 transition-colors hover:border-white/25 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Return to public website</span>
        </button>
      </div>
    </div>
  );
}
