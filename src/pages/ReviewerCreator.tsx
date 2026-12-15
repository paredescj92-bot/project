import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpenCheck,
  Plus,
  Trash2,
  Save,
  Loader2,
  Check,
  FileText,
  Upload,
  Youtube,
  Palette,
  Sparkles,
  Layers,
  ListChecks,
  CalendarDays,
  Wand2,
  AlertCircle,
} from 'lucide-react';
import { extractTextFromFile, ACCEPTED_INPUT } from '@/lib/extract';
import {
  generateGuide,
  generatePlan,
  generateQuiz,
  generateCards,
  saveMaterial,
  saveFlashcardDeck,
  parseGuideSections,
  type GeneratedQuiz,
} from '@/lib/generator';
import { supabase, logStudyActivity, functionErrorMessage } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import QuizRunner from '@/components/QuizRunner';

type SourceTab = 'notes' | 'file' | 'youtube' | 'canva';

const sourceTabs: { key: SourceTab; label: string; icon: typeof FileText }[] = [
  { key: 'notes', label: 'Type or paste', icon: FileText },
  { key: 'file', label: 'Upload file', icon: Upload },
  { key: 'youtube', label: 'YouTube', icon: Youtube },
  { key: 'canva', label: 'Canva', icon: Palette },
];

type Transform = 'guide' | 'flashcards' | 'quiz' | 'plan';

const transforms: { key: Transform; label: string; desc: string; icon: typeof Sparkles }[] = [
  { key: 'guide', label: 'Study guide', desc: 'Key concepts, formulas, definitions and a summary.', icon: BookOpenCheck },
  { key: 'flashcards', label: 'Flashcards', desc: 'Q&A cards saved straight to a study-ready deck.', icon: Layers },
  { key: 'quiz', label: 'Practice quiz', desc: 'Multiple choice with instant feedback and scoring.', icon: ListChecks },
  { key: 'plan', label: 'Study plan', desc: 'A day-by-day plan based on your exam date or pace.', icon: CalendarDays },
];

