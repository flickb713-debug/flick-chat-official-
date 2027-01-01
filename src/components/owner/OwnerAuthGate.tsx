import { AlertCircle, ArrowLeft, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { loginOwner, setupOwnerAccount } from '../../lib/api.ts';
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
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-black px-5 py-12 text-white">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0A0A0A] p-7 sm:p-9">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo src={logoUrl} alt={logoAlt} className="h-10 w-10" roundedClass="rounded-xl" />
            <div>
              <h1 className="font-display text-lg font-semibold text-white">Owner Panel</h1>
              <p className="text-xs text-neutral-400">
                {setupRequired ? 'First-run owner setup' : 'Server-verified sign-in'}
              </p>
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black text-white">
            {setupRequired ? <ShieldCheck className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-neutral-400">
          {setupRequired
            ? 'No owner password is configured yet. Claim this platform once by creating your owner credentials. This setup form permanently locks immediately after submission.'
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
            disabled={submitting}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black transition-all hover:bg-neutral-200 active:scale-[0.99] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{setupRequired ? 'Create Owner Account' : 'Sign In'}</span>
          </button>
        </form>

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
