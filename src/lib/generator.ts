import { supabase, functionErrorMessage } from './supabase';

export type GeneratedQuiz = {
  questions: {
    question: string;
    choices: string[];
    answer: number;
    explanation: string;
  }[];
};

export type GeneratedCards = {
  cards: { front: string; back: string }[];
};

function friendlyError(msg: string): string {
  if (msg.includes('not configured')) {
    return 'The AI service is not configured yet. The GEMINI_API_KEY secret is missing in Supabase.';
  }
  return msg;
}

async function callAi(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.functions.invoke('ai-study-assistant', { body: payload });
  if (error) throw new Error(friendlyError(await functionErrorMessage(error)));
  if (!data || typeof data !== 'object' || data.error) {
    throw new Error(
      friendlyError(typeof (data as { error?: unknown })?.error === 'string'
        ? (data as { error: string }).error
        : 'The AI service returned an unexpected response.'),
    );
  }
  return data as Record<string, unknown>;
}

export async function generateGuide(content: string, focus: string): Promise<{ title: string; overview: string; body: string }> {
  const data = await callAi({ mode: 'guide', content, arg: focus });
  const reply = typeof data.reply === 'string' ? data.reply : '';
  if (!reply) throw new Error('The AI returned an empty study guide. Please try again.');
  const title = (typeof data.title === 'string' && data.title) || 'Study guide';
  return { title, overview: typeof data.overview === 'string' ? data.overview : '', body: reply };
}

export async function generatePlan(content: string, context: string): Promise<string> {
  const data = await callAi({ mode: 'plan', content, arg: context });
  const reply = typeof data.reply === 'string' ? data.reply : '';
  if (!reply) throw new Error('The AI returned an empty study plan. Please try again.');
  return reply;
}

export async function generateQuiz(content: string, count: number): Promise<GeneratedQuiz> {
  const data = await callAi({ mode: 'quiz', content, count });
  const raw = Array.isArray(data.questions) ? data.questions : null;
  if (!raw) throw new Error('The AI returned an unreadable quiz. Please try again.');
  const questions = raw
    .map((q: { question?: unknown; choices?: unknown; answer?: unknown; explanation?: unknown }) => ({
      question: String(q?.question ?? '').trim(),
      choices: Array.isArray(q?.choices) ? q.choices.map((c) => String(c)) : [],
      answer: Number(q?.answer),
      explanation: String(q?.explanation ?? '').trim(),
    }))
    .filter((q: { question: string; choices: string[]; answer: number }) => q.question && q.choices.length >= 2 && q.answer >= 0 && q.answer < q.choices.length);
  if (questions.length === 0) throw new Error('The AI could not build quiz questions from this material. Try richer content.');
  return { questions };
}

export async function generateCards(content: string, count: number): Promise<GeneratedCards> {
  const data = await callAi({ mode: 'flashcards', content, count });
  const raw = Array.isArray(data.cards) ? data.cards : null;
  if (!raw) throw new Error('The AI returned an unreadable flashcard set. Please try again.');
  const cards = raw
    .map((c: { front?: unknown; back?: unknown }) => ({
      front: String(c?.front ?? '').trim(),
      back: String(c?.back ?? '').trim(),
    }))
    .filter((c: { front: string; back: string }) => c.front && c.back)
    .slice(0, 15);
  if (cards.length === 0) throw new Error('The AI could not build cards from this material. Try richer content.');
  return { cards };
}

export async function saveMaterial(
  type: 'reviewer' | 'quiz' | 'plan' | 'note',
  title: string,
  subject: string | null,
  content: Record<string, unknown>,
): Promise<string> {
  const { data, error } = await supabase
    .from('materials')
    .insert({ title, type, subject, content })
    .select('id')
    .maybeSingle();
  if (error || !data) throw new Error(error?.message ?? 'The material could not be saved.');
  return (data as { id: string }).id;
}

export async function saveFlashcardDeck(
  title: string,
  subject: string | null,
  cards: { front: string; back: string }[],
): Promise<void> {
  const { data: deck, error: deckErr } = await supabase
    .from('flashcard_decks')
    .insert({ title, subject, card_count: cards.length })
    .select('id')
    .maybeSingle();
  if (deckErr || !deck) throw new Error(deckErr?.message ?? 'The deck could not be created.');
  const { error: matErr } = await supabase.from('materials').insert({
    title,
    type: 'flashcards',
    subject,
    content: { deck_id: (deck as { id: string }).id, cards },
  });
  if (matErr) {
    await supabase.from('flashcard_decks').delete().eq('id', (deck as { id: string }).id);
    throw new Error(matErr.message);
  }
}

export function parseGuideSections(
  reply: string,
): { heading: string; body: string }[] {
  const lines = reply.split('\n');
  const sections: { heading: string; body: string[] }[] = [];
  for (const line of lines) {
    const m = line.match(/^([A-Z][A-Z ]{2,24}):\s*(.*)$/);
    if (m && m[1].trim() !== 'TITLE') {
      const label = m[1].trim();
      const heading =
        label.charAt(0) + label.slice(1).toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
      sections.push({ heading: heading.charAt(0) + heading.slice(1), body: [m[2].trim()] });
    } else if (sections.length > 0) {
      sections[sections.length - 1].body.push(line);
    }
  }
  return sections
    .map((s) => ({ heading: s.heading, body: s.body.join('\n').replace(/^\n+|\n+$/g, '') }))
    .filter((s) => s.body.length > 0);
}
