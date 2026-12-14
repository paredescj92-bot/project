import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpenCheck,
  Calculator,
  Layers,
  Sparkles,
  ShieldCheck,
  Zap,
  GraduationCap,
  Target,
  Compass,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandMark, PageShell } from '@/components/Brand';

const features = [
  {
    icon: Calculator,
    title: 'Unit Converter',
    desc: 'Convert across SI, imperial, pressure, energy and thermodynamic units engineered for coursework precision.',
  },
  {
    icon: BookOpenCheck,
    title: 'Reviewer Creator',
    desc: 'Turn lecture notes and past exams into structured, exam-ready reviewers in minutes.',
  },
  {
    icon: Layers,
    title: 'Flashcard Maker',
    desc: 'Build, organize and drill flashcard decks with spaced-repetition-friendly sessions.',
  },
  {
    icon: Sparkles,
    title: 'AI Study Assistant',
    desc: 'Ask anything about your material. Get explanations, worked problems and instant summaries.',
  },
];

const why = [
  {
    icon: Target,
    title: 'Built for engineering curricula',
    desc: 'Tools modeled around how engineering students actually study — problem sets, formulas, derivations and drills.',
  },
  {
    icon: Zap,
    title: 'One platform, zero friction',
    desc: 'Your reviewers, decks, conversions and AI conversations live in a single command center.',
  },
  {
    icon: ShieldCheck,
    title: 'Your materials stay yours',
    desc: 'Every saved item is private to your account and synced securely across your devices.',
  },
];

const steps = [
  {
    num: '01',
    title: 'Create your account',
    desc: 'Sign up in seconds and set up your study profile with your program and year level.',
  },
  {
    num: '02',
    title: 'Pick your tool',
    desc: 'Open the Unit Converter, Reviewer Creator, Flashcard Maker, or AI Study Assistant from your dashboard.',
  },
  {
    num: '03',
    title: 'Study and track progress',
    desc: 'Save every material, review your decks, and watch your study activity build up over time.',
  },
];

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12 } },
};
const item = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' as const } },
};

