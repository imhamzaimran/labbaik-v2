// Saved data and the app's logic, ported from the iPhone app (Shared/AppState.swift, Counter.swift).
// The saved JSON has the same shape as the iPhone app's labbaik.json, so a backup moves between them.
// Dates are stored as the iPhone does: seconds since 1 January 2001 (Apple's reference date).

export const APPLE_EPOCH = 978307200;
export const toApple = d => (d instanceof Date ? d.getTime() : d) / 1000 - APPLE_EPOCH;
export const fromApple = s => new Date((s + APPLE_EPOCH) * 1000);

const KEY = 'labbaik.data';
const BACKUPS = 'labbaik.backups';

export let C = null;          // content.json
export function setContent(c) { C = c; nameDhikr = c.names.map((n, i) => ({ id: `name-${i + 1}`, ar: n.ar, en: n.en, m: n.m, target: 33, num: i + 1 })); }
export let nameDhikr = [];

export function defaults() {
  return {
    version: 1,
    settings: {
      goal: 1000, ring: 33, haptics: true, keepAwake: false, showTransliteration: true, showEnglish: true, showUrdu: true,
      arabicSize: 28, method: 'auto', asr: 'auto', counterStyle: 'wood', praise: true, quranLayout: 'ayah',
    },
    tasbeeh: { id: 'subhanallah', target: 33, count: 0, rounds: 0, total: 0, seq: '', step: 0, hist: {}, per: {}, held: {} },
    favourites: [], checklist: {}, adhkarDay: '', adhkarProgress: {}, mulkDay: '', imports: [],
    quranMarks: [], quranMarkTimes: {},
  };
}

/** Reads any saved shape field by field, so one odd value never loses the rest (as the iPhone app does). */
export function normalise(raw) {
  const d = defaults();
  if (!raw || typeof raw !== 'object') return d;
  const num = (v, f) => (typeof v === 'number' && isFinite(v) ? v : f);
  const str = (v, f) => (typeof v === 'string' ? v : f);
  const bool = (v, f) => (typeof v === 'boolean' ? v : f);
  const obj = (v, f) => (v && typeof v === 'object' && !Array.isArray(v) ? v : f);
  const arr = (v, f) => (Array.isArray(v) ? v : f);
  const counts = v => { const o = {}; for (const [k, n] of Object.entries(obj(v, {}))) if (typeof n === 'number') o[k] = n; return o; };
  const s = obj(raw.settings, {}), ds = d.settings;
  d.version = num(raw.version, 1);
  for (const k of ['goal', 'ring', 'arabicSize']) ds[k] = num(s[k], ds[k]);
  for (const k of ['haptics', 'keepAwake', 'showTransliteration', 'showEnglish', 'showUrdu', 'praise']) ds[k] = bool(s[k], ds[k]);
  for (const k of ['method', 'asr', 'counterStyle', 'quranLayout']) ds[k] = str(s[k], ds[k]);
  const loc = obj(s.location, null);
  if (loc && typeof loc.lat === 'number' && typeof loc.lng === 'number') ds.location = { name: str(loc.name, ''), lat: loc.lat, lng: loc.lng, tz: str(loc.tz, Intl.DateTimeFormat().resolvedOptions().timeZone) };
  const t = obj(raw.tasbeeh, {}), dt = d.tasbeeh;
  for (const k of ['target', 'count', 'rounds', 'total', 'step']) dt[k] = num(t[k], dt[k]);
  for (const k of ['id', 'seq']) dt[k] = str(t[k], dt[k]);
  dt.hist = counts(t.hist); dt.per = counts(t.per);
  dt.held = {};
  for (const [k, v] of Object.entries(obj(t.held, {}))) if (v && typeof v === 'object') dt.held[k] = { count: num(v.count, 0), rounds: num(v.rounds, 0), target: num(v.target, 33) };
  const last = obj(t.last, null);
  if (last && typeof last.id === 'string') dt.last = { id: last.id, n: num(last.n, 0) };
  d.favourites = arr(raw.favourites, []).filter(x => typeof x === 'string');
  d.checklist = {}; for (const [k, v] of Object.entries(obj(raw.checklist, {}))) if (v === true) d.checklist[k] = true;
  d.adhkarDay = str(raw.adhkarDay, ''); d.adhkarProgress = counts(raw.adhkarProgress);
  d.mulkDay = str(raw.mulkDay, ''); d.imports = arr(raw.imports, []).filter(x => typeof x === 'string');
  const place = v => (v && typeof v.s === 'number' && typeof v.a === 'number' ? { s: v.s, a: v.a } : null);
  const ql = place(raw.quranLast); if (ql) d.quranLast = ql;
  d.quranMarks = arr(raw.quranMarks, []).map(place).filter(Boolean);
  d.quranMarkTimes = counts(raw.quranMarkTimes);
  const k = obj(raw.khatam, null);
  if (k && typeof k.start === 'number') d.khatam = { start: k.start, days: num(k.days, 29), read: num(k.read, 0) };
  return d;
}

