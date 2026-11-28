import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Atom, AudioLines, BookOpen, FileText, GraduationCap, Library, LineChart, ListChecks, Menu, PencilLine, Sigma, TrendingUp } from 'lucide-react'
import Solver from './pages/Solver.jsx'
import Graphs from './pages/Graphs.jsx'
import Formulas from './pages/Formulas.jsx'

const SOON = {
  learn: 'Chapter lessons taught step by step by the AI teacher. This arrives with the AI tutor.',
  matric: 'Chapter-wise Matric lessons from your authorised textbooks. Nothing is shown until a book has actually been indexed.',
  fsc: 'Chapter-wise FSc lessons from your authorised textbooks. Nothing is shown until a book has actually been indexed.',
  practice: 'Generated practice questions with hints and automatic marking.',
  mcq: 'Chapter-wise MCQ tests with four options and a score report.',
  past: 'Past papers from authorised sources, with timed mock exams.',
  progress: 'Your accuracy by topic and what to revise next. This needs the database.',
}
const NAV = [
  ['solver', 'AI Math Solver', Sigma],
  ['teacher', 'AI Voice Teacher', AudioLines],
  ['learn', 'Learn Mathematics', BookOpen],
  ['matric', 'Matric Mathematics', GraduationCap],
  ['fsc', 'FSc Mathematics', Atom],
  ['practice', 'Practice Questions', PencilLine],
  ['mcq', 'MCQ Tests', ListChecks],
  ['formulas', 'Formula Library', Library],
  ['past', 'Past Papers', FileText],
  ['progress', 'Student Progress', TrendingUp],
  ['graphs', 'Graph Studio', LineChart],
]
const BOARDS = ['Punjab', 'Federal', 'KPK', 'Sindh', 'Balochistan', 'Other']
const LANGS = [['en', 'English'], ['ur', 'اردو'], ['ru', 'Roman Urdu']]
const DEFAULTS = { cls: '10', board: 'Punjab', lang: 'en' }
const selectCls = 'rounded-xl border border-white/10 bg-ink-800 px-3 py-2 text-sm text-chalk outline-none transition-colors hover:border-iris-400/40 focus:border-iris-400'

function loadProfile() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('mg-profile')) }
  } catch {
    return DEFAULTS
  }
}

function Soon({ id, label }) {
  return (
    <div className="mx-auto mt-12 max-w-xl rounded-3xl border border-white/10 bg-ink-800/70 p-10 text-center">
      <h1 className="font-display text-3xl font-semibold">{label}</h1>
      <p className="mt-3 text-zinc-400">{SOON[id]}</p>
      <p className="mt-1 text-sm text-iris-300">Coming in a later phase.</p>
      <a href="#solver" className="mt-6 inline-block rounded-xl bg-iris-500 px-5 py-2.5 font-medium text-white shadow-glow transition hover:bg-iris-400 active:scale-[0.98]">Open the Math Solver</a>
    </div>
  )
}

export default function App() {
  const [page, setPage] = useState(() => window.location.hash.slice(1))
  const [open, setOpen] = useState(false)
  const [profile, setProfile] = useState(loadProfile)
  const [graphExpr, setGraphExpr] = useState('')
  const key = NAV.some((n) => n[0] === page) ? page : 'solver'
  const label = NAV.find((n) => n[0] === key)[1]
  const set = (p) => setProfile((s) => ({ ...s, ...p }))

  useEffect(() => {
    const onHash = () => setPage(window.location.hash.slice(1))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    try { localStorage.setItem('mg-profile', JSON.stringify(profile)) } catch { /* private mode */ }
  }, [profile])

  const toGraph = (expr) => {
    setGraphExpr(expr)
    window.location.hash = 'graphs'
  }

  let body = <Soon id={key} label={label} />
  if (key === 'solver' || key === 'teacher') body = <Solver profile={profile} teacherMode={key === 'teacher'} onGraph={toGraph} />
  if (key === 'graphs') body = <Graphs initial={graphExpr} />
  if (key === 'formulas') body = <Formulas />

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[272px_1fr]">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col overflow-y-auto border-r border-white/10 bg-ink-900/95 p-5 backdrop-blur transition-transform lg:sticky lg:top-0 lg:h-screen lg:w-auto lg:translate-x-0 ${open ? '' : '-translate-x-full'}`}>
        <a href="#solver" className="mb-8 flex items-center gap-3 px-2">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-iris-600 shadow-glow"><Sigma className="h-5 w-5 text-white" /></span>
          <span>
            <span className="block font-display text-xl font-semibold leading-tight">MathGenius</span>
            <span className="block text-xs text-zinc-400">Your mathematics teacher</span>
          </span>
        </a>
        <nav className="flex flex-col gap-0.5" aria-label="Sections">
          {NAV.map(([k, name, Icon]) => {
            const active = k === key
            return (
              <a key={k} href={`#${k}`} onClick={() => setOpen(false)} aria-current={active ? 'page' : undefined}
                className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${active ? 'text-white' : 'text-zinc-400 hover:text-chalk'}`}>
                {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl bg-iris-500/15 ring-1 ring-iris-400/40" />}
                <Icon className="relative h-4 w-4" />
                <span className="relative flex-1">{name}</span>
                {k in SOON && <span className="relative text-xs text-zinc-500">Soon</span>}
              </a>
            )
          })}
        </nav>
        <p className="mt-auto pt-8 text-xs leading-relaxed text-zinc-500">Answers are checked a second way with SymPy, and the result of that check is always shown to you.</p>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/70 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-white/10 bg-ink-950/80 px-4 py-3 backdrop-blur lg:px-8">
          <button className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></button>
          <span className="mr-auto text-sm text-zinc-400">{label}</span>
          <select aria-label="Class" className={selectCls} value={profile.cls} onChange={(e) => set({ cls: e.target.value })}>
            {['9', '10', '11', '12'].map((c) => <option key={c} value={c}>Class {c}</option>)}
          </select>
          <select aria-label="Board" className={selectCls} value={profile.board} onChange={(e) => set({ board: e.target.value })}>
            {BOARDS.map((b) => <option key={b}>{b}</option>)}
          </select>
          <select aria-label="Teaching language" className={selectCls} value={profile.lang} onChange={(e) => set({ lang: e.target.value })}>
            {LANGS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </select>
        </header>
        <AnimatePresence mode="wait">
          <motion.main key={key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="mx-auto w-full max-w-6xl p-4 lg:p-8">
            {body}
          </motion.main>
        </AnimatePresence>
      </div>
    </div>
  )
}
