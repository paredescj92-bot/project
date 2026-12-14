import { useEffect, useState } from 'react';
import { FolderOpen, Trash2, Loader2, BookOpenCheck, Layers, MessageSquare, FileText, Search, ListChecks, CalendarDays } from 'lucide-react';
import { supabase, type Material } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';

const typeIcon = {
  reviewer: BookOpenCheck,
  flashcards: Layers,
  chat: MessageSquare,
  note: FileText,
  quiz: ListChecks,
  plan: CalendarDays,
} as const;

const typeLabel = {
  reviewer: 'Reviewer',
  flashcards: 'Flashcards',
  chat: 'AI chat',
  note: 'Conversion',
  quiz: 'Quiz',
  plan: 'Study plan',
} as const;

function formatMaterialBody(m: Material): string {
  const content = m.content as Record<string, unknown>;
  if (m.type === 'reviewer' && Array.isArray(content?.sections)) {
    const sections = content.sections as { heading: string; body: string }[];
    return sections.map((s) => `${s.heading ? s.heading + '\n' : ''}${s.body}`).join('\n\n');
  }
  if (m.type === 'quiz' && Array.isArray(content?.questions)) {
    const qs = content.questions as { question: string; choices: string[]; answer: number; explanation?: string }[];
    return qs
      .map((q, i) => {
        const choices = (q.choices ?? []).map((c, ci) => `  ${String.fromCharCode(65 + ci)}. ${c}`).join('\n');
        const correct = q.choices?.[q.answer] ?? '';
        return `${i + 1}. ${q.question}\n${choices}\nAnswer: ${correct}${q.explanation ? `\n${q.explanation}` : ''}`;
      })
      .join('\n\n');
  }
  if (m.type === 'plan' && typeof content?.text === 'string') {
    return content.text;
  }
  if (m.type === 'flashcards' && Array.isArray(content?.cards)) {
    const cards = content.cards as { front: string; back: string }[];
    return cards.map((c) => `Q: ${c.front}\nA: ${c.back}`).join('\n\n');
  }
  if (m.type === 'chat' && Array.isArray(content?.messages)) {
    const msgs = content.messages as Message[];
    return msgs.map((msg) => `${msg.role === 'user' ? 'You' : 'AI'}: ${msg.content}`).join('\n\n');
  }
  if (m.type === 'note' && content?.result) {
    return `${content.value} ${content.from} = ${content.result} ${content.to}`;
  }
  return '';
}

type Message = { role: string; content: string };

export default function SavedMaterials() {
  const { userId } = useAuth();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | Material['type']>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    (async () => {
      const { data, error: err } = await supabase
        .from('materials')
        .select('*')
        .order('created_at', { ascending: false });
      if (err) {
        setError('Materials could not be loaded. Please refresh the page.');
      } else {
        setMaterials((data as Material[]) ?? []);
      }
      setLoading(false);
    })();
  }, [userId]);

  async function removeMaterial(id: string) {
    setDeleting(id);
    setError('');
    const target = materials.find((m) => m.id === id);
    const { error: err } = await supabase.from('materials').delete().eq('id', id);
    if (err) {
      setError('The material could not be deleted. Please try again.');
    } else {
      // A flashcards material is paired with a flashcard_decks row; drop it too so no empty deck is left behind.
      const deckId = (target?.content as { deck_id?: unknown } | undefined)?.deck_id;
      if (target?.type === 'flashcards' && typeof deckId === 'string') {
        await supabase.from('flashcard_decks').delete().eq('id', deckId);
      }
      setMaterials((ms) => ms.filter((m) => m.id !== id));
    }
    setDeleting(null);
  }

  const visible = materials.filter((m) => {
    if (filter !== 'all' && m.type !== filter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      m.title.toLowerCase().includes(q) ||
      (m.subject ?? '').toLowerCase().includes(q) ||
      formatMaterialBody(m).toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <p className="section-label mb-2">Library</p>
        <h1 className="font-display text-3xl text-ivory sm:text-4xl">Saved Materials</h1>
        <p className="mt-2 text-muted">Everything you have created, in one place.</p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-900/50 bg-red-950/40 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            className="input-field !pl-10"
            placeholder="Search materials..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search materials"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(['all', 'reviewer', 'quiz', 'plan', 'flashcards', 'chat', 'note'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`rounded-lg border px-3.5 py-2 text-xs uppercase tracking-wider transition-all duration-200 ${
                filter === t
                  ? 'border-emerald bg-emerald/10 text-emerald'
                  : 'border-white/10 text-muted hover:border-gold-dim hover:text-ivory'
              }`}
            >
              {t === 'all' ? 'All' : typeLabel[t]}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 size={26} className="animate-spin text-emerald" />
        </div>
      ) : visible.length === 0 ? (
        <div className="glass-panel flex flex-col items-center gap-3 p-14 text-center">
          <FolderOpen size={26} className="text-gold" />
          <p className="text-sm text-muted">
            {materials.length === 0
              ? 'Nothing saved yet. Create a reviewer, deck, or conversion to see it here.'
              : 'No materials match your search.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((m) => {
            const Icon = typeIcon[m.type] ?? FileText;
            const body = formatMaterialBody(m);
            const isOpen = expanded === m.id;
            return (
              <div key={m.id} className="metal-card overflow-hidden">
                <div className="flex items-center gap-4 p-5">
                  <div className="rounded-lg border border-gold-dim bg-obsidian/60 p-2.5 text-gold">
                    <Icon size={17} strokeWidth={1.5} />
                  </div>
                  <button
                    onClick={() => setExpanded(isOpen ? null : m.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-medium text-ivory">{m.title}</p>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-muted">
                      {typeLabel[m.type] ?? m.type}
                      {m.subject ? ` · ${m.subject}` : ''} ·{' '}
                      {new Date(m.created_at).toLocaleDateString()}
                    </p>
                  </button>
                  <button
                    onClick={() => removeMaterial(m.id)}
                    disabled={deleting === m.id}
                    className="rounded-lg p-2 text-muted transition-colors hover:bg-white/5 hover:text-red-400"
                    aria-label={`Delete ${m.title}`}
                  >
                    {deleting === m.id ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                  </button>
                </div>
                {isOpen && body && (
                  <div className="border-t border-white/5 bg-obsidian/50 px-5 py-4">
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-muted">
                      {body}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
