// False Pass engine: mutation testing for maths worksheets.
// Pure functions, no dependencies, runs in the browser and in Node.

/* ---------- exact rational numbers ---------- */
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
export const Q = (n, d = 1) => { if (d === 0) return null; const g = gcd(n, d) * Math.sign(d); return { n: n / g, d: d / g }; };
const add = (a, b) => Q(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a, b) => Q(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a, b) => Q(a.n * b.n, a.d * b.d);
const div = (a, b) => (b.n === 0 ? null : Q(a.n * b.d, a.d * b.n));
const cmp = (a, b) => Math.sign(a.n * b.d - b.n * a.d);
const OPS = { '+': add, '-': sub, '*': mul, '/': div };
const sym = (c) => (c > 0 ? '>' : c < 0 ? '<' : '=');

/* ---------- parsing ---------- */
const normalise = (s) => s
  .replace(/^\s*(?:Q?\d+\s*[.)]\s+|[-•*]\s+)/i, '')      // "3. ", "3) ", bullets
  .replace(/²/g, '^2').replace(/³/g, '^3').replace(/[−–—]/g, '-').replace(/[×·∙⋅]/g, '*').replace(/÷/g, ' ÷ ')
  .replace(/(\d),(?=\d{3}\b)/g, '$1')
  .replace(/\s*=\s*[_?…. ]*$/, '').trim();

const LIT = String.raw`-?(?:\d+\/\d+|\d+(?:\.\d+)?|\.\d+)`;
const CMP = new RegExp(String.raw`^(${LIT})\s*(?:_+|\?|○|□|<|>|=|vs\.?|or|and)\s*(${LIT})$`, 'i');

function literal(text) {
  const neg = text.startsWith('-');
  const body = neg ? text.slice(1) : text;
  const s = neg ? -1 : 1;
  if (body.includes('/')) {
    const [n, d] = body.split('/').map(Number);
    return { t: 'lit', kind: 'frac', text, neg, n, d, v: Q(s * n, d) };
  }
  const [w, f = ''] = body.split('.');
  return { t: 'lit', kind: f ? 'dec' : 'int', text, neg, w: w || '0', f, v: Q(s * Number((w || '0') + f), 10 ** f.length) };
}

function tokenise(s) {
  const out = []; let i = 0;
  while (i < s.length) {
    if (/\s/.test(s[i])) { i++; continue; }
    const prev = out[out.length - 1];
    const unary = !prev || (typeof prev === 'string' && prev !== ')');
    const m = s.slice(i).match(unary ? /^-?(?:\d+\/\d+|\d+(?:\.\d+)?|\.\d+)/ : /^(?:\d+\/\d+|\d+(?:\.\d+)?|\.\d+)/);
    if (m) { if (prev && typeof prev !== 'string') return null; out.push(literal(m[0])); i += m[0].length; continue; }
    const c = s[i] === '÷' ? '/' : s[i];
    if (!'+-*/^()'.includes(c)) return null;
    if (c === '(' && prev && (typeof prev !== 'string' || prev === ')')) out.push('*');
    out.push(c); i++;
  }
  return out;
}

// Expressions become flat chains so that each imaginary student can apply their own precedence.
function parseChain(tok, pos = 0, depth = 0) {
  const items = [], ops = [];
  for (;;) {
    let a = tok[pos++];
    if (a === '(') {
      const r = parseChain(tok, pos, depth + 1);
      if (!r || tok[r.pos] !== ')') return null;
      a = r.node; pos = r.pos + 1;
    } else if (!a || typeof a === 'string') return null;
    if (tok[pos] === '^') {
      const e = tok[pos + 1];
      if (!e || e.kind !== 'int' || e.neg || +e.w > 6) return null;
      a = { t: 'pow', base: a, e: +e.w }; pos += 2;
    }
    items.push(a);
    const o = tok[pos];
    if (o === undefined || o === ')') {
      if (o === ')' && !depth) return null;
      const node = items.length === 1 ? items[0] : { t: 'chain', items, ops };
      return { node, pos };
    }
    if (!'+-*/'.includes(o)) return null;
    ops.push(o); pos++;
  }
}

