import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Copy, Image, LineChart, Loader2, Mic, MicOff, Pause, Play, RotateCcw, Sparkles, Square, Upload } from 'lucide-react'
import { Tex, toTex } from '../components/Tex.jsx'
import { solve, ocr } from '../api.js'
import { spokenToMath, useDictation, useTeacher } from '../lib/speech.js'

const EXAMPLES = ['x^2 - 5x + 6 = 0', '2x + 3 = 11', 'x + y = 7; x - y = 1', 'd/dx (x^3 + 2x)', 'integrate x^2 from 0 to 3', 'factor x^2 - 9']
const KEYS = [['x²', '^2', 0], ['xⁿ', '^', 0], ['√', 'sqrt(', 0], ['π', 'pi', 0], ['÷', '/', 0], ['( )', '()', 1], ['=', ' = ', 0]]
const iconBtn = 'grid h-11 w-11 place-items-center rounded-xl border border-white/10 text-zinc-300 transition-colors hover:border-iris-400/50 hover:text-white disabled:opacity-40'
const toLines = (r) => [r.intro, ...r.steps.map((s) => s.say), r.answer.say, r.verify.say]

function Orb({ speaking }) {
  return (
    <div className="relative grid h-16 w-16 shrink-0 place-items-center">
      {speaking && [0, 1].map((i) => (
        <motion.span key={i} className="absolute inset-0 rounded-full border border-iris-400/60" initial={{ scale: 1, opacity: 0.7 }}
          animate={{ scale: 1.9, opacity: 0 }} transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.9, ease: 'easeOut' }} />
      ))}
      <span className="grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-iris-400 to-iris-700 font-display text-2xl text-white shadow-glow">π</span>
    </div>
  )
}

function Info({ label, children }) {
  return (
    <div className="min-w-0 rounded-xl bg-ink-900/60 p-4">
      <p className="mb-1 text-sm text-zinc-400">{label}</p>
      <div className="overflow-x-auto text-lg">{children}</div>
    </div>
  )
}

