/* TeachBack engine — concept coverage, misconception detection, Socratic flow, quizzes.
   Pure logic, no DOM. Works in Node (for tests) and in the browser.
   Embeddings are optional: when an embedder is supplied, coverage blends
   semantic similarity with keyword evidence; without it, keyword evidence alone
   still drives the whole loop (honest "basic mode"). */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) { module.exports = factory(); }
  else { root.TeachBackEngine = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {

const STOPWORDS = new Set(('a an the is are was were be been being it its this that these those to of in on for with by and or but as at from into about how why what when where which who whom whose do does did can could will would should shall may might must i you he she we they my your his her our their me him us them am so if then than too very just not no yes get gets got make makes made take takes use uses used using thing things way lot kind like also because there here one two all some any more most other over under between through after before during each every both either neither only own same such few many much even still already yet ever never always often sometimes really actually basically well now today first second next once twice again further per via etc eg ie it\'s don\'t doesn\'t can\'t won\'t isn\'t aren\'t wasn\'t weren\'t haven\'t hasn\'t couldn\'t shouldn\'t wouldn\'t let\'s').split(' '));

function stem(w) {
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 3 && w.endsWith('es')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

function tokenize(text) {
  return (text || '').toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9' ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(function (t) { return t.replace(/^'+|'+$/g, ''); })
    .filter(Boolean)
    .map(stem)
    .filter(function (t) { return !STOPWORDS.has(t); });
}

function tokenSet(text) { return new Set(tokenize(text)); }

function keywordTokens(keyword) { return tokenize(keyword); }

/* Plain normalized text (lowercase, punctuation -> space) for phrase matching. */
function plainText(text) {
  return (text || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

/* Fraction of a concept's keywords present in the text.
   A keyword matches when all of its content tokens appear (single words) or
   when the whole phrase appears (multi-word keywords).
   Denominator is half the list (rounded up): a good explanation uses about
   half of a concept's characteristic vocabulary. */
function keywordScore(text, concept) {
  const tokens = tokenSet(text);
  const plain = plainText(text);
  if (!concept.keywords || !concept.keywords.length) return 0;
  let hit = 0;
  for (const kw of concept.keywords) {
    if (kw.includes(' ')) {
      if (plain.includes(plainText(kw))) { hit++; continue; }
    }
    const kws = keywordTokens(kw);
    if (!kws.length) continue;
    if (kws.every(function (t) { return tokens.has(t); })) hit++;
  }
  const denom = Math.max(1, Math.ceil(concept.keywords.length / 2));
  return Math.min(1, hit / denom);
}

function cosine(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function band(score) {
  if (score >= 0.45) return 'covered';
  if (score >= 0.30) return 'shaky';
  return 'missing';
}

function splitSentences(text) {
  return (text || '').split(/(?<=[.!?])\s+/)
    .map(function (s) { return s.trim(); })
    .filter(function (s) { return s.length >= 8; });
}

/* Analyse a whole session.
   texts: array of student messages (strings).
   embedder: optional async fn (texts: string[]) => number[][] of unit vectors.
   Embeddings are scored per sentence (not per whole paragraph): a long
   explanation about photosynthesis is close to every photosynthesis concept,
   so sentence-level matching is what keeps the gaps honest.
   Returns { coverage: {conceptId: {score, kw, emb, band}}, misconceptions: [ids] } */
async function analyze(texts, topic, embedder) {
  const allText = texts.join(' ');
  const coverage = {};
  let embs = null;
  if (embedder) {
    try {
      const sentences = [];
      for (const t of texts) sentences.push.apply(sentences, splitSentences(t));
      if (sentences.length) {
        const inputs = sentences.concat(topic.concepts.map(function (c) { return c.summary; }));
        const vecs = await embedder(inputs);
        const sVecs = vecs.slice(0, sentences.length);
        const cVecs = vecs.slice(sentences.length);
        // Competition: a sentence only votes for the concept(s) it matches
        // best (within a 0.12 margin). Otherwise every sentence about
        // photosynthesis would "cover" every photosynthesis concept.
        const sims = sVecs.map(function (sv) {
          return cVecs.map(function (cv) { return cosine(sv, cv); });
        });
        embs = topic.concepts.map(function (c, i) {
          let best = 0;
          for (let s = 0; s < sims.length; s++) {
            const top = Math.max.apply(null, sims[s]);
            if (sims[s][i] >= top - 0.12) best = Math.max(best, sims[s][i]);
          }
          return best;
        });
      }
    } catch (e) { embs = null; }
  }
  for (let i = 0; i < topic.concepts.length; i++) {
    const c = topic.concepts[i];
    const kw = keywordScore(allText, c);
    const emb = embs ? embs[i] : null;
    // Semantic similarity and keyword evidence are independent signals:
    // either one, when strong, shows the student covered the idea.
    const score = emb === null ? kw : Math.max(kw, emb);
    coverage[c.id] = { score: round2(score), kw: round2(kw), emb: emb === null ? null : round2(emb), band: band(score) };
  }
  const misconceptions = detectMisconceptions(allText, topic);
  return { coverage: coverage, misconceptions: misconceptions };
}

function round2(x) { return Math.round(x * 100) / 100; }

/* A misconception matches when every word of at least one trigger set is
   present (as stemmed tokens) in the text. */
function detectMisconceptions(text, topic) {
  const tokens = tokenSet(text);
  const found = [];
  for (const m of topic.misconceptions || []) {
    for (const trig of m.triggers) {
      const all = trig.flatMap(function (t) { return keywordTokens(t); });
      if (all.every(function (t) { return tokens.has(t); })) { found.push(m.id); break; }
    }
  }
  return found;
}

/* Decide Nova's next move from the current state.
   state: { coverage, misconceptionsFound: [ids], asked: [conceptIds], done: bool }
   Returns { type: 'misconception'|'question'|'stretch'|'done', ... } */
function nextNovaMove(topic, state) {
  const fresh = (state.misconceptionsFound || []).filter(function (id) {
    return !(state.addressedMisconceptions || []).includes(id);
  });
  if (fresh.length) {
    const m = topic.misconceptions.find(function (x) { return x.id === fresh[0]; });
    if (m) return { type: 'misconception', misconception: m };
  }
  const missing = topic.concepts.filter(function (c) {
    return state.coverage[c.id] && state.coverage[c.id].band === 'missing' && !(state.asked || []).includes(c.id);
  });
  const shaky = topic.concepts.filter(function (c) {
    return state.coverage[c.id] && state.coverage[c.id].band === 'shaky' && !(state.asked || []).includes(c.id);
  });
  const pool = missing.length ? missing : shaky;
  if (pool.length) {
    pool.sort(function (a, b) { return state.coverage[a.id].score - state.coverage[b.id].score; });
    return { type: 'question', concept: pool[0] };
  }
  const unaskedCovered = topic.concepts.filter(function (c) { return !(state.asked || []).includes(c.id); });
  if (unaskedCovered.length && topic.stretch) {
    return { type: 'stretch', question: topic.stretch };
  }
  return { type: 'done' };
}

/* 0–100 teach-back score from coverage. */
function teachbackScore(coverage) {
  const ids = Object.keys(coverage);
  if (!ids.length) return 0;
  const avg = ids.reduce(function (s, id) { return s + coverage[id].score; }, 0) / ids.length;
  return Math.round(avg * 100);
}

/* Quiz for a curated topic: weakest concepts first (their questions first). */
function buildQuiz(topic, coverage) {
  const weak = Object.keys(coverage || {}).filter(function (id) {
    return coverage[id].band !== 'covered';
  });
  const qs = (topic.quiz || []).slice();
  qs.sort(function (a, b) {
    const aw = weak.includes(a.concept) ? 0 : 1;
    const bw = weak.includes(b.concept) ? 0 : 1;
    return aw - bw;
  });
  return qs.slice(0, 3);
}

/* Cloze quiz for a custom topic: blank out one key term per concept line. */
function buildClozeQuiz(concepts) {
  const pool = [];
  concepts.forEach(function (c) {
    const words = tokenize(c.summary).filter(function (w) { return w.length > 3; });
    if (words.length) pool.push({ concept: c, term: words[Math.floor(words.length / 2)] });
  });
  const questions = [];
  for (let i = 0; i < Math.min(3, pool.length); i++) {
    const item = pool[i];
    const distractors = pool.filter(function (p, j) { return j !== i; }).map(function (p) { return p.term; });
    while (distractors.length < 3) distractors.push('nothing');
    const choices = [item.term].concat(distractors.slice(0, 3));
    // deterministic shuffle by index
    for (let k = choices.length - 1; k > 0; k--) {
      const j = (i + k) % (k + 1);
      const tmp = choices[k]; choices[k] = choices[j]; choices[j] = tmp;
    }
    questions.push({
      q: 'Fill in the blank: "' + item.concept.summary.replace(new RegExp(item.term, 'i'), '_____') + '"',
      choices: choices, answer: choices.indexOf(item.term),
      explain: 'The missing word is "' + item.term + '" — it completes your own key point.', concept: item.concept.id
    });
  }
  return questions;
}

return {
  tokenize: tokenize,
  keywordScore: keywordScore,
  detectMisconceptions: detectMisconceptions,
  analyze: analyze,
  nextNovaMove: nextNovaMove,
  teachbackScore: teachbackScore,
  buildQuiz: buildQuiz,
  buildClozeQuiz: buildClozeQuiz,
  band: band
};
});