export function parseItem(raw) {
  const s = normalise(raw);
  if (!s) return null;
  const c = s.match(CMP);
  let item;
  if (c) {
    const a = literal(c[1]), b = literal(c[2]);
    if (!a.v || !b.v) return { raw, error: 'A denominator is zero.' };
    item = { type: 'cmp', a, b };
  } else {
    const tok = tokenise(s);
    const r = tok && tok.length > 1 ? parseChain(tok) : null;
    if (!r) return { raw, error: 'Not a calculation or a comparison this tool can read.' };
    if (tok.some((t) => t.t === 'lit' && !t.v)) return { raw, error: 'A denominator is zero.' };
    item = { type: 'calc', node: r.node };
  }
  item.raw = raw; item.src = s;
  item.answer = solve(item);
  if (item.answer === null) return { raw, error: 'This divides by zero.' };
  return item;
}

/* ---------- evaluation with a swappable belief ---------- */
const STANDARD = [['*', '/'], ['+', '-']];
function run(node, b = {}) {
  if (node.t === 'lit') return node.v;
  if (node.t === 'pow') {
    const x = run(node.base, b); if (!x) return null;
    if (b.pow) return b.pow(x, node.e);
    let r = Q(1); for (let i = 0; i < node.e; i++) r = mul(r, x); return r;
  }
  const v = node.items.map((i) => run(i, b)), ops = [...node.ops];
  if (v.some((x) => !x)) return null;
  for (const level of b.levels || STANDARD) {
    for (let i = 0; i < ops.length;) {
      if (level.includes(ops[i])) {
        const r = OPS[ops[i]](v[i], v[i + 1]); if (!r) return null;
        v.splice(i, 2, r); ops.splice(i, 1);
      } else i++;
    }
  }
  return v[0];
}
const solve = (it) => (it.type === 'cmp' ? sym(cmp(it.a.v, it.b.v)) : run(it.node));

export const same = (x, y) => (typeof x === 'string' || typeof y === 'string' ? x === y : !!x && !!y && x.n === y.n && x.d === y.d);
export function show(v, it) {
  if (typeof v === 'string') return v;
  if (!v) return 'no answer';
  if (v.d === 1) return String(v.n);
  const isFrac = it && /\d\/\d/.test(it.src);
  if (!isFrac) { let d = v.d; while (d % 2 === 0) d /= 2; while (d % 5 === 0) d /= 5; if (d === 1) return String(v.n / v.d); }
  return `${v.n}/${v.d}`;
}

/* ---------- helpers for beliefs ---------- */
const chains = (n) => n.t === 'chain' ? [n, ...n.items.flatMap(chains)] : n.t === 'pow' ? chains(n.base) : [];
const pows = (n) => n.t === 'pow' ? [n, ...pows(n.base)] : n.t === 'chain' ? n.items.flatMap(pows) : [];
const has = (it, f) => it.type === 'calc' && chains(it.node).some((c) => f(c.ops));
// a single "a op b" between two written numbers
const two = (it, ops, kind) => {
  if (it.type !== 'calc' || it.node.t !== 'chain' || it.node.ops.length !== 1) return null;
  const [a, b] = it.node.items, op = it.node.ops[0];
  if (a.t !== 'lit' || b.t !== 'lit' || !ops.includes(op)) return null;
  if (kind && !kind(a, b)) return null;
  return { a, b, op };
};
const frac = (a, b) => a.kind === 'frac' && b.kind === 'frac';
const whole = (a, b) => a.kind === 'int' && b.kind === 'int' && !a.neg && !b.neg;
const decs = (it) => it.type === 'cmp' && it.a.kind !== 'frac' && it.b.kind !== 'frac' && (it.a.f || it.b.f) ? it : null;
const fracs = (it) => it.type === 'cmp' && frac(it.a, it.b) && !it.a.neg && !it.b.neg ? it : null;
// compare sizes ignoring sign, then flip for two negatives, so a decimal belief carries over
const signed = (it, f) => {
  const { a, b } = it;
  if (a.neg !== b.neg) return a.neg ? '<' : '>';
  if (a.w !== b.w) return sym(cmp(a.v, b.v));
  const c = f(a, b); return sym(a.neg ? -c : c);
};
const byLength = (dir) => (a, b) => a.f.length === b.f.length ? Math.sign(+a.f - +b.f) : dir * Math.sign(a.f.length - b.f.length);
const cols = (a, b) => { const A = [...a.w].reverse().map(Number), B = [...b.w].reverse().map(Number); return A.map((x, i) => [x, B[i] || 0]); };
const join = (ds) => Q(Number([...ds].reverse().join('')));
const column = (it) => { const m = two(it, ['-'], whole); return m && m.a.w.length > 1 && cmp(m.a.v, m.b.v) >= 0 ? m : null; };

