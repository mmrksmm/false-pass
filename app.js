import { audit, repair, answerKey, pretty, show, STUDENTS, SOURCES } from './engine.js';
import { portrait } from './students.js';
import { OPENSTAX, QUIZZES } from './samples.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const say = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
let picked = null, state = null;

function paperHTML(r, items) {
  const rows = items.map((it, i) => {
    if (it.error) return '';
    const a = r.answers[i] ?? it.answer, w = esc(show(a, it).replace('-', '−')), bad = r.wrong[i];
    const q = esc(pretty(it.src));
    const body = it.type === 'cmp' ? q.replace(/\s*(?:__|&lt;|&gt;|=)\s*/, ` <span class="hand">${w}</span> `) : `${q} = <span class="hand">${w}</span>`;
    return `<li style="--i:${i}"><span class="n">${i + 1}</span><span>${body}</span>${bad ? `<span class="mark no" title="Correct answer">✗ ${esc(show(it.answer, it).replace('-', '−'))}</span>` : '<span class="mark" aria-label="correct">✓</span>'}</li>`;
  }).join('');
  return `<p class="who"><b>${esc(r.student.belief)}</b><br>${esc(r.student.why)}</p>
    <span class="score" style="--i:${items.length}">${r.score}/${r.total}</span><ol>${rows}</ol>`;
}

const LABEL = { unseen: 'Passes unseen', slip: 'Looks like a slip', caught: 'Caught' };
const RANK = { unseen: 0, slip: 1, caught: 2 };

function render() {
  const { items, results } = audit($('sheet').value);
  results.sort((a, b) => RANK[a.verdict] - RANK[b.verdict] || b.score / b.total - a.score / a.total);
  state = { items, results };
  const bad = items.filter((i) => i.error);
  $('errors').innerHTML = bad.map((i) => `<p>Skipped “${esc(i.raw.trim())}”. ${esc(i.error)}</p>`).join('');
  const unseen = results.filter((r) => r.verdict === 'unseen').length, slip = results.filter((r) => r.verdict === 'slip').length;
  $('verdict').textContent = !results.length ? 'Nothing to check yet'
    : unseen ? `${say(unseen, 'misconception')} would score 100%` : slip ? `${say(slip, 'misconception')} could pass for a slip` : 'Every misconception gets caught';
  $('verdictSub').textContent = !results.length ? 'Type a calculation or a comparison, such as 0.7 __ 0.35.'
    : `${say(results.length, 'imaginary student')} sat this sheet. Two or more wrong answers count as caught, because one could be carelessness.`;
  if (!results.some((r) => r.student.id === picked)) picked = results[0]?.student.id;
  $('students').innerHTML = results.map((r) => `<li><button class="${r.verdict}" aria-pressed="${r.student.id === picked}" data-id="${r.student.id}">
    <span class="face">${portrait(STUDENTS.indexOf(r.student), r.verdict === 'caught' ? 'oops' : 'smile')}</span>
    <span class="b">${esc(r.student.belief)}</span><span class="s">${r.score}/${r.total}</span><span class="v">${LABEL[r.verdict]}</span></button></li>`).join('');
  drawPaper();
  $('keyTable').innerHTML = `<thead><tr><th>Question</th><th>Answer</th><th>If they wrote this, they may believe</th></tr></thead><tbody>${answerKey(items).filter((k) => !k.it.error).map((k) =>
    `<tr><td>${esc(pretty(k.it.src))}</td><td>${esc(k.answer.replace('-', '−'))}</td><td>${k.traps.length ? k.traps.map((t) => `<span class="trap"><span class="hand">${esc(t.answer.replace('-', '−'))}</span> ${esc(t.students.map((s) => s.belief).join(', or: '))}</span>`).join('') : '<span class="none">Everyone gets this right, so it tells you nothing about these misconceptions</span>'}</td></tr>`).join('')}</tbody>`;
  drawFix();
}
function drawPaper() {
  const r = state.results.find((x) => x.student.id === picked);
  $('paper').innerHTML = r ? paperHTML(r, state.items) : '<p>An imaginary student’s paper will appear here.</p>';
}
function drawFix() {
  const weak = state.results.filter((r) => r.verdict !== 'caught');
  if (!weak.length) { $('fix').innerHTML = '<h2>No changes needed</h2><p>Each misconception that applies to this sheet produces at least two wrong answers.</p>'; return; }
  const f = repair(state.items); state.fix = f;
  const n = f.swaps.length + f.adds.length;
  const row = (x, k, add) => `<li><span class="n">${add ? 'New' : x.index + 1}</span><span class="q">${add ? '' : `<del><span>${esc(pretty(x.from))}</span></del>`}<ins>${esc(pretty(x.to))}</ins></span>
    <span class="w">Catches: ${esc(x.exposes.map((s) => s.belief).join('; '))}</span><button class="btn quiet small" data-k="${k}" data-add="${add ? 1 : ''}">${add ? 'Add it' : 'Swap it'}</button></li>`;
  $('fix').innerHTML = `<h2>${say(n, 'change')} would catch ${f.remaining.length ? 'most of them' : weak.length === 1 ? 'it' : `all ${weak.length}`}</h2>
    <p>These stay as close to your own questions as possible: same type, similar size, one or two digits different.</p>
    <ul class="swaps">${f.swaps.map((x, k) => row(x, k)).join('')}${f.adds.map((x, k) => row(x, k, true)).join('')}</ul>
    <button class="btn" id="all">Apply ${n === 1 ? 'the change' : `all ${n} changes`}</button>`;
}
function apply(swaps, adds) {
  const lines = $('sheet').value.split(/\r?\n/).filter((l) => l.trim());
  for (const s of swaps) lines[s.index] = pretty(s.to);
  $('sheet').value = [...lines, ...adds.map((a) => pretty(a.to))].join('\n');
  render(); $('tool').scrollIntoView();
}
$('students').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; picked = b.dataset.id; for (const x of $('students').querySelectorAll('button')) x.setAttribute('aria-pressed', x === b); drawPaper(); if (innerWidth < 1100) $('paper').scrollIntoView({ block: 'nearest' }); };
$('fix').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const f = state.fix;
  if (b.id === 'all') apply(f.swaps, f.adds); else if (b.dataset.add) apply([], [f.adds[b.dataset.k]]); else apply([f.swaps[b.dataset.k]], []); };
