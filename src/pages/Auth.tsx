import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Loader2,
  ArrowRight,
  ArrowLeft,
  Mail,
  KeyRound,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { Logo } from '@/components/Brand';

function AuthError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-lg border border-red-900/50 bg-red-950/40 px-4 py-3 text-sm text-red-300"
    >
      <AlertCircle size={16} className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function SuccessNotice({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-lg border border-emerald/40 bg-emerald/10 px-4 py-3 text-sm text-emerald"
    >
      <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  required = true,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  placeholder: string;
  required?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="input-label">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          required={required}
          autoComplete={autoComplete}
          className="input-field !pr-12"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide password' : 'Show password'}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted transition-colors hover:text-ivory"
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </div>
  );
}

/* Blueprint-style engineering line art — original decorative graphic */
function BlueprintGraphic() {
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="bp-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C6A45C" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#16A36A" stopOpacity="0.3" />
        </linearGradient>
      </defs>
      {/* outer rings */}
      <circle cx="200" cy="200" r="170" fill="none" stroke="url(#bp-ring)" strokeWidth="1" strokeDasharray="4 8" />
      <circle cx="200" cy="200" r="130" fill="none" stroke="#C6A45C" strokeOpacity="0.35" strokeWidth="1" />
      <circle cx="200" cy="200" r="90" fill="none" stroke="#16A36A" strokeOpacity="0.4" strokeWidth="1" />
      {/* crosshair */}
      <line x1="200" y1="10" x2="200" y2="70" stroke="#C6A45C" strokeOpacity="0.5" strokeWidth="1" />
      <line x1="200" y1="330" x2="200" y2="390" stroke="#C6A45C" strokeOpacity="0.5" strokeWidth="1" />
      <line x1="10" y1="200" x2="70" y2="200" stroke="#C6A45C" strokeOpacity="0.5" strokeWidth="1" />
      <line x1="330" y1="200" x2="390" y2="200" stroke="#C6A45C" strokeOpacity="0.5" strokeWidth="1" />
      {/* technical ticks */}
      {Array.from({ length: 24 }).map((_, i) => {
        const angle = (i * 15 * Math.PI) / 180;
        const x1 = 200 + 155 * Math.cos(angle);
        const y1 = 200 + 155 * Math.sin(angle);
        const x2 = 200 + 165 * Math.cos(angle);
        const y2 = 200 + 165 * Math.sin(angle);
        return (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#9CA8A1" strokeOpacity="0.35" strokeWidth="1" />
        );
      })}
      {/* core */}
      <circle cx="200" cy="200" r="40" fill="#064E3B" fillOpacity="0.4" stroke="#16A36A" strokeOpacity="0.6" strokeWidth="1.5" />
      <circle cx="200" cy="200" r="14" fill="#16A36A" fillOpacity="0.25" stroke="#16A36A" strokeWidth="1.5" />
      {/* orbit node */}
      <circle cx="330" cy="130" r="5" fill="#C6A45C" />
      <circle cx="330" cy="130" r="10" fill="none" stroke="#C6A45C" strokeOpacity="0.4" strokeWidth="1" />
      <circle cx="95" cy="280" r="3.5" fill="#16A36A" />
    </svg>
  );
}

function AuthShell({
  children,
  title,
  subtitle,
  footer,
}: {
  children: ReactNode;
  title: string;
  subtitle: string;
  footer?: ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen items-stretch bg-obsidian">
      {/* ambient background */}
      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        <div className="absolute inset-0 bg-grid opacity-50" />
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-emerald-deep/30 blur-[120px]" />
        <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-emerald-deep/20 blur-[110px]" />
      </div>

      {/* decorative brand panel — desktop only */}
      <aside className="relative hidden flex-1 flex-col justify-between overflow-hidden border-r border-gold-dim/40 bg-charcoal/50 p-12 lg:flex">
        <div className="flex items-center gap-3">
          <Logo size="md" />
          <div>
            <p className="font-display text-xl leading-tight text-ivory">
              Engi<span className="text-emerald">Mate</span>
            </p>
            <p className="text-[10px] font-mono uppercase tracking-[0.25em] text-muted">Team UNI</p>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-70">
          <div className="h-[560px] w-[560px] max-w-full">
            <BlueprintGraphic />
          </div>
        </div>

        <div className="relative max-w-md">
          <p className="section-label mb-4">Study smarter. Engineer better.</p>
          <p className="font-display text-3xl leading-snug text-ivory">
            One intelligent platform for the engineers of tomorrow.
          </p>
          <div className="gold-rule my-6" />
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted">
            UNIT CONVERTER · REVIEWERS · FLASHCARDS · AI ASSISTANT
          </p>
        </div>
      </aside>

      {/* centered auth panel */}
      <main className="relative flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          {/* mobile brand */}
          <div className="mb-8 flex flex-col items-center gap-3 lg:hidden">
            <Logo size="lg" />
            <div className="text-center">
              <p className="font-display text-2xl text-ivory">
                Engi<span className="text-emerald">Mate</span>
              </p>
              <p className="mt-1 text-[10px] font-mono uppercase tracking-[0.3em] text-gold">
                Study smarter. Engineer better.
              </p>
            </div>
          </div>

          <div className="relative glass-panel shadow-emerald-glow p-8 sm:p-10">
            {/* gold corner accents */}
            <span className="pointer-events-none absolute left-0 top-0 h-5 w-5 rounded-tl-2xl border-l-2 border-t-2 border-gold/60" aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-0 right-0 h-5 w-5 rounded-br-2xl border-b-2 border-r-2 border-gold/60" aria-hidden="true" />

            <h1 className="font-display text-2xl text-ivory sm:text-3xl">{title}</h1>
            <p className="mt-2 mb-8 text-sm leading-relaxed text-muted">{subtitle}</p>
            {children}
          </div>

          {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}

          <p className="mt-8 text-center font-mono text-[10px] uppercase tracking-[0.3em] text-muted/60">
            A Team UNI production
          </p>
        </div>
      </main>
    </div>
  );
}

