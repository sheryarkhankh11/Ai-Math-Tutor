import { useRef } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'

// Renders LaTeX with KaTeX. While the student is mid-keystroke and the input is not valid yet, the last good render stays on screen.
export function Tex({ children = '', block = false, className = '' }) {
  const last = useRef('')
  let html = last.current
  try {
    html = katex.renderToString(children, { displayMode: block, throwOnError: true, strict: 'ignore' })
    last.current = html
  } catch {
    /* keep the previous render */
  }
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />
}

// Turns what a student types (x^2, sqrt(x), pi, *) into LaTeX for the live preview.
export const toTex = (s) =>
  s
    .replace(/sqrt\(([^()]*)\)/g, '\\sqrt{$1}')
    .replace(/√\(([^()]*)\)/g, '\\sqrt{$1}')
    .replace(/\bpi\b|π/g, '\\pi ')
    .replace(/\*/g, '\\cdot ')
    .replace(/\^(\d+|[a-z]|\([^()]*\))/gi, (_, e) => `^{${e.replace(/^\(|\)$/g, '')}}`)
