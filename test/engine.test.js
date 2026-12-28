import test from 'node:test';
import assert from 'node:assert/strict';
import { parseItem, show, STUDENTS, audit, parseSheet, repair, answerKey, pretty } from '../engine.js';

const ans = (q) => { const i = parseItem(q); return show(i.answer, i); };
const says = (id, q) => { const i = parseItem(q); return show(STUDENTS.find((s) => s.id === id).apply(i), i); };

test('solves questions correctly', () => {
  for (const [q, a] of [['3 + 8 * 5', '43'], ['1. 0.6 __ 0.59', '>'], ['1/3 + 1/5', '8/15'], ['7 - (-2)', '9'], ['-3 + -5', '-8'],
    ['4 · 12 / 8', '6'], ['20 ÷ (4 + 6) · 5', '10'], ['2 + 8(6 + 1)', '58'], ['5,946 − 4,625', '1321'], ['0.3 + 0.12', '0.42'],
    ['4^2 + 5^2', '41'], ['1/3 − (−1/9)', '4/9'], ['−0.5 __ −0.3', '<'], ['2/3 ÷ 4/5', '5/6'], ['75 - 47 = ', '28']]) assert.equal(ans(q), a, q);
});
test('each misconception gives its textbook wrong answer', () => {
  for (const [id, q, a] of [['longer', '0.35 __ 0.7', '>'], ['shorter', '0.35 __ 0.7', '<'], ['shorter', '0.41 __ 0.415', '>'], ['money', '0.415 __ 0.41', '='],
    ['negsize', '-0.5 __ -0.3', '>'], ['bigden', '1/8 __ 1/3', '>'], ['smallden', '1/3 __ 7/8', '>'], ['gap', '5/6 __ 7/8', '='],
    ['addacross', '1/3 + 1/5', '1/4'], ['keepden', '2/5 * 1/5', '2/5'], ['flipfirst', '2/3 ÷ 4/5', '6/5'], ['signrule', '-3 * -5', '-15'],
    ['twoneg', '-3 + -5', '8'], ['dropsign', '7 - (-2)', '5'], ['smallfromlarge', '75 - 47', '32'], ['nodecrement', '75 - 47', '38'],
    ['zeroborrow', '304 - 128', '276'], ['lefttoright', '3 + 8 * 5', '55'], ['mbeforeD', '24 ÷ 4 * 2', '3'], ['abeforeS', '10 - 3 + 2', '5'],
    ['powtimes', '4^2', '8'], ['powtimes', '2^2', '4'], ['rightalign', '0.3 + 0.12', '0.15'], ['keepplaces', '0.2 * 0.3', '0.6']]) assert.equal(says(id, q), a, `${id}: ${q}`);
});
test('every student in the class is covered by a test above', () => assert.equal(STUDENTS.length, 22));
test('a sheet with no regrouping cannot see smaller-from-larger', () => {
  const r = audit('38-16\n45-21\n85-52').results.find((x) => x.student.id === 'smallfromlarge');
  assert.equal(r.verdict, 'unseen'); assert.equal(r.score, 3);
});
test('repair exposes hidden beliefs without losing any', () => {
  for (const s of ['0.4 __ 0.9\n0.35 __ 0.12\n0.5 __ 0.75\n0.8 __ 0.2\n0.61 __ 0.3\n0.18 __ 0.81', '38-16\n45-21\n85-52\n99-47\n493-370\n268-106', '2^2 + 1\n2^2 * 3\n5 + 2^2']) {
    const items = parseSheet(s), r = repair(items);
    assert.equal(r.remaining.length, 0, s); assert.equal(r.items.length, items.length);
  }
});
test('unreadable lines are reported, not guessed', () => { assert.ok(parseItem('Explain why.').error); assert.ok(parseItem('3/0 + 1/2').error); assert.ok(parseItem('5 / 0').error); });
test('answer key names the belief behind a wrong answer', () => {
  const k = answerKey(parseSheet('75 - 47'))[0]; assert.equal(k.answer, '28');
  assert.deepEqual(k.traps.find((t) => t.answer === '32').students.map((s) => s.id), ['smallfromlarge']);
});
test('both fallback questions expose their belief, and every source exists', async () => {
  const { SOURCES } = await import('../engine.js');
  for (const s of STUDENTS) { assert.ok(SOURCES[s.src], s.id); for (const e of s.eg) assert.notEqual(says(s.id, e), ans(e), `${s.id}: ${e}`); }
});
test('a sheet whose question type cannot expose a belief gets a new question', () => {
  const r = repair(parseSheet('3 * 4 - 2\n5 * 6 - 1')); assert.equal(r.remaining.length, 0); assert.ok(r.adds.length);
});
test('every question the app displays can be read back, including after repair', async () => {
  const { OPENSTAX, QUIZZES } = await import('../samples.js');
  for (const set of [...OPENSTAX, ...QUIZZES]) {
    const items = parseSheet(set.text), fixed = repair(items).items;
    for (const it of [...items, ...fixed]) { assert.ok(!it.error, it.raw); assert.equal(ans(pretty(it.src)), show(it.answer, it), it.src); }
    assert.equal(audit(fixed.map((i) => pretty(i.src)).join('\n')).results.filter((r) => r.verdict !== 'caught').length, 0, set.name);
  }
});