function Step({ n, s, active, delay, onPlay }) {
  return (
    <motion.li initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay }}
      className={`group relative rounded-2xl border p-5 transition-colors ${active ? 'border-iris-400/70 bg-iris-500/10 shadow-glow' : 'border-white/10 bg-ink-800/70 hover:border-iris-400/30'}`}>
      <button onClick={onPlay} aria-label={`Hear the explanation from step ${n}`}
        className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-zinc-500 opacity-0 transition hover:text-white focus:opacity-100 group-hover:opacity-100">
        <Play className="h-4 w-4" />
      </button>
      <div className="flex items-start gap-4">
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full font-display text-sm font-semibold transition-colors ${active ? 'bg-iris-500 text-white' : 'bg-ink-600 text-iris-300'}`}>{n}</span>
        <div className="min-w-0 flex-1 pr-6">
          <h3 dir="auto" className="font-semibold">{s.title}</h3>
          <motion.div initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }}
            transition={{ delay: delay + 0.1, duration: 0.7, ease: 'easeOut' }} className="mt-2 overflow-x-auto text-xl text-iris-200">
            <Tex block>{s.math}</Tex>
          </motion.div>
          {s.note && <p dir="auto" className="mt-2 text-sm text-zinc-400">{s.note}</p>}
        </div>
      </div>
    </motion.li>
  )
}

function Result({ res, t, lang, onGraph }) {
  const n = res.steps.length
  const lines = toLines(res)
  const act = t.active
  const ver = res.verify
  const toggle = () => (t.state === 'speaking' ? t.pause() : t.state === 'paused' ? t.resume() : t.play(lines))
  const status = t.state === 'paused' ? 'Paused' : t.state === 'speaking' ? (act > 0 && act <= n ? `Explaining step ${act}` : 'Explaining') : 'Ready when you are'
  const hl = (i) => (act === i ? 'border-iris-400/70 bg-iris-500/10' : 'border-white/10 bg-ink-800/70')

  return (
    <div lang={lang === 'ur' ? 'ur' : 'en'} className="mt-8 grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-5">
        <section className={`rounded-2xl border p-5 transition-colors ${hl(0)}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span dir="auto" className="rounded-full bg-iris-500/15 px-3 py-1 text-sm font-medium text-iris-200">{res.topic}</span>
            {ver.ok === true && <span className="inline-flex items-center gap-1.5 rounded-full bg-mint/10 px-3 py-1 text-sm text-mint"><CheckCircle2 className="h-4 w-4" />Verified a second way</span>}
            {ver.ok === false && <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/10 px-3 py-1 text-sm text-amber-200"><AlertCircle className="h-4 w-4" />Check did not match</span>}
            {ver.ok === null && <span className="rounded-full bg-white/5 px-3 py-1 text-sm text-zinc-400">Not checked a second way</span>}
            {res.graph && (
              <button onClick={() => onGraph(res.graph)} className="ml-auto inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1 text-sm text-zinc-300 transition-colors hover:border-iris-400/50 hover:text-white">
                <LineChart className="h-4 w-4" />Graph it
              </button>
            )}
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <Info label="Given">{res.given.map((g, i) => <Tex key={i} block>{g}</Tex>)}</Info>
            <Info label="Find"><p dir="auto">{res.find}</p></Info>
            {res.formula && <Info label="Formula"><Tex block>{res.formula}</Tex></Info>}
          </div>
        </section>

        <ol key={res.id} className="space-y-4">
          {res.steps.map((s, i) => <Step key={i} n={i + 1} s={s} active={act === i + 1} delay={0.15 + i * 0.35} onPlay={() => t.play(lines, i + 1)} />)}
        </ol>

        <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + n * 0.35 }}
          className={`rounded-2xl border p-6 transition-colors ${act === n + 1 ? 'border-iris-400 bg-iris-500/15 shadow-glow' : 'border-iris-400/40 bg-iris-500/10'}`}>
          <p className="flex items-center gap-2 text-sm text-iris-200"><Sparkles className="h-4 w-4" />Final answer</p>
          {res.answer.math
            ? <div className="mt-2 overflow-x-auto text-3xl"><Tex block>{res.answer.math}</Tex></div>
            : <p dir="auto" className="mt-2 font-display text-2xl font-semibold">{res.answer.text}</p>}
        </motion.section>

        <section className={`rounded-2xl border p-5 transition-colors ${hl(n + 2)}`}>
          <p className="flex items-center gap-2 font-medium">
            {ver.ok === true ? <CheckCircle2 className="h-5 w-5 text-mint" /> : <AlertCircle className={`h-5 w-5 ${ver.ok === false ? 'text-amber-300' : 'text-zinc-400'}`} />}
            {ver.ok === true ? 'Verified a second way' : ver.ok === false ? 'The second check did not match. Treat this answer with caution.' : 'This was not checked a second way'}
          </p>
          <p className="mt-1 text-sm text-zinc-400">Method: {ver.method}</p>
          <div className="mt-2 space-y-1 overflow-x-auto text-lg">{ver.lines.map((l, i) => <Tex key={i} block>{l}</Tex>)}</div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-ink-800/70 p-5">
          <p className="text-sm font-medium text-iris-200">Exam tip</p>
          <p dir="auto" className="mt-1">{res.tip}</p>
        </section>
      </div>

      <aside className="xl:sticky xl:top-24 xl:self-start">
        <div className="rounded-3xl border border-white/10 bg-ink-800/80 p-6 backdrop-blur">
          <div className="flex items-center gap-4">
            <Orb speaking={t.state === 'speaking'} />
            <div>
              <p className="font-display text-xl font-semibold">Your teacher</p>
              <p className="text-sm text-zinc-400" aria-live="polite">{status}</p>
            </div>
          </div>
          {t.supported ? (
            <>
              <div className="mt-5 flex gap-2">
                <button onClick={toggle} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-iris-500 py-3 font-medium text-white shadow-glow transition hover:bg-iris-400 active:scale-[0.98]">
                  {t.state === 'speaking' ? <><Pause className="h-4 w-4" />Pause</> : <><Play className="h-4 w-4" />{t.state === 'paused' ? 'Resume' : 'Explain aloud'}</>}
                </button>
                <button onClick={t.repeat} disabled={act < 0} aria-label="Repeat this step" className={iconBtn}><RotateCcw className="h-4 w-4" /></button>
                <button onClick={t.stop} aria-label="Stop" className={iconBtn}><Square className="h-4 w-4" /></button>
              </div>
              <label className="mt-5 block text-sm text-zinc-400">
                Speaking speed <span className="text-chalk">{t.rate.toFixed(2)}×</span>
                <input type="range" min="0.6" max="1.4" step="0.05" value={t.rate} onChange={(e) => t.setRate(Number(e.target.value))} className="mt-2 w-full accent-iris-500" />
              </label>
              <label className="mt-4 block text-sm text-zinc-400">
                Voice
                <select value={t.voiceURI} onChange={(e) => t.setVoiceURI(e.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5 text-chalk outline-none focus:border-iris-400">
                  <option value="">Default voice</option>
                  {t.voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
                </select>
              </label>
              {lang === 'ur' && t.voices.length === 0 && <p className="mt-3 text-xs leading-relaxed text-zinc-500">No Urdu voice is installed on this device, so the browser will use its default voice. You can add one in your device’s language settings.</p>}
              {lang === 'ru' && <p className="mt-3 text-xs leading-relaxed text-zinc-500">Roman Urdu is spoken with an English voice, because most devices have no Roman Urdu voice.</p>}
            </>
          ) : (
            <p className="mt-4 text-sm text-zinc-400">This browser cannot speak aloud. Try Chrome, Edge or Safari.</p>
          )}
        </div>
      </aside>
    </div>
  )
}

export default function Solver({ profile, teacherMode, onGraph }) {
  const [q, setQ] = useState('')
  const [asked, setAsked] = useState('')
  const [res, setRes] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const ta = useRef(null)
  const t = useTeacher(profile.lang)
  const mic = useDictation(profile.lang, (text) => setQ((p) => `${p ? `${p} ` : ''}${profile.lang === 'ur' ? text : spokenToMath(text)}`))
const [imgFile, setImgFile] = useState(null)
const [imgUrl, setImgUrl] = useState(null)
const [ocrText, setOcrText] = useState('')
const [ocrBusy, setOcrBusy] = useState(false)
const [ocrErr, setOcrErr] = useState('')
const [selectedOp, setSelectedOp] = useState('solve')

const OPERATIONS = [
  { key: 'solve', label: 'Solve', verb: '' },
  { key: 'diff', label: 'Differentiate', verb: 'differentiate' },
  { key: 'int', label: 'Integrate', verb: 'integrate' },
  { key: 'factor', label: 'Factorise', verb: 'factorise' },
  { key: 'expand', label: 'Expand', verb: 'expand' },
  { key: 'simplify', label: 'Simplify', verb: 'simplify' },
  { key: 'pf', label: 'Partial Fractions', verb: 'partial fraction' },
  { key: 'mod', label: 'Complex Modulus', verb: 'modulus' },
  { key: 'conj', label: 'Complex Conjugate', verb: 'conjugate' },
  { key: 'arg', label: 'Complex Argument', verb: 'argument' },
  { key: 'polar', label: 'Complex Polar', verb: 'polar' },
  { key: 'dot', label: 'Dot Product', verb: 'dot product' },
  { key: 'cross', label: 'Cross Product', verb: 'cross product' },
  { key: 'mag', label: 'Magnitude', verb: 'magnitude' },
  { key: 'unit', label: 'Unit Vector', verb: 'unit vector' },
  { key: 'angle', label: 'Angle Between', verb: 'angle between' },
  { key: 'det', label: 'Determinant', verb: 'determinant' },
  { key: 'inv', label: 'Inverse', verb: 'inverse' },
  { key: 'trans', label: 'Transpose', verb: 'transpose' },
  { key: 'mul', label: 'Matrix Multiply', verb: 'multiply' },
]

const opTab = (op) => {
  const active = selectedOp === op.key
  return (
    <button key={op.key} onClick={() => setSelectedOp(op.key)}
      className={`whitespace-nowrap px-3 py-1.5 rounded-lg text-sm transition-colors border ${active
        ? 'bg-iris-500 text-white border-iris-500 shadow-glow'
        : 'border-white/10 text-zinc-300 hover:border-iris-400/50 hover:text-white'}`}>
      {op.label}
    </button>
  )
}

const onImgChange = (e) => {
  const file = e.target.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) { setOcrErr('Please upload an image file.'); return }
  setImgFile(file)
  setImgUrl(URL.createObjectURL(file))
  setOcrErr('')
  setOcrText('')
  extract(file)
}

const extract = async (file) => {
  setOcrBusy(true)
  setOcrErr('')
  try {
    const text = await ocr(file)
    setOcrText(text)
  } catch (e) {
    setOcrErr(e.message)
  } finally {
    setOcrBusy(false)
  }
}

const useOcrText = () => {
  setQ(ocrText)
  go(ocrText)
}

useEffect(() => { return () => { if (imgUrl) URL.revokeObjectURL(imgUrl) } }, [imgUrl])

  const go = async (text = q) => {
    if (!text.trim() || busy) return
    const op = OPERATIONS.find((o) => o.key === selectedOp)
    const question = op && op.verb ? `${op.verb} ${text}` : text
    setBusy(true)
    setErr('')
    setAsked(question)
    t.stop()
    try {
      const r = await solve(question, profile.lang)
      setRes({ ...r, id: Date.now() })
      if (teacherMode) t.play(toLines(r))
    } catch (e) {
      setErr(e.message)
      setRes(null)
    } finally {
      setBusy(false)
    }
  }

  // Changing the teaching language re-explains the same question in the new language.
  useEffect(() => { if (asked) go(asked) }, [profile.lang]) // eslint-disable-line react-hooks/exhaustive-deps

  const insert = (text, back) => {
    const el = ta.current
    const a = el?.selectionStart ?? q.length
    const b = el?.selectionEnd ?? q.length
    setQ(q.slice(0, a) + text + q.slice(b))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(a + text.length - back, a + text.length - back)
    })
  }

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold leading-tight md:text-5xl">
        {teacherMode ? 'Ask your teacher.' : 'Write the problem,'} <span className="text-iris-300">{teacherMode ? 'Listen as it is solved.' : 'watch it solved.'}</span>
      </h1>
      <p className="mt-2 max-w-2xl text-zinc-400">Type, dictate or tap symbols. Every step is written on the board, spoken aloud and checked a second way.</p>

      <div className="mt-6 rounded-3xl border border-white/10 bg-ink-800/70 p-5 md:p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full border border-white/10 text-zinc-400">
            <Upload className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-chalk">Or upload a photo of the equation</p>
          <p className="text-xs text-zinc-500 max-w-xs">Printed or handwritten. The equation is read out, written on the board and solved like any other question.</p>
        </div>

        <label className="mt-4 block cursor-pointer" aria-label="Choose an image of the equation">
          <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-ink-900 px-4 py-2.5 text-sm text-zinc-300 transition-colors hover:border-iris-400/50 hover:text-white disabled:opacity-50" disabled={ocrBusy}>
            {ocrBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Image className="h-4 w-4" />}
            {ocrBusy ? 'Reading the image…' : 'Choose image'}
          </span>
          <input type="file" accept="image/*" hidden onChange={onImgChange} disabled={ocrBusy} />
        </label>

        {imgUrl && (
          <div className="mt-4 relative rounded-xl border border-white/10 overflow-hidden">
            <img src={imgUrl} alt="Equation photo" className="block max-h-48 object-contain mx-auto" />
            <button onClick={() => { setImgFile(null); setImgUrl(null); setOcrText(''); setOcrErr(''); URL.revokeObjectURL(imgUrl) }}
              className="absolute right-2 top-2 rounded-full bg-white/10 px-2 py-1 text-xs text-zinc-300 hover:bg-white/20">Remove</button>
          </div>
        )}

        {ocrText && (
          <div className="mt-4 rounded-xl border border-white/10 bg-ink-900/60 p-3">
            <p className="text-xs text-zinc-400 mb-1">Text read from the image</p>
            <div className="flex flex-wrap gap-2 items-end">
              <p dir="auto" className="flex-1 min-w-0 break-words text-sm text-chalk">{ocrText}</p>
              <button onClick={() => { navigator.clipboard?.writeText(ocrText) }} className={iconBtn} title="Copy"><Copy className="h-4 w-4" /></button>
              <button onClick={useOcrText} disabled={busy || ocrBusy || !ocrText.trim()}
                className="rounded-xl bg-iris-500 px-3 py-1.5 text-xs font-medium text-white shadow-glow transition hover:bg-iris-400 disabled:opacity-50">
                Use this equation
              </button>
            </div>
          </div>
        )}

        {ocrErr && (
          <div role="alert" className="mt-4 flex gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3 text-amber-100">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-sm">{ocrErr}</p>
          </div>
        )}
      </div>

      <div className="mt-6 rounded-3xl border border-white/10 bg-ink-800/70 p-5 transition-all focus-within:border-iris-400/60 focus-within:shadow-glow md:p-6">
        <textarea ref={ta} value={q} rows={2} onChange={(e) => setQ(e.target.value)} aria-label="Your mathematics question"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go() } }}
          placeholder="e.g. x^2 - 5x + 6 = 0"
          className="w-full resize-none bg-transparent font-display text-2xl text-chalk outline-none placeholder:text-zinc-600" />
        <div className="mt-3 min-h-[3.5rem] overflow-x-auto border-t border-white/10 pt-3 text-3xl text-iris-200" aria-live="polite">
          {q.trim() ? <Tex block>{toTex(q)}</Tex> : <span className="text-base text-zinc-500">Your equation appears here as you type.</span>}
        </div>

        <div className="mt-4 overflow-x-auto border-b border-white/10 pb-2">
          <div className="flex gap-1 px-2 min-w-max scrollbar-hide">
            {OPERATIONS.map(opTab)}
          </div>
          <p className="mt-1 text-xs text-zinc-500">Select what to do with the equation above, then press Solve.</p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {KEYS.map(([label, text, back]) => (
            <button key={label} onClick={() => insert(text, back)} className="h-10 min-w-10 rounded-lg border border-white/10 px-3 text-chalk transition-colors hover:border-iris-400/50 hover:bg-iris-500/10">{label}</button>
          ))}
          <span className="flex-1" />
          {mic.supported && (
            <button onClick={mic.toggle} aria-pressed={mic.on} aria-label={mic.on ? 'Stop listening' : 'Dictate the question'}
              className={`grid h-11 w-11 place-items-center rounded-xl border transition-colors ${mic.on ? 'border-iris-400 bg-iris-500/20 text-white' : 'border-white/10 text-zinc-300 hover:border-iris-400/50'}`}>
              {mic.on ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          )}
          <button onClick={() => go()} disabled={busy || !q.trim()}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-iris-500 px-6 font-medium text-white shadow-glow transition hover:bg-iris-400 active:scale-[0.98] disabled:opacity-50 disabled:shadow-none">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {teacherMode ? 'Teach me' : 'Solve'}
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.map((x) => (
          <button key={x} onClick={() => { setQ(x); go(x) }} className="rounded-full border border-white/10 px-3.5 py-1.5 text-sm text-zinc-300 transition-colors hover:border-iris-400/50 hover:text-white">{x}</button>
        ))}
      </div>

      {err && (
        <div role="alert" className="mt-6 flex gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-amber-100">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{err}</p>
        </div>
      )}
      {res && <Result res={res} t={t} lang={profile.lang} onGraph={onGraph} />}
    </div>
  )
}