function HeroVisual() {
  return (
    <div className="relative w-full max-w-lg">
      <div className="absolute -inset-6 bg-emerald/10 blur-3xl rounded-full" aria-hidden="true" />
      <div className="relative glass-panel shadow-emerald-glow overflow-hidden">
        <div className="flex items-center justify-between border-b border-gold-dim/40 px-5 py-3">
          <div className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-gold/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted">
            engimate // dashboard
          </span>
        </div>
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted">Welcome back</p>
              <p className="font-display text-lg text-ivory">Good evening, Engineer</p>
            </div>
            <div className="rounded-lg border border-gold-dim px-3 py-1.5 font-mono text-[10px] text-gold">
              7-DAY STREAK
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Materials', value: '24' },
              { label: 'Cards reviewed', value: '312' },
              { label: 'AI queries', value: '58' },
              { label: 'Study hours', value: '16.4' },
            ].map((s) => (
              <div key={s.label} className="rounded-xl bg-obsidian/70 border border-white/5 p-3">
                <p className="font-mono text-[10px] uppercase tracking-widest text-muted">{s.label}</p>
                <p className="mt-1 text-2xl font-semibold text-emerald">{s.value}</p>
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-obsidian/70 border border-white/5 p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted">Weekly activity</p>
              <p className="font-mono text-[10px] text-gold">+18%</p>
            </div>
            <div className="flex items-end gap-1.5 h-16">
              {[40, 65, 30, 80, 55, 95, 70].map((h, i) => (
                <motion.div
                  key={i}
                  className="flex-1 rounded-sm bg-gradient-to-t from-emerald-deep to-emerald"
                  initial={{ height: 0 }}
                  whileInView={{ height: `${h}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.8, delay: i * 0.06 }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  return (
    <PageShell>
      <header className="relative z-10">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
          <BrandMark />
          <div className="hidden md:flex items-center gap-8 text-sm text-muted">
            <a href="#features" className="hover:text-ivory transition-colors">Features</a>
            <a href="#why" className="hover:text-ivory transition-colors">Why EngiMate</a>
            <a href="#how" className="hover:text-ivory transition-colors">How it works</a>
            <a href="#team" className="hover:text-ivory transition-colors">Team UNI</a>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="hidden sm:inline-flex btn-ghost text-sm">Log in</Link>
            <Link to="/register" className="btn-primary !px-5 !py-2.5">Get started</Link>
          </div>
        </nav>
      </header>

      <section className="relative mx-auto max-w-7xl px-6 pt-14 pb-24 lg:pt-24 lg:pb-32">
        <div className="grid items-center gap-14 lg:grid-cols-2">
          <motion.div variants={container} initial="hidden" animate="show">
            <motion.p variants={item} className="section-label mb-5">
              Study smarter. Engineer better.
            </motion.p>
            <motion.h1
              variants={item}
              className="font-display text-4xl sm:text-5xl lg:text-6xl leading-[1.1] text-ivory"
            >
              THE FUTURE OF{' '}
              <span className="text-emerald">ENGINEERING LEARNING</span> STARTS HERE.
            </motion.h1>
            <motion.p variants={item} className="mt-6 max-w-xl text-lg text-muted leading-relaxed">
              One intelligent platform. Four powerful study tools. Everything engineering students
              need to study smarter.
            </motion.p>
            <motion.div variants={item} className="mt-9 flex flex-wrap items-center gap-4">
              <Link to="/register" className="btn-primary">
                Explore EngiMate <ArrowRight size={16} />
              </Link>
              <Link to="/register" className="btn-secondary">Get started</Link>
            </motion.div>
            <motion.div variants={item} className="mt-10 flex items-center gap-3 text-sm text-muted">
              <GraduationCap size={18} className="text-gold" />
              Trusted by engineering students across every discipline.
            </motion.div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, delay: 0.2 }}
            className="flex justify-center lg:justify-end"
          >
            <HeroVisual />
          </motion.div>
        </div>
      </section>

      <section id="features" className="relative mx-auto max-w-7xl px-6 py-20">
        <div className="text-center mb-14">
          <p className="section-label mb-4">The toolkit</p>
          <h2 className="font-display text-3xl sm:text-4xl text-ivory">Four tools. One command center.</h2>
        </div>
        <motion.div
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-80px' }}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {features.map((f) => (
            <motion.div
              key={f.title}
              variants={item}
              className="metal-card group p-6 transition-all duration-300 hover:border-emerald/40 hover:shadow-emerald-glow hover:-translate-y-1"
            >
              <div className="mb-5 inline-flex rounded-xl border border-gold-dim bg-obsidian/60 p-3 text-gold transition-colors duration-300 group-hover:text-emerald">
                <f.icon size={22} strokeWidth={1.5} />
              </div>
              <h3 className="font-display text-lg text-ivory">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      <section id="why" className="relative mx-auto max-w-7xl px-6 py-20">
        <div className="glass-panel p-8 sm:p-12">
          <div className="mb-12 text-center">
            <p className="section-label mb-4">Why choose EngiMate</p>
            <h2 className="font-display text-3xl sm:text-4xl text-ivory">
              Designed for the way engineers study
            </h2>
          </div>
          <div className="grid gap-10 md:grid-cols-3">
            {why.map((w) => (
              <div key={w.title} className="text-center px-2">
                <div className="mx-auto mb-5 inline-flex rounded-full border border-gold-dim bg-obsidian/60 p-4 text-gold">
                  <w.icon size={24} strokeWidth={1.5} />
                </div>
                <h3 className="font-display text-lg text-ivory">{w.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{w.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="relative mx-auto max-w-7xl px-6 py-20">
        <div className="text-center mb-14">
          <p className="section-label mb-4">How it works</p>
          <h2 className="font-display text-3xl sm:text-4xl text-ivory">Three steps to smarter study</h2>
        </div>
        <div className="grid gap-8 md:grid-cols-3">
          {steps.map((s, i) => (
            <div key={s.num} className="relative">
              {i < steps.length - 1 && (
                <div className="absolute left-full top-8 hidden h-px w-8 bg-gradient-to-r from-gold/50 to-transparent md:block" />
              )}
              <div className="metal-card h-full p-7">
                <span className="font-mono text-3xl text-gold/70">{s.num}</span>
                <h3 className="mt-4 font-display text-xl text-ivory">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="team" className="relative mx-auto max-w-7xl px-6 py-20">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="section-label mb-4">The team</p>
            <h2 className="font-display text-3xl sm:text-4xl text-ivory">Built by Team UNI</h2>
            <p className="mt-5 max-w-xl leading-relaxed text-muted">
              Team UNI is a group of engineers and designers who set out to build the study
              platform they wished existed — cinematic in experience, rigorous in engineering, and
              focused entirely on helping students learn better.
            </p>
            <div className="mt-8 flex items-center gap-4">
              <div className="rounded-xl border border-gold-dim bg-obsidian/60 p-4 text-gold">
                <Compass size={24} strokeWidth={1.5} />
              </div>
              <div>
                <p className="font-display text-ivory">Design philosophy</p>
                <p className="text-sm text-muted">Precision. Clarity. Quiet confidence.</p>
              </div>
            </div>
          </div>
          <div className="glass-panel p-8">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {['UNI-01', 'UNI-02', 'UNI-03', 'UNI-04'].map((m) => (
                <div key={m} className="rounded-xl border border-white/5 bg-obsidian/70 p-4 text-center">
                  <div className="mx-auto mb-3 h-10 w-10 rounded-full bg-gradient-to-br from-emerald-deep to-emerald/40 border border-emerald/30" />
                  <p className="font-mono text-[10px] tracking-widest text-muted">{m}</p>
                </div>
              ))}
            </div>
            <div className="gold-rule my-6" />
            <p className="text-center font-mono text-xs uppercase tracking-[0.3em] text-gold">
              Team UNI — Engineering the future of study
            </p>
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-5xl px-6 py-24">
        <div className="glass-panel shadow-emerald-glow p-10 text-center sm:p-16">
          <p className="section-label mb-5">Begin the journey</p>
          <h2 className="font-display text-3xl sm:text-4xl text-ivory">
            Your engineering edge starts today.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-muted">
            Join EngiMate and turn every study session into progress you can measure.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-4">
            <Link to="/register" className="btn-primary">
              Get started <ArrowRight size={16} />
            </Link>
            <Link to="/login" className="btn-secondary">Log in</Link>
          </div>
        </div>
      </section>

      <footer className="relative border-t border-gold-dim/40 bg-charcoal/60">
        <div className="mx-auto max-w-7xl px-6 py-14">
          <div className="flex flex-col gap-10 md:flex-row md:justify-between">
            <div className="max-w-sm">
              <BrandMark />
              <p className="mt-4 text-sm leading-relaxed text-muted">
                Study smarter. Engineer better. One intelligent platform for engineering students.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
              <div>
                <p className="mb-4 font-mono text-xs uppercase tracking-widest text-gold">Product</p>
                <ul className="space-y-2 text-sm text-muted">
                  <li><a href="#features" className="hover:text-ivory transition-colors">Features</a></li>
                  <li><a href="#how" className="hover:text-ivory transition-colors">How it works</a></li>
                  <li><Link to="/register" className="hover:text-ivory transition-colors">Get started</Link></li>
                </ul>
              </div>
              <div>
                <p className="mb-4 font-mono text-xs uppercase tracking-widest text-gold">Tools</p>
                <ul className="space-y-2 text-sm text-muted">
                  <li>Unit Converter</li>
                  <li>Reviewer Creator</li>
                  <li>Flashcard Maker</li>
                  <li>AI Study Assistant</li>
                </ul>
              </div>
              <div>
                <p className="mb-4 font-mono text-xs uppercase tracking-widest text-gold">Team</p>
                <ul className="space-y-2 text-sm text-muted">
                  <li><a href="#team" className="hover:text-ivory transition-colors">Team UNI</a></li>
                  <li><Link to="/login" className="hover:text-ivory transition-colors">Log in</Link></li>
                </ul>
              </div>
            </div>
          </div>
          <div className="gold-rule my-8" />
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <p className="text-xs text-muted">© {new Date().getFullYear()} EngiMate. All rights reserved.</p>
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-gold/70">
              A Team UNI production
            </p>
          </div>
        </div>
      </footer>
    </PageShell>
  );
}
