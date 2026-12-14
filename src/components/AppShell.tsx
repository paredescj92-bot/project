import { useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Calculator,
  BookOpenCheck,
  Layers,
  Sparkles,
  FolderOpen,
  User,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Logo } from '@/components/Brand';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/converter', label: 'Unit Converter', icon: Calculator },
  { to: '/reviewer', label: 'Reviewer Creator', icon: BookOpenCheck },
  { to: '/flashcards', label: 'Flashcard Maker', icon: Layers },
  { to: '/assistant', label: 'AI Study Assistant', icon: Sparkles },
  { to: '/materials', label: 'Saved Materials', icon: FolderOpen },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-gold-dim/40 px-6 py-6">
        <Logo />
        <div>
          <p className="font-display text-lg text-ivory leading-tight">
            Engi<span className="text-emerald">Mate</span>
          </p>
          <p className="text-[10px] font-mono uppercase tracking-[0.25em] text-muted">Team UNI</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-6">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm transition-all duration-200 ${
                isActive
                  ? 'bg-emerald/10 text-emerald'
                  : 'text-muted hover:bg-white/5 hover:text-ivory'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-emerald shadow-emerald-glow" />
                )}
                <Icon size={18} strokeWidth={isActive ? 2 : 1.5} className="shrink-0" />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-gold-dim/40 p-4">
        <div className="flex items-center gap-3 rounded-lg px-3 py-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-deep to-emerald/40 border border-emerald/30 font-display text-sm text-ivory">
            {(profile?.display_name ?? 'E').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-ivory">{profile?.display_name ?? 'Engineer'}</p>
            <p className="truncate text-xs text-muted">{profile?.program ?? 'Engineering student'}</p>
          </div>
          <button
            onClick={async () => {
              await signOut();
              nav('/');
            }}
            title="Log out"
            className="rounded-lg p-2 text-muted transition-colors hover:bg-white/5 hover:text-gold"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-obsidian">
      <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
        <div className="absolute inset-0 bg-grid opacity-50" />
        <div className="absolute -top-32 left-1/3 h-80 w-80 rounded-full bg-emerald-deep/20 blur-[120px]" />
      </div>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-gold-dim/40 bg-charcoal/80 backdrop-blur-xl lg:block">
        {sidebar}
      </aside>

      {open && (
        <>
          <div className="fixed inset-0 z-40 bg-obsidian/80 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 border-r border-gold-dim/40 bg-charcoal lg:hidden">
            {sidebar}
          </aside>
        </>
      )}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 flex items-center gap-4 border-b border-gold-dim/40 bg-obsidian/80 backdrop-blur-xl px-5 py-4 lg:hidden">
          <button
            onClick={() => setOpen(true)}
            className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-ivory"
            aria-label="Open menu"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <p className="font-display text-lg text-ivory">
            Engi<span className="text-emerald">Mate</span>
          </p>
        </header>
        <main className="px-5 py-8 sm:px-8 lg:px-10 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
