import { createClient } from '@supabase/supabase-js';

// Strip whitespace and accidental wrapping quotes (common when pasting into hosting dashboards).
const clean = (v: unknown) => String(v ?? '').trim().replace(/^["']|["']$/g, '');

const supabaseUrl = clean(import.meta.env.VITE_SUPABASE_URL);
const supabaseAnonKey = clean(import.meta.env.VITE_SUPABASE_ANON_KEY);

if (!/^https?:\/\//.test(supabaseUrl) || !supabaseAnonKey) {
  throw new Error(
    'Supabase is not configured: set VITE_SUPABASE_URL (https://<ref>.supabase.co) and ' +
      'VITE_SUPABASE_ANON_KEY in your hosting environment variables, then redeploy.',
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Profile = {
  id: string;
  display_name: string | null;
  university: string | null;
  program: string | null;
  year_level: string | null;
  created_at: string;
};

export type Material = {
  id: string;
  user_id: string;
  title: string;
  type: 'reviewer' | 'flashcards' | 'chat' | 'note' | 'quiz' | 'plan';
  content: Record<string, unknown>;
  subject: string | null;
  created_at: string;
};

export type FlashcardDeck = {
  id: string;
  user_id: string;
  title: string;
  subject: string | null;
  card_count: number;
  created_at: string;
};

export type StudyActivity = {
  id: string;
  user_id: string;
  activity_date: string;
  materials_created: number;
  cards_reviewed: number;
  ai_queries: number;
};

export async function logStudyActivity(
  userId: string,
  field: 'materials_created' | 'cards_reviewed' | 'ai_queries',
  amount = 1,
) {
  const today = new Date().toISOString().slice(0, 10);
  const { data: existing } = await supabase
    .from('study_activity')
    .select('id')
    .eq('user_id', userId)
    .eq('activity_date', today)
    .maybeSingle();

  if (existing) {
    const { data: row } = await supabase
      .from('study_activity')
      .select('materials_created, cards_reviewed, ai_queries')
      .eq('id', existing.id)
      .maybeSingle();
    const current = row ? (row[field] as number) ?? 0 : 0;
    await supabase
      .from('study_activity')
      .update({ [field]: current + amount })
      .eq('id', existing.id);
  } else {
    await supabase
      .from('study_activity')
      .insert({ user_id: userId, [field]: amount });
  }
}

/**
 * supabase.functions.invoke reports any non-2xx response as a generic
 * "Edge Function returned a non-2xx status code". The useful message is in the
 * response body ({ error: "..." }), so read it from the error's `context`.
 */
export async function functionErrorMessage(err: { message: string; context?: unknown }): Promise<string> {
  const ctx = err.context;
  if (ctx instanceof Response) {
    try {
      const body = await ctx.clone().json();
      if (body && typeof body.error === 'string' && body.error) return body.error;
    } catch {
      /* body was not JSON; fall through */
    }
    return `The service returned an error (${ctx.status}).`;
  }
  return err.message;
}