/* ---------- the class: documented misconceptions, each one executable ----------
   apply(item) returns the answer this student would write, or null if the belief is not in play. */
export const STUDENTS = [
  { id: 'longer', eg: ['0.7 __ 0.35', '0.4 __ 0.18'], topic: 'Comparing decimals', belief: 'Longer decimals are bigger', why: 'Reads the digits after the point as a whole number, so 0.35 beats 0.7 because 35 is more than 7.', src: 'steinle',
    apply: (it) => decs(it) && signed(it, (a, b) => Math.sign(+(a.f || 0) - +(b.f || 0))) },
  { id: 'shorter', eg: ['0.3 __ 0.45', '0.6 __ 0.72'], topic: 'Comparing decimals', belief: 'Shorter decimals are bigger', why: 'Knows thousandths are smaller than tenths, so assumes any longer decimal must be smaller.', src: 'steinle',
    apply: (it) => decs(it) && signed(it, byLength(-1)) },
  { id: 'money', eg: ['0.415 __ 0.41', '0.62 __ 0.628'], topic: 'Comparing decimals', belief: 'Only the first two decimal places count', why: 'Treats decimals like money, so 0.415 and 0.41 look equal.', src: 'steinle',
    scope: (s) => s.some((i) => decs(i) && Math.max(i.a.f.length, i.b.f.length) > 2),
    apply: (it) => decs(it) && signed(it, (a, b) => Math.sign(+a.f.slice(0, 2).padEnd(2, '0') - +b.f.slice(0, 2).padEnd(2, '0'))) },
  { id: 'negsize', eg: ['-0.5 __ -0.3', '-2 __ -7'], topic: 'Comparing negatives', belief: 'The negative with the bigger digits is bigger', why: 'Compares −0.5 and −0.3 as if the signs were not there.', src: 'bofferding',
    scope: (s) => s.some((i) => i.type === 'cmp' && (i.a.neg || i.b.neg)),
    apply: (it) => it.type === 'cmp' && (it.a.neg || it.b.neg) ? sym(cmp(Q(Math.abs(it.a.v.n), it.a.v.d), Q(Math.abs(it.b.v.n), it.b.v.d))) : null },
  { id: 'bigden', eg: ['1/3 __ 1/8', '1/2 __ 1/5'], topic: 'Comparing fractions', belief: 'Bigger numbers make a bigger fraction', why: 'Sees 1/8 as more than 1/3 because 8 is more than 3.', src: 'ni',
    apply: (it) => fracs(it) && sym(Math.sign(it.a.d - it.b.d) || Math.sign(it.a.n - it.b.n)) },
  { id: 'smallden', eg: ['1/3 __ 7/8', '1/2 __ 3/4'], topic: 'Comparing fractions', belief: 'A smaller denominator always wins', why: 'Learned that thirds are bigger than eighths, then stopped looking at the numerator.', src: 'clarke',
    apply: (it) => fracs(it) && sym(Math.sign(it.b.d - it.a.d) || Math.sign(it.a.n - it.b.n)) },
  { id: 'gap', eg: ['5/6 __ 7/8', '2/3 __ 3/4'], topic: 'Comparing fractions', belief: 'The fraction with fewer pieces missing is bigger', why: 'Compares the gap between top and bottom, so 5/6 and 7/8 look equal: both are one away.', src: 'clarke',
    apply: (it) => fracs(it) && sym(Math.sign((it.b.d - it.b.n) - (it.a.d - it.a.n))) },
  { id: 'addacross', eg: ['1/3 + 1/5', '1/2 + 1/4'], topic: 'Adding fractions', belief: 'Add the tops, add the bottoms', why: 'Treats a fraction as two separate whole numbers: 1/3 + 1/5 = 2/8.', src: 'siegler',
    apply: (it) => { const m = two(it, ['+', '-'], frac); if (!m || (m.op === '-' && m.a.d === m.b.d)) return null;
      const s = m.op === '+' ? 1 : -1, g = (x) => (x.neg ? -x.n : x.n); return Q(g(m.a) + s * g(m.b), Math.abs(m.a.d + s * m.b.d)); } },
  { id: 'keepden', eg: ['2/5 * 1/5', '3/7 * 2/7'], topic: 'Multiplying fractions', belief: 'Same denominators stay the same when multiplying', why: 'Carries the addition rule over: 2/5 × 1/5 = 2/5.', src: 'siegler',
    scope: (s) => s.some((i) => { const m = two(i, ['*'], frac); return m && m.a.d === m.b.d; }),
    apply: (it) => { const m = two(it, ['*'], frac); return m ? (m.a.d === m.b.d ? Q(m.a.v.n * m.a.d / m.a.v.d * (m.b.v.n * m.b.d / m.b.v.d), m.a.d) : it.answer) : null; } },
  { id: 'flipfirst', eg: ['2/3 ÷ 4/5', '1/2 ÷ 3/4'], topic: 'Dividing fractions', belief: 'Flip the first fraction, then multiply', why: 'Remembers that something gets flipped, but not which one.', src: 'ashlock',
    apply: (it) => { const m = two(it, ['/'], frac); return m && m.a.v.n ? mul(Q(m.a.v.d, m.a.v.n), m.b.v) : null; } },
  { id: 'signrule', eg: ['-3 * -5', '-4 * -6'], topic: 'Multiplying negatives', belief: 'Any minus sign makes the answer negative', why: 'Right for −3 × 5, wrong for −3 × −5.', src: 'ashlock',
    apply: (it) => { const m = two(it, ['*', '/']); if (!m || !(m.a.neg || m.b.neg)) return null; return Q(-Math.abs(it.answer.n), it.answer.d); } },
  { id: 'twoneg', eg: ['-3 + -5', '-2 + -7'], topic: 'Adding negatives', belief: 'Two negatives make a positive, even when adding', why: 'Applies the multiplication rule to −3 + −5 and writes 8.', src: 'vlassis',
    scope: (s) => s.some((i) => { const m = two(i, ['+']); return m && (m.a.neg || m.b.neg); }),
    apply: (it) => { const m = two(it, ['+']); if (!m) return null; return m.a.neg && m.b.neg ? Q(Math.abs(it.answer.n), it.answer.d) : it.answer; } },
  { id: 'dropsign', eg: ['7 - (-2)', '4 - (-6)'], topic: 'Subtracting negatives', belief: 'Subtracting a negative is just subtracting', why: 'Skips the second sign, so 7 − (−2) becomes 5.', src: 'vlassis',
    scope: (s) => s.some((i) => { const m = two(i, ['-']); return m && (m.a.neg || m.b.neg); }),
    apply: (it) => { const m = two(it, ['-']); return m ? (m.b.neg ? add(m.a.v, m.b.v) : it.answer) : null; } },
  { id: 'smallfromlarge', eg: ['75 - 47', '63 - 28'], topic: 'Column subtraction', belief: 'Take the smaller digit from the bigger one', why: 'Never regroups: in 75 − 47 the ones column becomes 7 − 5 = 2, giving 32.', src: 'brown',
    apply: (it) => { const m = column(it); return m && join(cols(m.a, m.b).map(([x, y]) => Math.abs(x - y))); } },
  { id: 'nodecrement', eg: ['82 - 35', '91 - 46'], topic: 'Column subtraction', belief: 'Borrow ten, but leave the next column alone', why: 'Adds ten to the column that needs it and forgets to pay it back.', src: 'brown',
    apply: (it) => { const m = column(it); if (!m) return null; const c = cols(m.a, m.b);
      return join(c.map(([x, y], i) => (x < y && i < c.length - 1 ? x + 10 - y : Math.abs(x - y)))); } },
  { id: 'zeroborrow', eg: ['304 - 128', '502 - 267'], topic: 'Column subtraction', belief: 'Borrowing from zero turns it into nine, and that is all', why: 'Changes the 0 to 9 but never borrows from the column beyond it.', src: 'brown',
    apply: (it) => { const m = column(it); if (!m || m.a.w.length < 3) return null;
      const c = cols(m.a, m.b).map((p) => [...p]), out = [];
      for (let i = 0; i < c.length; i++) { let [x, y] = c[i];
        if (x < y && i < c.length - 1) { x += 10; if (c[i + 1][0] === 0) c[i + 1][0] = 9; else c[i + 1][0] -= 1; }
        out.push(Math.abs(x - y)); }
      return join(out); } },
  { id: 'lefttoright', eg: ['3 + 8 * 5', '2 + 6 * 4'], topic: 'Order of operations', belief: 'Just work from left to right', why: 'Does 3 + 8 × 5 as 11 × 5.', src: 'glidden',
    apply: (it) => has(it, (o) => /[+-]/.test(o.join('')) && /[*/]/.test(o.join(''))) ? run(it.node, { levels: [['+', '-', '*', '/']] }) : null },
  { id: 'mbeforeD', eg: ['24 ÷ 4 * 2', '18 ÷ 3 * 2'], topic: 'Order of operations', belief: 'Multiplication always comes before division', why: 'Reads PEMDAS letter by letter, so 24 ÷ 4 × 2 becomes 24 ÷ 8.', src: 'glidden',
    apply: (it) => has(it, (o) => o.includes('*') && o.includes('/')) ? run(it.node, { levels: [['*'], ['/'], ['+', '-']] }) : null },
  { id: 'abeforeS', eg: ['10 - 3 + 2', '12 - 5 + 4'], topic: 'Order of operations', belief: 'Addition always comes before subtraction', why: 'Reads PEMDAS letter by letter, so 10 − 3 + 2 becomes 10 − 5.', src: 'glidden',
    apply: (it) => has(it, (o) => o.includes('+') && o.includes('-')) ? run(it.node, { levels: [['*', '/'], ['+'], ['-']] }) : null },
  { id: 'powtimes', eg: ['4^2', '5^2'], topic: 'Exponents', belief: 'An exponent means multiply by it', why: 'Reads 4² as 4 × 2. Invisible on 2², where both give 4.', src: 'pitta',
    apply: (it) => it.type === 'calc' && pows(it.node).length ? run(it.node, { pow: (x, e) => mul(x, Q(e)) }) : null },
  { id: 'rightalign', eg: ['0.3 + 0.12', '0.5 + 0.24'], topic: 'Adding decimals', belief: 'Line decimals up on the right, like whole numbers', why: 'Ignores the point, so 0.3 + 0.12 = 0.15.', src: 'hiebert',
    apply: (it) => { const m = two(it, ['+', '-'], (a, b) => a.kind !== 'frac' && b.kind !== 'frac' && !!(a.f || b.f) && !a.neg && !b.neg); if (!m) return null;
      const s = m.op === '+' ? 1 : -1; return Q(+(m.a.w + m.a.f) + s * +(m.b.w + m.b.f), 10 ** Math.max(m.a.f.length, m.b.f.length)); } },
  { id: 'keepplaces', eg: ['0.2 * 0.3', '0.4 * 0.7'], topic: 'Multiplying decimals', belief: 'The answer has as many places as the numbers do', why: 'Carries the addition rule over, so 0.2 × 0.3 = 0.6.', src: 'hiebert',
    apply: (it) => { const m = two(it, ['*'], (a, b) => a.kind !== 'frac' && b.kind !== 'frac' && !!(a.f || b.f)); if (!m) return null;
      const k = (x) => x.v.n * 10 ** x.f.length / x.v.d; return Q(Math.round(k(m.a) * k(m.b)), 10 ** Math.max(m.a.f.length, m.b.f.length)); } },
];

