import { useEffect, useRef, useState } from 'react'

// Roman Urdu is spoken with an English (India) voice because most devices have no Roman Urdu voice.
const SPEAK = { en: 'en-US', ru: 'en-IN', ur: 'ur-PK' }

export function useTeacher(lang) {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
  const [voices, setVoices] = useState([])
  const [state, setState] = useState('idle') // idle | speaking | paused
  const [active, setActive] = useState(-1)
  const [rate, setRate] = useState(0.95)
  const [voiceURI, setVoiceURI] = useState('')
  const token = useRef(0)
  const lines = useRef([])
  const live = useRef({})
  live.current = { rate, voiceURI, voices, lang }

  useEffect(() => {
    if (!synth) return undefined
    const load = () => setVoices(synth.getVoices())
    load()
    synth.addEventListener('voiceschanged', load)
    return () => {
      synth.removeEventListener('voiceschanged', load)
      token.current++
      synth.cancel()
    }
  }, [synth])

  useEffect(() => setVoiceURI(''), [lang])

  // One utterance per step keeps every browser reliable and lets the screen follow the voice.
  const speakFrom = (start) => {
    const id = ++token.current
    synth.cancel()
    setState('speaking')
    const next = (n) => {
      if (id !== token.current) return
      if (n >= lines.current.length) {
        setState('idle')
        setActive(-1)
        return
      }
      setActive(n)
      const { rate: r, voiceURI: uri, voices: all, lang: l } = live.current
      const u = new SpeechSynthesisUtterance(lines.current[n])
      u.lang = SPEAK[l]
      u.rate = r
      const v = all.find((x) => x.voiceURI === uri)
      if (v) {
        u.voice = v
        u.lang = v.lang
      }
      u.onend = () => next(n + 1)
      u.onerror = () => next(n + 1)
      synth.speak(u)
    }
    setTimeout(() => next(start), 60)
  }

  const prefix = lang === 'ur' ? 'ur' : 'en'
  return {
    supported: Boolean(synth),
    voices: voices.filter((v) => v.lang.toLowerCase().startsWith(prefix)),
    state, active, rate, setRate, voiceURI, setVoiceURI,
    play: (arr, from = 0) => {
      if (!synth) return
      lines.current = arr
      speakFrom(from)
    },
    pause: () => {
      token.current++
      synth.cancel()
      setState('paused')
    },
    resume: () => speakFrom(Math.max(active, 0)),
    repeat: () => speakFrom(Math.max(active, 0)),
    stop: () => {
      if (!synth) return
      token.current++
      synth.cancel()
      setState('idle')
      setActive(-1)
    },
  }
}

const RECOGNISE = { en: 'en-US', ru: 'en-IN', ur: 'ur-PK' }

export function useDictation(lang, onText) {
  const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : undefined
  const [on, setOn] = useState(false)
  const rec = useRef(null)
  const toggle = () => {
    if (!SR) return
    if (on) {
      rec.current?.stop()
      return
    }
    const r = new SR()
    r.lang = RECOGNISE[lang]
    r.interimResults = false
    r.onresult = (e) => onText(e.results[0][0].transcript)
    r.onend = () => setOn(false)
    r.onerror = () => setOn(false)
    rec.current = r
    r.start()
    setOn(true)
  }
  return { supported: Boolean(SR), on, toggle }
}

// "x squared minus five x plus six equals zero" becomes "x ^2 - 5 x + 6 = 0".
const WORDS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }
export const spokenToMath = (t) =>
  t
    .toLowerCase()
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g, (w) => WORDS[w])
    .replace(/\bsquared\b/g, '^2')
    .replace(/\bcubed\b/g, '^3')
    .replace(/\bto the power (?:of )?(\w+)/g, '^$1')
    .replace(/\bsquare root of\b/g, 'sqrt')
    .replace(/\bplus\b/g, '+')
    .replace(/\bminus\b/g, '-')
    .replace(/\b(?:times|multiplied by|into)\b/g, '*')
    .replace(/\b(?:divided by|over)\b/g, '/')
    .replace(/\b(?:is equal to|equal to|equals)\b/g, '=')
    .replace(/\s+/g, ' ')
    .trim()
