// Draws each imaginary student as a small SVG portrait. Same index, same face, every time.
const INK = '#17332b';
const SKIN = ['#f6c9a4', '#8d5636', '#e3a477', '#5f3a26', '#fbdcc0', '#b97a50'];
const HAIR = ['#2a1c18', '#c9502c', '#6b3f22', '#17181f', '#e2a64a', '#8a8fa3'];
const TOP = ['#e5383b', '#2f5bea', '#ff9ab8', '#f28a1e', '#7b4fd0', '#1c9c78', '#ffffff'];
const hair = [
  (c) => [`<path d="M20 50C14 16 36 8 52 10c22 0 34 16 28 40-4-12-10-18-18-20-12 6-28 4-34 4-4 4-6 8-8 16z" fill="${c}"/>`],
  (c) => [`<path d="M21 46c-6-26 10-38 29-38s36 12 29 38c-3-10-6-14-9-17H31c-4 3-7 8-10 17z" fill="${c}"/>`, `<circle cx="14" cy="34" r="13" fill="${c}"/><circle cx="86" cy="34" r="13" fill="${c}"/>`],
  (c) => [`<path d="M22 44l-5-16 11 3-3-16 13 7 5-15 9 12 11-10 2 14 14-3-6 12 5 12c-6-8-14-12-28-12s-22 4-28 12z" fill="${c}"/>`],
  (c) => [`<path d="M22 46C18 20 32 11 50 11s32 9 28 35c-4-14-14-17-28-17s-24 3-28 17z" fill="${c}"/>`, `<path d="M20 34c-10 16-6 36-9 50h78c-3-14 1-34-9-50-8-22-52-22-60 0z" fill="${c}"/>`],
  (c) => [`<g fill="${c}"><circle cx="27" cy="29" r="12"/><circle cx="40" cy="18" r="13"/><circle cx="57" cy="16" r="13"/><circle cx="72" cy="27" r="13"/><circle cx="50" cy="25" r="11"/></g>`],
  (c) => [`<path d="M21 44c-2-24 12-33 29-33s31 9 29 33c-8-8-18-11-29-11s-21 3-29 11z" fill="${c}"/>`, `<circle cx="50" cy="6" r="12" fill="${c}"/>`],
];
export function portrait(k, mood = 'smile') {
  const skin = SKIN[(k * 5 + 1) % 6], [front, back = ''] = hair[(k * 7 + 2) % 6](HAIR[(k * 3 + (k >> 2)) % 6]), top = TOP[(k * 4 + 2) % 7];
  const mouth = mood === 'oops' ? '<ellipse cx="50" cy="66" rx="5" ry="6" fill="#7a1f24"/>' : '<path d="M39 61c5 10 17 10 22 0z" fill="#fff"/>';
  const brow = mood === 'oops' ? '<path d="M33 38l9-3M67 38l-9-3" fill="none"/>' : '<path d="M33 37q5-4 10 0M57 37q5-4 10 0" fill="none"/>';
  const glasses = k % 4 === 1 ? '<g fill="#ffffff66"><circle cx="38" cy="47" r="9"/><circle cx="62" cy="47" r="9"/></g><path d="M47 47h6" fill="none"/>' : '';
  const shirt = k % 3 === 0 ? '<path d="M14 98h72M12 106h76" stroke="#fff" stroke-width="4" fill="none"/>' : k % 3 === 1 ? '<path d="M38 83l12 13 12-13" fill="#fff"/>' : '';
  return `<svg viewBox="-2 -8 104 120" aria-hidden="true" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${back}
    <path d="M8 114c0-22 14-30 32-32h20c18 2 32 10 32 32z" fill="${top}"/>${shirt}<path d="M41 70v14q9 8 18 0V70" fill="${skin}"/>
    <circle cx="22" cy="50" r="6" fill="${skin}"/><circle cx="78" cy="50" r="6" fill="${skin}"/><path d="M23 44c0-18 12-25 27-25s27 7 27 25c0 20-11 34-27 34S23 64 23 44z" fill="${skin}"/>
    ${front}${brow}<circle cx="38" cy="47" r="2.4" fill="${INK}"/><circle cx="62" cy="47" r="2.4" fill="${INK}"/>${glasses}<path d="M50 50l-3 6h4" fill="none"/>${mouth}</svg>`;
}
