import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Send,
  Loader2,
  Save,
  Trash2,
  Check,
  History,
  Plus,
  MessageSquare,
} from 'lucide-react';
import { supabase, logStudyActivity, functionErrorMessage, type Material } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';

type Message = { role: 'user' | 'assistant'; content: string };

const suggestions = [
  'Explain the difference between stress and strain.',
  'Walk me through solving a projectile motion problem.',
  'Summarize the laws of thermodynamics.',
  'Give me 5 exam tips for dynamics.',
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

export default function StudyAssistant() {
  const { userId } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<Material[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userId) return;
    (async () => {
      const { data } = await supabase
        .from('materials')
        .select('*')
        .eq('type', 'chat')
        .order('created_at', { ascending: false })
        .limit(20);
      setSessions((data as Material[]) ?? []);
    })();
  }, [userId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  async function loadSession(s: Material) {
    const content = s.content as { messages?: Message[] } | null;
    const msgs = content?.messages;
    if (!Array.isArray(msgs)) return;
    setMessages(msgs.filter((m) => m && (m.role === 'user' || m.role === 'assistant')));
    setSessionId(s.id);
    setError('');
    setShowHistory(false);
  }

  function newChat() {
    setMessages([]);
    setSessionId(null);
    setError('');
    setSaved(false);
  }

  async function persist(messagesToSave: Message[]) {
    if (!userId || messagesToSave.length === 0) return;
    const firstUser = messagesToSave.find((m) => m.role === 'user');
    const title = (firstUser?.content ?? 'AI conversation').slice(0, 80);
    if (sessionId) {
      await supabase
        .from('materials')
        .update({ content: { messages: messagesToSave } })
        .eq('id', sessionId);
    } else {
      const { data } = await supabase
        .from('materials')
        .insert({ title, type: 'chat', content: { messages: messagesToSave } })
        .select('id')
        .maybeSingle();
      if (data) {
        setSessionId((data as { id: string }).id);
        await logStudyActivity(userId, 'materials_created');
      }
    }
    const { data } = await supabase
      .from('materials')
      .select('*')
      .eq('type', 'chat')
      .order('created_at', { ascending: false })
      .limit(20);
    setSessions((data as Material[]) ?? []);
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    setError('');
    const nextMessages: Message[] = [...messages, { role: 'user', content }];
    setMessages(nextMessages);
    setInput('');
    setBusy(true);

    try {
      const { data, error: invokeErr } = await supabase.functions.invoke('ai-study-assistant', {
        body: { messages: nextMessages },
      });
      if (invokeErr) {
        throw new Error(await functionErrorMessage(invokeErr));
      }
      if (!data || typeof data.reply !== 'string' || !data.reply) {
        throw new Error(data?.error ?? 'Unexpected response from the AI service.');
      }
      const withReply: Message[] = [...nextMessages, { role: 'assistant', content: data.reply }];
      setMessages(withReply);
      if (userId) {
        await logStudyActivity(userId, 'ai_queries');
        await persist(withReply);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setError(
        msg.includes('not configured')
          ? 'The AI service is not configured yet. The GEMINI_API_KEY secret is missing in Supabase.'
          : msg,
      );
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  async function saveNow() {
    if (messages.length === 0 || saving) return;
    setSaving(true);
    const firstUser = messages.find((m) => m.role === 'user');
    const title = (firstUser?.content ?? 'AI conversation').slice(0, 80);
    let updateFailed = false;
    if (sessionId) {
      const { error: err } = await supabase
        .from('materials')
        .update({ content: { messages } })
        .eq('id', sessionId);
      updateFailed = !!err;
    }
    if (!sessionId || updateFailed) {
      // create a row if the session was never persisted (or the update was rejected)
      const { data, error: insErr } = await supabase
        .from('materials')
        .insert({ title, type: 'chat', content: { messages } })
        .select('id')
        .maybeSingle();
      if (insErr || !data) {
        setError(insErr?.message ?? 'The chat could not be saved. Please try again.');
        setSaving(false);
        return;
      }
      setSessionId((data as { id: string }).id);
    }
    if (userId) await logStudyActivity(userId, 'materials_created');
    const { data: refreshed } = await supabase
      .from('materials')
      .select('*')
      .eq('type', 'chat')
      .order('created_at', { ascending: false })
      .limit(20);
    setSessions((refreshed as Material[]) ?? []);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-7rem)] max-w-4xl flex-col space-y-6 lg:h-[calc(100vh-9rem)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="section-label mb-2">Study tool</p>
          <h1 className="font-display text-3xl text-ivory sm:text-4xl">AI Study Assistant</h1>
          <p className="mt-2 text-muted">Ask anything about your engineering material.</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button
            onClick={newChat}
            className="btn-secondary !px-4 !py-2 !text-xs"
          >
            <Plus size={14} /> New chat
          </button>
          <button
            onClick={() => setShowHistory((s) => !s)}
            className="btn-secondary !px-4 !py-2 !text-xs"
          >
            <History size={14} /> History
          </button>
          {messages.length > 0 && (
            <>
              <button onClick={saveNow} disabled={saving} className="btn-secondary !px-4 !py-2 !text-xs">
                {saving ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : saved ? (
                  <><Check size={14} /> Saved</>
                ) : (
                  <><Save size={14} /> Save</>
                )}
              </button>
              <button
                onClick={newChat}
                className="btn-ghost border border-white/10 !px-3 !py-2"
                aria-label="Clear conversation"
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
        </div>
      </div>

      {showHistory && (
        <div className="glass-panel max-h-64 overflow-y-auto p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-gold">
              <MessageSquare size={12} /> Past sessions
            </p>
            <Link
              to="/materials"
              className="text-xs text-emerald transition-colors hover:text-gold-soft"
            >
              View all in library
            </Link>
          </div>
          {sessions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              No past conversations yet. Chats you send are saved here automatically.
            </p>
          ) : (
            <ul className="space-y-2">
              {sessions.map((s) => (
                <li key={s.id}>
                  <button
                    onClick={() => void loadSession(s)}
                    className={`w-full rounded-lg border px-4 py-3 text-left transition-all duration-200 ${
                      sessionId === s.id
                        ? 'border-emerald/40 bg-emerald/10'
                        : 'border-white/10 bg-obsidian/60 hover:border-gold-dim hover:bg-white/5'
                    }`}
                  >
                    <p className="truncate text-sm text-ivory">{s.title}</p>
                    <p className="mt-0.5 font-mono text-[9px] uppercase tracking-widest text-muted">
                      {timeAgo(s.created_at)}
                      {sessionId === s.id ? ' · loaded' : ''}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="glass-panel flex flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          {messages.length === 0 && !busy && (
            <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
              <div className="rounded-2xl border border-gold-dim bg-obsidian/60 p-4 text-gold">
                <Sparkles size={26} strokeWidth={1.5} />
              </div>
              <div>
                <p className="font-display text-xl text-ivory">How can I help you study?</p>
                <p className="mt-1 text-sm text-muted">Start with one of these, or ask your own question.</p>
              </div>
              <div className="grid w-full max-w-lg gap-2 sm:grid-cols-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => void send(s)}
                    className="rounded-lg border border-white/10 bg-obsidian/60 px-4 py-3 text-left text-sm text-muted transition-all duration-200 hover:border-emerald/40 hover:text-ivory"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-5 py-3.5 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-emerald/15 border border-emerald/30 text-ivory'
                    : 'bg-obsidian/80 border border-gold-dim/50 text-ivory'
                }`}
              >
                <p className="mb-1 font-mono text-[10px] uppercase tracking-widest text-muted">
                  {m.role === 'user' ? 'You' : 'EngiMate AI'}
                </p>
                <p className="whitespace-pre-wrap">{m.content}</p>
              </div>
            </div>
          ))}

          {busy && (
            <div className="flex justify-start">
              <div className="rounded-2xl border border-gold-dim/50 bg-obsidian/80 px-5 py-3.5">
                <Loader2 size={16} className="animate-spin text-emerald" />
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-900/50 bg-red-950/40 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        <form onSubmit={onSubmit} className="border-t border-gold-dim/40 bg-charcoal/60 p-4">
          <div className="flex items-end gap-3">
            <textarea
              rows={1}
              className="input-field max-h-32 flex-1 resize-none"
              placeholder="Ask a question about your material..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              aria-label="Message"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="btn-primary !px-4 !py-3"
              aria-label="Send message"
            >
              <Send size={16} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
