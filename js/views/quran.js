// Qur'an tab: surah list, reader (ayah cards or continuous Mushaf), save points, Ramadan Khatam,
// the floating player button that stretches into a bar, and the full player.
import { h, icon, haptics, fmt, sheet, menu, onHold, searchField, sectionTitle, confirmBox, copyText, shareText, toast } from '../ui.js';
import { state, update, toApple, fromApple } from '../state.js';
import { push, pop, activeTab, topScreen } from '../router.js';
import { quran, loadQuran, BISMILLAH, arabicDigits, TOTAL, kIndex, kPlace, planEnd, kBehind, todayEnd, kLabel } from '../quran-data.js';
import * as A from '../audio.js';
import { player } from '../audio.js';
import { readerHero } from './common.js';

const surahOf = n => quran()?.surahs[n - 1];
const placeKey = p => `${p.s}:${p.a}`;
const isSavePoint = p => state.data.quranMarks.some(m => m.s === p.s && m.a === p.a);
const savePointIn = s => [...state.data.quranMarks].reverse().find(m => m.s === s);
const saveLabel = p => isSavePoint(p) ? 'Remove save point' : savePointIn(p.s) ? 'Move save point here' : 'Save point here';
function toggleSavePoint(p) {
  if (isSavePoint(p)) {
    update(d => { d.quranMarks = d.quranMarks.filter(m => !(m.s === p.s && m.a === p.a)); delete d.quranMarkTimes[placeKey(p)]; });
    haptics.select();
  } else {
    update(d => {
      for (const m of d.quranMarks) if (m.s === p.s) delete d.quranMarkTimes[placeKey(m)];
      d.quranMarks = d.quranMarks.filter(m => m.s !== p.s);
      d.quranMarks.push({ s: p.s, a: p.a });
      d.quranMarkTimes[placeKey(p)] = toApple(new Date());
    });
    haptics.success();
  }
}
function continueAfter(p) {
  const s = surahOf(p.s); if (!s) return p;
  if (p.a < s.a.length) return { s: p.s, a: p.a + 1 };
  return p.s < 114 ? { s: p.s + 1, a: 1 } : p;
}
function ayahText(p) {
  const s = surahOf(p.s); if (!s) return '';
  const a = s.a[p.a - 1], set = state.data.settings, parts = [a[0]];
  if (set.showEnglish && a[1]) parts.push(a[1]);
  if (set.showUrdu && a[2]) parts.push(a[2]);
  parts.push(`Qur'an ${s.name} ${p.s}:${p.a}`);
  return parts.join('\n\n');
}
function ayahMenu(x, y, p) {
  menu(x, y, [
    { label: saveLabel(p), icon: isSavePoint(p) ? 'bookmark' : 'bookmark', run: () => toggleSavePoint(p) },
    { label: 'Recite from here', icon: 'play', run: () => A.play(p.s, p.a) },
    { label: 'Copy', icon: 'copy', run: () => copyText(ayahText(p)) },
    { label: 'Share', icon: 'share', run: () => shareText(ayahText(p)) },
  ]);
}

// ---------- Home ----------
export function quranRoot() {
  let query = '';
  return {
    title: "Qur'an", large: true,
    build: screen => {
      if (!quran()) {
        loadQuran().then(() => screen.rerender()).catch(() => { screen.failed = true; screen.rerender(); });
        return [h('div', { class: 'large-title-text' }, "Qur'an"),
          h('div', { class: 'muted center', style: { padding: '60px 0' } }, screen.failed ? "The Qur'an couldn't be loaded. Check your connection once, then it stays offline." : "Loading the Qur'an…")];
      }
      const q = quran();
      const listEl = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } });
      const top = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
        readerHero("THE HOLY QUR'AN · القرآن الكريم", "The Holy Qur'an", 'القرآن الكريم', '114 surahs · 6,236 ayahs'),
        khatamCard(),
        continueCard(),
        state.data.quranMarks.length ? savePointsList() : null,
        sectionTitle('Surahs', 'سورتیں'));
      const draw = () => {
        const s = query.trim().toLowerCase();
        const fold = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const list = q.surahs.filter(x => !s || String(x.n) === s || [x.name, x.ur, x.ar].some(v => v.toLowerCase().includes(s)) || fold(x.name).includes(fold(s)));
        top.hidden = !!s;
        listEl.replaceChildren(...list.map(surahRow), ...(list.length ? [] : [h('div', { class: 'muted center', style: { paddingTop: '30px' } }, `No surah matches “${query.trim()}”`)]));
      };
      draw();
      return [
        h('div', { class: 'large-title-text' }, "Qur'an"),
        searchField('Surah name or number', query, v => { query = v; draw(); }),
        top, listEl,
        h('div', { class: 'foot-note', style: { fontSize: '11px' } }, `Text, font and translations: ${q.source}`),
      ];
    },
    onShow: screen => {
      miniPlayer.refresh();
      screen.offPlayer = A.onPlayer(() => {
        for (const b of screen.el.querySelectorAll('.play-round[data-s]')) {
          const n = +b.dataset.s, current = player.surah === n, playing = current && player.isPlaying;
          b.classList.toggle('on', current);
          b.replaceChildren(current && player.isLoading ? icon('reset', 'spin') : icon(playing ? 'pause' : 'play'));
        }
      });
    },
    onHide: screen => screen.offPlayer?.(),
  };
}

