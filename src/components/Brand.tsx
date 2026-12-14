import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dims = size === 'lg' ? 'h-12 w-12' : size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  return (
    <svg viewBox="0 0 32 32" className={dims} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#0B100E" stroke="#C6A45C" strokeOpacity="0.4" />
      <path d="M9 8h14" stroke="#C6A45C" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M9 8v16M23 8v6M9 16h10" stroke="#16A36A" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M9 24h14" stroke="#C6A45C" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

export function BrandMark({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const textSize = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-xl';
  return (
    <Link to="/" className="flex items-center gap-3 group">
      <Logo size={size} />
      <span className="leading-tight">
        <span className={`font-display ${textSize} text-ivory tracking-wide group-hover:text-gold-soft transition-colors duration-300`}>
          Engi<span className="text-emerald">Mate</span>
        </span>
        {size !== 'sm' && (
          <span className="block text-[10px] font-mono uppercase tracking-[0.25em] text-muted">
            Team UNI
          </span>
        )}
      </span>
    </Link>
  );
}

export function PageBackground() {
  return (
    <div className="fixed inset-0 -z-10 pointer-events-none" aria-hidden="true">
      <div className="absolute inset-0 bg-obsidian" />
      <div className="absolute inset-0 bg-grid opacity-60" />
      <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-emerald-deep/30 blur-[120px]" />
      <div className="absolute top-1/3 -right-32 h-80 w-80 rounded-full bg-emerald-deep/20 blur-[100px]" />
      <div className="absolute bottom-0 left-0 right-0 h-64 bg-gradient-to-t from-obsidian to-transparent" />
    </div>
  );
}

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen relative">
      <PageBackground />
      <div className="relative">{children}</div>
    </div>
  );
}
