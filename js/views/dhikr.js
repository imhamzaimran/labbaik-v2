// Dhikr tab: the 99 Names, categories, duas, Sunnah guides, prayer and short surahs, and search.
import { h, icon, haptics, searchField, sectionTitle } from '../ui.js';
import { C, state, update, nameDhikr, resumeDhikr, startSequence, findRecitation, dayKey, isFav } from '../state.js';
import { push } from '../router.js';
import { currentAdhkarSet } from '../prayer.js';
import { openCounter } from './counter.js';
import { openAdhkar } from './today.js';
import { categoryRow, group, duaList, guideStepCard, readerHero, tipBox, verseCard } from './common.js';

export function dhikrRoot() {
  let query = '';
  return {
    title: 'Dhikr', large: true,
    build: screen => {
      const results = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } });
      const main = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, home());
      const draw = () => {
        const q = query.trim();
        main.hidden = !!q;
        results.replaceChildren(...(q ? searchResults(q) : []));
      };
      draw();
      return [
        h('div', { class: 'large-title-text' }, 'Dhikr'),
        searchField('Search dhikr, names and duas', query, v => { query = v; draw(); }),
        main, results,
      ];
    },
  };
}

function home() {
  const set = C.tasbeehSets[0];
  return [
    h('div', { class: 'subline', style: { marginTop: 0 } }, 'All your dhikr in one place'),
    namesFeature(),
    sectionTitle('Categories'),
    group(
      categoryRow('bulb', 'Daily Dhikr', `Glorifications for every day · ${C.dhikr.length} dhikr`, openDailyDhikr),
      categoryRow('book', 'Beautiful Names', '99 Names of Allah · tap one to count it', openNames),
      set ? categoryRow('clock', 'Prayer Tasbih', 'SubhanAllah 33 · Alhamdulillah 33 · Allahu Akbar 34', () => { startSequence(set.id); openCounter(); }) : null,
      categoryRow('sunrise', 'Morning & Evening', 'Remembrance after Fajr and Asr', () => openAdhkar(currentAdhkarSet() === 'e' ? 'e' : 'm')),
      categoryRow('moonStars', 'Before Sleep', 'Adhkar and Surah Al-Mulk at night', () => openAdhkar('s'))),
    sectionTitle('Duas', 'دعائیں'),
    group(
      categoryRow('hands', 'Prophetic Duas', `From the Qur'an and Sunnah · ${C.duas.length} duas`, () => openDuas(false)),
      categoryRow('star', 'Favourites', `${state.data.favourites.length} saved`, () => openDuas(true)),
      categoryRow('kaaba', 'Umrah Duas', 'Recitations for each step', () => push({ title: 'Umrah Duas', build: () => duaList(C.umrahDuas) }))),
    sectionTitle('Sunnah guides', 'سنت کے طریقے'),
    group(
      categoryRow('speaker', 'Adhan', 'What to say during and after · اذان', () => openGuide('Adhan', 'SUNNAH OF THE ADHAN · اذان کی سنتیں', 'الأَذَان', C.adhanGuide)),
      categoryRow('heart', 'Marriage', 'Sunnah steps and duas · نکاح', () => openGuide('Marriage', 'SUNNAH OF MARRIAGE · نکاح کی سنتیں', 'النِّكَاح', C.marriageGuide))),
    sectionTitle("Prayer & Qur'an", 'نماز اور قرآن'),
    group(
      categoryRow('person', 'How to pray', 'Namaz step by step · نماز کا طریقہ', openSalah),
      categoryRow('book', 'Short Surahs', 'Verse by verse with translation', openSurahList),
      categoryRow('moon', 'Surah Al-Mulk', '30 verses · nightly recitation', openMulk)),
  ];
}

