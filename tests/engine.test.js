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

  console.log('\nAll ' + pass + ' engine checks passed.');
})().catch(function (e) { console.error('FAIL:', e.message); process.exit(1); });