function surahRow(s) {
  const current = player.surah === s.n, playing = current && player.isPlaying;
  return h('div', { class: 'surah-wrap' },
    h('button', { class: 'surah-row pressable', onclick: () => openReader(s.n) },
      h('span', { class: 'surah-num tnum' }, s.n),
      h('div', { class: 'row-text' }, h('div', { class: 'row-title' }, s.name), h('div', { class: 'row-sub' }, `${s.a.length} ayahs · ${s.ur}`)),
      h('span', { class: 'ar' }, s.ar),
      h('span', { style: { width: '46px', flex: 'none' } })),
    h('button', { class: 'play-round' + (current ? ' on' : ''), 'data-s': s.n, 'aria-label': playing ? `Pause ${s.name}` : current ? `Resume ${s.name}` : `Recite ${s.name}`,
      onclick: () => { if (current) A.toggle(); else { A.play(s.n, 1); haptics.select(); } } },
      current && player.isLoading ? icon('reset', 'spin') : icon(playing ? 'pause' : 'play')));
}

function continueCard() {
  const last = state.data.quranLast, s = last && surahOf(last.s);
  if (!s) return null;
  return h('button', { class: 'group row pressable', style: { padding: '14px' }, onclick: () => openReader(s.n, { start: last.a }) },
    h('span', { class: 'tile goldfill' }, icon('book')),
    h('div', { class: 'row-text' }, h('div', { class: 'gold', style: { fontSize: '12px', fontWeight: 600 } }, 'Continue reading'), h('div', { class: 'row-title' }, `${s.name} · Ayah ${last.a}`)),
    icon('right', 'chev'));
}