function namesFeature() {
  return h('button', { class: 'panel names-feature pressable', style: { width: '100%' }, onclick: openNames },
    h('div', { class: 'ar' }, 'الأَسْمَاءُ الحُسْنَىٰ'),
    h('div', { style: { fontSize: '17px', fontWeight: 700 } }, 'Asma ul-Husna'),
    h('div', { class: 'muted', style: { fontSize: '14px' } }, 'The 99 beautiful names of Allah'),
    h('div', { class: 'names-grid6' }, C.names.slice(0, 18).map((n, i) => h('span', { class: i === 4 ? 'on' : '' }, n.ar))));
}

export function dhikrRow(d) {
  const s = state.data.settings;
  return h('button', { class: 'dhikr-row pressable', onclick: () => { resumeDhikr(d.id); openCounter(); } },
    h('div', { class: 'row-text' },
      h('div', { class: 'row-title' }, d.en),
      s.showEnglish && d.m ? h('div', { class: 'muted', style: { fontSize: '13px' } }, d.m) : null,
      s.showUrdu && d.mu ? h('div', { class: 'urdu', style: { fontSize: '13px', color: 'var(--muted)', textAlign: 'left', lineHeight: '2' } }, d.mu) : null,
      d.target > 0 ? h('div', { style: { fontSize: '12px', fontWeight: 600, color: 'rgba(242,200,121,.8)' } }, `${d.target}×`) : null),
    h('div', { class: 'ar' }, d.ar));
}

function openDailyDhikr() {
  push({ title: 'Daily Dhikr', build: () => [C.dhikr.map(dhikrRow), h('div', { class: 'foot-note' }, 'Tap any dhikr to open the counter.')] });
}

function openNames() {
  let q = '';
  push({
    title: 'Beautiful Names',
    build: () => {
      const grid = h('div', { class: 'grid2' });
      const draw = () => grid.replaceChildren(...nameDhikr.filter(d => !q || [d.en, d.ar, d.m, d.num].join(' ').toLowerCase().includes(q.toLowerCase())).map(d =>
        h('button', { class: 'name-tile pressable', onclick: () => { resumeDhikr(d.id); openCounter(); } },
          h('span', { class: 'num' }, d.num), h('div', { class: 'ar' }, d.ar), h('b', null, d.en), h('small', null, d.m))));
      draw();
      return [searchField('Search the 99 Names', q, v => { q = v; draw(); }), grid, h('div', { class: 'foot-note' }, `${C.namesMeta.src}. Tap a name to count it.`)];
    },
  });
}

function openDuas(favouritesOnly) {
  let category = 'all', q = '';
  push({
    title: favouritesOnly ? 'Favourites' : 'Duas',
    build: screen => {
      const listEl = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } });
      const draw = () => {
        const pool = favouritesOnly ? [...C.duas, ...C.umrahDuas, ...C.salahDuas].filter(d => isFav(d.id)) : C.duas;
        const list = pool.filter(d => (category === 'all' || (d.cat || []).includes(category)) &&
          (!q || [d.t, d.tu, d.ar, d.en, d.tr, d.ur].join(' ').toLowerCase().includes(q.toLowerCase())));
        listEl.replaceChildren(...(list.length ? duaList(list) : [h('div', { class: 'muted center', style: { padding: '40px 0' } },
          favouritesOnly && !state.data.favourites.length ? 'No favourites yet. Tap the star on any dua.' : 'No duas found.')]));
      };
      draw();
      return [
        searchField('Search duas', q, v => { q = v; draw(); }),
        favouritesOnly ? null : h('div', { class: 'chips' }, C.duaCats.map(c => h('button', { class: 'chip' + (category === c.id ? ' on' : ''), onclick: () => { category = c.id; haptics.select(); screen.rerender(); } }, c.t))),
        listEl,
      ];
    },
  });
}

function openGuide(title, eyebrow, arabic, steps) {
  push({ title, build: () => [readerHero(eyebrow, title, arabic), steps.map(s => guideStepCard(s, { open: s.kind === 'info', scope: title }))] });
}

function openSalah() {
  push({
    title: 'How to pray',
    build: () => [C.salah.map(s => guideStepCard(s, { open: s.id === 's0', scope: 'salah' })),
      h('div', { class: 'group', style: { marginTop: '8px' } }, categoryRow('book', 'Short Surahs', "For the first two rak'ahs", openSurahList))],
  });
}

