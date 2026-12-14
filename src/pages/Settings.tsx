import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, LogOut, ShieldCheck, Bell } from 'lucide-react';
import { useAuth } from '@/lib/auth';

function Toggle({
  label,
  desc,
  defaultOn = false,
}: {
  label: string;
  desc: string;
  defaultOn?: boolean;
}) {
  const [on, setOn] = useState(defaultOn);
  return (
    <div className="flex items-center justify-between gap-6 py-4">
      <div>
        <p className="text-sm font-medium text-ivory">{label}</p>
        <p className="mt-0.5 text-sm text-muted">{desc}</p>
      </div>
      <button
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => setOn((v) => !v)}
        className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-300 ${
          on ? 'border-emerald bg-emerald/30' : 'border-white/15 bg-obsidian'
        }`}
      >
        <span
          className={`absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full transition-all duration-300 ${
            on ? 'left-6 bg-emerald shadow-emerald-glow' : 'left-1 bg-muted'
          }`}
        />
      </button>
    </div>
  );
}

export default function Settings() {
  const { signOut, email } = useAuth();
  const nav = useNavigate();
  const [confirming, setConfirming] = useState(false);

  async function handleSignOut() {
    setConfirming(true);
    await signOut();
    nav('/');
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <p className="section-label mb-2">Account</p>
        <h1 className="font-display text-3xl text-ivory sm:text-4xl">Settings</h1>
        <p className="mt-2 text-muted">Preferences and account controls.</p>
      </div>

      <div className="metal-card p-6 sm:p-8">
        <div className="mb-2 flex items-center gap-2 text-gold">
          <Bell size={16} />
          <h2 className="font-display text-lg text-ivory">Notifications</h2>
        </div>
        <div className="divide-y divide-white/5">
          <Toggle
            label="Study reminders"
            desc="Get a nudge to keep your daily study streak alive."
            defaultOn
          />
          <Toggle
            label="Session summaries"
            desc="A short recap of what you studied after each session."
          />
        </div>
      </div>

      <div className="metal-card p-6 sm:p-8">
        <div className="mb-2 flex items-center gap-2 text-gold">
          <ShieldCheck size={16} />
          <h2 className="font-display text-lg text-ivory">Security</h2>
        </div>
        <div className="divide-y divide-white/5">
          <div className="py-4">
            <p className="text-sm font-medium text-ivory">Account email</p>
            <p className="mt-0.5 text-sm text-muted">{email ?? 'Signed in'}</p>
          </div>
          <div className="flex items-center justify-between gap-6 py-4">
            <div>
              <p className="text-sm font-medium text-ivory">Sign out</p>
              <p className="mt-0.5 text-sm text-muted">End this session on this device.</p>
            </div>
            {confirming ? (
              <span className="flex items-center gap-2 text-sm text-gold">
                <Check size={15} /> Signed out soon
              </span>
            ) : (
              <button onClick={handleSignOut} className="btn-secondary !py-2 !text-xs">
                <LogOut size={14} /> Sign out
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="text-center font-mono text-[10px] uppercase tracking-[0.3em] text-muted">
        EngiMate · A Team UNI production
      </p>
    </div>
  );
}
