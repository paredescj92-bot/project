import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calculator,
  BookOpenCheck,
  Layers,
  Sparkles,
  ArrowRight,
  Loader2,
  Clock,
  Activity,
  MessageSquare,
  Database,
  TrendingUp,
} from 'lucide-react';
import { supabase, type Material, type FlashcardDeck, type StudyActivity } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';

const tools = [
  {
    to: '/converter',
    icon: Calculator,
    title: 'Unit Converter',
    desc: 'SI, imperial, pressure, energy and thermodynamic conversions.',
  },
  {
    to: '/reviewer',
    icon: BookOpenCheck,
    title: 'Reviewer Creator',
    desc: 'Turn lecture notes into structured, exam-ready reviewers.',
  },
  {
    to: '/flashcards',
    icon: Layers,
    title: 'Flashcard Maker',
    desc: 'Build decks and drill them in focused study sessions.',
  },
  {
    to: '/assistant',
    icon: Sparkles,
    title: 'AI Study Assistant',
    desc: 'Explanations, worked problems and instant summaries.',
  },
];

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  gold = false,
}: {
  label: string;
  value: number | string;
  sub?: string;
  icon: typeof Database;
  gold?: boolean;
}) {
  return (
    <div className="metal-card group relative overflow-hidden p-5 transition-all duration-300 hover:border-emerald/30">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">{label}</p>
          <p
            className={`mt-2 text-3xl font-semibold tabular-nums ${
              gold ? 'text-gold' : 'text-emerald'
            }`}
          >
            {value}
          </p>
          {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
        </div>
        <div
          className={`rounded-lg border p-2 transition-colors duration-300 ${
            gold
              ? 'border-gold-dim bg-obsidian/60 text-gold'
              : 'border-emerald/20 bg-obsidian/60 text-emerald'
          }`}
        >
          <Icon size={17} strokeWidth={1.5} />
        </div>
      </div>
      <span
        className={`pointer-events-none absolute -bottom-8 -right-8 h-20 w-20 rounded-full blur-2xl ${
          gold ? 'bg-gold/10' : 'bg-emerald/10'
        }`}
        aria-hidden="true"
      />
    </div>
  );
}

function Panel({
  title,
  action,
  children,
  className = '',
}: {
  title: string;
  action?: { to: string; label: string };
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`metal-card overflow-hidden ${className}`}>
      <header className="flex items-center justify-between border-b border-white/5 px-5 py-4">
        <h2 className="flex items-center gap-2 font-display text-lg text-ivory">
          <span className="h-3 w-1 rounded-full bg-emerald shadow-emerald-glow" aria-hidden="true" />
          {title}
        </h2>
        {action && (
          <Link
            to={action.to}
            className="flex items-center gap-1 text-xs text-emerald transition-colors hover:text-gold-soft"
          >
            {action.label} <ArrowRight size={12} />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

function EmptyRow({ text }: { text: string }) {
  return <p className="px-5 py-8 text-center text-sm text-muted">{text}</p>;
}

export default function Dashboard() {
  const { userId, profile, loading } = useAuth();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [activity, setActivity] = useState<StudyActivity[]>([]);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId) return;
    (async () => {
      const [matRes, deckRes, actRes] = await Promise.all([
        supabase
          .from('materials')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(30),
        supabase
          .from('flashcard_decks')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('study_activity')
          .select('*')
          .order('activity_date', { ascending: false })
          .limit(14),
      ]);
      if (matRes.error || deckRes.error || actRes.error) {
        setError('Some dashboard data could not be loaded. Please refresh the page.');
      }
      setMaterials((matRes.data as Material[]) ?? []);
      setDecks((deckRes.data as FlashcardDeck[]) ?? []);
      setActivity((actRes.data as StudyActivity[]) ?? []);
      setFetching(false);
    })();
  }, [userId]);

  const reviewers = materials.filter((m) => m.type === 'reviewer');
  const chats = materials.filter((m) => m.type === 'chat');
  const totalCards = decks.reduce((sum, d) => sum + d.card_count, 0);
  const totals = activity.reduce(
    (acc, a) => ({
      materials: acc.materials + a.materials_created,
      cards: acc.cards + a.cards_reviewed,
      ai: acc.ai + a.ai_queries,
    }),
    { materials: 0, cards: 0, ai: 0 },
  );

  // study hours estimate: ~20 reviews ≈ 1 hour of active study
  const studyHours = (totals.cards + totals.ai) / 20;
  const peak = Math.max(1, ...activity.map((a) => a.cards_reviewed + a.ai_queries + a.materials_created * 2));
  const last7 = activity.slice(0, 7).reverse();
  const activeDays = activity.filter(
    (a) => a.cards_reviewed + a.ai_queries + a.materials_created > 0,
  ).length;

  const recentChats = chats.slice(0, 4);
  const recentMaterials = materials.slice(0, 5);

  const firstName = profile?.display_name?.split(' ')[0];

  if (loading || fetching) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 size={28} className="animate-spin text-emerald" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* welcome banner */}
      <div className="glass-panel relative overflow-hidden p-6 sm:p-8">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-emerald/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <p className="section-label mb-2">Command center · Online</p>
            <h1 className="font-display text-3xl text-ivory sm:text-4xl">
              Welcome back{firstName ? `, ${firstName}` : ''}.
            </h1>
            <p className="mt-2 max-w-xl text-muted">
              {activeDays > 0
                ? `You've studied on ${activeDays} of the last 14 days. All systems ready for today's session.`
                : 'All systems ready. Launch a tool below to begin your first session.'}
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-gold-dim bg-obsidian/60 px-5 py-4">
            <TrendingUp size={20} className="text-gold" />
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">Study hours</p>
              <p className="text-2xl font-semibold tabular-nums text-gold">{studyHours.toFixed(1)}</p>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-900/50 bg-red-950/40 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* statistics strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Reviewers created"
          value={reviewers.length}
          sub={`${totals.materials} materials this period`}
          icon={BookOpenCheck}
        />
        <StatCard
          label="Flashcard decks"
          value={decks.length}
          sub={`${totalCards} total cards`}
          icon={Layers}
        />
        <StatCard
          label="AI conversations"
          value={chats.length}
          sub={`${totals.ai} queries logged`}
          icon={MessageSquare}
          gold
        />
        <StatCard
          label="Cards reviewed"
          value={totals.cards}
          sub="Across all study sessions"
          icon={Database}
          gold
        />
      </div>

      {/* tools */}
      <div>
        <h2 className="mb-4 font-display text-xl text-ivory">Engineering tools</h2>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {tools.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              className="metal-card group relative overflow-hidden p-6 transition-all duration-300 hover:border-emerald/40 hover:shadow-emerald-glow hover:-translate-y-0.5"
            >
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald/60 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                aria-hidden="true"
              />
              <div className="mb-4 inline-flex rounded-xl border border-gold-dim bg-obsidian/60 p-3 text-gold transition-colors duration-300 group-hover:text-emerald">
                <t.icon size={20} strokeWidth={1.5} />
              </div>
              <h3 className="font-display text-lg text-ivory">{t.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{t.desc}</p>
              <p className="mt-4 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-emerald opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                Launch <ArrowRight size={12} />
              </p>
            </Link>
          ))}
        </div>
      </div>

      {/* progress + AI history */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Panel
          title="Study progress"
          action={{ to: '/materials', label: 'Library' }}
          className="lg:col-span-3"
        >
          <div className="p-5">
            {activity.length === 0 ? (
              <EmptyRow text="No activity logged yet. Study a deck or ask the AI assistant to see your progress here." />
            ) : (
              <>
                <div className="flex items-end justify-between gap-2 sm:gap-3">
                  {last7.map((a) => {
                    const load = a.cards_reviewed + a.ai_queries + a.materials_created * 2;
                    const h = Math.max(8, Math.round((load / peak) * 100));
                    const d = new Date(a.activity_date);
                    return (
                      <div key={a.id} className="flex flex-1 flex-col items-center gap-2">
                        <span className="font-mono text-[10px] text-muted">{load}</span>
                        <div className="flex h-28 w-full items-end">
                          <div
                            className="w-full rounded-t-md bg-gradient-to-t from-emerald-deep via-emerald to-emerald/70 transition-all duration-500"
                            style={{ height: `${h}%` }}
                          />
                        </div>
                        <span className="font-mono text-[9px] uppercase tracking-wider text-muted">
                          {d.toLocaleDateString(undefined, { weekday: 'short' })}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="gold-rule my-4" />
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-lg font-semibold tabular-nums text-emerald">{totals.materials}</p>
                    <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted">Materials</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold tabular-nums text-emerald">{totals.cards}</p>
                    <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted">Reviews</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold tabular-nums text-emerald">{totals.ai}</p>
                    <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted">AI queries</p>
                  </div>
                </div>
              </>
            )}
          </div>
        </Panel>

        <Panel
          title="AI conversation history"
          action={{ to: '/assistant', label: 'Open' }}
          className="lg:col-span-2"
        >
          {recentChats.length === 0 ? (
            <EmptyRow text="No saved conversations yet. Chats you save from the AI assistant appear here." />
          ) : (
            <ul className="divide-y divide-white/5">
              {recentChats.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3.5">
                  <div className="rounded-lg border border-gold-dim bg-obsidian/60 p-2 text-gold">
                    <MessageSquare size={14} strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-ivory">{c.title}</p>
                    <p className="font-mono text-[9px] uppercase tracking-widest text-muted">
                      {timeAgo(c.created_at)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* recent activity */}
      <Panel
        title="Recent study activity"
        action={{ to: '/materials', label: 'View all' }}
      >
        {recentMaterials.length === 0 ? (
          <EmptyRow text="Nothing yet. Create a reviewer, save a conversion, or build a deck to populate your activity feed." />
        ) : (
          <ul className="divide-y divide-white/5">
            {recentMaterials.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-4 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="rounded-lg border border-white/10 bg-obsidian/60 p-2 text-emerald">
                    <Activity size={14} strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ivory">{m.title}</p>
                    <p className="font-mono text-[9px] uppercase tracking-widest text-muted">
                      {m.type}
                      {m.subject ? ` · ${m.subject}` : ''}
                    </p>
                  </div>
                </div>
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
                  <Clock size={12} /> {timeAgo(m.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* decks overview */}
      {decks.length > 0 && (
        <Panel title="Flashcard decks" action={{ to: '/flashcards', label: 'Open maker' }}>
          <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
            {decks.slice(0, 6).map((d) => (
              <Link
                key={d.id}
                to="/flashcards"
                className="group rounded-xl border border-white/5 bg-obsidian/60 p-4 transition-all duration-300 hover:border-emerald/30 hover:bg-emerald/5"
              >
                <div className="flex items-center justify-between">
                  <p className="truncate font-display text-ivory">{d.title}</p>
                  <span className="ml-3 shrink-0 rounded-md border border-gold-dim px-2 py-0.5 font-mono text-[10px] text-gold">
                    {d.card_count}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  {d.subject ?? 'General'} · {timeAgo(d.created_at)}
                </p>
              </Link>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
