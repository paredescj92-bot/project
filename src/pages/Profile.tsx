import { useState } from 'react';
import type { FormEvent } from 'react';
import { Loader2, Check, GraduationCap } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

const yearLevels = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', 'Graduate'];

export default function Profile() {
  const { userId, profile, email, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [university, setUniversity] = useState(profile?.university ?? '');
  const [program, setProgram] = useState(profile?.program ?? '');
  const [yearLevel, setYearLevel] = useState(profile?.year_level ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  async function save(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!userId) {
      setError('You need to be signed in to save your profile.');
      return;
    }
    setSaving(true);
    const { error: err } = await supabase
      .from('profiles')
      .upsert({
        id: userId,
        display_name: displayName.trim() || null,
        university: university.trim() || null,
        program: program.trim() || null,
        year_level: yearLevel || null,
      });
    if (err) {
      setError('Your profile could not be saved. Please try again.');
      setSaving(false);
      return;
    }
    await refreshProfile();
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <p className="section-label mb-2">Account</p>
        <h1 className="font-display text-3xl text-ivory sm:text-4xl">Profile</h1>
        <p className="mt-2 text-muted">Your study identity across EngiMate.</p>
      </div>

      <div className="glass-panel p-6 sm:p-8">
        <div className="flex items-center gap-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-emerald-deep to-emerald/40 border border-emerald/30 font-display text-2xl text-ivory">
            {(profile?.display_name ?? 'E').charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-display text-xl text-ivory">{profile?.display_name ?? 'Engineer'}</p>
            <p className="text-sm text-muted">{email}</p>
          </div>
        </div>
      </div>

      <form onSubmit={save} className="space-y-6">
        {error && (
          <div className="rounded-lg border border-red-900/50 bg-red-950/40 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="metal-card space-y-5 p-6 sm:p-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="p-name" className="input-label">Display name</label>
              <input
                id="p-name"
                type="text"
                className="input-field"
                placeholder="Alex Santos"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="p-uni" className="input-label">University</label>
              <input
                id="p-uni"
                type="text"
                className="input-field"
                placeholder="e.g. Mapúa University"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="p-program" className="input-label">Program</label>
              <input
                id="p-program"
                type="text"
                className="input-field"
                placeholder="e.g. Mechanical Engineering"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="p-year" className="input-label">Year level</label>
              <select
                id="p-year"
                className="input-field"
                value={yearLevel}
                onChange={(e) => setYearLevel(e.target.value)}
              >
                <option value="" className="bg-charcoal">Select year level</option>
                {yearLevels.map((y) => (
                  <option key={y} value={y} className="bg-charcoal">{y}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="gold-rule" />

          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 text-sm text-muted">
              <GraduationCap size={16} className="text-gold" />
              Personalize your dashboard and materials.
            </p>
            <button type="submit" disabled={saving} className="btn-primary !py-2">
              {saving ? (
                <Loader2 size={15} className="animate-spin" />
              ) : saved ? (
                <><Check size={15} /> Saved</>
              ) : (
                'Save profile'
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
