// Reproduces every number in the README. Seeded, so results are identical on each run.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { audit, parseSheet, auditItems, repair } from '../engine.js';
import { OPENSTAX } from '../samples.js';

let seed = 2026 + (workerData?.k ?? 0) * 1000;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const dec = () => { const k = R(1, 2); let s; do s = String(R(1, 10 ** k - 1)).padStart(k, '0'); while (s.endsWith('0')); return '0.' + s; };
const fr = () => { const d = R(2, 12); return `${R(1, d - 1)}/${d}`; };
const TOPICS = {
  'Comparing decimals (1–2 places)': () => { let a = dec(), b; do b = dec(); while (+a === +b); return `${a} __ ${b}`; },
  'Comparing fractions': () => { let a, b; const v = (f) => { const [n, d] = f.split('/'); return n / d; }; do { a = fr(); b = fr(); } while (v(a) === v(b)); return `${a} __ ${b}`; },
  'Column subtraction (3 digits)': () => { const b = R(100, 900); return `${R(b + 1, 999)} - ${b}`; },
  'Order of operations': () => { const d = R(2, 9); return [`${R(2, 9)} + ${R(2, 9)} * ${R(2, 9)}`, `${R(10, 20)} - ${R(2, 5)} + ${R(2, 9)}`, `${d * 2 * R(1, 4)} / ${d} * 2`, `${R(2, 9)} * ${R(2, 9)} - ${R(1, 4)}`][R(0, 3)]; },
};
const N = workerData?.N ?? (+process.argv[2] || 500), LEN = 8;
function simulate(name) {
  const gen = TOPICS[name], out = []; let unseen = 0, weak = 0, fixed = 0, swaps = 0, adds = 0; const per = {};
  for (let i = 0; i < N; i++) {
    const q = new Set(); while (q.size < LEN) q.add(gen());
    const items = parseSheet([...q].join('\n')), res = auditItems(items);
    if (res.some((r) => r.verdict === 'unseen')) unseen++;
    for (const r of res) if (r.verdict === 'unseen') per[r.student.belief] = (per[r.student.belief] || 0) + 1;
    if (res.some((r) => r.verdict !== 'caught')) { weak++; const f = repair(items); if (!f.remaining.length) fixed++; swaps += f.swaps.length; adds += f.adds.length; }
  }
  const p = (x, n = N) => (100 * x / n).toFixed(1) + '%';
  out.push(`${name}\n     a belief scores 100%: ${p(unseen)}   a belief is not clearly caught: ${p(weak)}   fully repaired: ${p(fixed, weak)} (average ${(swaps / weak).toFixed(1)} swaps, ${(adds / weak).toFixed(1)} added questions)`);
  for (const [k, v] of Object.entries(per).sort((a, b) => b[1] - a[1])) out.push(`       ${p(v).padStart(6)}  ${k}`);
  return out.join('\n');
}
if (isMainThread) {
console.log('A. Published exercise sets (OpenStax Prealgebra 2e)\n');
for (const s of OPENSTAX) {
  const { items, results } = audit(s.text), bad = items.filter((i) => i.error).length, fix = repair(items);
  console.log(`${s.page}  ${s.name}: ${items.length} questions${bad ? `, ${bad} unreadable` : ''}`);
  for (const r of results) console.log(`     ${r.verdict.padEnd(6)} ${String(r.score).padStart(2)}/${r.total}  ${r.student.belief}`);
  console.log(`     repair: ${fix.swaps.length} swaps, ${fix.adds.length} extra questions, ${fix.remaining.length} still not caught  ${fix.swaps.map((x) => `${x.from} => ${x.to}`).join('; ')}\n`);
}
  console.log(`B. ${N} random ${LEN}-question sheets per topic\n`);
  const names = Object.keys(TOPICS);
  const jobs = names.map((name, k) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { name, k, N } }); w.on('message', ok); w.on('error', no); }));
  for (const j of jobs) console.log(await j);
} else parentPort.postMessage(simulate(workerData.name));
