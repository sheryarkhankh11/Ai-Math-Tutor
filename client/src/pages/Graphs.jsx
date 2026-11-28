import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { AlertCircle, Loader2, Play } from 'lucide-react'
import { Tex, toTex } from '../components/Tex.jsx'
import { graph } from '../api.js'

const W = 900
const H = 520
const M = 48
const EXAMPLES = ['x^2 - 4', 'sin(x)', 'x^3 - 3x', '1/x', 'sqrt(x)', 'abs(x) - 2']
const field = 'rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5 text-chalk outline-none transition-colors focus:border-iris-400'

const nice = (span) => {
  const raw = span / 8
  const p = 10 ** Math.floor(Math.log10(raw))
  const f = raw / p
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p
}
const ticks = (a, b) => {
  const s = nice(b - a)
  const out = []
  for (let v = Math.ceil(a / s) * s; v <= b + 1e-9; v += s) out.push(Number(v.toPrecision(8)))
  return out
}

export default function Graphs({ initial }) {
  const [expr, setExpr] = useState(initial || 'x^2 - 4')
  const [range, setRange] = useState(['-10', '10'])
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [hover, setHover] = useState(null)

  const run = async (e = expr) => {
    const a = parseFloat(range[0])
    const b = parseFloat(range[1])
    setBusy(true)
    setErr('')
    try {
      if (!(Number.isFinite(a) && Number.isFinite(b) && a < b)) throw new Error('Enter an x range where the first number is smaller than the second.')
      setData({ ...(await graph(e, a, b)), range: [a, b], expr: e })
    } catch (x) {
      setErr(x.message)
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    if (initial) setExpr(initial)
    run(initial || expr)
  }, [initial]) // eslint-disable-line react-hooks/exhaustive-deps

  const [xa, xb] = data?.range ?? [-10, 10]
  const pts = data?.points ?? []
  const ys = pts.filter(Boolean).map((p) => p[1]).sort((p, q) => p - q)
  const lo = ys.length ? ys[Math.floor(ys.length * 0.02)] : -5
  const hi = ys.length ? ys[Math.min(ys.length - 1, Math.floor(ys.length * 0.98))] : 5
  const pad = (hi - lo || 2) * 0.2
  const y0 = lo - pad
  const y1 = hi + pad
  const sx = (x) => M + ((x - xa) / (xb - xa)) * (W - 2 * M)
  const sy = (y) => H - M - ((y - y0) / (y1 - y0)) * (H - 2 * M)
  let d = ''
  let pen = false
  for (const p of pts) {
    if (!p) { pen = false; continue }
    d += `${pen ? 'L' : 'M'}${sx(p[0]).toFixed(1)} ${sy(p[1]).toFixed(1)} `
    pen = true
  }
  const axisY = sy(Math.min(Math.max(0, y0), y1))
  const axisX = sx(Math.min(Math.max(0, xa), xb))

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = xa + ((((e.clientX - r.left) / r.width) * W - M) / (W - 2 * M)) * (xb - xa)
    let best = null
    for (const p of pts) if (p && (!best || Math.abs(p[0] - x) < Math.abs(best[0] - x))) best = p
    setHover(best)
  }

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold md:text-5xl">Graph studio</h1>
      <p className="mt-2 max-w-2xl text-zinc-400">Plot any function of x. The curve is sampled by the server with NumPy, and the x-intercepts are found numerically.</p>

      <form onSubmit={(e) => { e.preventDefault(); run() }} className="mt-6 flex flex-wrap items-end gap-3 rounded-3xl border border-white/10 bg-ink-800/70 p-5">
        <label className="min-w-[14rem] flex-1 text-sm text-zinc-400">
          Function or equation
          <input value={expr} onChange={(e) => setExpr(e.target.value)} className={`${field} mt-1.5 w-full font-display text-xl`} placeholder="y = x^2 - 4" />
        </label>
        <label className="w-24 text-sm text-zinc-400">x from<input value={range[0]} onChange={(e) => setRange([e.target.value, range[1]])} inputMode="decimal" className={`${field} mt-1.5 w-full`} /></label>
        <label className="w-24 text-sm text-zinc-400">to<input value={range[1]} onChange={(e) => setRange([range[0], e.target.value])} inputMode="decimal" className={`${field} mt-1.5 w-full`} /></label>
        <button type="submit" disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-xl bg-iris-500 px-6 font-medium text-white shadow-glow transition hover:bg-iris-400 active:scale-[0.98] disabled:opacity-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}Plot
        </button>
        <div className="basis-full overflow-x-auto text-2xl text-iris-200"><Tex block>{toTex(expr)}</Tex></div>
      </form>

      <div className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.map((x) => <button key={x} onClick={() => { setExpr(x); run(x) }} className="rounded-full border border-white/10 px-3.5 py-1.5 text-sm text-zinc-300 transition-colors hover:border-iris-400/50 hover:text-white">{x}</button>)}
      </div>

      {err && (
        <div role="alert" className="mt-6 flex gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-amber-100">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" /><p>{err}</p>
        </div>
      )}

      {data && (
        <div className="mt-6 rounded-3xl border border-white/10 bg-ink-800/70 p-4 md:p-6">
          <div className="mb-3 flex min-h-6 flex-wrap items-center gap-x-6 gap-y-1 text-sm">
            <span className="text-zinc-400">{hover ? <>x = <b className="text-chalk">{hover[0]}</b>, y = <b className="text-chalk">{hover[1]}</b></> : 'Move over the curve to read values'}</span>
            <span className="text-zinc-400">x-intercepts: <b className="text-mint">{data.roots.length ? data.roots.join(', ') : 'none in this range'}</b></span>
            {data.yIntercept !== null && <span className="text-zinc-400">y-intercept: <b className="text-iris-300">{data.yIntercept}</b></span>}
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-none" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label={`Graph of ${data.expr}`}>
            <defs><clipPath id="plot"><rect x={M} y={M} width={W - 2 * M} height={H - 2 * M} /></clipPath></defs>
            {ticks(xa, xb).map((v) => (
              <g key={`x${v}`}>
                <line x1={sx(v)} x2={sx(v)} y1={M} y2={H - M} stroke="rgba(167,139,250,0.12)" />
                <text x={sx(v)} y={H - M + 20} textAnchor="middle" fontSize="13" fill="#8b93c7">{v}</text>
              </g>
            ))}
            {ticks(y0, y1).map((v) => (
              <g key={`y${v}`}>
                <line x1={M} x2={W - M} y1={sy(v)} y2={sy(v)} stroke="rgba(167,139,250,0.12)" />
                <text x={M - 8} y={sy(v) + 4} textAnchor="end" fontSize="13" fill="#8b93c7">{v}</text>
              </g>
            ))}
            <line x1={M} x2={W - M} y1={axisY} y2={axisY} stroke="rgba(236,238,255,0.5)" />
            <line x1={axisX} x2={axisX} y1={M} y2={H - M} stroke="rgba(236,238,255,0.5)" />
            <g clipPath="url(#plot)">
              <motion.path key={`${data.expr}-${xa}-${xb}-${d.length}`} d={d} fill="none" stroke="#a78bfa" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: 'easeInOut' }} />
            </g>
            {data.roots.map((r) => <circle key={r} cx={sx(r)} cy={sy(0)} r="5" fill="#6ee7b7" stroke="#050816" strokeWidth="2" />)}
            {data.yIntercept !== null && <circle cx={sx(0)} cy={sy(data.yIntercept)} r="5" fill="#a78bfa" stroke="#050816" strokeWidth="2" />}
            {hover && <circle cx={sx(hover[0])} cy={sy(hover[1])} r="6" fill="#050816" stroke="#ddd6fe" strokeWidth="2.5" />}
          </svg>
        </div>
      )}
    </div>
  )
}
