// Cards and rows shared by several screens: recitation cards, guide steps, dua rows and the dua reader.
import { h, icon, haptics, sectionTitle } from '../ui.js';
import { state, isFav, toggleFav, findRecitation, C } from '../state.js';
import { push } from '../router.js';

// Which cards are open, kept across redraws (a redraw follows every change to saved data).
const openKeys = new Set();
const toggleOpen = (key, el) => {
  if (openKeys.has(key)) openKeys.delete(key); else openKeys.add(key);
  el.classList.toggle('open', openKeys.has(key));
};
export const closeCard = key => openKeys.delete(key);

/** A dua or dhikr card: title and two lines of Arabic; a tap opens the translations. */
export function recitationCard(item, { key = item.id, showFavourite = true, done = false, footer = null } = {}) {
  const s = state.data.settings;
  const fav = isFav(item.id);
  const card = h('div', { class: 'panel rcard' + (openKeys.has(key) ? ' open' : '') + (done ? ' done' : '') },
    h('div', { class: 'rcard-head' },
      h('div', { class: 'row-text' }, h('div', { class: 'rcard-title' }, item.t), h('div', { class: 'rcard-tu' }, item.tu)),
      item.n > 1 ? h('span', { class: 'times' }, `×${item.n}`) : null,
      showFavourite ? h('button', {
        class: 'star-btn' + (fav ? ' on' : ''), 'aria-label': fav ? 'Remove from favourites' : 'Add to favourites',
        onclick: e => { e.stopPropagation(); haptics.select(); toggleFav(item.id); },
      }, icon(fav ? 'starFill' : 'star')) : null,
      h('span', { class: 'chev-d' }, icon('down'))),
    h('div', { class: 'ar-box' }, item.ar),
    h('div', { class: 'rcard-more selectable' },
      s.showTransliteration && item.tr ? h('div', { class: 'tr' }, item.tr) : null,
      s.showEnglish && item.en ? h('div', { class: 'en' }, item.en) : null,
      s.showUrdu && item.ur ? h('div', { class: 'ur' }, item.ur) : null,
      item.note ? h('div', { class: 'note' }, item.note) : null,
      item.src ? h('div', { class: 'src' }, icon('book'), item.src) : null),
    footer);
  card.addEventListener('click', e => { if (!e.target.closest('button')) toggleOpen(key, card); });
  return card;
}

/** A numbered step (Umrah, Namaz, Adhan, Marriage) that opens to its instructions and recitations. */
export function guideStepCard(step, { open = false, scope = '' } = {}) {
  const key = 'step:' + scope + step.id;
  if (open && !openKeys.has('seen:' + key)) { openKeys.add(key); openKeys.add('seen:' + key); }
  const s = state.data.settings;
  const title = step.t.replace(/^Step \d+ – /, '');
  const urdu = step.tu.replace(/^مرحلہ [۰-۹]+ – /, '');
  const digits = step.id.replace(/^[a-zA-Z]+/, '');
  const badge = step.kind === 'info' || step.t.startsWith('Overview') ? icon('info') : step.t.startsWith('Tips') ? icon('bulb') : digits;
  const duas = (step.duas || []).map(findRecitation).filter(Boolean);
  const el = h('div', { class: 'step' + (openKeys.has(key) ? ' open' : '') },
    h('button', { class: 'step-head', onclick: () => toggleOpen(key, el) },
      h('span', { class: 'step-num' }, badge),
      h('div', { class: 'row-text' }, h('div', { class: 'row-title' }, title), h('div', { class: 'urdu', style: { fontSize: '13px', color: 'var(--muted)', textAlign: 'left', lineHeight: '2' } }, urdu)),
      icon('right', 'chev')),
    h('div', { class: 'step-body selectable' },
      s.showEnglish ? step.en.map(line => h('div', { class: 'bullet' }, line)) : null,
      s.showUrdu ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '4px' } }, step.ur.map(l => h('div', { class: 'ur', style: { fontSize: '16px' } }, l))) : null,
      duas.length ? h('div', { class: 'eyebrow', style: { paddingTop: '8px' } }, 'RECITATIONS FOR THIS STEP') : null,
      duas.map(d => recitationCard(d, { key: key + ':' + d.id }))));
  return el;
}

