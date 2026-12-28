/* TeachBack app — UI + on-device AI loading.
   The AI model (all-MiniLM-L6-v2) runs entirely in the browser via
   Transformers.js. It is loaded from ./vendor/ when present (offline build),
   otherwise from the jsDelivr CDN. If neither works, the whole teach-back
   loop still runs on the keyword engine ("basic mode"). Explanations are
   never sent to a server. */
(function () {
  'use strict';
  const E = window.TeachBackEngine;
  const TOPICS = window.TeachBackTopics.TOPICS;
  const $ = function (sel) { return document.querySelector(sel); };
  const app = document.getElementById('app');

  /* ---------- AI loading ---------- */
  let extractor = null;
  let aiMode = 'loading'; // 'loading' | 'local' | 'cdn' | 'basic'
  let aiTried = false;

  function setBadge() {
    const b = document.getElementById('aiBadge');
    if (!b) return;
    if (aiMode === 'loading') { b.textContent = 'AI loading…'; b.className = 'badge'; }
    else if (aiMode === 'local' || aiMode === 'cdn') {
      b.textContent = 'AI ready · on-device';
      b.className = 'badge ok';
      b.title = 'Nova understands meaning with a small transformer (all-MiniLM-L6-v2) running in your browser. Your explanations are never sent to a server.';
    } else {
      b.textContent = 'Basic mode · keywords only';
      b.className = 'badge basic';
      b.title = 'The on-device AI model could not load, so Nova matches keywords instead. Teaching, questions and quizzes still work.';
    }
  }

  function withTimeout(promise, ms) {
    return Promise.race([
      promise,
      new Promise(function (_, reject) { setTimeout(function () { reject(new Error('timeout')); }, ms); })
    ]);
  }

  async function loadModel() {
    if (aiTried) return;
    aiTried = true;
    const tries = [
      { url: './vendor/transformers.min.js', local: true },
      { url: 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js', local: false }
    ];
    for (const t of tries) {
      try {
        const mod = await withTimeout(import(t.url), 20000);
        if (t.local) {
          mod.env.allowRemoteModels = false;
          mod.env.localModelPath = './vendor/models/';
          mod.env.backends.onnx.wasm.wasmPaths = './vendor/ort/';
        }
        extractor = await withTimeout(
          mod.pipeline('feature-extraction', t.local ? 'all-MiniLM-L6-v2' : 'Xenova/all-MiniLM-L6-v2'), 90000);
        aiMode = t.local ? 'local' : 'cdn';
        setBadge();
        return;
      } catch (e) {
        window.__teachbackAIError = (t.local ? 'local: ' : 'cdn: ') + String((e && e.message) || e);
      }
    }
    aiMode = 'basic';
    setBadge();
  }

  async function embedTexts(texts) {
    if (!extractor) return null;
    const out = await extractor(texts, { pooling: 'mean', normalize: true });
    if (Array.isArray(out)) return out.map(function (t) { return Array.from(t.data); });
    const dims = out.dims;
    const data = out.data;
    if (dims.length === 1) return [Array.from(data)];
    const n = dims[0], d = dims[1];
    const rows = [];
    for (let i = 0; i < n; i++) rows.push(Array.from(data.slice(i * d, (i + 1) * d)));
    return rows;
  }

  /* ---------- state ---------- */
  const S = {
    view: 'home', topic: null, messages: [], studentTexts: [],
    coverage: {}, found: [], addressed: [], asked: [],
    quiz: null, quizIdx: 0, quizScore: 0, quizAnswered: false, gapCount: 0, doneCount: 0, busy: false
  };

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  // Local-calendar dates (not UTC): toISOString() would shift the day for
  // users east of UTC (e.g. JST mornings), breaking review reminders.
  function localISO(d) {
    const pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function todayISO() { return localISO(new Date()); }
  function tomorrowISO() {
    const d = new Date(); d.setDate(d.getDate() + 1);
    return localISO(d);
  }
  // After a view transition, move focus to the new heading instead of
  // dropping it to <body>, so keyboard/screen-reader users keep their place.
  function focusHeading() {
    const h = app.querySelector('h1');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
  }
  function lastScore(topicId) {
    try { return JSON.parse(localStorage.getItem('teachback:score:' + topicId) || 'null'); } catch (e) { return null; }
  }
  function saveScore(topicId, score) {
    try { localStorage.setItem('teachback:score:' + topicId, JSON.stringify({ score: score, date: todayISO() })); } catch (e) {}
  }
  function reviewDue(topicId) {
    const v = localStorage.getItem('teachback:review:' + topicId);
    return v && v <= todayISO();
  }

  /* ---------- custom topics ---------- */
  function customTopic(title, lines) {
    const concepts = lines.map(function (line, i) {
      const words = line.trim().split(/\s+/);
      const label = words.slice(0, 6).join(' ') + (words.length > 6 ? ' …' : '');
      return {
        id: 'c' + i, label: label, summary: line.trim(),
        keywords: E.tokenize(line).slice(0, 8),
        ask: 'Hmm, you haven’t told me about "' + label + '" yet — what is it, in your own words?',
        hint: 'Re-read your key point and explain it in your own words.'
      };
    });
    return {
      id: 'custom-' + Date.now(), title: title || 'My topic', subject: 'Custom',
      tagline: 'Your own key points.', prompt: 'Teach me your topic! Start with your first key point, in your own words.',
      concepts: concepts, misconceptions: [], probes: E.buildCustomProbes(concepts),
      quiz: [], stretch: null
    };
  }

  /* ---------- views ---------- */
  function renderHome(focus) {
    S.view = 'home';
    const cards = TOPICS.map(function (t) {
      const ls = lastScore(t.id);
      const due = reviewDue(t.id);
      return '<button class="card topic-card" data-action="pick" data-topic="' + t.id + '">' +
        '<span class="subject">' + esc(t.subject) + '</span>' +
        '<h3>' + esc(t.title) + '</h3><p>' + esc(t.tagline) + '</p>' +
        (ls ? '<p class="small muted">Last teach-back score: <b>' + ls.score + '</b> (' + esc(ls.date) + ')</p>' : '') +
        (due ? '<span class="review-badge">Review due — teach it again</span>' : '') +
        '</button>';
    }).join('');
    app.innerHTML =
      '<h1>Learn it by <span style="color:var(--accent)">teaching it.</span></h1>' +
      '<p class="lede">Most study tools quiz you. TeachBack flips it: <b>you</b> teach Nova, an AI student who knows nothing. Explaining exposes the gaps in your own understanding — and Nova asks questions aimed at finding them.</p>' +
      '<div class="steps">' +
      '<div class="card step"><b>1 · Pick a topic</b><p>Six school topics, or paste your own key points for any subject.</p></div>' +
      '<div class="card step"><b>2 · Teach Nova</b><p>Explain in your own words. Nova checks what you covered — and what you skipped.</p></div>' +
      '<div class="card step"><b>3 · See your map</b><p>A mastery map of every key idea, plus a 3-question quiz chosen from your weakest ideas.</p></div>' +
      '</div>' +
      '<h2>Pick a topic to teach</h2><div class="grid">' + cards + '</div>' +
      '<h2>Or teach your own topic</h2>' +
      '<div class="card"><label class="small muted" for="customTitle">Topic name</label>' +
      '<input type="text" id="customTitle" placeholder="e.g. How volcanoes erupt" maxlength="80">' +
      '<label class="small muted" for="customLines" style="display:block;margin-top:10px">Key points — one per line (3–8)</label>' +
      '<textarea id="customLines" rows="5" placeholder="Magma rises because it is less dense than the rock around it.\nPressure builds until gas escapes explosively.\n…"></textarea>' +
      '<div class="row mt"><button class="btn" data-action="custom">Start teaching</button>' +
      '<span class="small" id="customError" role="alert" style="color:var(--bad);font-weight:700"></span></div>' +
      '<p class="small muted">Nova will build a cloze quiz from these points — and test you by mixing two of them up. Your text stays in this browser tab.</p></div>' +
      '<h2>How Nova understands you</h2>' +
      '<p class="muted">Nova runs a small transformer model (all-MiniLM-L6-v2) <b>in your browser</b> to judge whether your explanation really covers each key idea — not just whether you used the right keywords. The first visit downloads the model; after that, your explanations are never sent to a server. No account needed. If the model can’t load, Nova falls back to keyword matching and still works.</p>';
    if (focus) focusHeading();
  }

  function startTopic(topic) {
    S.topic = topic;
    S.messages = [{ from: 'nova', text: topic.prompt }];
    S.studentTexts = [];
    S.coverage = {};
    topic.concepts.forEach(function (c) { S.coverage[c.id] = { score: 0, kw: 0, emb: null, band: 'missing' }; });
    S.found = []; S.addressed = []; S.asked = [];
    S.quiz = null; S.quizIdx = 0; S.quizScore = 0; S.quizAnswered = false;
    S.gapCount = 0; S.doneCount = 0;
    renderTeach();
  }

  function conceptListHTML() {
    return S.topic.concepts.map(function (c) {
      const cov = S.coverage[c.id] || { score: 0, band: 'missing' };
      const label = cov.band === 'covered' ? 'Covered' : cov.band === 'shaky' ? 'Shaky' : 'Not yet';
      return '<div class="concept"><div class="lbl"><span>' + esc(c.label) + '</span>' +
        '<span class="pill ' + cov.band + '">' + label + '</span></div>' +
        '<div class="bar"><span class="' + cov.band + '" style="width:' + Math.round(cov.score * 100) + '%"></span></div></div>';
    }).join('');
  }

  function renderTeach(focusInput) {
    S.view = 'teach';
    const msgs = S.messages.map(function (m) {
      if (m.from === 'nova') {
        return '<div class="msg"><div class="avatar nova">N</div><div><div class="nova-name">Nova · your AI student</div><div class="bubble"><p>' + esc(m.text) + '</p></div></div></div>';
      }
      return '<div class="msg you"><div class="avatar you">You</div><div class="bubble"><p>' + esc(m.text) + '</p></div></div>';
    }).join('');
    const firstTurn = S.studentTexts.length === 0;
    app.innerHTML =
      '<div class="row"><button class="btn ghost small" data-action="home">← All topics</button>' +
      '<h1 style="margin:0;font-size:1.4rem">' + esc(S.topic.title) + '</h1>' +
      '<span class="subject" style="color:var(--muted);font-size:.85rem">' + esc(S.topic.subject) + '</span></div>' +
      '<div class="teach mt"><div class="card coverage-card"><h3 style="margin-top:0">Key ideas Nova should learn</h3>' + conceptListHTML() + '</div>' +
      '<div class="card"><div class="chat" id="chat" aria-label="Conversation with Nova">' + msgs + '</div>' +
      '<div class="composer mt">' +
      '<label class="small muted" for="teachInput">Your explanation</label>' +
      '<textarea id="teachInput" rows="3" placeholder="' + (firstTurn ? 'Explain it in your own words…' : 'Answer Nova’s question…') + '"></textarea>' +
      '<div class="row"><button class="btn" data-action="send">' + (firstTurn ? 'Teach Nova' : 'Send') + '</button>' +
      (firstTurn ? '' : '<button class="btn ghost" data-action="hint">Give me a hint</button>') +
      '<button class="btn ghost" data-action="map">See my mastery map →</button>' +
      '<span class="small muted">Ctrl/⌘ + Enter to send</span></div>' +
      '</div></div></div>';
    if (focusInput !== false) {
      const ta = document.getElementById('teachInput');
      if (ta) ta.focus();
    }
  }

  function renderMap(focus) {
    S.view = 'map';
    const score = E.teachbackScore(S.coverage);
    saveScore(S.topic.id, score);
    const cards = S.topic.concepts.map(function (c) {
      const cov = S.coverage[c.id];
      const label = cov.band === 'covered' ? 'Covered' : cov.band === 'shaky' ? 'Shaky — say it once more' : 'Missing — not mentioned yet';
      return '<div class="card map-card ' + cov.band + '"><h3>' + esc(c.label) + '</h3>' +
        '<p class="small muted">' + esc(c.summary) + '</p>' +
        '<span class="pill ' + cov.band + '">' + label + '</span></div>';
    }).join('');
    const callouts = S.found.map(function (id) {
      const m = S.topic.misconceptions.find(function (x) { return x.id === id; });
      if (!m) return '';
      return '<div class="callout"><b>Watch out — a common mix-up:</b> ' + esc(m.fix) + '</div>';
    }).join('');
    const verdict = score >= 80 ? 'Excellent — you could teach this to a classmate.'
      : score >= 55 ? 'Solid — a few ideas still need one more round.'
      : 'A good start — teach the missing ideas once more and watch the score climb.';
    app.innerHTML =
      '<div class="row"><button class="btn ghost small" data-action="teach">← Back to teaching</button>' +
      '<h1 style="margin:0;font-size:1.4rem">Your mastery map · ' + esc(S.topic.title) + '</h1></div>' +
      '<div class="card mt"><div class="score-line"><span class="score-num">' + score + '<span class="score-max"> / 100</span></span><span><b>Teach-back score</b> <span class="muted small">(average coverage of the key ideas)</span><br><span class="muted">' + verdict + '</span></span></div>' +
      '<div class="bar score-bar" role="progressbar" aria-valuenow="' + score + '" aria-valuemin="0" aria-valuemax="100" aria-label="Teach-back score"><span class="covered" style="width:' + score + '%"></span></div></div>' +
      '<div class="map-grid">' + cards + '</div>' +
      (callouts ? '<h2>Misconceptions spotted</h2>' + callouts : '') +
      '<div class="row mt"><button class="btn" data-action="quiz">Take the 3-question quiz</button>' +
      '<button class="btn ghost" data-action="teach">' + (score >= 100 ? 'Back to Nova' : 'Keep teaching the gaps') + '</button>' +
      '<button class="btn ghost" data-action="home">Choose another topic</button></div>';
    if (focus) focusHeading();
  }

  function startQuiz() {
    S.quiz = (S.topic.quiz && S.topic.quiz.length)
      ? E.buildQuiz(S.topic, S.coverage)
      : E.buildClozeQuiz(S.topic.concepts);
    S.quizIdx = 0; S.quizScore = 0; S.quizAnswered = false;
    renderQuiz(true);
  }

  function renderQuiz(focus) {
    S.view = 'quiz';
    if (!S.quiz || !S.quiz.length) {
      app.innerHTML = '<h1>No quiz questions could be built</h1>' +
        '<p class="lede">Your key points were too short to blank out a term. Add a little more detail to each point and try again.</p>' +
        '<div class="row mt"><button class="btn ghost" data-action="teach">Back to teaching</button>' +
        '<button class="btn ghost" data-action="home">Choose another topic</button></div>';
      if (focus) focusHeading();
      return;
    }
    if (S.quizIdx >= S.quiz.length) {
      const pct = Math.round(S.quizScore / S.quiz.length * 100);
      app.innerHTML =
        '<h1>Quiz complete — ' + S.quizScore + ' / ' + S.quiz.length + '</h1>' +
        '<p class="lede">' + (pct === 100 ? 'Perfect. You didn’t just memorise it — you can explain it.' : pct >= 66 ? 'Strong. One more teach-back round on the ones you missed will lock it in.' : 'The gaps are showing — that’s the point. Teach Nova once more, then retry.') + '</p>' +
        '<div class="card"><h3>Lock it in with spaced review</h3><p class="muted">Come back tomorrow and teach this topic again for two minutes. That second round is where the learning sticks.</p>' +
        '<div class="row"><button class="btn" data-action="remind">Remind me to review tomorrow</button>' +
        '<span class="small muted" id="remindMsg"></span></div></div>' +
        '<div class="row mt"><button class="btn ghost" data-action="teach">Teach Nova again</button>' +
        '<button class="btn ghost" data-action="home">Choose another topic</button></div>';
      if (focus) focusHeading();
      return;
    }
    const q = S.quiz[S.quizIdx];
    const dots = S.quiz.map(function (_, i) {
      return '<span class="' + (i < S.quizIdx ? 'done' : i === S.quizIdx ? 'now' : '') + '"></span>';
    }).join('');
    app.innerHTML =
      '<div class="row"><button class="btn ghost small" data-action="map">← Mastery map</button>' +
      '<h1 style="margin:0;font-size:1.4rem">Quick check · ' + esc(S.topic.title) + '</h1></div>' +
      '<div class="card mt"><div class="progress-dots" aria-hidden="true">' + dots + '</div>' +
      '<h2>Question ' + (S.quizIdx + 1) + ' of ' + S.quiz.length + '</h2><p style="font-size:1.1rem">' + esc(q.q) + '</p>' +
      '<div id="choices">' + q.choices.map(function (c, i) {
        return '<button class="choice" data-action="answer" data-i="' + i + '">' + esc(c) + '</button>';
      }).join('') + '</div><div id="feedback" class="mt"></div></div>';
    if (focus) focusHeading();
  }

  /* ---------- teaching loop ---------- */
  async function submitTeaching() {
    if (S.busy) return;
    const ta = document.getElementById('teachInput');
    const text = (ta.value || '').trim();
    if (text.length < 3) {
      ta.setAttribute('aria-invalid', 'true');
      ta.placeholder = 'Write a sentence or two first…';
      ta.focus(); return;
    }
    ta.removeAttribute('aria-invalid');
    S.busy = true;
    S.studentTexts.push(text);
    S.messages.push({ from: 'you', text: text });
    ta.value = '';
    renderTeach();
    const chat = document.getElementById('chat');
    if (chat) {
      chat.insertAdjacentHTML('beforeend',
        '<div class="msg" id="thinking"><div class="avatar nova">N</div><div><div class="nova-name">Nova · your AI student</div><div class="bubble"><p>Nova is thinking…</p></div></div></div>');
    }
    document.querySelectorAll('[data-action="send"],[data-action="hint"],[data-action="map"],[data-action="home"]')
      .forEach(function (b) { b.disabled = true; });
    const composer = document.getElementById('teachInput');
    if (composer) composer.setAttribute('aria-busy', 'true');
    // Analyse the whole session (not just recent messages) and merge
    // monotonically: once an idea is demonstrated it stays demonstrated,
    // so answering Nova's questions can never make the map go backwards.
    const res = await E.analyze(S.studentTexts, S.topic, embedTexts);
    for (const c of S.topic.concepts) {
      const prev = S.coverage[c.id] || { score: 0 };
      const next = res.coverage[c.id];
      if (next.score >= prev.score) S.coverage[c.id] = next;
      else S.coverage[c.id] = { score: prev.score, kw: next.kw, emb: next.emb, band: E.band(prev.score) };
    }
    for (const id of res.misconceptions) if (!S.found.includes(id)) S.found.push(id);
    const move = E.nextNovaMove(S.topic, {
      coverage: S.coverage, misconceptionsFound: S.found,
      addressedMisconceptions: S.addressed, asked: S.asked
    });
    if (move.type === 'misconception') {
      S.addressed.push(move.misconception.id);
      S.messages.push({ from: 'nova', text: move.misconception.say });
    } else if (move.type === 'question') {
      S.asked.push(move.concept.id);
      S.messages.push({ from: 'nova', text: move.concept.ask });
    } else if (move.type === 'gap') {
      S.gapCount++;
      const names = move.gaps.map(function (c) { return '“' + c.label + '”'; }).join(', ');
      const text = S.gapCount === 1
        ? 'I’m still fuzzy on ' + names + ' — I don’t want to pretend I’ve got it. Try explaining ' + (move.gaps.length === 1 ? 'that one' : 'the first one') + ' once more in your own words, tap “Give me a hint”, or check your mastery map below.'
        : 'Still fuzzy on ' + names + '. A hint might unlock it — or look at the mastery map and teach me just the missing piece.';
      S.messages.push({ from: 'nova', text: text });
    } else if (move.type === 'stretch') {
      S.asked.push('__stretch__');
      S.messages.push({ from: 'nova', text: 'Nice — you’ve covered every key idea! One more, to stretch you: ' + move.question });
    } else {
      S.doneCount++;
      S.messages.push({ from: 'nova', text: S.doneCount === 1
        ? 'I think I’ve actually got it now — every key idea is covered. Let’s look at your mastery map — tap “See my mastery map” below.'
        : 'That’s everything covered. The mastery map and quiz below are your victory lap.' });
    }
    announce(S.messages[S.messages.length - 1].text);
    S.busy = false;
    const draft = (document.getElementById('teachInput') || {}).value || '';
    renderTeach();
    if (draft) document.getElementById('teachInput').value = draft;
  }

  function announce(text) {
    const live = document.getElementById('live');
    if (live) { live.textContent = ''; setTimeout(function () { live.textContent = 'Nova: ' + text; }, 30); }
  }

  function giveHint() {
    const target = S.topic.concepts
      .filter(function (c) { return (S.coverage[c.id] || {}).band !== 'covered'; })
      .sort(function (a, b) { return (S.coverage[a.id].score || 0) - (S.coverage[b.id].score || 0); })[0]
      || S.topic.concepts[0];
    S.messages.push({ from: 'nova', text: 'Hint about "' + target.label + '": ' + target.hint });
    announce(S.messages[S.messages.length - 1].text);
    renderTeach(false);
    const hintBtn = document.querySelector('[data-action="hint"]');
    if (hintBtn) hintBtn.focus();
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (ev) {
    const el = ev.target.closest('[data-action]');
    if (!el) return;
    const action = el.getAttribute('data-action');
    if (action === 'pick') {
      const t = TOPICS.find(function (x) { return x.id === el.getAttribute('data-topic'); });
      if (t) startTopic(t);
    } else if (action === 'custom') {
      const title = (document.getElementById('customTitle').value || '').trim();
      const lines = (document.getElementById('customLines').value || '').split('\n')
        .map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 2; });
      if (lines.length < 3) { document.getElementById('customError').textContent = 'Add at least 3 key points (one per line).'; document.getElementById('customLines').focus(); return; }
      startTopic(customTopic(title, lines.slice(0, 8)));
    } else if (action === 'home') { renderHome(true); }
    else if (action === 'teach') { renderTeach(); }
    else if (action === 'map') { renderMap(true); }
    else if (action === 'quiz') { startQuiz(); }
    else if (action === 'send') { submitTeaching(); }
    else if (action === 'hint') { giveHint(); }
    else if (action === 'remind') {
      try { localStorage.setItem('teachback:review:' + S.topic.id, tomorrowISO()); } catch (e) {}
      const m = document.getElementById('remindMsg');
      if (m) m.textContent = 'Saved — come back tomorrow and teach it again.';
    } else if (action === 'answer') {
      if (S.quizAnswered) return;
      S.quizAnswered = true;
      const q = S.quiz[S.quizIdx];
      const chosen = parseInt(el.getAttribute('data-i'), 10);
      const buttons = document.querySelectorAll('#choices .choice');
      buttons.forEach(function (b, i) {
        b.disabled = true;
        if (i === q.answer) { b.classList.add('correct'); b.textContent += ' ✓ (correct answer)'; }
        else if (i === chosen) { b.classList.add('wrong'); b.textContent += ' ✗ (your answer)'; }
      });
      if (chosen === q.answer) S.quizScore++;
      document.getElementById('feedback').innerHTML =
        '<p><b>' + (chosen === q.answer ? 'Correct.' : 'Not quite.') + '</b> ' + esc(q.explain) + '</p>' +
        '<button class="btn mt" data-action="nextq">' + (S.quizIdx + 1 >= S.quiz.length ? 'See my result' : 'Next question') + '</button>';
      const nextBtn = document.querySelector('[data-action="nextq"]');
      if (nextBtn) nextBtn.focus();
    } else if (action === 'nextq') {
      S.quizIdx++; S.quizAnswered = false; renderQuiz(true);
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey) && document.getElementById('teachInput')) {
      ev.preventDefault();
      submitTeaching();
    }
  });

  /* ---------- accessibility toggles ---------- */
  function initA11y() {
    try {
      if (localStorage.getItem('teachback:a11y:text') === '1') document.documentElement.classList.add('large-text');
      if (localStorage.getItem('teachback:a11y:dys') === '1') document.documentElement.classList.add('dyslexia');
    } catch (e) {}
    const t = document.getElementById('a11yText');
    const d = document.getElementById('a11yDys');
    const sync = function () {
      t.setAttribute('aria-pressed', document.documentElement.classList.contains('large-text') ? 'true' : 'false');
      d.setAttribute('aria-pressed', document.documentElement.classList.contains('dyslexia') ? 'true' : 'false');
    };
    t.addEventListener('click', function () {
      document.documentElement.classList.toggle('large-text');
      try { localStorage.setItem('teachback:a11y:text', document.documentElement.classList.contains('large-text') ? '1' : '0'); } catch (e) {}
      sync();
    });
    d.addEventListener('click', function () {
      document.documentElement.classList.toggle('dyslexia');
      try { localStorage.setItem('teachback:a11y:dys', document.documentElement.classList.contains('dyslexia') ? '1' : '0'); } catch (e) {}
      sync();
    });
    sync();
  }

  initA11y();
  renderHome();
  setBadge();
  loadModel();
})();
