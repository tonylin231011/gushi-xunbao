/* Run from anywhere with: node tests/poems.cjs */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
global.window = {GSX: {store: {done: {}, pk: {}}}};
for (const file of ['poems','notes','questions']) require('../js/' + file + '.js');
const {POEMS, POEM_NOTES, Quiz, GSX} = window;
assert.equal(POEMS.length, 75);
assert.equal(POEM_NOTES.length, POEMS.length);
assert.equal(new Set(POEM_NOTES).size, POEMS.length);

let blanks = 0;
for (const [i, p] of POEMS.entries()) {
  assert.equal(p.n, i + 1);
  assert.ok(p.t && p.a && p.d && POEM_NOTES[i]);
  assert.equal(p.l.length, p.b.length, p.t);
  for (const [j, candidates] of p.b.entries()) {
    const options = candidates.split('|');
    assert.equal(options.length, 4);
    assert.equal(new Set(options).size, 4, p.t);
    assert.ok(options.every(c => [...c].length === 1), p.t);
    assert.ok(p.l[j].includes(options[0]), p.l[j]);
    blanks++;
  }
  assert.ok(fs.existsSync(path.join(root, 'art', 'plate' + Math.ceil(p.n / 9) + '.webp')));
}
assert.equal(blanks, 319);
const all = Quiz.buildPool('all');
for (const pair of all.pairs) {
  assert.ok(POEMS[pair.n - 1].l.join('').includes(pair.a + pair.sep + pair.b));
}
for (const {s} of all.clauses) {
  assert.equal(Quiz.findVerse('我的答案是' + s + '。', s[0])?.line, s);
}
assert.equal(Quiz.findVerse('床前明月光，疑是地上霜。', '霜')?.poem.n, 17);
assert.equal(Quiz.findVerse('床前明月光', '花'), null);
assert.equal(Quiz.findVerse('床前明月', '月'), null);
assert.equal(Quiz.findVerse('月亮十分美', '月'), null);

let seed = 36421;
const random = Math.random;
Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
let decks = 0;
try {
  for (const count of [0, 1, 4, 6, 20, 75]) {
    for (const boss of Quiz.BOSSES) {
      for (const mode of ['learned', 'all']) {
        for (let n = 0; n < 20; n++) {
          GSX.store.done = Object.fromEntries(Quiz.shuffle([...POEMS]).slice(0,count).map(p => [p.n, {score:100}]));
          const {pool, qs} = Quiz.deck(boss, mode);
          assert.equal(qs.length, 5);
          assert.ok(pool.ids.length >= 6);
          const seen = new Set();
          for (const [i,q] of qs.entries()) {
            assert.ok(pool.set[q.poem.n]);
            assert.equal(new Set(q.options).size, 4);
            assert.equal(q.options[q.ans], q.correct);
            assert.equal(q.type, i === 4 ? 'fhl' : 'jie');
            assert.ok(q.poem.l.join('').includes(Quiz.full(q)));
            if (i === 4) {
              assert.equal(q.options.filter(s => s.includes(q.char)).length, 1);
              assert.ok(q.correct.includes(q.char));
            } else {
              if (mode === 'learned') assert.equal(q.reverse, false);
              assert.ok(!seen.has(q.prompt) && !seen.has(q.correct));
              seen.add(q.prompt);
              seen.add(q.correct);
            }
          }
          decks++;
        }
      }
    }
  }
} finally { Math.random = random; }
console.log(POEMS.length, 'poems,', blanks, 'blanks,', all.pairs.length, 'pairs,', decks, 'decks passed');