const SHORT = ['fatiha', 'sr-asr', 'sr-kawthar', 'sr-kafirun', 'sr-nasr', 'sr-fil', 'sr-quraysh', 'a-ikhlas', 'a-falaq', 'a-nas'];
function openSurahList() {
  push({
    title: 'Short Surahs',
    build: () => [
      tipBox("After Al-Fatihah, recite any surah or verses in the first two rak'ahs. These short surahs are the most commonly recited.", 'فاتحہ کے بعد پہلی دو رکعتوں میں قرآن کی کوئی بھی سورت یا آیات پڑھ سکتے ہیں۔'),
      SHORT.map(findRecitation).filter(Boolean).map(s => h('button', { class: 'group row pressable', style: { padding: '14px' }, onclick: () => openSurahReader(s) },
        h('span', { class: 'tile' }, icon('book')),
        h('div', { class: 'row-text' }, h('div', { class: 'row-title' }, s.t), h('div', { class: 'urdu', style: { fontSize: '13px', color: 'var(--muted)', textAlign: 'left' } }, s.tu)),
        h('span', { class: 'dim', style: { fontSize: '12.5px' } }, `${(C.surahVerses[s.id] || []).length} verses`), icon('right', 'chev'))),
    ],
  });
}
function openSurahReader(s) {
  push({
    title: s.t,
    build: () => [
      readerHero("QUR'AN READER · قرآن کی تلاوت", s.t, s.tu, s.src),
      h('div', { class: 'muted', style: { fontSize: '12.5px' } }, 'Tap a verse for its translation'),
      (C.surahVerses[s.id] || []).map((v, i) => verseCard(i + 1, v, s.id)),
      s.note ? tipBox(s.note) : null,
    ],
  });
}
export function openMulk() {
  push({
    title: 'Surah Al-Mulk',
    build: () => {
      const mulk = C.adhkar.find(a => a.id === 's-mulk');
      const cols = [mulk.ar, mulk.tr || '', mulk.en || '', mulk.ur || ''].map(x => x.split('\n'));
      const done = state.data.mulkDay === dayKey(), meta = C.mulkMeta;
      return [
        readerHero('NIGHT READING · رات کی تلاوت', 'Surah Al-Mulk', 'سورة الملك', meta.reference),
        tipBox(meta.summary, meta.summaryUr),
        h('button', { class: 'gold-btn', style: { opacity: done ? 0.75 : 1 }, onclick: () => { update(d => { d.mulkDay = done ? '' : dayKey(); }); done ? haptics.select() : haptics.success(); } },
          icon(done ? 'check' : 'bookmark'), done ? 'Recited tonight · آج پڑھ لی' : 'Mark as recited tonight'),
        cols[0].map((ar, i) => verseCard(i + 1, { ar, tr: cols[1][i], en: cols[2][i], ur: cols[3][i] }, 'mulk')),
        mulk.src ? h('div', { class: 'src' }, icon('book'), mulk.src) : null,
      ];
    },
  });
}

function searchResults(q) {
  const ql = q.toLowerCase();
  const hit = d => [d.en, d.ar, d.m, d.mu, d.ur].join(' ').toLowerCase().includes(ql);
  const dh = C.dhikr.filter(hit), names = nameDhikr.filter(hit).slice(0, 30);
  const duas = C.duas.filter(d => [d.t, d.tu, d.en, d.tr].join(' ').toLowerCase().includes(ql));
  if (!dh.length && !names.length && !duas.length) return [h('div', { class: 'muted center', style: { padding: '40px 0' } }, 'Nothing found · کچھ نہیں ملا')];
  return [
    ...(dh.length ? [sectionTitle('Dhikr'), ...dh.map(dhikrRow)] : []),
    ...(names.length ? [sectionTitle('Names of Allah'), ...names.map(dhikrRow)] : []),
    ...(duas.length ? [sectionTitle('Duas'), ...duaList(duas)] : []),
  ];
}
