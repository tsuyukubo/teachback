# TeachBack — Learn it by teaching Nova

**Built for [Ryze Hacks 2026](https://ryzehacks.devpost.com/) — AI in Education track.**
Ryze Submission ID: `RYZE-Z8962R` · Solo · High School division (ages 16–18)

## The problem

Most study tools quiz you. Rereading notes and highlighting *feels* productive,
but it doesn't stick — and students can't see their own gaps. Research
suggests **explaining something to someone else is a powerful way to
learn it** (the protégé effect, behind the Feynman technique). But students rarely
have someone patient to teach.

## The idea

TeachBack flips the AI tutor. **You teach Nova, an AI student who knows nothing.**
You explain a topic in your own words; Nova checks which key ideas you actually
covered, which you skipped, and which common misconceptions you repeated —
then asks a naive question aimed at your biggest gap.

1. **Pick a topic** — six school topics (Biology, Physics, Computer Science,
   Economics, Earth Science, Networks), or paste your own key points for any
   subject at all.
2. **Teach Nova** — explain in your own words. Nova analyses each sentence and
   updates a live coverage map of the topic's key ideas.
3. **See your mastery map** — every key idea as covered / shaky / missing,
   misconceptions called out with the correction, and a teach-back score.
4. **Take the quiz** — for built-in topics, three questions chosen from your
   *weakest* ideas (one question per key idea, weakest first); for your own
   topic, a cloze quiz built from your key points. Then set an in-app
   reminder to teach it again tomorrow.

## How Nova understands you — honestly

- **On-device transformer.** Nova judges meaning with `Xenova/all-MiniLM-L6-v2`
  (sentence embeddings, 384-dim), running in your browser via Transformers.js
  + ONNX Runtime Web. No API key, no account — and **your explanations are
  never sent to a server** (the first visit downloads the model files).
- **Sentence-level, competitive scoring.** Each sentence is embedded separately
  and only "votes" for the concept it matches best (within a 0.12 margin).
  Without this, any paragraph about photosynthesis would "cover" every
  photosynthesis concept. Coverage bands: covered ≥ 0.45, shaky ≥ 0.30.
  This was tuned against real similarity measurements — the first version
  over-scored and was fixed based on those measurements.
- **Keyword fallback.** If the model can't load, a deterministic
  keyword/stemming engine drives the same loop. The app says so in the header
  badge ("Basic mode · keywords only") instead of pretending.
- **Curated misconceptions.** Each topic ships with 2–3 classic misconceptions
  (e.g. "plants get food from the soil"), matched per clause with negation
  awareness — "plants do *not* get food from the soil" is recognised as the
  correction it is, not flagged. Nova challenges a misconception with a
  question, not a lecture. Custom topics get the same treatment without a
  curated bank: Nova swaps the key term of one of your own key points with
  the next point's and asks whether she has it right — spotting the mix-up
  is the test.
- **No generative LLM is used at runtime.** Nova's questions come from the
  topic's Socratic question bank, chosen by the coverage analysis. This is
  deliberate: it keeps the app free and private, with no API costs.

## Run it

Any static server works (a server is needed because the model loads as an
ES module):

```sh
python3 -m http.server 8000
# open http://127.0.0.1:8000/
```

No build step, no dependencies to install, no keys to configure.

## Model loading

The app first tries the bundled `vendor/` files (Transformers.js library,
ONNX Runtime Web wasm, and — in a full local build — the
`all-MiniLM-L6-v2` model), and falls back to the jsDelivr CDN / Hugging Face
Hub when they are absent, as on the hosted demo. Either way, the first visit
downloads the model files; your explanations themselves are never sent
anywhere. If the model cannot load, the keyword engine takes over.

## Tests

```sh
node tests/engine.test.js   # 24 checks: coverage, misconceptions (incl. negation regressions), custom-topic probe, quiz, scoring
```

UI smoke test + demo screenshots:

```sh
python3 demo/shots.py       # needs Playwright Chromium; serves on :8130
```

The demo video is built from those screenshots with `demo/make_video.sh`
(ffmpeg). The video and screenshots are generated files and are not committed
to the repository; the video is published on YouTube (link in the Devpost
submission).

## Design

Deliberately calm, like a notebook page: warm paper background, one accent
colour for actions, status shown with text labels as well as colour, and a
coverage list that fills in beside the conversation and never goes
backwards. No streaks or leaderboards — the only score is how much of the
topic you could explain.

## Accessibility

Large-text toggle and an easy-read type toggle in the header (persisted in
`localStorage`). The whole app works by keyboard; progress and review reminders
are stored locally only.

## AI disclosure (for the submission)

- Built with Muse (Meta's AI assistant), which wrote most of the code
  and topic content and tested and reviewed it, under the author's direction. The author chose
  the concept and direction, checked the result, and can explain how it works.
- Runtime AI: `Xenova/all-MiniLM-L6-v2` sentence embeddings (Transformers.js
  2.17.2, ONNX Runtime Web 1.14.0), running locally in the browser.
- No external LLM APIs are used at runtime, and explanations typed into the
  app are never sent to a server.

## License

MIT — see `LICENSE`.
