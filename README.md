# MathGenius AI

A mathematics teacher and solver for Pakistani Matric and FSc students. Phase 1 is a working vertical slice:
a premium React app talking to a FastAPI server that solves with SymPy, explains step by step, and checks every answer a second way.

## What works in Phase 1
- **AI Math Solver and AI Voice Teacher**: linear, quadratic and simultaneous equations, higher-degree equations (answers only), differentiation, integration (indefinite and definite), factorising, expanding, simplifying and arithmetic. Steps are written in KaTeX, spoken step by step in English, Urdu or Roman Urdu, and checked a second way (substitution, sum and product of roots, Cramer's rule, numerical derivative, differentiating the result).
- **Voice**: the browser's built-in speech (pause, resume, repeat, speed, voice choice) and dictation. No API key needed. Which voices exist depends on the device.
- **Image / OCR**: upload a photo of a printed or handwritten equation; the server reads it with tesseract-ocr and the extracted equation is solved and spoken step by step, just like a typed question.
- **Graph Studio**: NumPy-sampled curves, x-intercepts, hover readout.
- **Formula Library**: standard formulas, searchable.

## Not built yet (marked "Soon" in the app)
Learn, Matric and FSc lessons, practice questions, MCQ tests, past papers, student progress, the LLM tutor and textbook RAG. Nothing is shown as textbook content until a textbook has actually been indexed. Photo/handwriting upload is now built (see Image / OCR above).

## Run it
You need Python 3.11+ and Node 18+.

```
# terminal 1: the server
cd server
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
# Image / OCR also needs the tesseract-ocr engine installed on the host:
#   Windows: winget install tesseract   (or choco install tesseract)
#   macOS:   brew install tesseract
#   Linux:   apt install tesseract-ocr
uvicorn app.main:app --reload --port 8000

# terminal 2: the app
cd client
npm install
npm run dev                     # opens http://localhost:5173
```

Try the server directly: `curl localhost:8000/api/solve -H "content-type: application/json" -d "{\"question\":\"x^2-5x+6=0\",\"lang\":\"en\"}"`

## Deploying
Client: `npm run build`, host `client/dist` on Vercel or Netlify with `VITE_API_URL` set to your server's address.
Server: any Python host (Render, Railway, AWS). Set `CORS_ORIGINS` to your client's address.

## Safety notes
Questions are parsed by a restricted SymPy parser: only maths characters and a fixed list of functions are accepted, and each solve has a 12 second limit. Add per-user rate limiting before a public launch.

OCR is best-effort: it works best on clear, well-lit, high-contrast photos of printed equations. Handwriting and faint scans may misread symbols, so always check the extracted text before solving.
