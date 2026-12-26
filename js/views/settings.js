// Settings, Backup & restore, calculation method, sources.
import { h, icon, haptics, fmt, switchEl, segmented, sheet, dialog, confirmBox, toast } from '../ui.js';
import { C, state, update, normalise, sortedJSON, backups, dayKey, methodKey, asrFactor, findRecitation } from '../state.js';
import { push } from '../router.js';
import { design, DESIGNS } from '../beads.js';
import { choiceSheet, citySheet } from './today.js';
import { designStrip } from './counter.js';
import { openStats } from './umrah.js';
import { audioSettingsRows } from './quran.js';
import { tipBox } from './common.js';

export const VERSION = '2.0 (web)';

const row = (ic, title, sub, right, onclick) => h(onclick ? 'button' : 'div', { class: 'row', onclick },
  h('span', { class: 'ic' }, icon(ic)), h('div', { class: 'row-text' }, h('div', { class: 'row-title' }, title), sub ? h('div', { class: 'row-sub wrap' }, sub) : null), right || null);
const chev = () => icon('right', 'chev');
const toggle = (ic, title, sub, key, after) => row(ic, title, sub, switchEl(state.data.settings[key], v => { update(d => { d.settings[key] = v; }); after?.(v); }));

export function settingsRoot() {
  return {
    title: 'Settings', large: true,
    build: () => {
      const s = state.data.settings;
      return [
        h('div', { class: 'large-title-text' }, 'Settings'),
        h('div', { class: 'list', style: { marginTop: '8px' } }, row('chart', 'Statistics', 'Your dhikr over time · اعداد و شمار', chev(), openStats)),

        h('div', { class: 'list-head' }, 'Reading'),
        h('div', { class: 'list' },
          toggle('type', 'Transliteration', 'Roman reading of the Arabic', 'showTransliteration'),
          toggle('translate', 'English translation', 'انگریزی ترجمہ', 'showEnglish'),
          toggle('bubble', 'Urdu translation', 'اردو ترجمہ', 'showUrdu'),
          h('div', { class: 'block' },
            row('textsize', 'Arabic text size', 'عربی کا سائز'),
            h('input', { type: 'range', min: 22, max: 44, step: 2, value: s.arabicSize, 'aria-label': 'Arabic text size',
              oninput: e => { const v = +e.target.value; document.documentElement.style.setProperty('--ar-size', v + 'px'); e.target.nextSibling.style.fontSize = v + 'px'; },
              onchange: e => update(d => { d.settings.arabicSize = +e.target.value; }) }),
            h('div', { class: 'ar center gold2', style: { fontSize: s.arabicSize + 'px', lineHeight: 1.9 } }, 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ'))),

        h('div', { class: 'list-head' }, "Qur'an"),
        h('div', { class: 'list' },
          h('div', { class: 'block' },
            row('book', 'Reading style', 'قرآن پڑھنے کا انداز'),
            segmented([['ayah', 'Ayah by ayah'], ['mushaf', 'Continuous']], s.quranLayout, v => update(d => { d.settings.quranLayout = v; })),
            h('div', { class: 'muted', style: { fontSize: '12.5px' } }, s.quranLayout === 'mushaf'
              ? 'Flowing Arabic text like a printed Mushaf. The book button at the top of a surah adds the translation under each ayah.'
              : 'Each ayah on its own card, with English and Urdu translations.')),
          ...audioSettingsRows()),

        h('div', { class: 'list-head' }, 'Counter'),
        h('div', { class: 'list' },
          row('palette', 'Counter design', design(s.counterStyle).name, chev(), designSheet),
          row('target', 'Daily goal', 'All dhikr counted in a day', h('span', { class: 'row-value tnum' }, fmt(s.goal)), () => choiceSheet('Daily goal', 'Choose how many dhikr you want to do each day.', [100, 500, 1000, 2000, 5000, 10000], s.goal, v => update(d => { d.settings.goal = v; }))),
          row('flame', 'Daily ring', 'Close it daily to build a streak', h('span', { class: 'row-value tnum' }, fmt(s.ring)), () => choiceSheet('Daily ring', 'Close your ring each day to keep your streak going.', [33, 99, 100, 300, 500, 1000], s.ring, v => update(d => { d.settings.ring = v; }))),
          toggle('phone', 'Vibration', 'A light tap on each count (where the device supports it)', 'haptics', v => { haptics.enabled = v; if (v) haptics.tap(); }),
          toggle('sparkles', 'Praise when a round ends', 'With a hadith on its reward', 'praise'),
          toggle('sun', 'Keep screen awake', 'While the counter is open', 'keepAwake')),

        h('div', { class: 'list-head' }, 'Prayer times'),
        h('div', { class: 'list' },
          row('pin', 'Location', s.location?.name || 'Not set', chev(), citySheet),
          row('clock', 'Calculation method', (C.methods[methodKey()]?.t || '') + (s.method === 'auto' ? ' · automatic' : ''), chev(), openMethods),
          h('div', { class: 'block' },
            row('sunset', 'Asr time', asrFactor() === 2 ? 'Hanafi (later)' : 'Standard'),
            segmented([['auto', 'Automatic'], ['standard', 'Standard'], ['hanafi', 'Hanafi']], s.asr, v => update(d => { d.settings.asr = v; })))),

        h('div', { class: 'list-head' }, 'Your data'),
        h('div', { class: 'list' }, row('drive', 'Backup & restore', `${fmt(state.data.tasbeeh.total)} dhikr saved · backed up daily`, chev(), openData)),

        h('div', { class: 'list-head' }, 'About'),
        h('div', { class: 'list' },
          row('shield', 'Sources & review', 'ماخذ اور نظرِ ثانی', chev(), openAbout),
          row('offline', 'Works offline', 'No account. Your data stays in this browser on this device.'),
          row('info', 'Version', null, h('span', { class: 'row-value tnum' }, VERSION))),
        h('div', { class: 'foot-note' }, 'Labbaik · Umrah companion · لَبَّيْك'),
      ];
    },
  };
}

function designSheet() {
  sheet({ title: 'Counter design', content: (body, close) => { const draw = () => body.replaceChildren(designStrip(draw)); draw(); } });
}

function openMethods() {
  push({
    title: 'Calculation method',
    build: () => {
      const cur = state.data.settings.method;
      const pick = (key, title, sub) => h('button', { class: 'row', onclick: () => { haptics.select(); update(d => { d.settings.method = key; }); } },
        h('div', { class: 'row-text' }, h('div', { class: 'row-title' }, title), h('div', { class: 'row-sub wrap' }, sub)), cur === key ? icon('check', 'gold') : null);
      const methods = Object.entries(C.methods).sort((a, b) => a[1].t.localeCompare(b[1].t));
      return [
        h('div', { class: 'list' }, pick('auto', 'Automatic', `Uses the usual method for your location: ${C.methods[methodKey()]?.t || ''}`)),
        h('div', { class: 'list', style: { marginTop: '6px' } }, methods.map(([k, m]) => pick(k, m.t, `Fajr ${m.fajr}° · Isha ` + (m.ishaMin != null ? `${m.ishaMin} min after Maghrib` : `${m.isha}°`)))),
      ];
    },
  });
}

function openAbout() {
  push({
    title: 'Sources & review',
    build: () => [
      tipBox("Duas and adhkar are taken from the Qur'an and authentic hadith collections. Every card shows its source, so you can check it.", 'دعائیں اور اذکار قرآن اور مستند احادیث سے لیے گئے ہیں۔ ہر کارڈ پر اس کا ماخذ درج ہے۔'),
      tipBox("Qur'an text and translations: QuranEnc.com (Uthmanic Hafs text of the King Fahd Complex; Saheeh International English; Muhammad Junagarhi Urdu). Recitation: Sheikh Abdurrahman As-Sudais, ayah by ayah, from EveryAyah.com."),
      tipBox("Prayer times are worked out on your device. They can differ by a few minutes from your local mosque; follow your mosque's timetable when in doubt."),
      tipBox('This app is a personal companion. For questions of fiqh during Umrah or prayer, follow your group guide or a qualified scholar.', 'فقہی سوالات کے لیے اپنے گروپ گائیڈ یا مستند عالم سے رجوع کریں۔'),
      tipBox(`Names of Allah: ${C.namesMeta.src}.`),
    ],
  });
}

// ---------- Backup & restore ----------
const days = n => (n === 1 ? '1 day' : `${fmt(n)} days`);

function openData() {
  push({
    title: 'Backup & restore',
    build: () => {
      const t = state.data.tasbeeh, first = Object.keys(t.hist).sort()[0];
      const stat = (title, v) => h('div', { class: 'row' }, h('div', { class: 'row-text' }, h('div', { class: 'row-title' }, title)), h('span', { class: 'row-value tnum' }, v));
      const file = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' }, onchange: e => readFile(e.target.files[0], e.target) });
      const list = backups();
      return [
        h('div', { class: 'list-head' }, 'On this device'),
        h('div', { class: 'list' }, stat('All-time dhikr', fmt(t.total)), stat('Days with dhikr', fmt(Object.values(t.hist).filter(v => v > 0).length)), stat('Saved duas', fmt(state.data.favourites.length)), first ? stat('Counting since', first) : null),
        h('div', { class: 'list-foot' }, "Saved in this browser, not online. Clearing the browser's website data removes it, so export a backup file now and then."),
        h('div', { class: 'list-head' }, 'Backup file'),
        h('div', { class: 'list' },
          row('upload', 'Export backup file', 'labbaik-backup.json', null, exportBackup),
          row('download', 'Restore from a file', 'A backup from this web app or the Labbaik iPhone app', null, () => file.click())),
        file,
        h('div', { class: 'list-foot' }, 'The file has the same format as the iPhone app\'s backup: restore it there with Settings → Backup & restore → Restore from a file, and an iPhone backup restores here.'),
        h('div', { class: 'list-head' }, 'Automatic backups'),
        h('div', { class: 'list' }, list.length ? list.map(b => {
          let d; try { d = normalise(JSON.parse(b.json)); } catch { return null; }
          return row('clock', b.day, `${fmt(d.tasbeeh.total)} dhikr · ${days(Object.keys(d.tasbeeh.hist).length)}`, icon('reset', 'gold'), () => offerRestore(d, b.day));
        }) : h('div', { class: 'row muted' }, 'The first backup is made the next time you count.')),
        h('div', { class: 'list-foot' }, 'Made each day you use Labbaik; the last 14 days are kept in this browser. If the saved data is ever damaged, the newest backup is restored by itself.'),
        h('div', { class: 'list', style: { marginTop: '22px' } }, h('button', { class: 'row danger', onclick: eraseAll }, h('span', { class: 'ic danger' }, icon('trash')), h('div', { class: 'row-title' }, 'Erase all data in this browser'))),
      ];
    },
  });
}

async function exportBackup() {
  const json = sortedJSON(state.data, 2);
  const name = `labbaik-backup-${dayKey()}.json`;
  const blob = new Blob([json], { type: 'application/json' });
  const f = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [f] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [f], title: 'Labbaik backup' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Backup saved to your downloads');
}

function readFile(fileObj, input) {
  if (!fileObj) return;
  const reader = new FileReader();
  reader.onload = () => {
    input.value = '';
    let raw;
    try { raw = JSON.parse(reader.result); } catch { dialog({ title: 'That file is not a Labbaik backup.', buttons: [{ label: 'OK' }] }); return; }
    if (raw && raw.tasbeeh && raw.settings) offerRestore(normalise(raw), fileObj.name);
    else if (raw && (raw.labbaikWebExport || raw.data?.tasbeeh)) offerOldWeb(raw);
    else dialog({ title: 'That file is not a Labbaik backup.', buttons: [{ label: 'OK' }] });
  };
  reader.readAsText(fileObj);
}

function offerRestore(d, source) {
  dialog({
    title: 'Restore this backup?',
    message: `${source}\n${fmt(d.tasbeeh.total)} dhikr over ${days(Object.keys(d.tasbeeh.hist).length)}.\n\nIt replaces what is in this browser now (${fmt(state.data.tasbeeh.total)} dhikr).`,
    buttons: [{ label: 'Cancel' }, { label: 'Restore', danger: true, run: () => { state.allowEmptySave = true; update(x => Object.assign(x, d)); haptics.success(); toast('Backup restored'); } }],
  });
}

/** Stats files from the first Labbaik web app: their counts are added, never restored over. */
function offerOldWeb(root) {
  const store = root.data || root, t = store.tasbeeh || {};
  const int = v => (typeof v === 'number' ? v : parseInt(v, 10) || 0);
  const norm = k => { const p = String(k).split('-').map(Number); return p.length === 3 && p[1] >= 1 && p[1] <= 12 ? `${String(p[0]).padStart(4, '0')}-${String(p[1]).padStart(2, '0')}-${String(p[2]).padStart(2, '0')}` : null; };
  const hist = {};
  for (const [k, n] of Object.entries(t.hist || {})) { const key = norm(k); if (key && int(n) > 0) hist[key] = (hist[key] || 0) + int(n); }
  if (t.day && int(t.today) > 0) { const key = norm(t.day); if (key) hist[key] = Math.max(hist[key] || 0, int(t.today)); }
  const per = {}; for (const [k, n] of Object.entries(t.per || {})) if (int(n) > 0) per[k] = int(n);
  const favs = (store.favs || []).filter(id => findRecitation(id));
  const known = new Set(C.umrahChecklist.map(i => i.id));
  const items = Object.entries(store.umrah?.items || {}).filter(([k, v]) => v === true && known.has(k)).map(([k]) => k);
  const total = Math.max(0, int(t.total));
  const sig = `web:${root.exported || ''}:${total}:${Object.keys(hist).length}`;
  if (state.data.imports.includes(sig)) { dialog({ title: 'Already imported', message: 'These counts were added before.', buttons: [{ label: 'OK' }] }); return; }
  dialog({
    title: 'Import from the first web version?',
    message: `${fmt(total)} dhikr over ${days(Object.keys(hist).length)}. They are added to the ${fmt(state.data.tasbeeh.total)} here.`,
    buttons: [{ label: 'Cancel' }, { label: 'Import', run: () => update(d => {
      d.tasbeeh.total += total;
      for (const [k, n] of Object.entries(hist)) d.tasbeeh.hist[k] = (d.tasbeeh.hist[k] || 0) + n;
      for (const [k, n] of Object.entries(per)) d.tasbeeh.per[k] = (d.tasbeeh.per[k] || 0) + n;
      for (const id of favs) if (!d.favourites.includes(id)) d.favourites.push(id);
      for (const id of items) d.checklist[id] = true;
      d.imports.push(sig);
    }) }],
  });
}

function eraseAll() {
  confirmBox('Erase all data?', 'Every count, streak, favourite and setting in this browser is removed. Export a backup first if you may want it back.', 'Erase', () => {
    state.allowEmptySave = true;
    update(d => { const fresh = normalise({}); for (const k of Object.keys(d)) delete d[k]; Object.assign(d, fresh); });
    toast('All data erased');
  });
}
