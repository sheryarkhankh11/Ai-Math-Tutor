const BASE = import.meta.env.VITE_API_URL || ''

async function post(path, body) {
  let res
  try {
    res = await fetch(`${BASE}/api${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new Error('I could not reach the MathGenius server. Is it running on port 8000?')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok || data.ok === false) throw new Error(data.error || data.detail?.[0]?.msg || 'Something went wrong. Please try again.')
  return data
}

export const solve = (question, lang) => post('/solve', { question, lang })
export const graph = (expr, xmin, xmax) => post('/graph', { expr, xmin, xmax })

export const ocr = (file) => {
  const form = new FormData()
  form.append('file', file)
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 60000)
  return fetch(`${BASE}/api/ocr`, { method: 'POST', body: form, signal: controller.signal })
    .then(async (res) => {
      clearTimeout(timeout)
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.ok === false) throw new Error(data.error || 'OCR failed. Please try again.')
      return data.text
    })
    .catch((e) => {
      clearTimeout(timeout)
      if (e.name === 'AbortError') throw new Error('OCR timed out. Try a smaller, clearer photo.')
      if (e.message === 'Failed to fetch' || e.type === 'type-error') throw new Error('I could not reach the MathGenius server. Is it running on port 8000?')
      throw e
    })
}