function relTime(appleSecs) {
  const d = fromApple(appleSecs), diff = (Date.now() - d) / 1000;
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (diff < 60) return 'now';
  if (diff < 3600) return rtf.format(-Math.round(diff / 60), 'minute');
  if (diff < 86400) return rtf.format(-Math.round(diff / 3600), 'hour');
  if (diff < 86400 * 30) return rtf.format(-Math.round(diff / 86400), 'day');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function savePointsList() {
  // Older versions allowed several in a surah: keep only the newest of each.
  const seen = new Set(), marks = [];
  for (const m of [...state.data.quranMarks].reverse()) if (!seen.has(m.s)) { seen.add(m.s); marks.push(m); }
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
    sectionTitle('Save points', 'محفوظ مقامات'),
    h('div', { class: 'group' }, marks.map(m => {
      const s = surahOf(m.s); if (!s || m.a < 1 || m.a > s.a.length) return null;
      const t = state.data.quranMarkTimes[placeKey(m)];
      const el = h('button', { class: 'row', onclick: () => { const n = continueAfter(m); openReader(n.s, { start: n.a, focus: n.a }); } },
        h('span', { class: 'tile soft', style: { borderRadius: '50%', width: '34px', height: '34px' } }, icon('bookmarkFill')),
        h('div', { class: 'row-text' },
          h('div', { style: { display: 'flex', gap: '6px', alignItems: 'baseline' } }, h('span', { class: 'row-title', style: { fontSize: '15px' } }, `${s.name} · Ayah ${m.a}`), t ? h('span', { class: 'dim', style: { fontSize: '11.5px' } }, relTime(t)) : null),
          h('div', { class: 'quran muted', style: { fontSize: '17px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, s.a[m.a - 1][0])),
        icon('right', 'chev'));
      onHold(el, (x, y) => menu(x, y, [{ label: 'Remove save point', icon: 'bookmark', danger: true, run: () => toggleSavePoint(m) }]));
      return el;
    })));
}

// ---------- Reader ----------
let showTranslations = localStorage.getItem('labbaik.quranTranslations') !== '0';

export function openReader(n, { start = null, focus = null } = {}) {
  const r = { n, start, focus, firstN: n };
  push({
    title: () => surahOf(r.n)?.name || '',
    right: screen => {
      const playing = player.surah === r.n && player.isPlaying;
      return h('div', { class: 'glass-group' },
        h('button', { 'aria-label': playing ? 'Pause recitation' : 'Play recitation', onclick: () => {
          if (player.surah === r.n) A.toggle(); else A.play(r.n, Math.max(topAyah(screen) || 1, 1));
        } }, icon(playing ? 'pause' : 'play')),
        h('button', { 'aria-label': showTranslations ? 'Hide translations' : 'Show translations', style: { opacity: showTranslations ? 1 : 0.55 },
          onclick: () => { showTranslations = !showTranslations; localStorage.setItem('labbaik.quranTranslations', showTranslations ? '1' : '0'); screen.rerender(); } }, icon('translate')),
        h('button', { 'aria-label': 'More', onclick: e => readerMore(e, screen, r) }, icon('more')));
    },
    build: screen => readerBody(screen, r),
    afterRender: screen => {
      screen.reader = r;
      if (r.start != null) {
        const a = r.start; r.start = null;
        requestAnimationFrame(() => scrollToAyah(screen, a, false));
      }
    },
    onShow: screen => {
      screen.offPlayer = A.onPlayer(() => playerChanged(screen, r));
      screen.onScroll = () => { clearTimeout(screen.saveTimer); screen.saveTimer = setTimeout(() => rememberPlace(screen, r), 600); };
      screen.el.addEventListener('scroll', screen.onScroll, { passive: true });
      miniPlayer.refresh();
    },
    onHide: screen => { screen.offPlayer?.(); screen.el.removeEventListener('scroll', screen.onScroll); rememberPlace(screen, r); },
  });
}

function readerMore(e, screen, r) {
  const b = e.currentTarget.getBoundingClientRect();
  A.cachedCount(r.n).then(have => {
    const s = surahOf(r.n), need = s.a.length;
    menu(b.left + b.width / 2, b.bottom, [
      { label: state.data.settings.quranLayout === 'mushaf' ? 'Ayah by ayah' : 'Continuous text', icon: 'book', run: () => update(d => { d.settings.quranLayout = d.settings.quranLayout === 'mushaf' ? 'ayah' : 'mushaf'; }) },
      have >= need
        ? { label: 'Audio saved offline ✓', icon: 'check', run: () => toast('This surah plays offline') }
        : { label: A.downloads.running ? 'Downloading…' : `Save audio offline`, icon: 'download', run: () => { if (!A.downloads.running) { A.download(A.surahPairs(r.n), s.name); toast(`Saving ${s.name} for offline listening`); } } },
    ]);
  });
}

function readerBody(screen, r) {
  const s = surahOf(r.n);
  if (!s) return [];
  const mushaf = state.data.settings.quranLayout === 'mushaf';
  return [
    surahHeader(s),
    mushaf ? mushafText(s, r) : s.a.map((a, i) => ayahRow(s.n, i + 1, a, s.n === r.firstN && r.focus === i + 1)),
    h('div', { class: 'nav-pair' },
      s.n > 1 ? navButton('‹ Previous', s.n - 1, screen, r) : null,
      s.n < 114 ? navButton('Next surah ›', s.n + 1, screen, r) : null),
  ];
}
function navButton(label, to, screen, r) {
  return h('button', { class: 'pressable', onclick: () => go(screen, r, to) }, h('small', null, label), h('b', null, surahOf(to)?.name));
}
function go(screen, r, to) {
  rememberPlace(screen, r);
  haptics.select();
  r.n = to; r.focus = null;
  screen.el.scrollTop = 0;
  screen.rerender();
  screen.el.querySelector('.nav-title').textContent = surahOf(to).name;
}

function surahHeader(s) {
  return h('div', { class: 'surah-head' },
    h('div', { class: 'eyebrow' }, `SURAH ${s.n} · ${s.a.length} AYAHS`),
    h('div', { class: 'ar' }, s.ar),
    h('div', { style: { fontSize: '15px', fontWeight: 500 } }, `${s.name} · ${s.ur}`),
    s.n !== 1 && s.n !== 9 ? h('div', { class: 'bism' }, BISMILLAH) : null);
}

function ayahRow(sn, num, a, focused) {
  const set = state.data.settings, p = { s: sn, a: num }, marked = isSavePoint(p);
  const reciting = player.surah === sn && player.ayah === num;
  const el = h('div', { class: 'panel ayah' + (reciting ? ' reciting' : '') + (focused ? ' focused' : ''), 'data-a': num, style: { padding: '16px' } },
    h('div', { class: 'ayah-top' },
      h('span', { class: 'ayah-ref' }, `${sn}:${num}`),
      focused ? h('span', { class: 'continue-tag' }, 'Continue here ↴') : null,
      h('span', { class: 'spacer' }),
      h('button', { class: 'icon-btn play-btn' + (reciting ? ' on' : ''), 'aria-label': reciting ? 'Pause' : 'Recite from this ayah',
        onclick: () => { if (player.surah === sn && player.ayah === num) A.toggle(); else { A.play(sn, num); haptics.select(); } } },
        icon(reciting ? (player.isPlaying ? 'speaker' : 'pause') : 'play')),
      h('button', { class: 'icon-btn' + (marked ? ' on' : ''), 'aria-label': marked ? 'Remove save point' : 'Save point at this ayah', onclick: () => toggleSavePoint(p) }, icon(marked ? 'bookmarkFill' : 'bookmark'))),
    h('div', { class: 'ayah-ar' }, `${a[0]} ${arabicDigits(num)}`),
    showTranslations && set.showEnglish && a[1] ? h('div', { class: 'en' }, a[1]) : null,
    showTranslations && set.showUrdu && a[2] ? h('div', { class: 'ur' }, a[2]) : null);
  onHold(el, (x, y) => ayahMenu(x, y, p));
  return el;
}

/** Continuous layout: the whole surah as flowing text, like a printed Mushaf. */
function mushafText(s, r) {
  const set = state.data.settings;
  const tap = (e, num) => { haptics.select(); A.cue(s.n, num); };
  const span = num => {
    const cls = 'a' + (player.surah === s.n && player.ayah === num ? ' reciting' : '') + (s.n === r.firstN && r.focus === num ? ' focused' : '');
    const el = h('span', { class: cls, 'data-a': num, onclick: e => tap(e, num) }, `${s.a[num - 1][0]}\u00A0${arabicDigits(num)}`);
    onHold(el, (x, y) => { el.classList.add('held'); ayahMenu(x, y, { s: s.n, a: num }); setTimeout(() => el.classList.remove('held'), 1200); });
    return el;
  };
  if (showTranslations) {
    return s.a.map((a, i) => h('div', { class: 'mushaf-block' },
      h('div', { class: 'mushaf' }, span(i + 1)),
      h('div', { class: 'trans' },
        (set.showEnglish || !set.showUrdu) && a[1] ? h('div', null, a[1]) : null,
        set.showUrdu && a[2] ? h('div', { class: 'ur' }, a[2]) : null),
      i + 1 < s.a.length ? h('div', { class: 'center', style: { color: 'rgba(219,166,79,.35)', fontSize: '10px', paddingTop: '12px' } }, '———') : null));
  }
  const p = h('div', { class: 'mushaf' });
  s.a.forEach((_, i) => { p.append(span(i + 1)); if (i + 1 < s.a.length) p.append(' '); });
  return p;
}

/** The first ayah whose top is on screen, under the nav bar. */
function topAyah(screen) {
  const navH = screen.el.querySelector('.navbar')?.offsetHeight || 0;
  const els = screen.el.querySelectorAll('[data-a]');
  const top = screen.el.getBoundingClientRect().top + navH;
  for (const el of els) { const b = el.getBoundingClientRect(); if (b.bottom > top + 10) return +el.dataset.a; }
  return null;
}
function scrollToAyah(screen, a, smooth) {
  const el = screen.el.querySelector(`[data-a="${a}"]`);
  if (!el) return;
  const navH = screen.el.querySelector('.navbar')?.offsetHeight || 0;
  const y = el.getBoundingClientRect().top - screen.el.getBoundingClientRect().top + screen.el.scrollTop - navH - 8;
  screen.el.scrollTo({ top: Math.max(0, y), behavior: smooth ? 'smooth' : 'auto' });
}
function rememberPlace(screen, r) {
  if (!quran()) return;
  const a = screen.el.scrollTop < 60 ? 1 : (topAyah(screen) || 1);
  const place = { s: r.n, a: Math.max(a, 1) };
  const last = state.data.quranLast;
  const k = state.data.khatam;
  let khatamMove = false;
  if (k && k.read < TOTAL) { const reached = kIndex(place); khatamMove = reached > k.read && reached <= k.read + 400; }
  if (last && last.s === place.s && last.a === place.a && !khatamMove) return;
  update(d => {
    d.quranLast = place;
    if (khatamMove) d.khatam.read = kIndex(place);
  }, { quiet: true });
}

let lastPlayed = '';
function playerChanged(screen, r) {
  // Follow the recitation into the next surah.
  if (player.surah && player.surah !== r.n && lastPlayed.startsWith(r.n + ':') && player.isPlaying) { go(screen, r, player.surah); }
  const key = `${player.surah}:${player.ayah}`;
  const moved = key !== lastPlayed;
  lastPlayed = key;
  // Update highlights in place (no full redraw, so the scroll stays put).
  for (const el of screen.el.querySelectorAll('[data-a]')) {
    const on = player.surah === r.n && +el.dataset.a === player.ayah;
    el.classList.toggle('reciting', on);
    const b = el.querySelector?.('.play-btn');
    if (b) { b.classList.toggle('on', on); b.replaceChildren(icon(on ? (player.isPlaying ? 'speaker' : 'pause') : 'play')); }
  }
  const nr = screen.el.querySelector('.nav-right');
  if (nr) nr.replaceChildren(screen.spec.right(screen));
  if (moved) screen.scrolledTo = null;
  if (player.isPlaying && player.surah === r.n && player.ayah > 0 && screen.scrolledTo !== key) { screen.scrolledTo = key; scrollToAyah(screen, player.ayah, true); }
}

// ---------- Khatam ----------
const dayStart = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
function kDay(k, date = new Date()) { return Math.round((dayStart(date) - dayStart(fromApple(k.start))) / 86400000) + 1; }
function kDate(day, k) { const d = dayStart(fromApple(k.start)); d.setDate(d.getDate() + day - 1); return d; }
function hijriParts(d) {
  const p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
  return { m: +p.find(x => x.type === 'month').value, d: +p.find(x => x.type === 'day').value };
}
/** The next 1 Ramadan (Umm al-Qura), or this Ramadan's first day if Ramadan has begun. */
function ramadanStart(now = new Date()) {
  try {
    const d = dayStart(now);
    const cur = hijriParts(d);
    if (cur.m === 9) { d.setDate(d.getDate() - (cur.d - 1)); return d; }
    for (let i = 0; i < 400; i++) { d.setDate(d.getDate() + 1); const hp = hijriParts(d); if (hp.m === 9 && hp.d === 1) return d; }
  } catch { /* no Hijri calendar */ }
  return dayStart(now);
}
const fmtDay = (d, opts) => d.toLocaleDateString('en-GB', opts);

function khatamCard() {
  const k = state.data.khatam;
  let headline = 'Complete the Qur\'an in 29 days';
  if (k) {
    const d = kDay(k);
    if (k.read >= TOTAL) headline = 'Khatam complete · MashaAllah';
    else if (d < 1) headline = `Starts ${fmtDay(kDate(1, k), { weekday: 'short', day: 'numeric', month: 'short' })}`;
    else if (d > k.days) headline = 'Challenge ended';
    else { const left = Math.max(todayEnd(k, d) - k.read, 0); headline = left === 0 ? `Day ${d} · today's portion done` : `Day ${d} · ${left} ayahs to read today`; }
  }
  return h('button', { class: 'group pressable', style: { padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px', textAlign: 'left', width: '100%' }, onclick: openKhatam },
    h('div', { class: 'row', style: { padding: 0, minHeight: 0 } },
      h('span', { class: 'tile goldfill' }, icon('moonStars')),
      h('div', { class: 'row-text' }, h('div', { class: 'gold', style: { fontSize: '12px', fontWeight: 600 } }, 'Ramadan Khatam · ختم القرآن'), h('div', { class: 'row-title' }, headline)),
      icon('right', 'chev')),
    k ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
      h('div', { class: 'progress' }, h('i', { style: { width: `${k.read / TOTAL * 100}%` } })),
      h('div', { class: 'muted', style: { fontSize: '12.5px' } }, `${fmt(k.read)} of ${fmt(TOTAL)} ayahs · ${Math.floor(k.read / TOTAL * 100)}%`)) : null);
}

function openKhatam() {
  push({
    title: 'Ramadan Khatam',
    right: () => state.data.khatam ? h('button', { class: 'glass-btn', 'aria-label': 'More', onclick: e => {
      const b = e.currentTarget.getBoundingClientRect();
      menu(b.left, b.bottom, [{ label: 'End challenge', icon: 'close', danger: true, run: () => confirmBox('End the Khatam challenge?', 'Your progress in it is removed. Your reading place and bookmarks stay.', 'End challenge', () => update(d => { delete d.khatam; })) }]);
    } }, icon('more')) : null,
    build: () => state.data.khatam ? khatamActive(state.data.khatam) : khatamSetup(),
  });
}
function khatamSetup() {
  const ram = ramadanStart();
  const start = d => { haptics.success(); update(x => { x.khatam = { start: toApple(dayStart(d)), days: 29, read: 0 }; }); };
  const choice = (title, note, gold, run) => h('button', { class: 'big-choice pressable' + (gold ? ' goldfill' : ''), onclick: run },
    h('div', { class: 'row-text' }, h('div', { style: { fontSize: '16px', fontWeight: 600 } }, title), h('div', { style: { fontSize: '12.5px', opacity: 0.75 } }, note)), icon('right'));
  return [
    readerHero('RAMADAN KHATAM · ختم القرآن', "The whole Qur'an in 29 days", 'خَتْمُ ٱلْقُرْآن',
      "Each day is the same amount of reading: a 29th of the Qur'an, a little more than one juz. Days in long-ayah surahs have fewer ayahs, days in Juz 'Amma more."),
    h('div', { class: 'group', style: { padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' } },
      h('div', { style: { fontSize: '16px', fontWeight: 600 } }, 'When do you want to start?'),
      choice('1 Ramadan', fmtDay(ram, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), true, () => start(ram)),
      choice('Today', 'Start now and finish in 29 days', false, () => start(new Date())),
      h('div', { class: 'dim', style: { fontSize: '12px' } }, '1 Ramadan is worked out with the Umm al-Qura calendar, so it can differ by a day from your local moon sighting. You can end the challenge and start it again any time.')),
    h('div', { class: 'muted center', style: { fontSize: '12.5px', padding: '0 10px' } }, "Your progress moves forward as you read in order in the Qur'an tab, and you can tick off each day yourself."),
  ];
}
function khatamActive(k) {
  const today = kDay(k), done = k.read >= TOTAL, pct = k.read / TOTAL;
  const next = kPlace(k.read), tEnd = todayEnd(k, today), behind = kBehind(k, today);
  const status = done ? 'Khatam complete · MashaAllah' : today < 1 ? (1 - today === 1 ? 'Starts tomorrow' : `Starts in ${1 - today} days`) : today > k.days ? 'The 29 days are over' : `Day ${today} of ${k.days}`;
  const C2 = 2 * Math.PI * 33.5;
  const ring = h('div', { class: 'k-ring', html: `<svg viewBox="0 0 74 74"><circle cx="37" cy="37" r="33.5" fill="none" stroke="#26221E" stroke-width="7"/><circle cx="37" cy="37" r="33.5" fill="none" stroke="#DBA64F" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C2 * pct} ${C2}"/></svg>` });
  ring.append(h('b', { class: 'tnum' }, `${Math.floor(pct * 100)}%`));
  const range = (a, b) => { const an = surahOf(a.s).name, bn = surahOf(b.s).name; return a.s === b.s ? `${an} ${a.a}–${b.a}` : `${an} ${a.a} → ${bn} ${b.a}`; };
  const rows = [];
  for (let d = 1; d <= k.days; d++) {
    const from = planEnd(d - 1, k.days), to = planEnd(d, k.days), dd = k.read >= to, partial = !dd && k.read > from, isToday = d === today;
    const first = kPlace(from), last = kPlace(to - 1);
    rows.push(h('div', { class: 'day-row' + (isToday ? ' today' : '') },
      h('button', { class: 'day-tick' + (dd ? ' done' : isToday ? ' today' : ''), 'aria-label': dd ? `Day ${d} read. Tap to untick.` : `Mark day ${d} as read`,
        onclick: () => { update(x => { x.khatam.read = dd ? from : Math.max(k.read, to); }); dd ? haptics.select() : haptics.success(); } }, dd ? icon('check') : String(d)),
      h('button', { class: 'row-text', style: { display: 'flex', alignItems: 'center', gap: '6px', textAlign: 'left' }, onclick: () => openReader(first.s, { start: first.a }) },
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' } },
            h('b', { style: { fontSize: '15px', fontWeight: 600 } }, `Day ${d}`),
            h('span', { class: 'dim', style: { fontSize: '12px' } }, fmtDay(kDate(d, k), { weekday: 'short', day: 'numeric', month: 'short' })),
            isToday ? h('span', { class: 'badge-now' }, 'TODAY') : null),
          h('div', { class: 'muted', style: { fontSize: '12.5px' } }, range(first, last)),
          partial ? h('div', { class: 'gold', style: { fontSize: '11.5px', fontWeight: 500 } }, `${k.read - from} of ${to - from} read`) : null),
        h('span', { class: 'dim tnum', style: { fontSize: '13px', fontWeight: 600 } }, to - from), icon('right', 'chev'))));
  }
  return [
    h('div', { class: 'group', style: { padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '8px' } },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '16px' } }, ring,
        h('div', null, h('div', { style: { fontSize: '18px', fontWeight: 700 } }, status),
          h('div', { class: 'muted', style: { fontSize: '13px' } }, `${fmt(k.read)} of ${fmt(TOTAL)} ayahs read`),
          h('div', { class: 'dim', style: { fontSize: '12px' } }, `${fmtDay(kDate(1, k), { day: 'numeric', month: 'short' })} – ${fmtDay(kDate(k.days, k), { day: 'numeric', month: 'short', year: 'numeric' })}`))),
      !done && today >= 1 && today <= k.days ? (k.read < tEnd
        ? h('div', { style: { fontSize: '14px' } }, `Today: read from ${kLabel(next)} to ${kLabel(kPlace(tEnd - 1))} · ${tEnd - k.read} ayahs`)
        : h('div', { style: { fontSize: '14px' } }, "Today's portion is done. Reading on gets you ahead for tomorrow.")) : null,
      !done && behind ? h('div', { style: { fontSize: '13px', color: 'var(--ember)' } }, `You're ${fmt(planEnd(today - 1, k.days) - k.read)} ayahs behind the plan, so today's portion is a little longer: what's left is shared equally over the days left. Keep going!`) : null,
      !done ? h('button', { class: 'gold-btn', onclick: () => openReader(next.s, { start: next.a }) }, icon('book'), k.read === 0 ? 'Start reading · Al-Fātihah' : `Continue from ${kLabel(next)}`) : null),
    sectionTitle('Daily plan', 'روزانہ کا منصوبہ'),
    h('div', { class: 'group' }, rows),
  ];
}

// ---------- Floating player ----------
export const miniPlayer = (() => {
  let el, open = false, foldTimer, ring, line, glyph, title, sub, pauseBtn;
  const C = 2 * Math.PI * 22;
  function build() {
    el = h('div', { class: 'miniplayer gone' });
    document.body.append(el);
    A.onPlayer(refresh);
    A.onClock(clock);
    addEventListener('labbaik:tab', refresh);
    onHold(el, (x, y) => menu(x, y, [
      { label: player.isPlaying ? 'Pause' : 'Play', icon: player.isPlaying ? 'pause' : 'play', run: () => A.toggle() },
      { label: 'Next ayah', icon: 'next', run: () => A.nextAyah() },
      { label: 'Stop', icon: 'stop', danger: true, run: () => A.stop() },
    ]));
  }
  function touch() { clearTimeout(foldTimer); foldTimer = setTimeout(() => { open = false; refresh(); }, 6000); }
  function stateIcon(pause) {
    if (player.isLoading) return icon('reset', 'spin');
    if (player.error) return icon('info');
    if (pause) return icon(player.isPlaying ? 'pause' : 'play');
    return icon(player.isPlaying ? 'wave' : 'play');
  }
  function refresh() {
    if (!el) build();
    const show = player.active && activeTab() === 'quran' && !document.body.classList.contains('hide-tabbar');
    el.classList.toggle('gone', !show);
    if (!show) return;
    el.classList.toggle('open', open);
    const s = surahOf(player.surah);
    const bubble = h('button', { class: 'mp-bubble', 'aria-label': (player.isPlaying ? 'Reciting ' : 'Paused at ') + `${s?.name}, ${player.ayah === 0 ? 'Bismillah' : 'ayah ' + player.ayah}`,
      onclick: () => { haptics.select(); open = true; refresh(); touch(); } },
      h('span', { html: `<svg class="ringsvg" viewBox="0 0 50 50"><circle cx="25" cy="25" r="22" fill="none" stroke="rgba(28,19,7,.18)" stroke-width="3"/><circle class="arc" cx="25" cy="25" r="22" fill="none" stroke="#1C1307" stroke-width="3" stroke-linecap="round" stroke-dasharray="0 ${C}"/></svg>` }),
      glyph = h('span', { class: 'glyph' }, stateIcon(false)));
    title = h('b', null, player.ayah === 0 ? `${s?.name} · Bismillah` : `${s?.name} · Ayah ${player.ayah}`);
    sub = h('span', { style: { color: player.error ? 'var(--ember)' : '' } }, player.error || 'Sheikh As-Sudais');
    line = h('i', { style: { width: '0%' } });
    const bar = h('div', { class: 'mp-bar' },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0, cursor: 'pointer' }, onclick: () => { nowPlaying(); touch(); } },
        h('span', { class: 'art' }, s?.ar || ''), h('div', { class: 'mp-text' }, title, sub)),
      pauseBtn = h('button', { 'aria-label': player.isPlaying ? 'Pause' : 'Play', onclick: () => { A.toggle(); touch(); } }, stateIcon(true)),
      h('button', { 'aria-label': 'Next ayah', onclick: () => { A.nextAyah(); touch(); } }, icon('next')),
      h('button', { 'aria-label': 'Fold the player', style: { opacity: 0.55, width: '26px' }, onclick: () => { open = false; refresh(); } }, icon('right')),
      h('div', { class: 'mp-line' }, line));
    el.replaceChildren(bubble, bar);
    ring = el.querySelector('.arc');
    clock();
  }
  function clock() {
    if (!el || el.classList.contains('gone')) return;
    const f = player.duration ? Math.min(player.elapsed / player.duration, 1) : 0;
    ring?.setAttribute('stroke-dasharray', `${C * f} ${C}`);
    if (line) line.style.width = f * 100 + '%';
  }
  return { refresh };
})();

