# TeachBack — Learn it by teaching Nova

**Built for [Ryze Hacks 2026](https://ryzehacks.devpost.com/) — AI in Education track.**
Ryze Submission ID: `RYZE-Z8962R` · Solo · High School division (ages 16–18)

## The problem

Most study tools quiz you. Rereading notes and highlighting *feels* productive,
but it doesn't stick — and students can't see their own gaps. The research is
clear: **explaining something to someone else is one of the most effective ways
to learn it** (the protégé effect, the Feynman technique). But students rarely
have someone patient to teach.

## The idea

TeachBack flips the AI tutor. **You teach Nova, an AI student who knows nothing.**
You explain a topic in your own words; Nova checks which key ideas you actually
covered, which you skipped, and which common misconceptions you repeated —
then asks the one naive question that finds your gap.

1. **Pick a topic** — six school topics (Biology, Physics, Computer Science,
   Economics, Earth Science, Networks), or paste your own key points for any
   subject at all.
2. **Teach Nova** — explain in your own words. Nova analyses each sentence and
   updates a live coverage map of the topic's key ideas.
3. **See your mastery map** — every key idea as covered / shaky / missing,
   misconceptions called out with the correction, and a teach-back score.
4. **Take the quiz** — three questions generated from your *weakest* ideas,
   plus a reminder to teach it again tomorrow (spaced review).

## How Nova understands you — honestly

- **On-device transformer.** Nova judges meaning with `Xenova/all-MiniLM-L6-v2`
  (sentence embeddings, 384-dim), running in your browser via Transformers.js
  + ONNX Runtime Web. No API key, no server, no account — and **no data ever
  leaves your device**.
- **Sentence-level, competitive scoring.** Each sentence is embedded separately
  and only "votes" for the concept it matches best (within a 0.12 margin).
  Without this, any paragraph about photosynthesis would "cover" every
  photosynthesis concept. Coverage bands: covered ≥ 0.45, shaky ≥ 0.30.
  This was tuned against real similarity measurements (see `docs/` notes in the
  plan — the first version over-scored and was fixed with measurements).
- **Keyword fallback.** If the model can't load, a deterministic
  keyword/stemming engine drives the same loop. The app says so in the header
  badge ("Basic mode · keywords only") instead of pretending.
- **Curated misconceptions.** Each topic ships with 2–3 classic misconceptions
  (e.g. "plants get food from the soil"), matched against your words and
  challenged with a question — not a lecture.
- **No generative LLM is used at runtime.** Nova's questions come from the
  topic's Socratic question bank, chosen by the coverage analysis. This is
  deliberate: it keeps the app free, offline-capable and private.

## Run it

Any static server works (a server is needed because the model loads as an
ES module):

```sh
python3 -m http.server 8000
# open http://127.0.0.1:8000/
```

No build step, no dependencies to install, no keys to configure.

## Offline build

The `vendor/` directory holds everything Nova needs to run with no network at
all: `transformers.min.js` (@xenova/transformers 2.17.2), the ONNX Runtime Web
wasm files (1.14.0, matching the library), and the `all-MiniLM-L6-v2` model
(quantized ONNX, tokenizer, config). If `vendor/` is absent, the app loads the
same files from the jsDelivr CDN / Hugging Face Hub instead and still works.

## Tests

```sh
node tests/engine.test.js   # 10 checks: coverage, misconceptions, quiz, scoring
```

UI smoke test + demo screenshots:

```sh
python3 demo/shots.py       # needs Playwright Chromium; serves on :8130
```

The demo video (`demo/demo.mp4`, 102 s) is built from those screenshots with
`demo/make_video.sh` (ffmpeg). The video and screenshots are generated files
and are not committed to the repository; the video is published on YouTube
(link in the Devpost submission).

## Accessibility

Large-text toggle and an easy-read type toggle in the header (persisted in
`localStorage`). The whole app works by keyboard; progress and review reminders
are stored locally only.

## AI disclosure (for the submission)

- Built with Muse (AI coding assistant) — all code was written, tested and
  reviewed by the author; the author understands the project and can explain it.
- Runtime AI: `Xenova/all-MiniLM-L6-v2` sentence embeddings (Transformers.js
  2.17.2, ONNX Runtime Web 1.14.0), running locally in the browser.
- No external AI APIs, no user data sent anywhere. Seed topic content was
  written by the author.

## License

MIT — see `LICENSE`.