export function LoginPage() {
  const { refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const { data, error: err } = await supabase.auth.signInWithPassword({ email, password });
    if (err) {
      setError(
        err.message === 'Invalid login credentials'
          ? 'Incorrect email or password. Please try again.'
          : err.message,
      );
      setBusy(false);
      return;
    }
    if (data.user) {
      await refreshProfile();
      navigate('/dashboard');
    }
    setBusy(false);
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to your EngiMate command center and pick up where you left off."
      footer={
        <p>
          New to EngiMate?{' '}
          <Link to="/register" className="text-emerald transition-colors hover:text-gold-soft">
            Create an account
          </Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        {error && <AuthError message={error} />}
        <div>
          <label htmlFor="email" className="input-label">Email</label>
          <div className="relative">
            <Mail size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              className="input-field !pl-11"
              placeholder="you@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>
        <PasswordInput
          id="password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          placeholder="••••••••"
        />
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-xs text-muted transition-colors hover:text-gold">
            Forgot your password?
          </Link>
        </div>
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <>Log in <ArrowRight size={15} /></>}
        </button>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    const { data, error: err } = await supabase.auth.signUp({ email, password });
    if (err) {
      setError(
        err.message.includes('already')
          ? 'An account with this email already exists. Try logging in.'
          : err.message,
      );
      setBusy(false);
      return;
    }
    if (data.user && !data.session) {
      // Email confirmation is enabled: there is no session until the link is clicked, so the profile can't be written yet.
      setNotice('Account created. Check your email to confirm your address, then log in.');
      setBusy(false);
      return;
    }
    if (data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        display_name: displayName || null,
      });
      await refreshProfile();
      navigate('/dashboard');
    }
    setBusy(false);
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Join EngiMate and turn every study session into measurable progress."
      footer={
        <p>
          Already have an account?{' '}
          <Link to="/login" className="text-emerald transition-colors hover:text-gold-soft">
            Log in
          </Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        {error && <AuthError message={error} />}
        {notice && <SuccessNotice message={notice} />}
        <div>
          <label htmlFor="name" className="input-label">Display name</label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            className="input-field"
            placeholder="Alex Santos"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="reg-email" className="input-label">Email</label>
          <div className="relative">
            <Mail size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              className="input-field !pl-11"
              placeholder="you@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <PasswordInput
            id="reg-password"
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            placeholder="Min. 6 characters"
          />
          <PasswordInput
            id="confirm"
            label="Confirm"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
            placeholder="Repeat password"
          />
        </div>
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <>Create account <ArrowRight size={15} /></>}
        </button>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (err) {
      setError('The reset email could not be sent. Please check the address and try again.');
      setBusy(false);
      return;
    }
    setSent(true);
    setBusy(false);
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your account email and we'll send you a secure reset link."
      footer={
        <p className="flex items-center justify-center gap-2">
          <ArrowLeft size={14} />
          <Link to="/login" className="text-emerald transition-colors hover:text-gold-soft">
            Back to log in
          </Link>
        </p>
      }
    >
      {sent ? (
        <div className="space-y-6">
          <SuccessNotice message="Reset link sent. Check your inbox — the link will bring you back to EngiMate to set a new password." />
          <div className="glass-panel flex items-start gap-4 p-5">
            <div className="rounded-lg border border-gold-dim bg-obsidian/60 p-2.5 text-gold">
              <Mail size={18} strokeWidth={1.5} />
            </div>
            <p className="text-sm leading-relaxed text-muted">
              Didn't receive it? Wait a minute and check your spam folder, then try again.
            </p>
          </div>
          <button onClick={() => setSent(false)} className="btn-secondary w-full">
            Use a different email
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          {error && <AuthError message={error} />}
          <div>
            <label htmlFor="reset-email" className="input-label">Email</label>
            <div className="relative">
              <Mail size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <input
                id="reset-email"
                type="email"
                required
                autoComplete="email"
                className="input-field !pl-11"
                placeholder="you@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <>Send reset link <ArrowRight size={15} /></>}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    const { data, error: err } = await supabase.auth.updateUser({ password });
    if (err || !data.user) {
      setError(
        err?.message.includes('session')
          ? 'Your reset link has expired. Please request a new one.'
          : 'The password could not be updated. Please request a new reset link.',
      );
      setBusy(false);
      return;
    }
    await refreshProfile();
    navigate('/dashboard');
    setBusy(false);
  }

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Choose a strong new password for your EngiMate account."
      footer={
        <p className="flex items-center justify-center gap-2">
          <ArrowLeft size={14} />
          <Link to="/login" className="text-emerald transition-colors hover:text-gold-soft">
            Back to log in
          </Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        {error && <AuthError message={error} />}
        <div className="mb-2 flex items-start gap-4 rounded-lg border border-gold-dim/60 bg-obsidian/60 p-4">
          <div className="rounded-lg border border-gold-dim bg-obsidian/60 p-2 text-gold">
            <KeyRound size={16} strokeWidth={1.5} />
          </div>
          <p className="text-sm leading-relaxed text-muted">
            Use at least 6 characters. A mix of letters, numbers and symbols is strongest.
          </p>
        </div>
        <PasswordInput
          id="new-password"
          label="New password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          placeholder="New password"
        />
        <PasswordInput
          id="confirm-password"
          label="Confirm password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          placeholder="Repeat new password"
        />
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <>Update password <ArrowRight size={15} /></>}
        </button>
      </form>
    </AuthShell>
  );
}