/** The full player, like a music app's Now Playing. */
function nowPlaying() {
  sheet({
    full: true,
    content: (body, close) => {
      const draw = () => {
        const s = surahOf(player.surah);
        if (!s) { close(); return; }
        const set = state.data.settings, p = { s: s.n, a: Math.max(player.ayah, 1) }, marked = isSavePoint(p);
        const ayah = player.ayah >= 1 ? s.a[player.ayah - 1] : null;
        const fill = h('i'), times = [h('span'), h('span')];
        const track = h('div', { class: 'track' }, fill);
        const setClock = () => {
          const f = player.duration ? Math.min(player.elapsed / player.duration, 1) : 0;
          fill.style.width = f * 100 + '%';
          const t = x => `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, '0')}`;
          times[0].textContent = t(player.elapsed); times[1].textContent = player.duration ? '-' + t(player.duration - player.elapsed) : '--:--';
        };
        const seekAt = e => { const b = track.getBoundingClientRect(); A.seek((e.clientX - b.left) / b.width); };
        track.addEventListener('pointerdown', e => { track.setPointerCapture(e.pointerId); seekAt(e); });
        track.addEventListener('pointermove', e => { if (e.buttons) seekAt(e); });
        body.replaceChildren(h('div', { class: 'np' },
          h('div', { class: 'art-big' }, h('div', { style: { textAlign: 'center' } }, h('div', { style: { fontSize: '58px' } }, s.ar), h('div', { style: { fontSize: '13px', fontFamily: '-apple-system, sans-serif', fontWeight: 700, letterSpacing: '2px' } }, `SURAH ${s.n}`))),
          h('div', { style: { display: 'flex', alignItems: 'center', width: '100%' } },
            h('div', { style: { flex: 1 } }, h('h2', { style: { textAlign: 'left' } }, player.ayah === 0 ? `${s.name} · Bismillah` : `${s.name} · Ayah ${player.ayah}`), h('div', { class: 'muted', style: { fontSize: '14px' } }, A.RECITER)),
            player.ayah >= 1 ? h('button', { class: 'icon-btn' + (marked ? ' on' : ''), style: { width: '44px', height: '44px' }, 'aria-label': marked ? 'Remove bookmark' : 'Bookmark this ayah', onclick: () => { toggleSavePoint(p); draw(); } }, icon(marked ? 'bookmarkFill' : 'bookmark')) : null),
          h('div', { class: 'scrub' }, track, h('div', { class: 'times2' }, times)),
          h('div', { class: 'np-controls' },
            h('button', { class: 'small' + (player.repeatAyah ? ' on' : ''), 'aria-label': 'Repeat this ayah', onclick: () => A.setRepeat(!player.repeatAyah) }, icon('repeat')),
            h('button', { 'aria-label': 'Previous ayah', onclick: A.previous }, icon('prev')),
            h('button', { class: 'main', 'aria-label': player.isPlaying ? 'Pause' : 'Play', onclick: A.toggle }, player.isLoading ? icon('reset', 'spin') : icon(player.isPlaying ? 'pause' : 'play')),
            h('button', { 'aria-label': 'Next ayah', onclick: A.nextAyah }, icon('next')),
            h('button', { class: 'small', 'aria-label': 'Stop and close the player', onclick: () => { A.stop(); close(); } }, icon('stop'))),
          player.error ? h('div', { class: 'np-error' }, player.error) : null,
          ayah ? h('div', { class: 'group', style: { padding: '16px', width: '100%', display: 'flex', flexDirection: 'column', gap: '12px' } },
            h('div', { class: 'np-ayah', style: { maxHeight: 'none' } }, `${ayah[0]} ${arabicDigits(player.ayah)}`),
            (set.showEnglish || !set.showUrdu) && ayah[1] ? h('div', { class: 'en', style: { fontSize: '15.5px' } }, ayah[1]) : null,
            set.showUrdu && ayah[2] ? h('div', { class: 'ur', style: { fontSize: '15px', color: 'var(--muted)' } }, ayah[2]) : null) : null));
        setClock();
        offClock?.(); offClock = A.onClock(setClock);
      };
      let offClock = null;
      const off = A.onPlayer(draw);
      draw();
      const obs = new MutationObserver(() => { if (!body.isConnected) { off(); offClock?.(); obs.disconnect(); } });
      obs.observe(document.body, { childList: true });
    },
  });
}

