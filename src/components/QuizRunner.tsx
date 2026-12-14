import { useState } from 'react';
import type { GeneratedQuiz } from '@/lib/generator';
import { CheckCircle2, XCircle, RotateCcw, Award } from 'lucide-react';

type Answers = Record<number, number>;

export default function QuizRunner({ quiz }: { quiz: GeneratedQuiz }) {
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [finished, setFinished] = useState(false);

  const q = quiz.questions[current];
  const picked = answers[current];
  const total = quiz.questions.length;
  const score = quiz.questions.reduce((n, qq, i) => n + (answers[i] === qq.answer ? 1 : 0), 0);

  function choose(idx: number) {
    if (picked !== undefined) return;
    setAnswers((a) => ({ ...a, [current]: idx }));
  }

  function next() {
    if (current + 1 < total) setCurrent(current + 1);
    else setFinished(true);
  }

  function restart() {
    setAnswers({});
    setCurrent(0);
    setFinished(false);
  }

  if (finished) {
    const pct = Math.round((score / total) * 100);
    const message =
      pct === 100
        ? 'Flawless. You know this material.'
        : pct >= 80
          ? 'Strong grasp — review the misses and you are exam ready.'
          : pct >= 50
            ? 'Decent base. Revisit the explanations below, then run it again.'
            : 'Time to restudy this material, then retake the quiz.';
    return (
      <div className="glass-panel p-8 text-center space-y-5">
        <div className="mx-auto w-fit rounded-2xl border border-gold-dim bg-obsidian/60 p-4 text-gold">
          <Award size={26} strokeWidth={1.5} />
        </div>
        <div>
          <p className="font-display text-4xl text-ivory">
            {score} / {total}
          </p>
          <p className="mt-1 font-mono text-xs uppercase tracking-[0.25em] text-muted">
            Score · {pct}%
          </p>
        </div>
        <p className="text-sm text-muted max-w-md mx-auto leading-relaxed">{message}</p>

        <div className="space-y-4 text-left">
          {quiz.questions.map((qq, i) => {
            const correct = answers[i] === qq.answer;
            return (
              <div key={i} className="rounded-xl border border-white/10 bg-obsidian/60 p-4">
                <div className="flex items-start gap-2.5">
                  {correct ? (
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald" />
                  ) : (
                    <XCircle size={16} className="mt-0.5 shrink-0 text-red-400" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ivory">{qq.question}</p>
                    <p className="mt-1 text-xs text-muted">
                      Correct: <span className="text-emerald">{qq.choices[qq.answer]}</span>
                      {!correct && answers[i] !== undefined && (
                        <>
                          {' '}· Your pick: <span className="text-red-400">{qq.choices[answers[i]]}</span>
                        </>
                      )}
                    </p>
                    {qq.explanation && (
                      <p className="mt-2 text-xs leading-relaxed text-muted border-l-2 border-gold-dim pl-3">
                        {qq.explanation}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button onClick={restart} className="btn-primary">
          <RotateCcw size={15} /> Retake quiz
        </button>
      </div>
    );
  }

  return (
    <div className="glass-panel p-6 sm:p-8 space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between font-mono text-xs text-muted">
          <span>
            QUESTION {current + 1} / {total}
          </span>
          <span className="text-gold">Score {score}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full border border-white/10 bg-obsidian">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-deep to-emerald shadow-emerald-glow transition-all duration-500"
            style={{ width: `${(Object.keys(answers).length / total) * 100}%` }}
          />
        </div>
      </div>

      <p className="text-lg leading-relaxed text-ivory">{q.question}</p>

      <div className="space-y-2.5">
        {q.choices.map((c, i) => {
          const isPicked = picked === i;
          const isAnswer = i === q.answer;
          const revealed = picked !== undefined;
          let cls = 'border-white/10 bg-obsidian/60 hover:border-emerald/40 hover:bg-white/5';
          if (revealed && isAnswer) cls = 'border-emerald/60 bg-emerald/10';
          else if (revealed && isPicked && !isAnswer) cls = 'border-red-500/50 bg-red-950/40';
          else if (revealed) cls = 'border-white/10 bg-obsidian/60 opacity-60';
          return (
            <button
              key={i}
              onClick={() => choose(i)}
              disabled={revealed}
              className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-all duration-200 ${cls}`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 font-mono text-[10px] text-muted">
                {String.fromCharCode(65 + i)}
              </span>
              <span className="flex-1 text-ivory">{c}</span>
              {revealed && isAnswer && <CheckCircle2 size={16} className="shrink-0 text-emerald" />}
              {revealed && isPicked && !isAnswer && <XCircle size={16} className="shrink-0 text-red-400" />}
            </button>
          );
        })}
      </div>

      {picked !== undefined && (
        <div className="space-y-4">
          {q.explanation && (
            <div className="rounded-lg border border-gold-dim/50 bg-obsidian/60 px-4 py-3 text-sm leading-relaxed text-muted">
              <span className="mr-2 font-mono text-[10px] uppercase tracking-widest text-gold">
                Explanation
              </span>
              {q.explanation}
            </div>
          )}
          <div className="flex justify-end">
            <button onClick={next} className="btn-primary !py-2">
              {current + 1 < total ? 'Next question' : 'See results'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