export default function StudyGenerator() {
  const { userId } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<SourceTab>('notes');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [sections, setSections] = useState([{ id: 1, heading: '', body: '' }]);
  const [nextId, setNextId] = useState(2);
  const [extract, setExtract] = useState<{ text: string; name: string } | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractWarning, setExtractWarning] = useState('');
  const [ytUrl, setYtUrl] = useState('');
  const [ytBusy, setYtBusy] = useState(false);
  const [ytTranscript, setYtTranscript] = useState('');
  const [canvaUrl, setCanvaUrl] = useState('');
  const [canvaFile, setCanvaFile] = useState<File | null>(null);
  const [examDate, setExamDate] = useState('');
  const [pace, setPace] = useState('steady — 1 to 2 hours a day');
  const [busyTransform, setBusyTransform] = useState<Transform | null>(null);
  const [error, setError] = useState('');

  // generated results
  const [quiz, setQuiz] = useState<GeneratedQuiz | null>(null);
  const [planResult, setPlanResult] = useState<{ title: string; body: string } | null>(null);
  const [guideResult, setGuideResult] = useState<{ title: string; overview: string; body: string } | null>(null);
  const [savedFlashMsg, setSavedFlashMsg] = useState(false);

  // manual reviewer state
  const [savingManual, setSavingManual] = useState(false);
  const [savedManual, setSavedManual] = useState(false);
  const [manualError, setManualError] = useState('');

  function addSection() {
    setSections((s) => [...s, { id: nextId, heading: '', body: '' }]);
    setNextId((n) => n + 1);
  }

  function updateSection(id: number, field: 'heading' | 'body', val: string) {
    setSections((s) => s.map((sec) => (sec.id === id ? { ...sec, [field]: val } : sec)));
  }

  function removeSection(id: number) {
    setSections((s) => (s.length > 1 ? s.filter((sec) => sec.id !== id) : s));
  }

  async function saveManualReviewer(e: FormEvent) {
    e.preventDefault();
    setManualError('');
    const clean = sections.filter((s) => s.heading.trim() || s.body.trim());
    if (!title.trim()) {
      setManualError('Give your reviewer a title first.');
      return;
    }
    if (clean.length === 0) {
      setManualError('Add at least one section with content.');
      return;
    }
    setSavingManual(true);
    try {
      await saveMaterial(
        'reviewer',
        title.trim(),
        subject.trim() || null,
        { sections: clean.map((s) => ({ heading: s.heading.trim(), body: s.body.trim() })) },
      );
      if (userId) await logStudyActivity(userId, 'materials_created');
      setSavedManual(true);
      setTitle('');
      setSubject('');
      setSections([{ id: nextId, heading: '', body: '' }]);
      setNextId((n) => n + 1);
      setTimeout(() => setSavedManual(false), 2500);
    } catch (err) {
      setManualError(err instanceof Error ? err.message : 'The reviewer could not be saved.');
    } finally {
      setSavingManual(false);
    }
  }

  const sourceText = tab === 'notes' ? null : extract?.text ?? null;

  async function handleFilePicked(file: File | undefined) {
    if (!file) return;
    setError('');
    setExtractWarning('');
    setExtract(null);
    setExtracting(true);
    const result = await extractTextFromFile(file);
    setExtracting(false);
    if (result.warning) {
      setExtractWarning(result.warning);
      return;
    }
    if (!result.text.trim()) {
      setExtractWarning('No readable text was found in that file.');
      return;
    }
    setExtract({ text: result.text, name: file.name });
    if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ''));
  }

  async function importYouTube() {
    setError('');
    setExtractWarning('');
    setExtract(null);
    if (!ytUrl.trim()) {
      setExtractWarning('Paste a YouTube link first.');
      return;
    }
    setYtBusy(true);
    try {
      // 1) Local transcriber (captions, then Whisper) — available while running `npm run dev`.
      // 2) Fall back to the Supabase edge function (captions only).
      let data: { title?: string; author?: string; transcript?: string; error?: string } | null = null;
      let localError = '';
      // The endpoint only exists in the Vite dev server, so don't call it in production builds.
      if (import.meta.env.DEV) {
        try {
          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: ytUrl.trim() }),
          });
          const isJson = res.headers.get('content-type')?.includes('application/json');
          const body = isJson ? await res.json() : null;
          if (res.ok && body?.transcript) data = body;
          else if (body?.error) localError = String(body.error);
        } catch {
          // local endpoint unreachable — use the fallback below
        }
      }

      if (!data) {
        const { data: fnData, error: err } = await supabase.functions.invoke('youtube-import', {
          body: { url: ytUrl.trim() },
        });
        if (err) throw new Error(localError || (await functionErrorMessage(err)));
        if (!fnData || fnData.error) {
          throw new Error(
            localError || (typeof fnData?.error === 'string' ? fnData.error : 'The video could not be imported.'),
          );
        }
        data = fnData;
      }
      if (!data?.transcript) throw new Error('The video could not be imported.');
      setYtTranscript('');
      setExtract({
        text: `VIDEO: ${data.title}\nCHANNEL: ${data.author || 'Unknown'}\n\n${data.transcript}`,
        name: String(data.title ?? 'YouTube video'),
      });
      if (!title.trim()) setTitle(String(data.title ?? 'YouTube lecture'));
    } catch (e) {
      const reason = e instanceof Error ? e.message : 'The video could not be imported.';
      setExtractWarning(`${reason} You can still paste the transcript into the box below (on YouTube: ··· menu → Show transcript).`);
    } finally {
      setYtBusy(false);
    }
  }

  async function handleCanvaFile(file: File | undefined) {
    if (!file) return;
    setCanvaFile(file);
    await handleFilePicked(file);
  }

  const hasSource =
    (tab === 'notes' && sections.some((s) => s.heading.trim() || s.body.trim())) ||
    (tab !== 'notes' && !!sourceText?.trim());

  function currentContent(): string {
    if (tab === 'notes') {
      return sections
        .filter((s) => s.heading.trim() || s.body.trim())
        .map((s) => `${s.heading ? `${s.heading}\n` : ''}${s.body}`)
        .join('\n\n');
    }
    return sourceText ?? '';
  }

  async function runTransform(t: Transform) {
    setError('');
    setQuiz(null);
    setPlanResult(null);
    setGuideResult(null);
    setSavedFlashMsg(false);
    if (!hasSource) {
      setError('Add some content first — type notes, upload a file, or import a video.');
      return;
    }
    setBusyTransform(t);
    const content = currentContent();
    try {
      if (t === 'guide') {
        const g = await generateGuide(content, subject.trim());
        setGuideResult(g);
      } else if (t === 'flashcards') {
        const { cards } = await generateCards(content, 10);
        const deckTitle = (title.trim() || 'Generated deck') + ' — Flashcards';
        await saveFlashcardDeck(deckTitle, subject.trim() || null, cards);
        setSavedFlashMsg(true);
        setTimeout(() => setSavedFlashMsg(false), 4000);
      } else if (t === 'quiz') {
        const q = await generateQuiz(content, 8);
        setQuiz(q);
      } else {
        const context = [
          examDate ? `Exam date: ${examDate}` : '',
          pace ? `Target pace: ${pace}` : '',
        ]
          .filter(Boolean)
          .join('. ');
        const body = await generatePlan(content, context);
        setPlanResult({ title: 'Study plan', body });
      }
      if (userId) {
        await logStudyActivity(userId, 'ai_queries');
        if (t === 'flashcards') await logStudyActivity(userId, 'materials_created');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The AI request failed.');
    } finally {
      setBusyTransform(null);
    }
  }

  async function saveGenerated(kind: 'guide' | 'quiz' | 'plan') {
    setError('');
    try {
      if (kind === 'guide' && guideResult) {
        const body = guideResult.body.replace(/^TITLE:.*$/m, '').trim();
        await saveMaterial('reviewer', guideResult.title, subject.trim() || null, {
          overview: guideResult.overview,
          sections: parseGuideSections(body),
          source: 'ai-generated',
        });
        setGuideResult(null);
      } else if (kind === 'quiz' && quiz) {
        await saveMaterial('quiz', `${title.trim() || 'Practice'} quiz`, subject.trim() || null, {
          questions: quiz.questions,
          source: 'ai-generated',
        });
        setQuiz(null);
      } else if (kind === 'plan' && planResult) {
        await saveMaterial('plan', `${title.trim() || 'Study'} plan`, subject.trim() || null, {
          text: planResult.body,
          exam_date: examDate || null,
          source: 'ai-generated',
        });
        setPlanResult(null);
      } else {
        return;
      }
      if (userId) await logStudyActivity(userId, 'materials_created');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The material could not be saved.');
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <p className="section-label mb-2">Study tool · 01</p>
        <h1 className="font-display text-3xl text-ivory sm:text-4xl">Study Generator</h1>
        <p className="mt-2 max-w-2xl leading-relaxed text-muted">
          Bring in material from anywhere — typed notes, files, lectures, slides — then turn it into
          guides, flashcards, quizzes and study plans with one click.
        </p>
      </div>

      {(error || manualError) && (
        <div role="alert" className="rounded-lg border border-red-900/50 bg-red-950/40 px-4 py-3 text-sm text-red-300">
          {error || manualError}
        </div>
      )}

      {/* source tabs */}
      <div className="glass-panel p-6 sm:p-8">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="gen-title" className="input-label">Material title</label>
            <input
              id="gen-title"
              type="text"
              className="input-field"
              placeholder="e.g. Thermodynamics — Second Law"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="gen-subject" className="input-label">Subject (optional)</label>
            <input
              id="gen-subject"
              type="text"
              className="input-field"
              placeholder="e.g. Mechanical Engineering"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {sourceTabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => {
                setTab(key);
                setManualError('');
              }}
              className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm transition-all duration-200 ${
                tab === key
                  ? 'border-emerald bg-emerald/10 text-emerald shadow-emerald-glow'
                  : 'border-white/10 text-muted hover:border-gold-dim hover:text-ivory'
              }`}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>

        {/* Shared by the File and Canva tabs; it must live outside the per-tab blocks so the ref is always set. */}
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_INPUT}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ''; // allow re-picking the same file
            void (tab === 'canva' ? handleCanvaFile(file) : handleFilePicked(file));
          }}
        />

        <div className="mt-6">
          {tab === 'notes' && (
            <div className="space-y-5">
              {sections.map((sec, idx) => (
                <div key={sec.id} className="rounded-xl border border-white/5 bg-obsidian/40 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="font-mono text-xs uppercase tracking-widest text-muted">
                      Section {idx + 1}
                    </span>
                    {sections.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSection(sec.id)}
                        className="rounded-lg p-1.5 text-muted transition-colors hover:bg-white/5 hover:text-red-400"
                        aria-label={`Remove section ${idx + 1}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <div className="space-y-3">
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Section heading (e.g. Kelvin-Planck statement)"
                      value={sec.heading}
                      onChange={(e) => updateSection(sec.id, 'heading', e.target.value)}
                      aria-label={`Section ${idx + 1} heading`}
                    />
                    <textarea
                      rows={4}
                      className="input-field resize-y leading-relaxed"
                      placeholder="Key concepts, formulas and explanations..."
                      value={sec.body}
                      onChange={(e) => updateSection(sec.id, 'body', e.target.value)}
                      aria-label={`Section ${idx + 1} notes`}
                    />
                  </div>
                </div>
              ))}
              <button type="button" onClick={addSection} className="btn-ghost border border-dashed border-white/15">
                <Plus size={15} /> Add section
              </button>
            </div>
          )}

          {tab !== 'notes' && (
            <div className="space-y-4">
              {tab === 'file' && (
                <>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-white/15 bg-obsidian/40 px-4 py-10 text-center transition-colors hover:border-emerald/40"
                  >
                    <Upload size={22} className="text-gold" />
                    <span className="text-sm text-ivory">
                      {extract ? 'Choose a different file' : 'Click to choose a file'}
                    </span>
                    <span className="text-xs text-muted">PDF, DOCX, PPTX, TXT, MD or CSV · max 25 MB</span>
                  </button>
                </>
              )}

              {tab === 'youtube' && (
                <div className="space-y-3">
                  <label htmlFor="yt-url" className="input-label">YouTube link</label>
                  <div className="flex gap-2">
                    <input
                      id="yt-url"
                      type="url"
                      className="input-field"
                      placeholder="https://www.youtube.com/watch?v=..."
                      value={ytUrl}
                      onChange={(e) => setYtUrl(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => void importYouTube()}
                      disabled={ytBusy}
                      className="btn-secondary shrink-0 !px-4 !py-2"
                    >
                      {ytBusy ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />}
                      Import
                    </button>
                  </div>
                  <label htmlFor="yt-transcript" className="input-label">Or paste the transcript</label>
                  <textarea
                    id="yt-transcript"
                    rows={6}
                    className="input-field resize-y leading-relaxed"
                    placeholder="Paste the video transcript or your lecture notes here..."
                    value={ytTranscript}
                    onChange={(e) => {
                      const text = e.target.value;
                      setYtTranscript(text);
                      setExtractWarning('');
                      setExtract(
                        text.trim()
                          ? { text, name: ytUrl.trim() || 'Pasted transcript' }
                          : null,
                      );
                    }}
                  />
                  <p className="text-xs leading-relaxed text-muted">
                    Auto-import tries to fetch the lecture transcript, but YouTube often blocks it. Pasting the transcript always works. Videos
                    without captions cannot be imported.
                  </p>
                </div>
              )}

              {tab === 'canva' && (
                <div className="space-y-3">
                  <label htmlFor="canva-url" className="input-label">Canva design link</label>
                  <input
                    id="canva-url"
                    type="url"
                    className="input-field"
                    placeholder="https://www.canva.com/design/..."
                    value={canvaUrl}
                    onChange={(e) => setCanvaUrl(e.target.value)}
                  />
                  <p className="text-xs leading-relaxed text-muted">
                    Canva keeps designs private, so text can only be read from an export. Export your
                    design as PDF or PPTX and upload it below. The link above is just a note for
                    yourself and is not read.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-white/15 bg-obsidian/40 px-4 py-8 text-center transition-colors hover:border-emerald/40"
                  >
                    <Palette size={20} className="text-gold" />
                    <span className="text-sm text-ivory">
                      {canvaFile ? canvaFile.name : 'Upload your Canva export (PDF, PPTX)'}
                    </span>
                    <span className="text-xs text-muted">
                      Image exports cannot be read — export as PDF or PPTX instead
                    </span>
                  </button>
                </div>
              )}

              {extracting && (
                <p className="flex items-center gap-2 text-sm text-emerald">
                  <Loader2 size={14} className="animate-spin" /> Reading your file…
                </p>
              )}

              {extractWarning && (
                <div className="flex items-start gap-2.5 rounded-lg border border-gold-dim/60 bg-obsidian/60 px-4 py-3 text-sm text-gold">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>{extractWarning}</span>
                </div>
              )}

              {extract && !extracting && (
                <div className="rounded-xl border border-emerald/30 bg-emerald/5 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ivory">{extract.name}</p>
                      <p className="font-mono text-[10px] uppercase tracking-widest text-emerald">
                        {extract.text.trim().split(/\s+/).length} words imported
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setExtract(null);
                        setExtractWarning('');
                        if (tab === 'canva') setCanvaFile(null);
                      }}
                      className="rounded-lg p-1.5 text-muted transition-colors hover:bg-white/5 hover:text-red-400"
                      aria-label="Remove imported content"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <pre className="mt-3 max-h-40 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-muted">
                    {extract.text.slice(0, 2000)}
                    {extract.text.length > 2000 ? '…' : ''}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* one-click transformations */}
      <div>
        <h2 className="mb-1 font-display text-xl text-ivory">One-click study transformations</h2>
        <p className="mb-4 text-sm text-muted">
          {hasSource
            ? 'Pick what to generate from your material.'
            : 'Add material above first, then pick what to generate.'}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {transforms.map(({ key, label, desc, icon: Icon }) => (
            <div key={key} className="metal-card p-5">
              <div className="flex items-start gap-3">
                <div className="rounded-lg border border-gold-dim bg-obsidian/60 p-2.5 text-gold">
                  <Icon size={17} strokeWidth={1.5} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-ivory">{label}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{desc}</p>
                </div>
              </div>
              {key === 'plan' && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="exam-date" className="input-label">Exam date (optional)</label>
                    <input
                      id="exam-date"
                      type="date"
                      className="input-field !py-2"
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="pace" className="input-label">Target pace</label>
                    <select
                      id="pace"
                      className="input-field !py-2"
                      value={pace}
                      onChange={(e) => setPace(e.target.value)}
                    >
                      <option value="light — 30 minutes a day" className="bg-charcoal">Light · 30 min/day</option>
                      <option value="steady — 1 to 2 hours a day" className="bg-charcoal">Steady · 1–2 h/day</option>
                      <option value="intense — 3 or more hours a day" className="bg-charcoal">Intense · 3+ h/day</option>
                    </select>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => void runTransform(key)}
                disabled={busyTransform !== null || !hasSource}
                className="btn-primary mt-4 w-full !py-2 !text-xs"
              >
                {busyTransform === key ? (
                  <><Loader2 size={14} className="animate-spin" /> Generating…</>
                ) : key === 'flashcards' && savedFlashMsg ? (
                  <><Check size={14} /> Deck saved — ready to study</>
                ) : (
                  <><Sparkles size={14} /> Generate</>
                )}
              </button>
            </div>
          ))}
        </div>
        {savedFlashMsg && (
          <p className="mt-4 text-center text-sm text-emerald">
            Flashcards saved to your decks —{' '}
            <Link to="/flashcards" className="underline transition-colors hover:text-gold-soft">
              open Flashcard Maker to study them
            </Link>
            .
          </p>
        )}
      </div>

      {/* generated quiz */}
      {quiz && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-ivory">Practice quiz</h2>
            <button onClick={() => void saveGenerated('quiz')} className="btn-secondary !py-2 !text-xs">
              <Save size={14} /> Save to materials
            </button>
          </div>
          <QuizRunner quiz={quiz} />
        </div>
      )}

      {/* generated guide */}
      {guideResult && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-ivory">{guideResult.title}</h2>
            <button onClick={() => void saveGenerated('guide')} className="btn-secondary !py-2 !text-xs">
              <Save size={14} /> Save to materials
            </button>
          </div>
          <div className="glass-panel p-6 sm:p-8">
            {guideResult.overview && (
              <p className="mb-5 border-l-2 border-gold-dim pl-4 text-sm leading-relaxed text-muted">
                {guideResult.overview}
              </p>
            )}
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-ivory">
              {guideResult.body.replace(/^TITLE:.*$/m, '').replace(/^OVERVIEW:[\s\S]*?(?=\n[A-Z ]{3,}:|$)/m, '').trim()}
            </pre>
          </div>
        </div>
      )}

      {/* generated plan */}
      {planResult && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-ivory">{planResult.title}</h2>
            <button onClick={() => void saveGenerated('plan')} className="btn-secondary !py-2 !text-xs">
              <Save size={14} /> Save to materials
            </button>
          </div>
          <div className="glass-panel p-6 sm:p-8">
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-ivory">
              {planResult.body}
            </pre>
          </div>
        </div>
      )}

      {/* manual reviewer save (notes tab) */}
      {tab === 'notes' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gold-dim/50 bg-charcoal/60 px-5 py-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted">
            {sections.filter((s) => s.heading.trim() || s.body.trim()).length} section(s) drafted · save as a reviewer or generate above
          </p>
          <button
            type="button"
            onClick={(e) => void saveManualReviewer(e as unknown as FormEvent)}
            disabled={savingManual}
            className="btn-primary"
          >
            {savingManual ? (
              <Loader2 size={16} className="animate-spin" />
            ) : savedManual ? (
              <><Check size={16} /> Saved</>
            ) : (
              <><Save size={16} /> Save reviewer</>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
