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
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (w.length > 4 && w.endsWith('e')) w = w.slice(0, -1);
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
function hasNegation(text) {
  const t = ' ' + (text || '').toLowerCase() + ' ';
  if (/\bnot only\b/.test(t)) return false; // "not only X, also Y" is positive
  const toks = rawTokens(text);
  const negs = toks.filter(function (x) { return NEGATIONS.has(x); });
  // "No photosynthesis without sunlight" states a requirement, not a denial.
  if (toks.includes('without') && negs.length) return false;
  return negs.length > 0;
}

/* Keyword stuffing guard: a bare list of terms has almost no function
   words, unlike a real explanation. Such text cannot earn 'covered'. */
function stuffingCap(text) {
  const toks = rawTokens(text);
  if (toks.length < 8) return 1;
  const fn = toks.filter(function (t) { return STOPWORDS.has(t); }).length;
  return (fn / toks.length) < 0.12 ? 0.29 : 1;
}

async function analyze(texts, topic, embedder) {
  const allText = texts.join(' ');
  const kwText = splitClauses(allText)
    .filter(function (c) { return !hasNegation(c.text); })
    .filter(function (c) { return detectMisconceptions(c.text, topic).length === 0; })
    .map(function (c) { return c.text; }).join('. ');
  const cap = stuffingCap(allText);
  const coverage = {};
  let embs = null;
  if (embedder) {
    try {
      const sentences = [];
      for (const t of texts) sentences.push.apply(sentences, splitSentences(t).filter(function (x) { return !hasNegation(x); }));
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
    const kw = keywordScore(kwText, c);
    const emb = embs ? embs[i] : null;
    // Semantic similarity and keyword evidence are independent signals:
    // either one, when strong, shows the student covered the idea.
    const score = Math.min(cap, emb === null ? kw : Math.max(kw, emb));
    coverage[c.id] = { score: round2(score), kw: round2(kw), emb: emb === null ? null : round2(emb), band: band(score) };
  }
  const misconceptions = detectMisconceptions(allText, topic);
  return { coverage: coverage, misconceptions: misconceptions };
}

function round2(x) { return Math.round(x * 100) / 100; }

/* Misconception detection is clause-level and negation-aware.
   A trigger is a list of phrases; every phrase must appear as a contiguous
   run of words in the same clause. Stopwords and negation words are kept
   (the old token-set match dropped "any"/"not", so "needs a sorted list"
   fired the "any list" misconception). A clause containing a negation
   ("Plants do NOT get food from the soil") never fires, unless the negation
   is part of the matched phrase itself ("a list that is not sorted").
   Questions never fire. A misconception may list `unless` phrases that
   suppress it (e.g. describing linear search checking every element). */
const NEGATIONS = new Set(['not', 'no', 'never', 'cannot', "can't", "doesn't", "don't",
  "isn't", "aren't", "won't", "couldn't", "shouldn't", "wouldn't", "hasn't",
  "haven't", "wasn't", "weren't", 'cant', 'doesnt', 'dont', 'isnt', 'arent', 'wont']);

function rawTokens(text) {
  return (text || '').toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9' ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(function (t) { return t.replace(/^'+|'+$/g, ''); })
    .filter(Boolean)
    .map(stem);
}

function tokenEq(a, b) {
  return a === b || a + 'e' === b || b + 'e' === a;
}

function phraseIndex(phraseTokens, clauseTokens) {
  if (!phraseTokens.length || phraseTokens.length > clauseTokens.length) return -1;
  for (let i = 0; i + phraseTokens.length <= clauseTokens.length; i++) {
    let ok = true;
    for (let j = 0; j < phraseTokens.length; j++) {
      if (!tokenEq(phraseTokens[j], clauseTokens[i + j])) { ok = false; break; }
    }
    if (ok) return i;
  }
  return -1;
}

function phraseInClause(phraseTokens, clauseTokens) {
  return phraseIndex(phraseTokens, clauseTokens) >= 0;
}

function splitClauses(text) {
  const clauses = [];
  for (const sentence of (text || '').split(/(?<=[.!?])\s+/)) {
    const isQuestion = /\?\s*$/.test(sentence.trim());
    for (const part of sentence.split(/[,;:—–]|\bbut\b|\bhowever\b|\balthough\b/i)) {
      const t = part.trim();
      if (t.length >= 3) clauses.push({ text: t, question: isQuestion, sentence: sentence });
    }
  }
  return clauses;
}

const GLOBAL_UNLESS = ['myth', 'misconception', 'is false', 'false that', 'not true', 'fails', 'will fail', 'does not work', 'cannot work', "can't work", 'some people think', 'people think', 'is wrong', 'are wrong', 'wonder if', 'friend said'];

function detectMisconceptions(text, topic) {
  const rawClauses = splitClauses(text).filter(function (c) { return !c.question; });
  const sentenceList = [];
  const clauses = rawClauses.map(function (c) {
    let idx = sentenceList.indexOf(c.sentence);
    if (idx < 0) { sentenceList.push(c.sentence); idx = sentenceList.length - 1; }
    return { tokens: rawTokens(c.text), sentenceTokens: rawTokens(c.sentence), sentenceIdx: idx };
  });
  // Whole sentences too: a two-phrase trigger may span a comma
  // ("When the price rises, demand rises too.").
  const sentences = [];
  const seen = new Set();
  for (const c of rawClauses) {
    if (!seen.has(c.sentence)) { seen.add(c.sentence); sentences.push(rawTokens(c.sentence)); }
  }
  const found = [];
  for (const m of topic.misconceptions || []) {
    const unless = GLOBAL_UNLESS.concat(m.unless || []);
    const AFFIRM = ['they are right', 'i agree', 'does too', 'never fails', 'and they are correct'];
    const suppressed = function (tokens) {
      if (AFFIRM.some(function (u) { return phraseInClause(rawTokens(u), tokens); })) return false;
      return unless.some(function (u) {
        if ((u === 'balanced' || u === 'net force') &&
            phraseInClause(rawTokens('action and reaction'), tokens)) return false;
        return phraseInClause(rawTokens(u), tokens);
      });
    };
    let hit = false;
    const tryMatch = function (tokens) {
      for (const trig of m.triggers) {
        const phrases = trig.map(rawTokens);
        const starts = phrases.map(function (ph) { return phraseIndex(ph, tokens); });
        if (starts.some(function (i) { return i < 0; })) continue;
        // A negation only suppresses when it comes before the claim ends:
        // "do NOT get food from the soil" is a correction, but "get food
        // from the soil and do not need sunlight" still states the error.
        const matchEnd = Math.max.apply(null, starts.map(function (st, i) { return st + phrases[i].length; }));
        const negations = tokens.slice(0, matchEnd).filter(function (t) { return NEGATIONS.has(t); }).length;
        const phraseNegations = phrases.flat().filter(function (t) { return NEGATIONS.has(t); }).length;
        if (negations > phraseNegations) continue;
        return true;
      }
      return false;
    };
    for (const c of clauses) {
      // Quoting/correcting a misconception ("some people think…, but that
      // is wrong") suppresses the whole sentence, not just one clause.
      if (suppressed(c.sentenceTokens) || suppressed(c.tokens)) continue;
      // Inserted negation: "Plants do not, in fact, get food from the soil"
      // — a negation before the claim in the same sentence suppresses it,
      // even when comma-splitting puts the claim in its own clause.
      const CORRECT = ['that is wrong', 'that is false', 'actually', 'in reality', 'they do not', 'that is a myth'];
      const nextSent = sentenceList[c.sentenceIdx + 1] ? rawTokens(sentenceList[c.sentenceIdx + 1]) : [];
      if (CORRECT.some(function (u) { return phraseInClause(rawTokens(u), nextSent); })) continue;
      if (tryMatch(c.tokens)) {
        const st = c.sentenceTokens;
        let negatedClaim = false;
        for (const trig of m.triggers) {
          const phrases = trig.map(rawTokens);
          const starts = phrases.map(function (ph) { return phraseIndex(ph, st); });
          if (starts.some(function (i) { return i < 0; })) continue;
          const matchEnd = Math.max.apply(null, starts.map(function (x, i) { return x + phrases[i].length; }));
          const negs = st.slice(0, matchEnd).filter(function (t) { return NEGATIONS.has(t); }).length;
          const phraseNegs = phrases.flat().filter(function (t) { return NEGATIONS.has(t); }).length;
          if (negs > phraseNegs) negatedClaim = true;
        }
        if (!negatedClaim) { hit = true; break; }
      }
    }
    if (!hit) {
      const CORRECT = ['that is wrong', 'that is false', 'actually', 'in reality', 'they do not', 'that is a myth'];
      for (let i = 0; i < sentences.length; i++) {
        if (suppressed(sentences[i])) continue;
        const next = sentences[i + 1] || [];
        if (CORRECT.some(function (u) { return phraseInClause(rawTokens(u), next); }) &&
            !AFFIRM.some(function (u) { return phraseInClause(rawTokens(u), sentences[i]); })) continue;
        if (tryMatch(sentences[i])) { hit = true; break; }
      }
    }
    if (hit) found.push(m.id);
  }
  return found;
}

/* Decide Nova's next move from the current state.
   state: { coverage, misconceptionsFound: [ids], addressedMisconceptions: [ids],
            asked: [conceptIds...] } — asked may also contain '__stretch__'.
   Returns { type: 'misconception'|'question'|'gap'|'stretch'|'done', ... }
   'stretch' fires at most once and only when every concept is covered;
   'done' only after that. If gaps remain but every gap was already asked
   about, Nova honestly says so ('gap') instead of claiming she got it. */
function nextNovaMove(topic, state) {
  const asked = state.asked || [];
  const fresh = (state.misconceptionsFound || []).filter(function (id) {
    return !(state.addressedMisconceptions || []).includes(id);
  });
  if (fresh.length) {
    const m = topic.misconceptions.find(function (x) { return x.id === fresh[0]; });
    if (m) return { type: 'misconception', misconception: m };
  }
  const bandOf = function (c) { return state.coverage[c.id] ? state.coverage[c.id].band : 'missing'; };
  const scoreOf = function (c) { return state.coverage[c.id] ? state.coverage[c.id].score : 0; };
  const missing = topic.concepts.filter(function (c) { return bandOf(c) === 'missing' && !asked.includes(c.id); });
  const shaky = topic.concepts.filter(function (c) { return bandOf(c) === 'shaky' && !asked.includes(c.id); });
  const pool = missing.length ? missing : shaky;
  if (pool.length) {
    pool.sort(function (a, b) { return scoreOf(a) - scoreOf(b); });
    return { type: 'question', concept: pool[0] };
  }
  // Custom-topic mix-up probe: once Nova has no fresh questions to ask and
  // the student has demonstrably covered at least one idea, Nova tests
  // whether they can spot her swapping terms between their own key points.
  // Fires at most once per probe (the app records it as addressed).
  const probe = (topic.probes || []).find(function (p) {
    return !(state.addressedMisconceptions || []).includes(p.id);
  });
  if (probe && topic.concepts.some(function (c) { return bandOf(c) === 'covered'; })) {
    return { type: 'misconception', misconception: probe };
  }
  const gaps = topic.concepts.filter(function (c) { return bandOf(c) !== 'covered'; });
  if (gaps.length) {
    gaps.sort(function (a, b) { return scoreOf(a) - scoreOf(b); });
    return { type: 'gap', concept: gaps[0], gaps: gaps };
  }
  if (topic.stretch && !asked.includes('__stretch__')) {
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

/* Quiz for a curated topic: 3 questions, weakest concepts first.
   Each curated topic ships one question per concept, so the three asked
   are the ones for the student's three weakest ideas. */
function buildQuiz(topic, coverage) {
  const scoreOf = function (id) {
    return coverage && coverage[id] ? coverage[id].score : 0;
  };
  return (topic.quiz || []).slice()
    .sort(function (a, b) { return scoreOf(a.concept) - scoreOf(b.concept); })
    .slice(0, 3);
}

/* Cloze quiz for a custom topic: blank out one key term per concept line.
   The blanked word and the choices are the student's own original words
   (never stems), so the question always contains a real blank. */
function buildClozeQuiz(concepts) {
  const wordsOf = function (summary) {
    return (summary || '').split(/\s+/)
      .map(function (w) { return w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ''); })
      .filter(function (w) { return w.length >= 4 && !STOPWORDS.has(w.toLowerCase()); });
  };
  const pool = [];
  const usedTerms = new Set();
  concepts.forEach(function (c) {
    const cands = wordsOf(c.summary).filter(function (w) { return w.length >= 5; })
      .sort(function (a, b) { return b.length - a.length; });
    const term = cands.find(function (w) { return !usedTerms.has(w.toLowerCase()); });
    if (term) { usedTerms.add(term.toLowerCase()); pool.push({ concept: c, term: term }); }
  });
  const allWords = [];
  concepts.forEach(function (c) {
    wordsOf(c.summary).forEach(function (w) {
      if (!allWords.some(function (x) { return x.toLowerCase() === w.toLowerCase(); })) allWords.push(w);
    });
  });
  const questions = [];
  for (let i = 0; i < Math.min(3, pool.length); i++) {
    const item = pool[i];
    const distractors = allWords.filter(function (w) {
      return w.toLowerCase() !== item.term.toLowerCase();
    }).slice(i, i + 3);
    while (distractors.length < 3) {
      const extra = allWords.find(function (w) {
        return w.toLowerCase() !== item.term.toLowerCase() && !distractors.includes(w);
      });
      if (!extra) break;
      distractors.push(extra);
    }
    const choices = distractors.slice(0, 3);
    const answerPos = (i * 2 + 1) % (choices.length + 1);
    choices.splice(answerPos, 0, item.term);
    const blanked = item.concept.summary.replace(
      new RegExp('\\b' + item.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'), '_____');
    questions.push({
      q: 'Fill in the blank: "' + blanked + '"',
      choices: choices, answer: answerPos,
      explain: 'The missing word is "' + item.term + '" — it completes your own key point.', concept: item.concept.id
    });
  }
  return questions;
}

/* Mix-up probe for a custom topic: Nova deliberately swaps the key term of
   one of the student's own key points with the key term of the next point,
   then asks whether she has it right. Spotting and correcting the swap is
   the custom-topic equivalent of the curated misconception challenge —
   deterministic, on-device, no generative model. Returns [] when no pair
   of points has distinctive enough terms to swap safely. */
function buildCustomProbes(concepts) {
  const wordsOf = function (summary) {
    return (summary || '').split(/\s+/)
      .map(function (w) { return w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ''); })
      .filter(function (w) { return w.length >= 5 && !STOPWORDS.has(w.toLowerCase()); });
  };
  const termOf = function (concept, others) {
    // Prefer the first distinctive term (usually the point's subject, so the
    // swap reads as a plausible mix-up), skipping adverb/verb forms whose
    // swap would just be ungrammatical. Fall back to the longest term.
    const distinctive = wordsOf(concept.summary).filter(function (w) {
      const lw = w.toLowerCase();
      return !others.some(function (o) {
        return wordsOf(o.summary).some(function (x) { return x.toLowerCase() === lw; });
      });
    });
    return distinctive.find(function (w) { return !/(ly|ing|ed)$/i.test(w); })
      || distinctive.slice().sort(function (a, b) { return b.length - a.length; })[0]
      || null;
  };
  for (let i = 0; i + 1 < concepts.length; i++) {
    const a = concepts[i], b = concepts[i + 1];
    if ((a.summary || '').length > 160) continue;
    const termA = termOf(a, concepts.filter(function (c) { return c !== a; }));
    const termB = termOf(b, concepts.filter(function (c) { return c !== b; }));
    if (!termA || !termB || termA.toLowerCase() === termB.toLowerCase()) continue;
    const swapped = a.summary.replace(
      new RegExp('\\b' + termA.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'),
      termB.toLowerCase()).replace(/[.\s]+$/, '');
    if (swapped === a.summary.replace(/[.\s]+$/, '')) continue;
    return [{
      id: 'custom-probe-' + a.id, probe: true, triggers: [],
      say: 'Wait — let me check I haven’t mixed your key points up. Is it that "' +
        swapped.charAt(0).toLowerCase() + swapped.slice(1) +
        '"? That doesn’t sound quite right to me…',
      fix: 'Your key point was: "' + a.summary + '" — "' + termB +
        '" belongs to a different point: "' + b.summary + '"',
      concept: a.id
    }];
  }
  return [];
}

return {
  tokenize: tokenize,
  buildCustomProbes: buildCustomProbes,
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