export const SOURCES = {
  steinle: ['Steinle & Stacey (2004)', 'A longitudinal study of students’ understanding of decimal notation. MERGA 27.'],
  bofferding: ['Bofferding (2014)', 'Negative integer understanding: characterizing first graders’ mental models. JRME 45(2).'],
  vlassis: ['Vlassis (2004)', 'Making sense of the minus sign or becoming flexible in “negativity”. Learning and Instruction 14(5).'],
  ni: ['Ni & Zhou (2005)', 'Teaching and learning fraction and rational numbers: the origins and implications of whole number bias. Educational Psychologist 40(1).'],
  clarke: ['Clarke & Roche (2009)', 'Students’ fraction comparison strategies as a window into robust understanding. Educational Studies in Mathematics 72.'],
  siegler: ['Siegler & Pyke (2013)', 'Developmental and individual differences in understanding of fractions. Developmental Psychology 49(10).'],
  ashlock: ['Ashlock (2010)', 'Error Patterns in Computation, 10th ed.'],
  brown: ['Brown & Burton (1978)', 'Diagnostic models for procedural bugs in basic mathematical skills. Cognitive Science 2(2).'],
  glidden: ['Glidden (2008)', 'Prospective elementary teachers’ understanding of order of operations. School Science and Mathematics 108(4).'],
  pitta: ['Pitta-Pantazi, Christou & Zachariades (2007)', 'Secondary school students’ levels of understanding in computing exponents. Journal of Mathematical Behavior 26(4).'],
  hiebert: ['Hiebert & Wearne (1985)', 'A model of students’ decimal computation procedures. Cognition and Instruction 2.'],
};

