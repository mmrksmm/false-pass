import { audit, auditItems, repair, answerKey, parseSheet, pretty, show, STUDENTS, SOURCES } from './engine.js';
import { portrait } from './students.js';
import { OPENSTAX, QUIZZES } from './samples.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const say = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const icon = (id, label) => `<svg class="${id}" role="img" aria-label="${label}"><use href="#${id}"/></svg>`;
const val = (v, it) => esc(show(v, it).replace('-', '−'));
const score = (n, of, cls = '') => `<span class="score ${cls}">${icon('ring', '')}<b>${n}/${of}</b></span>`;

// One question the way a student would hand it in: print from the teacher, ink from the student.
function written(it, answer) {
  const ink = `<span class="ink">${val(answer, it)}</span>`, q = esc(pretty(it.src));
  return it.type === 'cmp' ? q.replace(/\s*(?:__|&lt;|&gt;|=)\s*/, () => ` ${ink} `) : `${q} = ${ink}`;
}

/* ---------- the story: one real quiz, one real repair, straight from the engine ---------- */
(function story() {
  const items = parseSheet(QUIZZES[0].text), fix = repair(items), longer = STUDENTS.find((s) => s.id === 'longer');
  const swaps = new Map(fix.swaps.map((s) => [s.index, parseSheet(s.to)[0]]));
  const after = auditItems(fix.items).find((r) => r.student.id === 'longer');
  const mark = (it) => { const a = it.a.f.length, b = it.b.f.length, w = (s, on) => (on ? `<em>${esc(s)}</em>` : esc(s));
    return `${w(it.a.text, a > b)} <span class="ink">${esc(it.answer)}</span> ${w(it.b.text, b > a)}`; };
  $('storySheet').innerHTML = `<div class="title"><span>Comparing decimals</span><span class="nm">Name <span class="ink">Sam</span></span></div>${score(8, 8, 'was')}${score(after.score, after.total, 'now')}<ol>${items.map((it, i) => {
    const n = swaps.get(i), a = n && longer.apply(n), bad = n && a !== n.answer;
    return `<li class="${n ? 'swap' : ''}${bad ? ' bad' : ''}"><i>${i + 1}</i><span class="q"><span class="old">${mark(it)}</span>${n ? `<span class="fluid"></span><span class="new">${esc(n.a.text)} <span class="ink">${esc(a)}</span> ${esc(n.b.text)}</span>` : ''}</span><span class="m">${icon('tick', 'correct')}${bad ? icon('cross', 'wrong') : ''}</span></li>`; }).join('')}</ol>`;
  $('after').textContent = `${after.score} out of ${after.total}`;
  const root = $('story'), clamp = (x) => Math.max(0, Math.min(1, x));
  let queued = false;
  const frame = () => { queued = false; const r = root.getBoundingClientRect(), vh = innerHeight;
    root.style.setProperty('--lift', clamp(1 - r.top / (vh * .6)).toFixed(4));
    const p = clamp(-r.top / (r.height - vh)); const step = p < .27 ? 1 : p < .6 ? 2 : 3;
    root.dataset.step = step; document.body.dataset.tone = r.bottom < vh * .8 ? 'plain' : step; };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(frame); } }, { passive: true });
  addEventListener('resize', frame); frame();
})();

/* ---------- the tool ---------- */
let picked = null, state = null;
const LABEL = { unseen: 'Full marks, never noticed', slip: 'One mistake, easy to miss', caught: 'Caught' };
const RANK = { unseen: 0, slip: 1, caught: 2 };

