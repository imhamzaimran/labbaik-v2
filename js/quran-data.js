// The full Qur'an (QuranEnc text and translations), loaded once on first use (3.7 MB, cached for offline).
let data = null, loading = null;
export const quran = () => data;
export function loadQuran() {
  if (data) return Promise.resolve(data);
  if (!loading) {
    loading = fetch('data/quran.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(q => { data = q; return q; })
      .catch(e => { loading = null; throw e; });
  }
  return loading;
}
export const BISMILLAH = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
/** ١٢٣: the Hafs font draws Arabic-Indic digits inside its end-of-ayah ornament. */
export const arabicDigits = n => String(n).replace(/\d/g, d => String.fromCharCode(0x0660 + +d));

// ---------- Ramadan Khatam: days of equal reading, by Arabic letters ----------
export const TOTAL = 6236;
let offsets = null, letters = null;
function prep() {
  if (offsets) return;
  offsets = []; letters = [0];
  let sum = 0, l = 0;
  const isLetter = /\p{Lo}/u;
  for (const s of data.surahs) {
    offsets.push(sum); sum += s.a.length;
    for (const a of s.a) { for (const ch of a[0]) if (isLetter.test(ch)) l++; letters.push(l); }
  }
}
export function kIndex(p) { prep(); return p.s >= 1 && p.s <= offsets.length ? offsets[p.s - 1] + p.a - 1 : 0; }
export function kPlace(i) {
  prep();
  i = Math.min(Math.max(i, 0), TOTAL - 1);
  let s = 0; for (let k = 0; k < offsets.length; k++) if (offsets[k] <= i) s = k;
  return { s: s + 1, a: i - offsets[s] + 1 };
}
function boundary(target) {
  let lo = 0, hi = TOTAL;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (letters[mid] < target) lo = mid + 1; else hi = mid; }
  if (lo > 0 && target - letters[lo - 1] < letters[lo] - target) return lo - 1;
  return lo;
}
export function planEnd(day, days) {
  prep();
  const d = Math.min(Math.max(day, 0), days);
  if (d === 0) return 0;
  if (d === days) return TOTAL;
  return boundary(letters[TOTAL] * d / days);
}
export const kBehind = (k, today) => today >= 1 && today <= k.days && k.read < planEnd(today - 1, k.days);
export function todayEnd(k, today) {
  prep();
  const planned = planEnd(today, k.days);
  if (!kBehind(k, today)) return planned;
  const left = Math.max(k.days - Math.max(today, 1) + 1, 1);
  const target = letters[k.read] + (letters[TOTAL] - letters[k.read]) / left;
  return Math.max(Math.min(boundary(target), TOTAL), k.read + 1);
}
export const kLabel = p => `${data.surahs[p.s - 1]?.name || ''} ${p.s}:${p.a}`;
