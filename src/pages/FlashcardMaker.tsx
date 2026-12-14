import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Layers,
  Plus,
  Trash2,
  Save,
  Loader2,
  Check,
  Play,
  ArrowLeft,
  RotateCcw,
  Sparkles,
  Shuffle,
  CheckCircle2,
  RefreshCw,
  Wand2,
  X,
  FileText,
} from 'lucide-react';
import { supabase, logStudyActivity, type Material, type FlashcardDeck } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { generateCards } from '@/lib/generator';

type Card = { id: number; front: string; back: string };

let nextId = 1;

function shuffle<T>(input: T[]): T[] {
  const arr = [...input];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function noteBody(m: Material): string {
  const c = m.content as Record<string, unknown>;
  if (m.type === 'reviewer' && Array.isArray(c?.sections)) {
    return (c.sections as { heading: string; body: string }[])
      .map((s) => `${s.heading ? s.heading + '\n' : ''}${s.body}`)
      .join('\n\n');
  }
  return `${c?.value ?? ''} ${c?.from ?? ''} = ${c?.result ?? ''} ${c?.to ?? ''}`.trim();
}

export default function FlashcardMaker() {
  const { userId } = useAuth();
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [cards, setCards] = useState<Card[]>([{ id: nextId++, front: '', back: '' }]);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [studyDeckId, setStudyDeckId] = useState<string | null>(null);
  const [studyCards, setStudyCards] = useState<Card[]>([]);
  const [studyError, setStudyError] = useState('');
  const [queue, setQueue] = useState<number[]>([]);
  const [mastered, setMastered] = useState<Set<number>>(new Set());
  const [flipped, setFlipped] = useState(false);

  const [notesOpen, setNotesOpen] = useState(false);
  const [notes, setNotes] = useState<Material[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [noteId, setNoteId] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  useEffect(() => {
    if (!userId) return;
    (async () => {
      const { data } = await supabase
        .from('flashcard_decks')
        .select('*')
        .order('created_at', { ascending: false });
      setDecks((data as FlashcardDeck[]) ?? []);
      setLoading(false);
    })();
  }, [userId]);

  useEffect(() => {
    if (!studyDeckId) return;
    (async () => {
      setStudyError('');
      const { data, error: err } = await supabase
        .from('materials')
        .select('content')
        .eq('type', 'flashcards')
        .eq('content->>deck_id', studyDeckId)
        .order('created_at', { ascending: false })
        .maybeSingle();
      if (err) {
        setStudyError(err.message);
        setStudyCards([]);
        return;
      }
      const content = data?.content as { cards?: Card[] } | null;
      const loaded = (content?.cards ?? []).map((c, i) => ({
        id: i,
        front: c.front,
        back: c.back,
      }));
      setStudyCards(loaded);
      setQueue(shuffle(loaded.map((c) => c.id)));
      setMastered(new Set());
      setFlipped(false);
    })();
  }, [studyDeckId]);

  useEffect(() => {
    if (!notesOpen) return;
    (async () => {
      setNotesLoading(true);
      const { data } = await supabase
        .from('materials')
        .select('id, title, subject, content, type')
        .in('type', ['note', 'reviewer'])
        .order('created_at', { ascending: false })
        .limit(50);
      setNotes((data as Material[]) ?? []);
      setNotesLoading(false);
    })();
  }, [notesOpen]);

  function updateCard(id: number, field: 'front' | 'back', val: string) {
    setCards((cs) => cs.map((c) => (c.id === id ? { ...c, [field]: val } : c)));
  }

  async function saveDeck(e: FormEvent) {
    e.preventDefault();
    setError('');
    const clean = cards.filter((c) => c.front.trim() && c.back.trim());
    if (!title.trim()) {
      setError('Give your deck a title first.');
      return;
    }
    if (clean.length === 0) {
      setError('Add at least one card with both a front and a back.');
      return;
    }
    setSaving(true);
    const { data: deck, error: deckErr } = await supabase
      .from('flashcard_decks')
      .insert({
        title: title.trim(),
        subject: subject.trim() || null,
        card_count: clean.length,
      })
      .select()
      .maybeSingle();
    if (deckErr || !deck) {
      setError(deckErr?.message ?? 'The deck could not be created. Please try again.');
      setSaving(false);
      return;
    }
    const { error: matErr } = await supabase.from('materials').insert({
      title: title.trim(),
      type: 'flashcards',
      subject: subject.trim() || null,
      content: { deck_id: deck.id, cards: clean.map((c) => ({ front: c.front.trim(), back: c.back.trim() })) },
    });
    if (matErr) {
      // clean up the empty deck so no orphan is left behind
      await supabase.from('flashcard_decks').delete().eq('id', deck.id);
      setError(matErr.message);
      setSaving(false);
      return;
    }
    if (userId) await logStudyActivity(userId, 'materials_created');
    setDecks((d) => [deck as FlashcardDeck, ...d]);
    setSaving(false);
    setSaved(true);
    setTitle('');
    setSubject('');
    setCards([{ id: nextId++, front: '', back: '' }]);
    setTimeout(() => setSaved(false), 2500);
  }

  async function generateFromNote() {
    const note = notes.find((n) => n.id === noteId);
    if (!note) {
      setGenError('Pick a saved note first.');
      return;
    }
    const body = noteBody(note);
    if (!body.trim()) {
      setGenError('That note has no readable content.');
      return;
    }
    setGenerating(true);
    setGenError('');
    try {
      const { cards: parsed } = await generateCards(body.slice(0, 12000), 8);
      setCards(parsed.map((c) => ({ id: nextId++, ...c })));
      setTitle(`${note.title} — Flashcards`);
      if (note.subject) setSubject(note.subject);
      setNotesOpen(false);
      setNoteId('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Card generation failed.');
    } finally {
      setGenerating(false);
    }
  }

  const currentId = queue[0];
  const card = studyCards.find((c) => c.id === currentId);
  const studyDeck = decks.find((d) => d.id === studyDeckId);
  const totalStudy = studyCards.length;
  const doneCount = mastered.size;

  function restartSession() {
    setQueue(shuffle(studyCards.map((c) => c.id)));
    setMastered(new Set());
    setFlipped(false);
  }

  function handleMastered() {
    if (currentId === undefined) return;
    if (userId) void logStudyActivity(userId, 'cards_reviewed');
    setMastered((prev) => new Set(prev).add(currentId));
    setQueue((q) => q.slice(1));
    setFlipped(false);
  }

  function handleStillLearning() {
    if (currentId === undefined) return;
    if (userId) void logStudyActivity(userId, 'cards_reviewed');
    // reinsert the card two positions later so it comes back in this round
    setQueue((q) => {
      const [head, ...rest] = q;
      const idx = Math.min(2, rest.length);
      return [...rest.slice(0, idx), head, ...rest.slice(idx)];
    });
    setFlipped(false);
  }

  function shuffleAgain() {
    setQueue((q) => shuffle(q));
    setFlipped(false);
  }

  if (studyDeck) {
    return (
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <p className="section-label mb-2">Study session</p>
            <h1 className="font-display text-3xl text-ivory">{studyDeck.title}</h1>
          </div>
          <button onClick={() => setStudyDeckId(null)} className="btn-ghost border border-white/10">
            <ArrowLeft size={16} /> Back
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between font-mono text-xs text-muted">
            <span>
              {doneCount} of {totalStudy} mastered
            </span>
            <span className="text-gold">{flipped ? 'ANSWER' : 'QUESTION'}</span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full border border-white/10 bg-obsidian"
            role="progressbar"
            aria-valuenow={doneCount}
            aria-valuemin={0}
            aria-valuemax={totalStudy}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-deep to-emerald shadow-emerald-glow transition-all duration-500"
              style={{ width: `${totalStudy === 0 ? 0 : (doneCount / totalStudy) * 100}%` }}
            />
          </div>
        </div>

        {studyCards.length === 0 ? (
          <div className="glass-panel p-10 text-center text-muted">
            {studyError || 'No cards found in this deck.'}
          </div>
        ) : queue.length === 0 ? (
          <div className="glass-panel flex flex-col items-center gap-5 p-12 text-center">
            <div className="rounded-2xl border border-gold-dim bg-obsidian/60 p-4 text-gold">
              <CheckCircle2 size={26} strokeWidth={1.5} />
            </div>
            <div>
              <p className="font-display text-2xl text-ivory">Deck mastered.</p>
              <p className="mt-1 text-sm text-muted">
                All {totalStudy} cards marked as known in this round. Shuffle and run it again, or
                head back to build another deck.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button onClick={restartSession} className="btn-primary !py-2">
                <RotateCcw size={15} /> Restart shuffled
              </button>
              <button onClick={() => setStudyDeckId(null)} className="btn-secondary !py-2">
                <ArrowLeft size={15} /> Back to decks
              </button>
            </div>
          </div>
        ) : card ? (
          <>
            <button
              onClick={() => setFlipped((f) => !f)}
              className="glass-panel shadow-emerald-glow flex min-h-[280px] w-full flex-col items-center justify-center gap-4 p-10 text-center transition-transform duration-300 hover:scale-[1.01]"
              aria-label={flipped ? 'Show question' : 'Show answer'}
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-gold">
                {flipped ? 'Answer' : 'Question'}
              </span>
              <span className="text-2xl leading-relaxed text-ivory sm:text-3xl">
                {flipped ? card.back : card.front}
              </span>
              <span className="mt-4 flex items-center gap-2 text-xs text-muted">
                <RotateCcw size={13} /> Tap to flip
              </span>
            </button>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button onClick={handleStillLearning} className="btn-secondary !py-2">
                <RefreshCw size={15} /> Still learning
              </button>
              <button onClick={shuffleAgain} className="btn-ghost border border-white/10">
                <Shuffle size={15} /> Shuffle again
              </button>
              <button onClick={handleMastered} className="btn-primary !py-2">
                <CheckCircle2 size={15} /> Mastered
              </button>
            </div>
            <p className="text-center font-mono text-[10px] uppercase tracking-[0.25em] text-muted">
              {queue.length} card{queue.length === 1 ? '' : 's'} left in this round · "Still learning" brings this card back two cards later
            </p>
          </>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <div>
        <p className="section-label mb-2">Study tool</p>
        <h1 className="font-display text-3xl text-ivory sm:text-4xl">Flashcard Maker</h1>
        <p className="mt-2 text-muted">Build decks, then drill them in focused study sessions.</p>
      </div>

      <form onSubmit={saveDeck} className="space-y-6">
        {error && (
          <div className="rounded-lg border border-red-900/50 bg-red-950/40 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="glass-panel p-6 sm:p-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="deck-title" className="input-label">Deck title</label>
              <input
                id="deck-title"
                type="text"
                className="input-field"
                placeholder="e.g. Statics — Equilibrium"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="deck-subject" className="input-label">Subject (optional)</label>
              <input
                id="deck-subject"
                type="text"
                className="input-field"
                placeholder="e.g. Civil Engineering"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {cards.map((card, idx) => (
            <div key={card.id} className="metal-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-muted">
                  <Layers size={14} className="text-gold" /> Card {idx + 1}
                </span>
                {cards.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setCards((cs) => cs.filter((c) => c.id !== card.id))}
                    className="rounded-lg p-1.5 text-muted transition-colors hover:bg-white/5 hover:text-red-400"
                    aria-label={`Remove card ${idx + 1}`}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
              <div className="space-y-3">
                <div>
                  <label htmlFor={`front-${card.id}`} className="input-label">Front (question)</label>
                  <textarea
                    id={`front-${card.id}`}
                    rows={2}
                    className="input-field resize-y"
                    placeholder="What is...?"
                    value={card.front}
                    onChange={(e) => updateCard(card.id, 'front', e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor={`back-${card.id}`} className="input-label">Back (answer)</label>
                  <textarea
                    id={`back-${card.id}`}
                    rows={2}
                    className="input-field resize-y"
                    placeholder="The answer is..."
                    value={card.back}
                    onChange={(e) => updateCard(card.id, 'back', e.target.value)}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCards((cs) => [...cs, { id: nextId++, front: '', back: '' }])}
              className="btn-ghost border border-dashed border-white/15"
            >
              <Plus size={16} /> Add card
            </button>
            <button
              type="button"
              onClick={() => {
                setGenError('');
                setNoteId('');
                setNotesOpen(true);
              }}
              className="btn-ghost border border-dashed border-gold-dim text-gold hover:text-gold-soft"
            >
              <Wand2 size={16} /> Create from saved notes
            </button>
          </div>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? (
              <Loader2 size={16} className="animate-spin" />
            ) : saved ? (
              <><Check size={16} /> Saved</>
            ) : (
              <><Save size={16} /> Save deck</>
            )}
          </button>
        </div>
      </form>

      {notesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/85 p-4 backdrop-blur-sm"
          onClick={() => !generating && setNotesOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Create flashcards from a saved note"
        >
          <div
            className="relative glass-panel w-full max-w-lg p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="pointer-events-none absolute left-0 top-0 h-5 w-5 rounded-tl-2xl border-l-2 border-t-2 border-gold/60" aria-hidden="true" />
            <button
              onClick={() => !generating && setNotesOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-2 text-muted transition-colors hover:bg-white/5 hover:text-ivory"
              aria-label="Close"
            >
              <X size={16} />
            </button>

            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-lg border border-gold-dim bg-obsidian/60 p-2 text-gold">
                <Wand2 size={16} strokeWidth={1.5} />
              </div>
              <div>
                <h2 className="font-display text-xl text-ivory">Create from saved notes</h2>
                <p className="text-xs text-muted">
                  Pick a saved note or reviewer and the AI assistant will draft Q and A cards for you.
                </p>
              </div>
            </div>

            {genError && (
              <div className="mb-4 rounded-lg border border-red-900/50 bg-red-950/40 px-4 py-3 text-sm text-red-300">
                {genError}
              </div>
            )}

            {notesLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 size={20} className="animate-spin text-emerald" />
              </div>
            ) : notes.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <FileText size={22} className="text-gold" />
                <p className="text-sm text-muted">
                  No saved notes or reviewers yet. Save one and it will appear here.
                </p>
              </div>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {notes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setNoteId(n.id)}
                    className={`w-full rounded-lg border px-4 py-3 text-left transition-all duration-200 ${
                      noteId === n.id
                        ? 'border-emerald/50 bg-emerald/10'
                        : 'border-white/10 bg-obsidian/60 hover:border-gold-dim hover:bg-white/5'
                    }`}
                  >
                    <p className="truncate text-sm text-ivory">{n.title}</p>
                    <p className="font-mono text-[9px] uppercase tracking-widest text-muted">
                      {n.type === 'reviewer' ? 'Reviewer' : 'Note'}{n.subject ? ` · ${n.subject}` : ''} · {new Date(n.created_at).toLocaleDateString()}
                    </p>
                  </button>
                ))}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setNotesOpen(false)}
                disabled={generating}
                className="btn-ghost border border-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={generateFromNote}
                disabled={generating || !noteId}
                className="btn-primary !py-2"
              >
                {generating ? (
                  <><Loader2 size={15} className="animate-spin" /> Generating…</>
                ) : (
                  <><Sparkles size={15} /> Generate cards</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <div>
        <h2 className="mb-4 font-display text-xl text-ivory">Your decks</h2>
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 size={22} className="animate-spin text-emerald" />
          </div>
        ) : decks.length === 0 ? (
          <div className="glass-panel flex flex-col items-center gap-3 p-10 text-center">
            <Sparkles size={22} className="text-gold" />
            <p className="text-sm text-muted">No decks yet. Build your first deck above to begin drilling.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {decks.map((deck) => (
              <button
                key={deck.id}
                onClick={() => setStudyDeckId(deck.id)}
                className="metal-card group p-5 text-left transition-all duration-300 hover:border-emerald/40 hover:shadow-emerald-glow hover:-translate-y-0.5"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="rounded-lg border border-gold-dim bg-obsidian/60 p-2 text-gold transition-colors group-hover:text-emerald">
                    <Layers size={16} strokeWidth={1.5} />
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
                    {deck.card_count} cards
                  </span>
                </div>
                <p className="font-display text-lg text-ivory">{deck.title}</p>
                {deck.subject && <p className="mt-1 text-xs text-muted">{deck.subject}</p>}
                <p className="mt-4 flex items-center gap-1.5 text-sm text-emerald">
                  <Play size={13} /> Study deck
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