function sheetHTML(r, items) {
  const rows = items.map((it, i) => it.error ? '' : `<li style="--i:${i}"><i>${i + 1}</i><span class="q">${written(it, r.answers[i] ?? it.answer)}</span><span class="m">${r.wrong[i] ? `<span class="fixed">${val(it.answer, it)}</span>${icon('cross', 'wrong, the answer is')}` : icon('tick', 'correct')}</span></li>`).join('');
  return `<div class="why"><b>${esc(r.student.belief)}</b>${esc(r.student.why)}</div>${score(r.score, r.total)}<ol>${rows}</ol>`;
}
function render() {
  const { items, results } = audit($('sheet').value);
  results.sort((a, b) => RANK[a.verdict] - RANK[b.verdict] || b.score / b.total - a.score / a.total);
  state = { items, results };
  $('errors').innerHTML = items.filter((i) => i.error).map((i) => `<p>Skipped “${esc(i.raw.trim())}”. ${esc(i.error)}</p>`).join('');
  const count = (v) => results.filter((r) => r.verdict === v).length, unseen = count('unseen'), slip = count('slip');
  $('verdict').textContent = !results.length ? 'Nothing to check yet' : unseen ? `${say(unseen, 'wrong idea')} would get full marks` : slip ? `${say(slip, 'wrong idea')} could pass for a slip` : 'Every wrong idea gets caught';
  $('verdictSub').textContent = !results.length ? 'Type a calculation or a comparison, such as 0.7 __ 0.35.' : `${say(results.length, 'student')} sat this sheet. Two or more wrong answers count as caught, because one could be a slip.`;
  if (!results.some((r) => r.student.id === picked)) picked = results[0]?.student.id;
  $('students').innerHTML = results.map((r) => `<li><button class="${r.verdict}" aria-pressed="${r.student.id === picked}" data-id="${r.student.id}"><span class="face f${STUDENTS.indexOf(r.student) % 4}">${portrait(STUDENTS.indexOf(r.student))}</span><span class="t"><b>${esc(r.student.belief)}</b><small>${LABEL[r.verdict]}</small></span><span class="s">${r.score}/${r.total}</span></button></li>`).join('');
  $('keyTable').innerHTML = `<thead><tr><th>Question</th><th>Answer</th><th>If they wrote this, they may think</th></tr></thead><tbody>${answerKey(items).filter((k) => !k.it.error).map((k) => `<tr><td>${esc(pretty(k.it.src))}</td><td>${esc(k.answer.replace('-', '−'))}</td><td>${k.traps.length ? k.traps.map((t) => `<div><span class="ink">${esc(t.answer.replace('-', '−'))}</span>${esc(t.students.map((s) => s.belief).join(', or: '))}</div>`).join('') : '<span class="none">Everyone gets this right, so it tells you nothing</span>'}</td></tr>`).join('')}</tbody>`;
  drawPaper(); drawFix();
}
function drawPaper() {
  const r = state.results.find((x) => x.student.id === picked);
  $('paper').innerHTML = r ? sheetHTML(r, state.items) : '<div class="why">A student’s paper will appear here.</div>';
}
function drawFix() {
  const weak = state.results.filter((r) => r.verdict !== 'caught');
  $('fix').hidden = !state.results.length;
  if (!weak.length) { $('fix').innerHTML = '<h3>No changes needed</h3><p>Each wrong idea that applies to this sheet leads to at least two wrong answers.</p>'; return; }
  const f = state.fix = repair(state.items), n = f.swaps.length + f.adds.length;
  const row = (x, k, add) => `<li><i>${add ? 'New' : x.index + 1}</i><span class="q">${add ? '' : `<del>${esc(pretty(x.from))}</del>`}<ins class="ink">${esc(pretty(x.to))}</ins></span><span class="w">Exposes “${x.exposes.map((s) => esc(s.belief)).join('”, “')}”</span><button class="btn soft" data-k="${k}" data-add="${add ? 1 : ''}">${add ? 'Add' : 'Swap'}</button></li>`;
  $('fix').innerHTML = `<div class="keyhead"><div><h3>${say(n, 'small change')} would catch ${weak.length === 1 ? 'it' : `all ${weak.length}`}</h3><p>Same type of question, similar size, one or two digits different.</p></div><button class="btn" id="all">Apply ${n === 1 ? 'it' : n === 2 ? 'both' : `all ${n}`}</button></div><ul class="swaps">${f.swaps.map((x, k) => row(x, k)).join('')}${f.adds.map((x, k) => row(x, k, true)).join('')}</ul>`;
}
function apply(swaps, adds) {
  const lines = $('sheet').value.split(/\r?\n/).filter((l) => l.trim());
  for (const s of swaps) lines[s.index] = pretty(s.to);
  $('sheet').value = [...lines, ...adds.map((a) => pretty(a.to))].join('\n');
  render(); document.querySelector('.tool').scrollIntoView({ block: 'center' });
}
$('students').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; picked = b.dataset.id;
  for (const x of $('students').querySelectorAll('button')) x.setAttribute('aria-pressed', x === b);
  drawPaper(); if (innerWidth < 1080) $('paper').scrollIntoView({ block: 'nearest' }); };
$('fix').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const f = state.fix;
  if (b.id === 'all') apply(f.swaps, f.adds); else if (b.dataset.add) apply([], [f.adds[b.dataset.k]]); else apply([f.swaps[b.dataset.k]], []); };
let timer; $('sheet').oninput = () => { clearTimeout(timer); timer = setTimeout(render, 250); press(null); };
$('print').onclick = () => print();

const SETS = [...QUIZZES, ...OPENSTAX.map((s) => ({ ...s, name: `Textbook: ${s.name.split(',')[0].toLowerCase()}${s.id === 'os-sub12' ? ' (first 12)' : ''}` }))];
$('sample').innerHTML = SETS.map((s) => `<button data-id="${s.id}">${esc(s.name)}</button>`).join('');
const press = (id) => { for (const b of $('sample').children) b.setAttribute('aria-pressed', b.dataset.id === id); };
const load = (id) => { $('sheet').value = SETS.find((s) => s.id === id).text; picked = null; press(id); render(); };
$('sample').onclick = (e) => { const b = e.target.closest('button'); if (b) load(b.dataset.id); };
load('os-sub12');

/* ---------- evidence ---------- */
$('ticks').innerHTML = Array.from({ length: 24 }, (_, i) => `<span style="--i:${i}"><i>${159 + i}</i>${icon('tick', '')}</span>`).join('');
$('stats').innerHTML = [[73, 'Subtracting 3-digit numbers'], [18, 'Comparing decimals'], [9, 'Order of operations'], [8, 'Comparing fractions']].map(([n, t]) => `<div><dt>${t}</dt><dd>${n}%</dd></div>`).join('');
$('sources').innerHTML = Object.entries(SOURCES).map(([k, [who, what]]) => `<li><b>${esc(who)}.</b> ${esc(what)} <span class="none">Used for: ${esc(STUDENTS.filter((s) => s.src === k).map((s) => s.belief.toLowerCase()).join('; '))}.</span></li>`).join('');
const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: .3 });
for (const el of [$('ticks'), $('fix')]) seen.observe(el);
