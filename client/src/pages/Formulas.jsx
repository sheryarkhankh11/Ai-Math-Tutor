import { useState } from 'react'
import { Search } from 'lucide-react'
import { Tex } from '../components/Tex.jsx'

const f = String.raw

// Standard results written by MathGenius. Board-specific textbook material arrives once textbooks are indexed.
const GROUPS = [
  ['Algebra', [
    ['Quadratic formula', f`x=\dfrac{-b\pm\sqrt{b^{2}-4ac}}{2a}`],
    ['Discriminant', f`D=b^{2}-4ac`],
    ['Sum and product of roots', f`\alpha+\beta=-\dfrac{b}{a},\quad \alpha\beta=\dfrac{c}{a}`],
    ['Square of a sum', f`(a+b)^{2}=a^{2}+2ab+b^{2}`],
    ['Square of a difference', f`(a-b)^{2}=a^{2}-2ab+b^{2}`],
    ['Difference of squares', f`a^{2}-b^{2}=(a-b)(a+b)`],
    ['Cube of a sum', f`(a+b)^{3}=a^{3}+3a^{2}b+3ab^{2}+b^{3}`],
    ['Sum of cubes', f`a^{3}+b^{3}=(a+b)(a^{2}-ab+b^{2})`],
    ['Difference of cubes', f`a^{3}-b^{3}=(a-b)(a^{2}+ab+b^{2})`],
  ]],
  ['Indices and logarithms', [
    ['Product of powers', f`a^{m}\cdot a^{n}=a^{m+n}`],
    ['Power of a power', f`(a^{m})^{n}=a^{mn}`],
    ['Log of a product', f`\log_a(xy)=\log_a x+\log_a y`],
    ['Log of a quotient', f`\log_a\dfrac{x}{y}=\log_a x-\log_a y`],
    ['Log of a power', f`\log_a x^{n}=n\log_a x`],
    ['Change of base', f`\log_a x=\dfrac{\log_b x}{\log_b a}`],
  ]],
  ['Sequences and series', [
    ['Arithmetic progression, nth term', f`a_n=a+(n-1)d`],
    ['Arithmetic progression, sum', f`S_n=\dfrac{n}{2}\left[2a+(n-1)d\right]`],
    ['Geometric progression, nth term', f`a_n=ar^{n-1}`],
    ['Geometric progression, sum', f`S_n=\dfrac{a(1-r^{n})}{1-r},\quad r\neq 1`],
    ['Infinite geometric series', f`S_\infty=\dfrac{a}{1-r},\quad |r|<1`],
  ]],
  ['Trigonometry', [
    ['Pythagorean identity', f`\sin^{2}\theta+\cos^{2}\theta=1`],
    ['Tangent identity', f`1+\tan^{2}\theta=\sec^{2}\theta`],
    ['Cotangent identity', f`1+\cot^{2}\theta=\csc^{2}\theta`],
    ['Sine of a sum or difference', f`\sin(A\pm B)=\sin A\cos B\pm\cos A\sin B`],
    ['Cosine of a sum or difference', f`\cos(A\pm B)=\cos A\cos B\mp\sin A\sin B`],
    ['Double angle, sine', f`\sin 2\theta=2\sin\theta\cos\theta`],
    ['Double angle, cosine', f`\cos 2\theta=\cos^{2}\theta-\sin^{2}\theta=2\cos^{2}\theta-1=1-2\sin^{2}\theta`],
  ]],
  ['Coordinate geometry', [
    ['Distance between two points', f`d=\sqrt{(x_2-x_1)^{2}+(y_2-y_1)^{2}}`],
    ['Midpoint', f`M=\left(\dfrac{x_1+x_2}{2},\dfrac{y_1+y_2}{2}\right)`],
    ['Slope', f`m=\dfrac{y_2-y_1}{x_2-x_1}`],
    ['Point-slope form', f`y-y_1=m(x-x_1)`],
  ]],
  ['Differentiation', [
    ['Power rule', f`\dfrac{d}{dx}x^{n}=nx^{n-1}`],
    ['Product rule', f`(uv)'=u'v+uv'`],
    ['Quotient rule', f`\left(\dfrac{u}{v}\right)'=\dfrac{u'v-uv'}{v^{2}}`],
    ['Chain rule', f`\dfrac{d}{dx}f(g(x))=f'(g(x))\,g'(x)`],
    ['Sine and cosine', f`\dfrac{d}{dx}\sin x=\cos x,\quad \dfrac{d}{dx}\cos x=-\sin x`],
    ['Exponential and logarithm', f`\dfrac{d}{dx}e^{x}=e^{x},\quad \dfrac{d}{dx}\ln x=\dfrac{1}{x}`],
  ]],
  ['Integration', [
    ['Power rule', f`\int x^{n}\,dx=\dfrac{x^{n+1}}{n+1}+C,\quad n\neq -1`],
    ['Reciprocal', f`\int \dfrac{1}{x}\,dx=\ln|x|+C`],
    ['Exponential', f`\int e^{x}\,dx=e^{x}+C`],
    ['Sine and cosine', f`\int \sin x\,dx=-\cos x+C,\quad \int \cos x\,dx=\sin x+C`],
  ]],
  ['Matrices, counting and probability', [
    ['Determinant of a 2×2 matrix', f`\det\begin{pmatrix}a&b\\c&d\end{pmatrix}=ad-bc`],
    ['Inverse of a 2×2 matrix', f`A^{-1}=\dfrac{1}{ad-bc}\begin{pmatrix}d&-b\\-c&a\end{pmatrix}`],
    ['Permutations', f`{}^{n}P_{r}=\dfrac{n!}{(n-r)!}`],
    ['Combinations', f`{}^{n}C_{r}=\dfrac{n!}{r!\,(n-r)!}`],
    ['Union of two events', f`P(A\cup B)=P(A)+P(B)-P(A\cap B)`],
    ['Modulus of a complex number', f`|a+bi|=\sqrt{a^{2}+b^{2}},\quad i^{2}=-1`],
  ]],
]

export default function Formulas() {
  const [q, setQ] = useState('')
  const shown = GROUPS.map(([g, items]) => [g, items.filter(([n]) => `${g} ${n}`.toLowerCase().includes(q.trim().toLowerCase()))]).filter(([, items]) => items.length)

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold md:text-5xl">Formula library</h1>
      <p className="mt-2 max-w-2xl text-zinc-400">Standard results for Matric and FSc. Board-specific textbook material appears here only after your own textbooks are indexed.</p>
      <label className="relative mt-6 block max-w-md">
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, e.g. quadratic or chain rule" aria-label="Search formulas"
          className="w-full rounded-2xl border border-white/10 bg-ink-800 py-3 pl-11 pr-4 text-chalk outline-none transition-colors placeholder:text-zinc-500 focus:border-iris-400" />
      </label>
      {shown.length === 0 && <p className="mt-10 text-zinc-400">No formula matches “{q}”. Try a topic name such as trigonometry.</p>}
      {shown.map(([g, items]) => (
        <section key={g} className="mt-10">
          <h2 className="font-display text-2xl text-iris-200">{g}</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map(([n, tex]) => (
              <div key={n} className="rounded-2xl border border-white/10 bg-ink-800/70 p-5 transition-colors hover:border-iris-400/40">
                <p className="text-sm text-zinc-400">{n}</p>
                <div className="mt-2 overflow-x-auto text-lg"><Tex block>{tex}</Tex></div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