/** A compact dua row: title, Urdu title and a line of Arabic. Opens the swipeable reader. */
export function duaRow(item, list, index) {
  return h('button', { class: 'dua-row pressable', onclick: () => openDuaPager(list, index) },
    h('div', { class: 'row-text', style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
      h('div', { class: 'row-title' }, item.t),
      h('div', { class: 'urdu', style: { fontSize: '12px', color: 'var(--muted)', textAlign: 'left' } }, item.tu),
      h('div', { class: 'ar1' }, item.ar)),
    isFav(item.id) ? icon('starFill', 'star-mini') : null,
    icon('right', 'chev'));
}
export const duaList = items => items.map((d, i) => duaRow(d, items, i));

/** Full reading view for a list of duas; swipe left or right between them. */
export function openDuaPager(items, index) {
  let cur = index;
  push({
    title: () => `${cur + 1} of ${items.length}`,
    flush: true,
    right: () => {
      const id = items[cur]?.id, fav = isFav(id);
      return h('button', { class: 'glass-btn gold', 'aria-label': fav ? 'Remove from favourites' : 'Add to favourites', onclick: () => { haptics.select(); toggleFav(id); } }, icon(fav ? 'starFill' : 'star'));
    },
    build: screen => {
      const s = state.data.settings;
      const pager = h('div', { class: 'pager', style: { height: 'calc(100% - var(--safe-top) - 64px)' } }, items.map(item => h('div', { class: 'page selectable' },
        h('div', null,
          h('h1', null, item.t),
          h('div', { class: 'urdu', style: { fontSize: '15px', color: 'var(--muted)', textAlign: 'left', lineHeight: '2.1' } }, item.tu),
          item.n > 1 ? h('span', { class: 'times', style: { display: 'inline-block', marginTop: '6px' } }, `Recite ×${item.n}`) : null),
        h('div', { class: 'ar-big' }, item.ar),
        s.showTransliteration && item.tr ? h('div', { class: 'tr', style: { fontSize: '16px' } }, item.tr) : null,
        s.showEnglish && item.en ? h('div', { class: 'en', style: { fontSize: '17px' } }, item.en) : null,
        s.showUrdu && item.ur ? h('div', { class: 'ur', style: { fontSize: '18px' } }, item.ur) : null,
        item.note ? h('div', { class: 'note' }, item.note) : null,
        item.src ? h('div', { class: 'src' }, icon('book'), item.src) : null,
        items.length > 1 ? h('div', { class: 'c-hint', style: { justifyContent: 'center', paddingTop: '10px' } }, icon('left'), 'Swipe for the next dua', icon('right')) : null)));
      let timer;
      pager.addEventListener('scroll', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          const i = Math.round(pager.scrollLeft / pager.clientWidth);
          if (i !== cur) { cur = i; haptics.select(); const nav = screen.el.querySelector('.navbar'); nav.querySelector('.nav-title').textContent = `${cur + 1} of ${items.length}`; nav.querySelector('.nav-right').replaceChildren(screen.spec.right(screen)); }
        }, 80);
      }, { passive: true });
      requestAnimationFrame(() => { pager.scrollLeft = cur * pager.clientWidth; });
      return pager;
    },
    afterRender: screen => { screen.el.style.overflow = 'hidden'; screen.el.querySelector('.navbar').classList.add('solid'); },
  });
}

export function tipBox(en, ur) {
  return h('div', { class: 'tip' }, h('div', null, en), ur ? h('div', { class: 'ur', style: { fontSize: '14px', color: 'var(--muted)' } }, ur) : null);
}
export function readerHero(eyebrow, title, arabic, note) {
  return h('div', { class: 'reader-hero' }, h('div', { class: 'eyebrow' }, eyebrow), h('h1', null, title), h('div', { class: 'ar' }, arabic), note ? h('p', null, note) : null);
}

/** A verse: Arabic always shown, translation on tap. */
export function verseCard(number, verse, scope) {
  const s = state.data.settings, key = `verse:${scope}:${number}`;
  const el = h('div', { class: 'panel' + (openKeys.has(key) ? ' open' : ''), style: { padding: '16px', cursor: 'pointer' } },
    h('div', { style: { display: 'flex', gap: '10px', alignItems: 'flex-start' } },
      h('span', { class: 'ayah-ref', style: { width: '28px', height: '28px', padding: 0, display: 'grid', placeItems: 'center', borderRadius: '50%', flex: 'none' } }, number),
      h('div', { class: 'ar', style: { flex: 1, fontSize: 'var(--ar-size)', lineHeight: 2, color: '#FBF6EC', textAlign: 'right' } }, verse.ar)),
    h('div', { class: 'rcard-more selectable', style: { paddingTop: '10px' } },
      s.showTransliteration && verse.tr ? h('div', { class: 'tr' }, verse.tr) : null,
      s.showEnglish && verse.en ? h('div', { class: 'en' }, verse.en) : null,
      s.showUrdu && verse.ur ? h('div', { class: 'ur', style: { fontSize: '16px', color: 'var(--muted)' } }, verse.ur) : null));
  el.addEventListener('click', () => { toggleOpen(key, el); el.style.borderColor = openKeys.has(key) ? 'var(--line2)' : ''; });
  return el;
}

export function categoryRow(iconName, title, sub, onclick) {
  return h('button', { class: 'row', onclick }, h('span', { class: 'tile' }, icon(iconName)),
    h('div', { class: 'row-text' }, h('div', { class: 'row-title' }, title), h('div', { class: 'row-sub' }, sub)), icon('right', 'chev'));
}
export function group(...rows) { return h('div', { class: 'group' }, rows); }
export { sectionTitle, C };