// ---------- Settings rows ----------
export function audioSettingsRows() {
  const status = h('div', { class: 'row-sub wrap' }, 'High quality (192 kbps) · EveryAyah.com');
  const prog = h('div', { class: 'progress', style: { display: 'none' } }, h('i'));
  const btns = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } });
  const block = h('div', { class: 'block' },
    h('div', { class: 'row', style: { padding: 0, minHeight: 0 } }, h('span', { class: 'ic' }, icon('wave')), h('div', { class: 'row-text' }, h('div', { class: 'row-title' }, 'Recitation: Sheikh Sudais'), status)),
    prog, btns);
  const draw = async () => {
    const d = A.downloads;
    const have = d.running ? d.done : await A.cachedCount();
    if (!block.isConnected && !d.running && have === undefined) return;
    const complete = have >= TOTAL;
    status.textContent = complete ? 'Full Qur\'an saved · plays offline' : have ? `${fmt(have)} of ${fmt(TOTAL)} ayahs saved for offline` : 'High quality (192 kbps) · EveryAyah.com · plays over the internet';
    prog.style.display = d.running || (have > 0 && !complete) ? '' : 'none';
    prog.firstChild.style.width = `${(d.running ? d.done / d.total : have / TOTAL) * 100}%`;
    btns.replaceChildren(
      d.running ? h('button', { class: 'mini-btn', style: { alignSelf: 'flex-start' }, onclick: () => A.pauseDownload() }, `Pause download · ${d.label}`) : null,
      !d.running && !complete ? h('button', { class: 'mini-btn', style: { alignSelf: 'flex-start', color: 'var(--gold)' }, onclick: () => confirmBox('Download the full Qur\'an?', 'About 1.6 GB of audio, saved in this browser for listening offline. Use Wi-Fi and keep this page open; you can pause and continue later. You can also save single surahs from the ⋯ menu in the reader.', 'Download', () => { A.download(A.allPairs(), "full Qur'an"); }, false) },
        have > 0 ? 'Continue download' : 'Download full Qur\'an · about 1.6 GB') : null,
      d.error ? h('div', { style: { fontSize: '12px', color: 'var(--ember)' } }, d.error) : null,
      have > 0 && !d.running ? h('button', { class: 'mini-btn danger', style: { alignSelf: 'flex-start', color: '#FF6B5B' }, onclick: () => confirmBox('Delete the downloaded recitation?', 'It frees the space. You can download it again any time; it plays over the internet meanwhile.', 'Delete', async () => { await A.deleteAudio(); draw(); }) }, 'Delete downloaded audio') : null,
      h('div', { class: 'dim', style: { fontSize: '12px' } }, 'Without a download, the recitation plays over the internet.'));
  };
  draw();
  const off = A.onPlayer(() => { if (!block.isConnected) { off(); return; } draw(); });
  return [block];
}
