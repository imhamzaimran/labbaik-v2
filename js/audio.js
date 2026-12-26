// Sheikh Abdurrahman As-Sudais, ayah by ayah, from EveryAyah.com (192 kbps), as in the iPhone app.
// Ayah 0 is the bismillah before a surah (Al-Fatihah 1:1). Downloaded ayahs play from the browser's cache.
import { quran } from './quran-data.js';

export const RECITER = 'Sheikh Abdurrahman As-Sudais';
const FOLDER = 'Abdurrahmaan_As-Sudais_192kbps';
export const AUDIO_CACHE = 'labbaik-audio-sudais';
const file = (s, a) => `${String(s).padStart(3, '0')}${String(a).padStart(3, '0')}.mp3`;
export const remote = (s, a) => `https://everyayah.com/data/${FOLDER}/${file(s, a)}`;

const listeners = new Set();
export const player = {
  surah: 0, ayah: 0, isPlaying: false, isLoading: false, error: null, repeatAyah: false, elapsed: 0, duration: 0,
  get active() { return this.surah > 0; },
};
export function onPlayer(fn) { listeners.add(fn); return () => listeners.delete(fn); }
let emitQueued = false;
function emit() {
  if (emitQueued) return;
  emitQueued = true;
  requestAnimationFrame(() => { emitQueued = false; for (const l of listeners) l(); });
}
const clockListeners = new Set();
export function onClock(fn) { clockListeners.add(fn); return () => clockListeners.delete(fn); }

const audio = new Audio();
audio.preload = 'auto';
const next = new Audio();        // the following ayah, loaded ahead so there is no gap
next.preload = 'auto';
let nextFor = null;              // [s, a] that `next` holds
let objectURLs = [];

audio.addEventListener('playing', () => { player.isPlaying = true; player.isLoading = false; emit(); });
audio.addEventListener('pause', () => { player.isPlaying = false; emit(); });
audio.addEventListener('waiting', () => { player.isLoading = true; emit(); });
audio.addEventListener('canplay', () => { player.isLoading = false; emit(); });
audio.addEventListener('timeupdate', () => {
  player.elapsed = audio.currentTime || 0;
  player.duration = isFinite(audio.duration) ? audio.duration : 0;
  for (const l of clockListeners) l();
  if (player.duration && player.duration - player.elapsed < 8) queueNext();
});
audio.addEventListener('ended', finished);
audio.addEventListener('error', () => {
  if (!audio.src) return;
  audio.pause();
  player.isLoading = false; player.isPlaying = false;
  player.error = navigator.onLine === false
    ? "You're offline. Download this surah's recitation in the reader to listen offline."
    : "Couldn't play the recitation. Check your internet connection and try again.";
  emit();
});

/** The ayah after (s, a), moving into the next surah (with its bismillah); null after An-Nas. */
export function after(s, a) {
  const surah = quran()?.surahs[s - 1];
  if (!surah) return null;
  if (a < surah.a.length) return [s, a + 1];
  if (s >= 114) return null;
  return [s + 1, s + 1 === 9 ? 1 : 0];
}

async function srcFor(s, a) {
  const [fs, fa] = a === 0 ? [1, 1] : [s, a];
  const url = remote(fs, fa);
  try {
    const cache = await caches.open(AUDIO_CACHE);
    const hit = await cache.match(url);
    if (hit) { const u = URL.createObjectURL(await hit.blob()); objectURLs.push(u); return u; }
  } catch { /* no Cache API here */ }
  return url;
}
function tidyURLs() { while (objectURLs.length > 4) URL.revokeObjectURL(objectURLs.shift()); }

let loadToken = 0;
async function load(s, a, autoplay) {
  const token = ++loadToken;
  player.surah = s; player.ayah = a; player.elapsed = 0; player.duration = 0; player.error = null;
  player.isLoading = autoplay;
  emit();
  updateMediaSession();
  let src;
  if (nextFor && nextFor[0] === s && nextFor[1] === a && next.src) src = next.src;
  else src = await srcFor(s, a);
  if (token !== loadToken) return;
  nextFor = null;
  audio.src = src;
  tidyURLs();
  if (autoplay) audio.play().catch(err => { if (err.name !== 'AbortError') { player.isLoading = false; emit(); } });
}
async function queueNext() {
  if (player.repeatAyah || nextFor) return;
  const n = after(player.surah, player.ayah);
  if (!n) return;
  nextFor = n;
  next.src = await srcFor(n[0], n[1]);
}
function finished() {
  if (player.repeatAyah) { audio.currentTime = 0; audio.play(); return; }
  const n = after(player.surah, player.ayah);
  if (!n) { stop(); return; }
  load(n[0], n[1], true);
}