const hasHistory = d => d.tasbeeh.total > 0 || Object.keys(d.tasbeeh.hist).length > 0 || d.favourites.length > 0;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalise(JSON.parse(raw));
  } catch { /* fall through to backups */ }
  for (const b of backups()) { try { return normalise(JSON.parse(b.json)); } catch { /* next */ } }
  return defaults();
}

// ---------- The store ----------
const listeners = new Set();
export const state = { data: null, allowEmptySave: false };
let saveTimer = null;

export function init() { state.data = load(); }
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/** Change the data and redraw. fn(data) mutates. */
export function update(fn, { quiet = false } = {}) {
  fn(state.data);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 400);
  if (!quiet) for (const l of listeners) l();
}
export function notify() { for (const l of listeners) l(); }

/** Keys in sorted order, like the iPhone's JSONEncoder with .sortedKeys. */
export function sortedJSON(v, space) {
  const sort = x => Array.isArray(x) ? x.map(sort) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sort(x[k])])) : x;
  return JSON.stringify(sort(v), null, space);
}
export function saveNow() {
  clearTimeout(saveTimer); saveTimer = null;
  const d = state.data;
  if (!hasHistory(d) && !state.allowEmptySave) {
    try { const old = localStorage.getItem(KEY); if (old && hasHistory(normalise(JSON.parse(old)))) return; } catch { /* save */ }
  }
  state.allowEmptySave = false;
  const json = sortedJSON(d);
  try { localStorage.setItem(KEY, json); backUp(json); } catch { /* storage full */ }
}
addEventListener('pagehide', () => { if (saveTimer) saveNow(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) saveNow(); });

// One automatic backup a day, the last 14 kept (inside the browser's storage).
export function backups() {
  try { return JSON.parse(localStorage.getItem(BACKUPS) || '[]'); } catch { return []; }
}
function backUp(json) {
  const day = dayKey();
  const list = backups().filter(b => b.day !== day);
  list.unshift({ day, json });
  try { localStorage.setItem(BACKUPS, JSON.stringify(list.slice(0, 14))); }
  catch { try { localStorage.setItem(BACKUPS, JSON.stringify(list.slice(0, 3))); } catch { /* ignore */ } }
}