let timer; $('sheet').oninput = () => { clearTimeout(timer); timer = setTimeout(render, 250); };
$('print').onclick = () => print();

const all = [...QUIZZES, ...OPENSTAX];
$('sample').innerHTML = `<optgroup label="Short quizzes">${QUIZZES.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</optgroup><optgroup label="From OpenStax Prealgebra 2e">${OPENSTAX.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</optgroup>`;
$('sample').onchange = () => { $('sheet').value = all.find((s) => s.id === $('sample').value).text; picked = null; render(); };
$('sheet').value = QUIZZES[0].text;

const CLASS = [[0, 'I compare the tenths first.'], [13, 'I picture them on a number line.'], [2, '0.5 is the same as 0.50.'], [11, 'Longer decimals are always bigger.', true], [10, '7 tenths is more than 35 hundredths.']];
$('lineup').innerHTML = CLASS.map(([k, idea, wrong], i) => `<button data-i="${i}" class="${wrong ? 'wrong' : ''}" aria-label="Student ${i + 1}, scored 8 out of 8"><span class="bubble">${idea}</span><span class="pop" style="--i:${i}">${portrait(k)}</span><span class="sheet" style="--i:${i}" aria-hidden="true"><b>8/8</b><i></i><i></i><i></i></span></button>`).join('');
$('lineup').onclick = (e) => { const b = e.target.closest('button'); if (!b) return;
  $('lineup').classList.add('open');
  $('reveal').textContent = (b.classList.contains('wrong') ? 'Good guess, but it was a guess.' : 'Not them. It’s the fourth student.') + ' The scores gave you nothing to go on, and scores are what a teacher sees.'; };
$('sources').innerHTML = Object.entries(SOURCES).map(([k, [who, what]]) => `<li><b>${esc(who)}.</b> ${esc(what)} <span class="none">Used for: ${esc(STUDENTS.filter((s) => s.src === k).map((s) => s.belief.toLowerCase()).join('; '))}.</span></li>`).join('');
$('ticks').innerHTML = Array.from({ length: 24 }, (_, i) => `<span style="--i:${i}"><b>✓</b></span>`).join('');
$('bars').innerHTML = [['Subtracting 3-digit numbers', 72.8], ['Comparing decimals', 18.2], ['Order of operations', 9.2], ['Comparing fractions', 7.8]].map(([t, v]) => `<div class="bar"><span>${t}</span><span class="track"><i style="width:${v}%"></i></span><b>${Math.round(v)}%</b></div>`).join('');
render();
// Each scene plays once, when the reader reaches it.
const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: 0.35 });
for (const el of [$('fix'), $('ticks'), $('bars')]) seen.observe(el);
