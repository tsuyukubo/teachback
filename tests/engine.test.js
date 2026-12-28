/* TeachBack engine tests — keyword path (no model). Run: node tests/engine.test.js */
const assert = require('assert');
const E = require('../engine.js');
const { TOPICS } = require('../topics.js');

const photo = TOPICS.find(t => t.id === 'photosynthesis');
const binary = TOPICS.find(t => t.id === 'binary-search');

let pass = 0;
function check(name, fn) { fn(); pass++; console.log('ok -', name); }

(async function () {
  const r1 = await E.analyze([
    'Photosynthesis is how plants make food. Chlorophyll, the green pigment in leaves, captures sunlight. The plant takes in water through its roots and carbon dioxide from the air. It makes glucose, a sugar, which stores energy. Oxygen is released as a byproduct.'
  ], photo, null);
  check('good photosynthesis explanation covers light + glucose + inputs + oxygen', () => {
    assert.strictEqual(r1.coverage.light.band, 'covered', JSON.stringify(r1.coverage.light));
    assert.strictEqual(r1.coverage.glucose.band, 'covered');
    assert.strictEqual(r1.coverage.inputs.band, 'covered');
    assert.strictEqual(r1.coverage.oxygen.band, 'covered');
    assert.strictEqual(r1.coverage.where.band, 'missing');
    assert.deepStrictEqual(r1.misconceptions, []);
  });

  const r2 = await E.analyze(['Plants get their food from the soil. The soil feeds them.'], photo, null);
  check('soil misconception is detected', () => {
    assert.deepStrictEqual(r2.misconceptions, ['soil-food']);
  });

  const r3 = await E.analyze(['The capital of France is Paris and I like football.'], photo, null);
  check('unrelated text scores near zero', () => {
    for (const id of Object.keys(r3.coverage)) {
      assert.strictEqual(r3.coverage[id].band, 'missing', id);
    }
    assert.strictEqual(E.teachbackScore(r3.coverage), 0);
  });

  const r4 = await E.analyze([
    'Binary search only works on a sorted list. Each step you look at the middle element, compare it with the target, and discard half of the list. That is why it is much faster than linear search, which checks each item one by one.'
  ], binary, null);
  check('binary search explanation covers sorted + halve + linear', () => {
    assert.strictEqual(r4.coverage.sorted.band, 'covered');
    assert.strictEqual(r4.coverage.halve.band, 'covered');
    assert.strictEqual(r4.coverage.vslinear.band, 'covered');
    assert.strictEqual(r4.coverage.notfound.band, 'missing');
  });

  check('nova asks about the lowest-scoring missing concept', () => {
    const move = E.nextNovaMove(photo, {
      coverage: r1.coverage, misconceptionsFound: [], asked: []
    });
    assert.strictEqual(move.type, 'question');
    assert.strictEqual(move.concept.id, 'where');
  });

  check('nova addresses a fresh misconception first', () => {
    const move = E.nextNovaMove(photo, {
      coverage: r2.coverage, misconceptionsFound: ['soil-food'], addressedMisconceptions: [], asked: []
    });
    assert.strictEqual(move.type, 'misconception');
    assert.strictEqual(move.misconception.id, 'soil-food');
  });

  check('quiz puts weakest concepts first', () => {
    const cov = {};
    for (const c of photo.concepts) cov[c.id] = { score: 0.9, kw: 0.9, emb: null, band: 'covered' };
    cov.glucose = { score: 0.1, kw: 0.1, emb: null, band: 'missing' };
    const qs = E.buildQuiz(photo, cov);
    assert.strictEqual(qs.length, 3);
    assert.strictEqual(qs[0].concept, 'glucose');
  });

  check('cloze quiz for custom topics', () => {
    const concepts = [
      { id: 'c1', label: 'A', summary: 'Mitochondria produce energy for the cell.' },
      { id: 'c2', label: 'B', summary: 'The nucleus stores genetic information.' },
      { id: 'c3', label: 'C', summary: 'Ribosomes build proteins from amino acids.' }
    ];
    const qs = E.buildClozeQuiz(concepts);
    assert.strictEqual(qs.length, 3);
    for (const q of qs) {
      assert.strictEqual(q.choices.length, 4);
      assert.ok(q.q.includes('_____'));
      assert.ok(q.choices[q.answer].length > 2);
    }
  });

  check('teach-back score reflects coverage', () => {
    const s1 = E.teachbackScore(r1.coverage);
    assert.ok(s1 > 40 && s1 < 90, 'score=' + s1);
    const full = {};
    for (const c of photo.concepts) full[c.id] = { score: 1, band: 'covered' };
    assert.strictEqual(E.teachbackScore(full), 100);
  });

  {
    // Stub embedder: 3-D unit vectors. Sentence 0 is close to the 'light'
    // summary, sentence 1 is unrelated to everything.
    const stub = async function (texts) {
      const vecs = [];
      for (const t of texts) {
        if (t.indexOf('Chlorophyll captures sunlight') === 0) vecs.push([1, 0, 0]);
        else if (t.indexOf('Plants capture sunlight') === 0) vecs.push([0.95, 0, Math.sqrt(1 - 0.95 * 0.95)]);
        else if (t.indexOf('football') >= 0) vecs.push([0, 1, 0]);
        else vecs.push([0, 0, 1]);
      }
      return vecs;
    };
    const r = await E.analyze(
      ['Chlorophyll captures sunlight. I like football.'], photo, stub);
    assert.ok(r.coverage.light.score >= 0.45, 'light=' + JSON.stringify(r.coverage.light));
    assert.strictEqual(r.coverage.where.band, 'missing', JSON.stringify(r.coverage.where));
    pass++; console.log('ok - sentence-level embeddings keep gaps honest (stub embedder)');
  }


  // --- Regression: misconception false positives (2026-12-18 review) ---
  const correct = [
    ['binary-search', 'Binary search needs a sorted list.'],
    ['binary-search', 'Binary search does not work on any list; the list must be sorted.'],
    ['binary-search', 'Binary search does not check every element.'],
    ['binary-search', 'Linear search checks every element one by one, which is slower.'],
    ['binary-search', 'Binary search is not always fast if you must sort first.'],
    ['photosynthesis', 'Plants do not get food from the soil; they make glucose.'],
    ['photosynthesis', 'Photosynthesis does not happen at night because it needs light.'],
    ['photosynthesis', 'Plants breathe in carbon dioxide and breathe out oxygen.'],
    ['newton', 'Heavier objects do not fall faster in a vacuum.'],
    ['newton', 'No force is needed to keep moving without friction.'],
    ['newton', 'Action and reaction never cancel out because they act on different objects.'],
    ['internet', 'Wi-Fi is not the internet; it is just the wireless link to the router.'],
    ['internet', 'DNS does not store websites; servers do.'],
    ['internet', 'The internet is not one giant computer.'],
    ['water-cycle', 'Clouds are not smoke; they are tiny water droplets.'],
    ['water-cycle', 'Rain is not new water; it is recycled.'],
    ['water-cycle', 'The puddle water is not gone forever; it evaporates.'],
    ['supply-demand', 'A higher price does not mean more demand.'],
    ['supply-demand', 'The equilibrium price is not necessarily a fair price.']
  ];
  for (const [id, text] of correct) {
    const topic = TOPICS.find(t => t.id === id);
    const r = await E.analyze([text], topic, null);
    assert.deepStrictEqual(r.misconceptions, [], id + ': ' + text + ' -> ' + r.misconceptions);
  }
  pass++; console.log('ok - correct/negated explanations never fire misconceptions (' + correct.length + ' cases)');

  const wrong = [
    ['binary-search', 'Binary search works on any list.', 'any-list'],
    ['binary-search', 'It works even on an unsorted list.', 'any-list'],
    ['binary-search', 'Binary search checks every element.', 'checks-every'],
    ['photosynthesis', 'Plants get their food from the soil.', 'soil-food'],
    ['photosynthesis', 'Plants breathe in oxygen and breathe out carbon dioxide.', 'breathe-backwards'],
    ['photosynthesis', 'Photosynthesis at night keeps plants growing.', 'night'],
    ['newton', 'Heavier objects fall faster than light ones.', 'heavy-falls'],
    ['internet', 'WiFi is the internet.', 'wifi-internet'],
    ['internet', 'DNS stores the websites.', 'dns-stores'],
    ['water-cycle', 'Clouds are smoke from factories.', 'clouds-smoke'],
    ['water-cycle', 'When a puddle dries the water is gone forever.', 'disappears']
  ];
  for (const [id, text, mid] of wrong) {
    const topic = TOPICS.find(t => t.id === id);
    const r = await E.analyze([text], topic, null);
    assert.ok(r.misconceptions.includes(mid), id + ': ' + text + ' -> ' + r.misconceptions);
  }
  pass++; console.log('ok - real misconceptions still fire (' + wrong.length + ' cases)');

  check('stretch fires once, only when all covered; gap is honest', () => {
    const allCovered = {};
    for (const c of photo.concepts) allCovered[c.id] = { score: 0.9, band: 'covered' };
    assert.strictEqual(E.nextNovaMove(photo, { coverage: allCovered, misconceptionsFound: [], asked: [] }).type, 'stretch');
    assert.strictEqual(E.nextNovaMove(photo, { coverage: allCovered, misconceptionsFound: [], asked: ['__stretch__'] }).type, 'done');
    const gaps = {};
    for (const c of photo.concepts) gaps[c.id] = { score: 0.1, band: 'missing' };
    const askedAll = photo.concepts.map(c => c.id);
    const mv = E.nextNovaMove(photo, { coverage: gaps, misconceptionsFound: [], asked: askedAll });
    assert.strictEqual(mv.type, 'gap');
    assert.ok(mv.gaps.length === photo.concepts.length);
  });

  {
    // Coverage must not collapse as the session grows: analysing the whole
    // session keeps early coverage even after many short follow-ups.
    const msgs = [
      'Photosynthesis is how plants make food. Chlorophyll, the green pigment in leaves, captures sunlight. The plant takes in water through its roots and carbon dioxide from the air. It makes glucose, a sugar, which stores energy. Oxygen is released as a byproduct. It happens in chloroplasts inside leaf cells, converting light energy into chemical energy stored in glucose.',
      'Yes.', 'I think so.', 'Maybe the leaves?', 'Sunlight, I guess.', 'Water too.', 'That is all I know.', 'Hmm.'
    ];
    const r = await E.analyze(msgs, photo, null);
    assert.ok(E.teachbackScore(r.coverage) >= 60, 'score=' + E.teachbackScore(r.coverage));
    pass++; console.log('ok - coverage survives a long session (no 7th-message collapse)');
  }

  check('every curated topic has one quiz question per concept', () => {
    for (const t of TOPICS) {
      assert.strictEqual(t.quiz.length, t.concepts.length, t.id);
      assert.deepStrictEqual(t.quiz.map(q => q.concept).sort(), t.concepts.map(c => c.id).sort(), t.id);
    }
  });


  {
    const extra = [
      ['binary-search', 'If the list is unsorted, binary search fails, so you must sort it first.'],
      ['newton', 'It is a myth that heavier objects fall faster.'],
      ['photosynthesis', 'A common misconception is that plants get food from the soil.']
    ];
    for (const [id, text] of extra) {
      const r = await E.analyze([text], TOPICS.find(t => t.id === id), null);
      assert.deepStrictEqual(r.misconceptions, [], text + ' -> ' + r.misconceptions);
    }
    pass++; console.log('ok - myth/failure framing does not fire misconceptions');
  }

  {
    // Negated (wrong) explanations must not earn coverage.
    const r = await E.analyze([
      'Plants do not capture sunlight with chlorophyll. They do not take in water or carbon dioxide. They never make glucose or sugar. Oxygen is not released.'
    ], photo, null);
    assert.ok(E.teachbackScore(r.coverage) <= 20, 'score=' + E.teachbackScore(r.coverage));
    pass++; console.log('ok - negated explanations earn no coverage');
  }

  check('cloze quiz blanks a real original word', () => {
    const concepts = [
      { id: 'c1', label: 'A', summary: 'Magma rises because dissolved gas escapes explosively.' },
      { id: 'c2', label: 'B', summary: 'Pressure builds underground until the rock fractures.' },
      { id: 'c3', label: 'C', summary: 'Lava solidifies into igneous rock after cooling.' }
    ];
    const qs = E.buildClozeQuiz(concepts);
    assert.strictEqual(qs.length, 3);
    for (const q of qs) {
      assert.ok(q.q.includes('_____'), q.q);
      assert.ok(!q.choices.includes('nothing'));
      assert.ok(/^[A-Za-z]+$/.test(q.choices[q.answer]), q.choices[q.answer]);
    }
  });


  {
    const cases = [
      ['newton', 'Balanced forces cancel out, so the box does not move.', []],
      ['newton', 'When two people push equally, the forces cancel each other and nothing moves.', []],
      ['newton', 'Action and reaction cancel out, so nothing can move.', ['cancel']],
      ['photosynthesis', 'Some people think plants get food from the soil, but that is wrong.', []],
      ['photosynthesis', 'Plants do not, as some people think, get food from the soil.', []],
      ['photosynthesis', 'It is false that plants get food from the soil.', []],
      ['binary-search', 'I wonder if binary search works on any list.', []],
      ['supply-demand', 'When the price rises, demand rises too.', ['price-demand-up']],
      ['supply-demand', 'If the price goes up, demand goes up.', ['price-demand-up']],
      ['photosynthesis', 'Plants get food from the soil and do not need sunlight.', ['soil-food']],
      ['binary-search', 'Linear search and binary search both check every element.', ['checks-every']],
      ['binary-search', 'Linear search checks every element one by one.', []]
    ];
    for (const [id, text, expected] of cases) {
      const r = await E.analyze([text], TOPICS.find(t => t.id === id), null);
      assert.deepStrictEqual(r.misconceptions, expected, text + ' -> ' + r.misconceptions);
    }
    pass++; console.log('ok - quotation/correction/context cases (' + cases.length + ')');
  }


  {
    const stuffed = await E.analyze([
      'sunlight chlorophyll green pigment leaf water roots carbon dioxide air glucose sugar food energy oxygen released byproduct chloroplasts cells light chemical converted stored'
    ], photo, null);
    assert.ok(E.teachbackScore(stuffed.coverage) <= 29, 'stuffed score=' + E.teachbackScore(stuffed.coverage));
    const notOnly = await E.analyze([
      'Plants not only capture sunlight with chlorophyll in their leaves, they also make glucose.'
    ], photo, null);
    assert.ok(notOnly.coverage.light.score > 0.3, 'not-only light=' + JSON.stringify(notOnly.coverage.light));
    pass++; console.log('ok - keyword stuffing capped; "not only" still earns coverage');
  }

  check('cloze quiz has no filler or duplicate choices', () => {
    const concepts = [
      { id: 'c1', label: 'A', summary: 'Magma rises because dissolved gas escapes.' },
      { id: 'c2', label: 'B', summary: 'Pressure builds until rock fractures.' },
      { id: 'c3', label: 'C', summary: 'Lava cools and solidifies into rock.' }
    ];
    const qs = E.buildClozeQuiz(concepts);
    assert.strictEqual(qs.length, 3);
    for (const q of qs) {
      assert.ok(!q.choices.includes('something else'), JSON.stringify(q.choices));
      assert.strictEqual(new Set(q.choices.map(c => c.toLowerCase())).size, q.choices.length);
      assert.ok(q.q.includes('_____'));
    }
  });

  check('custom probe swaps key terms between the student\'s own points', () => {
    const concepts = [
      { id: 'c0', label: 'A', summary: 'Magma rises because it is less dense than the surrounding rock.' },
      { id: 'c1', label: 'B', summary: 'Pressure builds until trapped gas escapes explosively.' },
      { id: 'c2', label: 'C', summary: 'Lava cools on the surface and solidifies.' }
    ];
    const probes = E.buildCustomProbes(concepts);
    assert.strictEqual(probes.length, 1);
    assert.ok(probes[0].say.includes('mixed your key points up'), probes[0].say);
    assert.ok(!/\bMagma rises\b/.test(probes[0].say), probes[0].say);
    assert.ok(probes[0].fix.includes('Magma rises'), probes[0].fix);
    assert.deepStrictEqual(probes[0].triggers, []);
  });

  check('custom probe falls back to none when terms are not distinctive', () => {
    const concepts = [
      { id: 'c0', label: 'A', summary: 'It goes up.' },
      { id: 'c1', label: 'B', summary: 'It comes down.' }
    ];
    assert.deepStrictEqual(E.buildCustomProbes(concepts), []);
  });

  check('probe fires once after questions, only if something is covered', () => {
    const concepts = [
      { id: 'c0', label: 'A', summary: 'Magma rises because it is less dense than the surrounding rock.', ask: 'a?' },
      { id: 'c1', label: 'B', summary: 'Pressure builds until trapped gas escapes explosively.', ask: 'b?' }
    ];
    const topic = { concepts, misconceptions: [], probes: E.buildCustomProbes(concepts), stretch: null };
    const covered = { c0: { score: 1, band: 'covered' }, c1: { score: 1, band: 'covered' } };
    const move = E.nextNovaMove(topic, { coverage: covered, misconceptionsFound: [], addressedMisconceptions: [], asked: [] });
    assert.strictEqual(move.type, 'misconception');
    assert.strictEqual(move.misconception.id, topic.probes[0].id);
    const after = E.nextNovaMove(topic, { coverage: covered, misconceptionsFound: [], addressedMisconceptions: [topic.probes[0].id], asked: [] });
    assert.strictEqual(after.type, 'done');
    const missing = { c0: { score: 0, band: 'missing' }, c1: { score: 0, band: 'missing' } };
    const gap = E.nextNovaMove(topic, { coverage: missing, misconceptionsFound: [], addressedMisconceptions: [], asked: ['c0', 'c1'] });
    assert.strictEqual(gap.type, 'gap');
  });

  console.log('\nAll ' + pass + ' engine checks passed.');
})().catch(function (e) { console.error('FAIL:', e.message); process.exit(1); });