/** Start a surah at an ayah. From ayah 1 the bismillah plays first (not for Al-Fatihah or At-Tawbah). */
export function play(s, from, bismillah = true) {
  unlock();
  load(s, bismillah && from === 1 && s !== 1 && s !== 9 ? 0 : from, true);
}
/** Put an ayah in the player without starting it; while reciting, jump there and keep playing. */
export function cue(s, a) {
  if (player.isPlaying) { play(s, a, false); return; }
  load(s, a, false);
}
export function toggle() {
  if (!player.active) return;
  if (audio.paused) { if (!audio.src) load(player.surah, player.ayah, true); else audio.play().catch(() => {}); }
  else audio.pause();
}
export function stop() {
  audio.pause(); audio.removeAttribute('src'); audio.load();
  next.removeAttribute('src'); nextFor = null;
  player.surah = 0; player.ayah = 0; player.isPlaying = false; player.isLoading = false; player.error = null;
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
  emit();
}
export function nextAyah() { const n = after(player.surah, player.ayah); if (n) load(n[0], n[1], true); else stop(); }
export function previous() {
  if (!player.active) return;
  const q = quran();
  if (player.ayah > 1) load(player.surah, player.ayah - 1, true);
  else if (player.surah > 1) load(player.surah - 1, q.surahs[player.surah - 2].a.length, true);
  else load(player.surah, player.ayah, true);
}
export function seek(fraction) {
  if (!player.duration) return;
  audio.currentTime = player.duration * Math.min(Math.max(fraction, 0), 1);
}
export function setRepeat(on) { player.repeatAyah = on; if (on) { next.removeAttribute('src'); nextFor = null; } emit(); }

// iOS only lets audio start from a tap; prime the second player in the same tap.
let unlocked = false;
function unlock() {
  if (unlocked) return;
  unlocked = true;
  next.muted = true;
  next.play().then(() => { next.pause(); next.muted = false; }).catch(() => { next.muted = false; });
}

function updateMediaSession() {
  if (!('mediaSession' in navigator)) return;
  const s = quran()?.surahs[player.surah - 1];
  if (!s) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: player.ayah === 0 ? `${s.name} · Bismillah` : `${s.name} · Ayah ${player.ayah}`,
    artist: RECITER, album: "The Holy Qur'an",
    artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
  });
}
if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession;
  ms.setActionHandler('play', () => toggle());
  ms.setActionHandler('pause', () => toggle());
  ms.setActionHandler('nexttrack', () => nextAyah());
  ms.setActionHandler('previoustrack', () => previous());
  try { ms.setActionHandler('stop', () => stop()); } catch { /* not supported */ }
}

// ---------- Downloads (for listening offline) ----------
export const downloads = { running: false, done: 0, total: 0, failed: 0, label: '', error: null };
let cancel = false;

export async function cachedCount(s) {
  try {
    const keys = await (await caches.open(AUDIO_CACHE)).keys();
    if (!s) return keys.length;
    const prefix = String(s).padStart(3, '0');
    return keys.filter(k => new URL(k.url).pathname.split('/').pop().startsWith(prefix)).length;
  } catch { return 0; }
}

/** Download a list of [s, a] pairs, four at a time. */
export async function download(pairs, label) {
  if (downloads.running) return;
  if (navigator.storage?.persist) { try { await navigator.storage.persist(); } catch { /* ignore */ } }
  const cache = await caches.open(AUDIO_CACHE);
  const have = new Set((await cache.keys()).map(r => r.url));
  const todo = pairs.map(([s, a]) => remote(s, a)).filter(u => !have.has(u));
  Object.assign(downloads, { running: true, done: pairs.length - todo.length, total: pairs.length, failed: 0, label, error: null });
  cancel = false;
  emit();
  let i = 0;
  const worker = async () => {
    while (i < todo.length && !cancel) {
      const url = todo[i++];
      try {
        const res = await fetch(url, { mode: 'cors' });
        if (!res.ok) throw new Error(res.status);
        await cache.put(url, res);
        downloads.done++;
      } catch (e) {
        downloads.failed++;
        if (e?.name === 'QuotaExceededError') { cancel = true; downloads.error = 'Not enough storage for more audio in this browser.'; }
      }
      emit();
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  downloads.running = false;
  if (!downloads.error && downloads.failed) downloads.error = `${downloads.failed} ayahs couldn't be downloaded. Try again to fetch them.`;
  emit();
}
export function pauseDownload() { cancel = true; }
export function surahPairs(n) {
  const s = quran().surahs[n - 1];
  const out = s.a.map((_, i) => [n, i + 1]);
  if (n !== 1 && n !== 9) out.push([1, 1]);
  return out;
}
export function allPairs() { return quran().surahs.flatMap(s => s.a.map((_, i) => [s.n, i + 1])); }
export async function deleteAudio() { try { await caches.delete(AUDIO_CACHE); } catch { /* ignore */ } emit(); }
export async function storageUsed() {
  try { const e = await navigator.storage.estimate(); return e.usage || 0; } catch { return 0; }
}