// ---------- Days ----------
const pad = n => String(n).padStart(2, '0');
export function dayKey(date = new Date()) { return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`; }
export function daysAgo(n) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; }
export const todayCount = () => state.data.tasbeeh.hist[dayKey()] || 0;
export function streak() {
  const { hist } = state.data.tasbeeh, ring = state.data.settings.ring;
  let n = 0;
  for (let i = (hist[dayKey()] || 0) >= ring ? 0 : 1; i < 400; i++) {
    if ((hist[dayKey(daysAgo(i))] || 0) >= ring) n++; else break;
  }
  return n;
}

// ---------- Content lookups ----------
export function dhikr(id) {
  const d = C.dhikr.find(x => x.id === id);
  if (d) return d;
  if (id && id.startsWith('name-')) { const n = +id.slice(5); if (n >= 1 && n <= 99) return nameDhikr[n - 1]; }
  return null;
}
export function adhkarFor(set) {
  return C.adhkar.filter(a => a.sets.includes(set)).map(a => {
    const o = set === 'e' ? (a.e || {}) : {};
    return { id: a.id, t: o.t || a.t, tu: o.tu || a.tu, ar: o.ar || a.ar, tr: o.tr || a.tr, en: o.en || a.en, ur: o.ur || a.ur, src: a.src, note: a.note, n: a.n };
  });
}
export function findRecitation(id) {
  for (const list of [C.umrahDuas, C.duas, C.salahDuas, C.surahs]) { const r = list.find(x => x.id === id); if (r) return r; }
  const a = C.adhkar.find(x => x.id === id);
  return a ? adhkarFor('m').find(x => x.id === id) || a : null;
}
/** Days since 1 Jan 0001 (Gregorian), like Calendar.ordinality(of: .day, in: .era), so the dua matches the iPhone's. */
export function duaOfTheDay(date = new Date()) {
  const duas = C.duas.filter(d => !(d.cat || []).includes('marriage'));
  const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  const ord = 719162 + local + 1;
  return duas[ord % duas.length];
}

// ---------- Tasbeeh counter ----------
const t = () => state.data.tasbeeh;
export const currentDhikr = () => dhikr(t().id) || C.dhikr[0];
export const currentSet = () => C.tasbeehSets.find(s => s.id === t().seq) || null;
export const beadCount = () => (t().target >= 10 && t().target <= 40 ? t().target : 33);
export function roundLabel() {
  const set = currentSet();
  if (set) return `ROUND ${t().step + 1} / ${set.steps.length}`;
  return t().target > 0 ? `ROUND ${t().rounds + 1}` : 'FREE COUNT';
}
export const canUndo = () => t().count > 0 || t().rounds > 0 || t().step > 0;

export function startDhikr(id, target) {
  const d = dhikr(id); if (!d) return;
  update(data => Object.assign(data.tasbeeh, { id, target: target ?? d.target, count: 0, rounds: 0, seq: '', step: 0 }));
}
function parkCurrent(data) {
  const x = data.tasbeeh;
  if (x.seq) return;
  if (x.count > 0 || x.rounds > 0) x.held[x.id] = { count: x.count, rounds: x.rounds, target: x.target };
  else delete x.held[x.id];
}
/** Opens a dhikr where it was left, parking the current one first. */
export function resumeDhikr(id) {
  update(data => {
    parkCurrent(data);
    const x = data.tasbeeh;
    if (id === x.id && !x.seq) return;
    const h = x.held[id];
    if (h && dhikr(id)) {
      Object.assign(x, { id, count: h.count, rounds: h.rounds, target: h.target, seq: '', step: 0 });
      delete x.held[id];
    } else {
      const d = dhikr(id); if (!d) return;
      Object.assign(x, { id, target: d.target, count: 0, rounds: 0, seq: '', step: 0 });
    }
  });
}
export const setTarget = n => startDhikr(t().id, n);
export function startSequence(id) {
  const set = C.tasbeehSets.find(s => s.id === id); if (!set) return;
  update(data => { parkCurrent(data); Object.assign(data.tasbeeh, { seq: id, step: 0, count: 0, rounds: 0, id: set.steps[0].id, target: set.steps[0].n }); });
}
export function resetCount() { const set = currentSet(); if (set) startSequence(set.id); else startDhikr(t().id, t().target); }

function bump(data, id, n) {
  const k = dayKey(), x = data.tasbeeh;
  x.total = Math.max(0, x.total + n);
  x.hist[k] = Math.max(0, (x.hist[k] || 0) + n);
  x.per[id] = Math.max(0, (x.per[id] || 0) + n);
}
/** One count. Returns {kind: 'round'|'sequence'|'goal', dhikrId, count, rounds, nextName} or null. */
export function countTap() {
  const goal = state.data.settings.goal, before = todayCount();
  let result = null;
  update(data => {
    const x = data.tasbeeh, id = x.id;
    x.count += 1;
    bump(data, id, 1);
    const reachedGoal = before < goal && (x.hist[dayKey()] || 0) >= goal;
    if (!(x.target > 0 && x.count >= x.target)) {
      if (reachedGoal) result = { kind: 'goal', dhikrId: id, count: goal, rounds: x.rounds };
      return;
    }
    const done = x.target;
    x.last = { id, n: done };
    x.count = 0;
    let kind = 'round', next = null;
    const set = C.tasbeehSets.find(s => s.id === x.seq);
    if (set) {
      if (x.step < set.steps.length - 1) { x.step += 1; next = dhikr(set.steps[x.step].id)?.en; }
      else { x.step = 0; x.rounds += 1; kind = 'sequence'; }
      x.id = set.steps[x.step].id; x.target = set.steps[x.step].n;
    } else x.rounds += 1;
    result = { kind, dhikrId: id, count: done, rounds: x.rounds, nextName: next };
  });
  return result;
}
export function undo() {
  update(data => {
    const x = data.tasbeeh, set = C.tasbeehSets.find(s => s.id === x.seq);
    if (x.count > 0) x.count -= 1;
    else if (set && (x.step > 0 || x.rounds > 0)) {
      if (x.step > 0) x.step -= 1; else { x.rounds -= 1; x.step = set.steps.length - 1; }
      x.id = set.steps[x.step].id; x.target = set.steps[x.step].n; x.count = x.target - 1;
    } else if (!set && x.rounds > 0 && x.target > 0) { x.rounds -= 1; x.count = x.target - 1; }
    else return;
    bump(data, x.id, -1);
  });
}
export function swipeDhikr(dir) {
  const cur = t().id;
  const list = cur.startsWith('name-') ? nameDhikr : C.dhikr;
  const i = Math.max(0, list.findIndex(d => d.id === cur));
  resumeDhikr(list[(i + dir + list.length) % list.length].id);
}

/** How the bead loop lights up for a count (see BeadGlow in CounterView.swift). */
export function beadGlow(shown, target, n, roundDone) {
  const g = { lit: 0, level: 1, restLevel: 0, imam: false };
  if (shown <= 0 || n <= 0) return g;
  if (target > n && shown >= target && (target - 1) % n === 0) return { lit: n, level: (target - 1) / n, restLevel: (target - 1) / n, imam: true };
  const lap = Math.floor((shown - 1) / n);
  g.lit = (shown - 1) % n + 1; g.level = lap + 1; g.restLevel = lap;
  if (roundDone && target <= n) { g.lit = n; g.level = 1; g.restLevel = 0; }
  if (target > n && shown >= target) g.imam = true;
  return g;
}

export function virtue(id, sequence) {
  if (sequence) return ['Whoever glorifies Allah 33 times, praises Him 33 times and declares His greatness 33 times after each prayer, his sins are forgiven even if they are like the foam of the sea.', 'Sahih Muslim 597'];
  if (id.startsWith('name-')) return ['Allah has ninety-nine names; whoever learns and preserves them will enter Paradise.', 'Sahih al-Bukhari 2736'];
  switch (id) {
    case 'subhanallah': case 'alhamdulillah': return ['Alhamdulillah fills the scale, and SubhanAllah and Alhamdulillah fill what is between the heavens and the earth.', 'Sahih Muslim 223'];
    case 'allahuakbar': return ['The words most beloved to Allah are four: SubhanAllah, Alhamdulillah, La ilaha illallah and Allahu Akbar.', 'Sahih Muslim 2137'];
    case 'tahlil': return ['The best remembrance is La ilaha illallah.', "Jami' at-Tirmidhi 3383 (hasan)"];
    case 'istighfar': return ["The Prophet ﷺ said: By Allah, I seek Allah's forgiveness and turn to Him in repentance more than seventy times a day.", 'Sahih al-Bukhari 6307'];
    case 'salawat': return ['Whoever sends blessings upon me once, Allah sends blessings upon him tenfold.', 'Sahih Muslim 408'];
    case 'hawqala': return ['La hawla wa la quwwata illa billah is a treasure from the treasures of Paradise.', 'Sahih al-Bukhari 6384'];
    case 'tasbih-full': return ['Two words light on the tongue, heavy on the scale and beloved to the Most Merciful.', 'Sahih al-Bukhari 6406'];
    default: return ['So remember Me; I will remember you.', "Qur'an 2:152"];
  }
}
export const PRAISE = ['MashaAllah!', 'May Allah accept it', 'Beautifully done', 'SubhanAllah, well done', 'Keep shining'];

// ---------- Adhkar (resets each day) ----------
export const adhkarCount = key => (state.data.adhkarDay === dayKey() ? state.data.adhkarProgress[key] || 0 : 0);
export function adhkarDone(set) {
  const items = adhkarFor(set), today = dayKey();
  let done = 0;
  for (const it of items) {
    if (it.id === 's-mulk') { if (state.data.mulkDay === today) done++; }
    else if (adhkarCount(`${set}:${it.id}`) >= (it.n || 1)) done++;
  }
  return { done, total: items.length };
}
export function adhkarTap(set, id, n) {
  update(data => {
    const today = dayKey();
    if (data.adhkarDay !== today) { data.adhkarDay = today; data.adhkarProgress = {}; }
    const k = `${set}:${id}`, cur = data.adhkarProgress[k] || 0;
    data.adhkarProgress[k] = cur >= n ? 0 : cur + 1;
  });
}

// ---------- Favourites, checklist ----------
export const isFav = id => state.data.favourites.includes(id);
export function toggleFav(id) {
  update(d => { const i = d.favourites.indexOf(id); if (i >= 0) d.favourites.splice(i, 1); else d.favourites.push(id); });
}

// ---------- Prayer settings ----------
export const deviceTZ = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export function methodKey() {
  const s = state.data.settings;
  if (s.method !== 'auto') return s.method;
  const tz = s.location?.tz || deviceTZ();
  if (['Asia/Karachi', 'Asia/Kolkata', 'Asia/Calcutta', 'Asia/Dhaka'].includes(tz)) return 'karachi';
  if (['Asia/Riyadh', 'Asia/Qatar', 'Asia/Kuwait', 'Asia/Muscat'].includes(tz)) return 'umm';
  if (tz === 'Asia/Dubai') return 'dubai';
  if (tz === 'Africa/Cairo') return 'egypt';
  return tz.startsWith('America/') ? 'isna' : 'mwl';
}
export function asrFactor() {
  const s = state.data.settings;
  if (s.asr !== 'auto') return s.asr === 'hanafi' ? 2 : 1;
  const tz = s.location?.tz || deviceTZ();
  return ['Asia/Karachi', 'Asia/Kolkata', 'Asia/Calcutta', 'Asia/Dhaka', 'Europe/Istanbul'].includes(tz) ? 2 : 1;
}