/* ---------- audit ---------- */
export const NEED = 2; // one wrong answer reads as a slip; two that fit the same belief are a pattern
export function auditItems(items) {
  const good = items.filter((i) => !i.error);
  return STUDENTS.map((s) => {
    if (s.scope && !s.scope(good)) return null;
    const answers = items.map((it) => (it.error ? null : s.apply(it) || null));
    const used = answers.filter((a) => a !== null).length;
    if (!used) return null;
    const wrong = answers.map((a, i) => a !== null && !same(a, items[i].answer));
    const misses = wrong.filter(Boolean).length;
    return { student: s, answers, wrong, used, misses, score: good.length - misses, total: good.length,
      verdict: misses === 0 ? 'unseen' : misses < NEED ? 'slip' : 'caught' };
  }).filter(Boolean);
}
export const parseSheet = (text) => text.split(/\r?\n/).filter((l) => l.trim()).map((l) => parseItem(l) || { raw: l, src: '', error: 'Nothing to read on this line.' });
export const audit = (text) => { const items = parseSheet(text); return { items, results: auditItems(items) }; };

/* ---------- repair: the smallest number change that exposes a hidden belief ---------- */
const NUM = /\d+\/\d+|\d*\.\d+|\d+/g;
function variants(it) {
  const src = it.src, spots = [];
  for (const m of src.matchAll(NUM)) {
    if (src[m.index - 1] === '^') continue;
    for (let i = 0; i < m[0].length; i++) if (/\d/.test(m[0][i])) spots.push(m.index + i);
  }
  const put = (s, i, d) => s.slice(0, i) + d + s.slice(i + 1);
  const out = new Map(), keep = (s, cost) => { if (s !== src && !out.has(s)) out.set(s, cost); };
  const ones = [];
  for (const i of spots) for (let d = 0; d < 10; d++) if (String(d) !== src[i]) { const s = put(src, i, d); ones.push([s, i]); keep(s, 1); }
  if (it.type === 'cmp' && decs(it)) {
    const grow = [];
    for (const m of src.matchAll(/\d*\.\d+/g)) {
      const end = m.index + m[0].length;
      if (m[0].split('.')[1].length < 3) for (let d = 1; d < 10; d++) grow.push(src.slice(0, end) + d + src.slice(end));
      if (m[0].split('.')[1].length > 1) grow.push(src.slice(0, end - 1) + src.slice(end));
    }
    for (const g of grow) { keep(g, 1);
      for (const m of g.matchAll(/\.(\d+)/g)) for (let k = 0; k < m[1].length; k++) for (let d = 0; d < 10; d++) keep(put(g, m.index + 1 + k, d), 2); }
  }
  for (const [s, i] of ones) for (const j of spots) if (j > i) for (let d = 0; d < 10; d++) keep(put(s, j, d), 2);
  return out;
}
// Reject swaps that would make the question odd, or clearly harder than the one it replaces.
function sensible(old, neu) {
  if (neu.error || (neu.type === 'cmp' && neu.answer === '=' && old.answer !== '=')) return false;
  if (/(^|[^\d.])0\d/.test(neu.src) || /(^|[^\d.])0(?![\d.])/.test(neu.src)) return false;
  if (/\.\d*0(?!\d)/.test(neu.src)) return false;
  const ints = (i) => [...i.src.matchAll(/(\d+)\.\d/g)].map((m) => m[1] === '0').join();
  if (ints(old) !== ints(neu)) return false;
  if (neu.type === 'calc') {
    const a = old.answer, b = neu.answer;
    if ((a.n >= 0) !== (b.n >= 0) || (b.n === 0 && a.n !== 0)) return false;
    if (!/\d\/\d/.test(old.src) && a.d === 1 && b.d !== 1) return false;
    if (Math.abs(b.n / b.d) > 10 * Math.max(10, Math.abs(a.n / a.d))) return false;
  }
  for (const m of neu.src.matchAll(/(\d+)\/(\d+)/g)) if (+m[2] < 2 || +m[2] > 12 || +m[1] >= +m[2]) if (!old.src.includes(m[0])) return false;
  return true;
}
const vector = (it) => STUDENTS.map((s) => { const a = s.apply(it) || null; return a === null ? -1 : same(a, it.answer) ? 0 : 1; }); // -1 not in play, 0 hidden, 1 exposed
function candidates(it, cache) {
  if (!cache.has(it.src)) {
    const list = [];
    for (const [src, cost] of variants(it)) { const neu = parseItem(src); if (neu && sensible(it, neu)) list.push({ neu, src, cost, vec: vector(neu) }); }
    cache.set(it.src, list);
  }
  return cache.get(it.src);
}
export function repair(items) {
  let cur = [...items]; const swaps = new Map(), adds = [], cache = new Map();
  const tally = (list) => new Map(auditItems(list).map((r) => [STUDENTS.indexOf(r.student), r.misses]));
  const before = tally(items);
  for (let round = 0; round < 16; round++) {
    const now = tally(cur), weak = [...now].filter(([, m]) => m < NEED).map(([k]) => k);
    if (!weak.length) break;
    const used = new Set(cur.map((c) => c.src));
    let best = null;
    const consider = (i, c, base, penalty) => {
      if (used.has(c.src)) return;
      let gain = 0;
      for (const [k, m] of now) {
        const after = m - (base && base[k] === 1 ? 1 : 0) + (c.vec[k] === 1 ? 1 : 0);
        if (after < Math.min(m, NEED)) return;
        gain += Math.min(after, NEED) - Math.min(m, NEED);
      }
      const score = gain * 10 - c.cost - penalty;
      if (gain > 0 && (!best || score > best.score)) best = { score, i, neu: c.neu };
    };
    // First try changing numbers in place, always starting from the teacher's own question.
    items.forEach((it, i) => {
      if (it.error || swaps.has(i)) return;
      const base = vector(it);
      if (weak.some((k) => base[k] >= 0)) for (const c of candidates(it, cache)) consider(i, c, base, 0);
    });
    // If no swap helps, the sheet has too few questions of this kind: suggest one more, modelled on an existing one.
    if (!best) items.forEach((it) => { if (!it.error && weak.some((k) => vector(it)[k] >= 0)) for (const c of candidates(it, cache)) consider(-1, c, null, 0); });
    // Number changes cannot expose it at all: fall back to a standard question for that belief.
    if (!best) for (const k of weak) for (const e of STUDENTS[k].eg) { const neu = parseItem(e); if (!best && !used.has(neu.src)) best = { i: -1, neu }; }
    if (!best) break;
    if (best.i < 0) { adds.push(best.neu); cur = [...cur, best.neu]; }
    else { cur = [...cur]; cur[best.i] = best.neu; swaps.set(best.i, best.neu); }
  }
  const results = auditItems(cur);
  const exposes = (neu) => { const v = vector(neu); return STUDENTS.filter((_, k) => v[k] === 1 && (before.get(k) ?? NEED) < NEED); };
  return { items: cur, results,
    swaps: [...swaps].sort((a, b) => a[0] - b[0]).map(([index, neu]) => ({ index, from: items[index].src, to: neu.src, exposes: exposes(neu) })),
    adds: adds.map((neu) => ({ to: neu.src, exposes: exposes(neu) })),
    remaining: results.filter((r) => r.verdict !== 'caught') };
}

/* ---------- answer key that explains wrong answers ---------- */
export function answerKey(items) {
  const res = auditItems(items);
  return items.map((it, i) => {
    if (it.error) return { it, traps: [] };
    const by = new Map();
    for (const r of res) if (r.wrong[i]) { const k = show(r.answers[i], it); by.set(k, [...(by.get(k) || []), r.student]); }
    return { it, answer: show(it.answer, it), traps: [...by].map(([answer, students]) => ({ answer, students })) };
  });
}
export const pretty = (s) => s.replace(/\*/g, '×').replace(/ \/ /g, ' ÷ ').replace(/-/g, '−')
  .replace(/_+|\?/, '__').replace(/\^2/g, '²').replace(/\^3/g, '³');
