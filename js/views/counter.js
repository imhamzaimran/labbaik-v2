// The full-screen tasbeeh. Only the centre of the design counts; swipe left or right to change dhikr.
import { h, icon, haptics, fmt, sheet, dialog, confirmBox, switchEl, searchField } from '../ui.js';
import * as S from '../state.js';
import { state, update, C, nameDhikr } from '../state.js';
import { drawBeads, prepare, DESIGNS, design as designOf } from '../beads.js';
import { setCovered } from '../router.js';

let el = null, held = null, finishing = null, finishToken = 0, swipeDir = 1, lastId = null, wakeLock = null;

export function openCounter() {
  if (!el) build();
  el.classList.add('show');
  document.body.classList.add('hide-tabbar');
  setCovered(true);
  try { localStorage.setItem('labbaik.counterOpen', '1'); } catch { /* ignore */ }
  render();
  keepAwake();
}
export function closeCounter() {
  if (!el) return;
  el.classList.remove('show');
  document.body.classList.remove('hide-tabbar');
  held = null; finishing = null;
  setCovered(false);
  try { localStorage.removeItem('labbaik.counterOpen'); } catch { /* ignore */ }
  releaseWake();
}
export const counterWasOpen = () => { try { return localStorage.getItem('labbaik.counterOpen') === '1'; } catch { return false; } };
export const counterShown = () => el?.classList.contains('show');

async function keepAwake() {
  if (!state.data.settings.keepAwake || !('wakeLock' in navigator) || wakeLock) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } catch { /* not allowed */ }
}
function releaseWake() { wakeLock?.release().catch(() => {}); wakeLock = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && counterShown()) keepAwake(); });

function build() {
  el = h('div', { class: 'counter', role: 'dialog', 'aria-label': 'Tasbeeh counter' });
  document.body.append(el);
  S.subscribe(() => { if (counterShown()) render(); });
  addEventListener('resize', () => { if (counterShown()) render(); });
  // Swipe sideways anywhere to change dhikr (not from the screen edges).
  let sx = null, sy = 0;
  el.addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX > 24 && t.clientX < innerWidth - 24 ? t.clientX : null; sy = t.clientY; }, { passive: true });
  el.addEventListener('touchend', e => {
    if (sx == null || document.querySelector('.sheet')) return;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    sx = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) swipe(dx < 0 ? 1 : -1);
  });
  // Keyboard: space or Enter counts, arrows change dhikr, Escape closes (useful on a computer).
  addEventListener('keydown', e => {
    if (!counterShown() || document.querySelector('.sheet, .dialog')) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tap(); }
    else if (e.key === 'ArrowRight') swipe(1);
    else if (e.key === 'ArrowLeft') swipe(-1);
    else if (e.key === 'Escape') closeCounter();
    else if ((e.key === 'z' || e.key === 'Backspace') && S.canUndo()) { held = null; S.undo(); haptics.select(); }
  });
}

function swipe(dir) {
  swipeDir = dir; held = null; finishing = null;
  S.swipeDhikr(dir);
  haptics.select();
}

function tap() {
  held = null;
  finishing = null;
  const token = ++finishToken;
  haptics.enabled = state.data.settings.haptics;
  const done = S.countTap();
  if (!done) { haptics.tap(); return; }
  haptics.success();
  if (done.kind === 'goal') { held = done; render(); return; }
  // Keep the finished round on the beads for a moment, then show the praise.
  finishing = done; render();
  setTimeout(() => {
    if (token !== finishToken) return;
    finishing = null;
    if (state.data.settings.praise) held = done;
    render();
  }, 900);
}

function render() {
  if (!el) return;
  const t = state.data.tasbeeh, d = S.currentDhikr(), s = state.data.settings;
  const dz = designOf(s.counterStyle);
  const hd = held || finishing;
  const shown = hd ? (hd.kind === 'goal' ? t.count : hd.count) : t.count;
  const target = hd ? (hd.kind === 'goal' ? t.target : hd.count) : t.target;
  const set = S.currentSet();
  const pill = set ? set.steps.map(x => x.n).join(' · ') : t.target > 0 ? `Target ${fmt(t.target)}` : 'Free count';
  const changed = lastId && lastId !== d.id;
  lastId = d.id;

  const words = h('div', { class: 'c-words' + (changed ? (swipeDir > 0 ? ' slide-l' : ' slide-r') : '') },
    h('div', { class: 'c-ar' }, d.ar),
    h('div', { class: 'c-en' }, d.en),
    s.showEnglish && d.m ? h('div', { class: 'c-m' }, d.m) : null,
    s.showUrdu && d.mu ? h('div', { class: 'c-mu' }, d.mu) : null,
    d.num ? h('div', { class: 'c-name-src' }, `Name ${d.num} of 99 · ${C.namesMeta.src}`) : null);

  el.replaceChildren(
    h('div', { class: 'c-top' },
      h('button', { class: 'c-btn', 'aria-label': 'Close', onclick: closeCounter }, icon('down')),
      h('span', { class: 'spacer' }),
      h('button', { class: 'c-pill', onclick: optionsSheet }, pill, icon('down')),
      h('span', { class: 'spacer' }),
      h('button', { class: 'c-btn', 'aria-label': 'Undo', disabled: !S.canUndo(), onclick: () => { held = null; S.undo(); haptics.select(); } }, icon('undo')),
      h('button', { class: 'c-btn', 'aria-label': 'Counter options', onclick: optionsSheet }, icon('more'))),
    h('div', { class: 'c-round' }, S.roundLabel()),
    words,
    dz.kind === 'beads' ? h('div', { class: 'c-count' }, h('b', { class: hd ? 'held' : '' }, fmt(shown)), target > 0 ? h('small', null, `/${fmt(target)}`) : null) : '',
    h('div', { class: 'c-stage' }, designView(dz, shown, target, hd)),
    h('div', { class: 'c-hint' }, icon('left'), 'Swipe to change dhikr', icon('right')),
    ...(held ? [praisePopup(held)] : []));
}

function designView(dz, shown, target, hd) {
  const n = S.beadCount();
  const g = S.beadGlow(shown, target, n, !!hd && hd.kind !== 'goal');
  const t = state.data.tasbeeh;
  if (dz.kind === 'beads') {
    const canvas = h('canvas', { 'aria-hidden': 'true' });
    const zone = h('button', { class: 'tapzone', 'aria-label': 'Count' }, shown === 0 && t.rounds === 0 && t.step === 0 ? h('span', null, 'Tap to count') : null);
    const wrap = h('div', { class: 'beads-wrap' }, canvas, zone);
    bindTap(zone);
    requestAnimationFrame(() => {
      // Fit the loop into the space left: width, or the height of the stage, whichever is tighter.
      const stage = wrap.parentElement; if (!stage) return;
      const w = Math.min(stage.clientWidth + 16, (stage.clientHeight - 24) / 0.95, 440);
      wrap.style.width = w + 'px';
      canvas.style.height = w * 0.95 + 'px';
      Object.assign(zone.style, { width: w * 0.62 + 'px', height: w * 0.36 + 'px', left: w * 0.19 + 'px', top: w * 0.305 - w * 0.18 + 'px' });
      drawBeads(canvas, { count: n, lit: g.lit, level: g.level, restLevel: g.restLevel, imamLit: g.imam, style: dz.id });
    });
    return wrap;
  }
  if (dz.kind === 'ring') {
    const ring = h('div', { class: 'ring-counter' });
    requestAnimationFrame(() => {
      const size = ring.clientWidth, r = size / 2 - 10;
      for (let i = 0; i < n; i++) {
        const on = i < g.lit, hgt = on ? 22 : 16;
        ring.append(h('i', { class: 'tick' + (on ? ' on' : ''), style: { height: hgt + 'px', marginLeft: '-2.5px', marginTop: -hgt / 2 + 'px', transform: `rotate(${i / n * 360}deg) translateY(${-r}px)` } }));
      }
    });
    const btn = h('button', { class: 'ring-btn', 'aria-label': `Count, ${shown}` }, h('b', null, fmt(shown)), h('span', null, target > 0 ? `of ${fmt(target)}` : 'Tap to count'));
    bindTap(btn); ring.append(btn);
    return ring;
  }
  const btn = h('button', { class: 'dig-btn', 'aria-label': `Count, ${shown}` }, 'TAP');
  bindTap(btn);
  return h('div', { class: 'digital' },
    h('div', { class: 'lcd' }, h('small', null, target > 0 ? `TARGET ${target}` : 'FREE'), h('b', null, String(shown % 10000).padStart(4, '0'))), btn);
}

/** Counts on release, unless the finger moved (a swipe). */
function bindTap(btn) {
  let sx = 0, sy = 0, down = false;
  btn.addEventListener('pointerdown', e => { down = true; sx = e.clientX; sy = e.clientY; btn.classList.add('down'); });
  btn.addEventListener('pointerup', e => {
    btn.classList.remove('down');
    if (!down) return; down = false;
    if (Math.hypot(e.clientX - sx, e.clientY - sy) < 12) tap();
  });
  btn.addEventListener('pointercancel', () => { down = false; btn.classList.remove('down'); });
  btn.addEventListener('pointerleave', () => btn.classList.remove('down'));
  btn.addEventListener('click', e => { if (e.detail === 0) tap(); }); // keyboard activation
}

function praisePopup(c) {
  const d = S.dhikr(c.dhikrId) || S.currentDhikr();
  const [vText, vSrc] = S.virtue(c.dhikrId, c.kind === 'sequence');
  const title = c.kind === 'goal' ? 'Daily goal reached!' : c.kind === 'sequence' ? 'Tasbih complete!' : S.PRAISE[((c.rounds - 1) % S.PRAISE.length + S.PRAISE.length) % S.PRAISE.length];
  const close = () => { held = null; render(); };
  const wrap = h('div', { class: 'praise-wrap', onclick: e => { if (e.target === wrap) close(); } },
    h('div', { class: 'praise' },
      h('div', { class: 'glow' }, icon(c.kind === 'goal' ? 'flame' : 'sparkles')),
      h('h3', null, title),
      h('p', null, c.kind === 'goal' ? `${fmt(c.count)} dhikr today. May Allah accept it.` : c.kind === 'sequence' ? '33 · 33 · 34 after prayer, done.' : `You completed ${c.count} × ${d.en}`),
      c.kind === 'round' ? h('div', { class: 'ar' }, d.ar) : null,
      c.kind !== 'goal' ? h('div', { class: 'virtue' }, h('q', null, vText), h('small', null, vSrc)) : null,
      h('button', { class: 'gold-btn', onclick: close }, c.nextName ? `Next: ${c.nextName}` : 'Continue')));
  return wrap;
}

// ---------- Options ----------
export function optionsSheet() {
  sheet({
    title: 'Counter', full: true,
    right: h('button', { class: 'txt-btn', onclick: () => closeTop() }, 'Done'),
    content: (body, close) => { closeTop = close; drawOptions(body, close); },
  });
}
let closeTop = () => {};

function drawOptions(body, close) {
  const t = state.data.tasbeeh, s = state.data.settings, set = S.currentSet();
  const presets = [33, 34, 99, 100, 0];
  const custom = !set && !presets.includes(t.target);
  const redraw = () => { body.replaceChildren(); drawOptions(body, close); };
  const chip = (label, on, run) => h('button', { class: on ? 'on' : '', onclick: () => { haptics.select(); run(); } }, label);
  const toggleRow = (ic, title, sub, key) => h('div', { class: 'row' },
    h('span', { class: 'ic' }, icon(ic)), h('div', { class: 'row-text' }, h('div', { class: 'row-title' }, title), h('div', { class: 'row-sub' }, sub)),
    switchEl(s[key], v => { update(d => { d.settings[key] = v; }); if (key === 'haptics') { haptics.enabled = v; if (v) haptics.tap(); } if (key === 'keepAwake') { v ? keepAwake() : releaseWake(); } }));

  body.append(
    h('div', { class: 'list' }, h('button', { class: 'row', onclick: () => dhikrPicker(close) },
      h('span', { class: 'ic' }, icon('beads')), h('div', { class: 'row-text' }, h('div', { class: 'row-title' }, 'Dhikr'), h('div', { class: 'row-sub' }, set ? set.t : S.currentDhikr().en)), icon('right', 'chev'))),
    h('div', { class: 'list-head' }, 'Target · ہدف'),
    h('div', { class: 'list' }, h('div', { class: 'block' }, h('div', { class: 'choice-grid' },
      presets.map(v => chip(v === 0 ? '∞' : String(v), !set && t.target === v, () => { S.setTarget(v); close(); })),
      chip(custom ? fmt(t.target) : 'Custom', custom, () => dialog({
        title: 'Custom target', message: 'Count to any number, then a new round starts.', input: { type: 'number', inputmode: 'numeric', placeholder: '1 – 99,999' },
        buttons: [{ label: 'Cancel' }, { label: 'Apply', run: v => { const n = parseInt(v, 10); if (n >= 1 && n <= 99999) { S.setTarget(n); close(); } } }],
      }))))),
    h('div', { class: 'list-head' }, 'Counter design'),
    h('div', { class: 'list' }, h('div', { class: 'block' }, designStrip(redraw))),
    h('div', { class: 'list', style: { marginTop: '18px' } },
      toggleRow('phone', 'Vibration', 'A light tap on each count', 'haptics'),
      toggleRow('sparkles', 'Praise when a round ends', 'With a hadith on its reward', 'praise'),
      toggleRow('sun', 'Keep screen awake', 'While the counter is open', 'keepAwake')),
    h('div', { class: 'list', style: { marginTop: '18px' } },
      h('button', { class: 'row danger', disabled: !S.canUndo(), style: { opacity: S.canUndo() ? 1 : 0.4 }, onclick: () => confirmBox('Reset this count?', '', 'Reset', () => { S.resetCount(); close(); }) },
        h('span', { class: 'ic danger' }, icon('reset')), h('div', { class: 'row-title' }, 'Reset this count'))),
    h('div', { class: 'list-foot' }, 'Resetting clears the current round. Your daily and all-time totals stay saved.'));
}

export function designStrip(onPick) {
  const cur = state.data.settings.counterStyle;
  return h('div', { class: 'design-strip' }, DESIGNS.map(d => {
    let prev;
    if (d.kind === 'beads') {
      prev = h('canvas', { 'aria-hidden': 'true' });
      requestAnimationFrame(() => drawBeads(prev, { count: 20, lit: 7, style: d.id, maxBead: 6, gap: 0.5 }));
    } else if (d.kind === 'ring') {
      prev = h('canvas', { 'aria-hidden': 'true' });
      requestAnimationFrame(() => {
        const [ctx, w, hh] = prepare(prev); if (!w) return;
        for (let i = 0; i < 24; i++) {
          ctx.save(); ctx.translate(w / 2, hh / 2); ctx.rotate(i * Math.PI / 12);
          ctx.fillStyle = i < 9 ? '#DBA64F' : '#26221E'; ctx.beginPath(); ctx.roundRect(-1.25, -30, 2.5, 8, 1.25); ctx.fill(); ctx.restore();
        }
        ctx.fillStyle = '#F4EFE7'; ctx.font = '300 18px -apple-system, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('9', w / 2, hh / 2);
      });
    } else {
      prev = h('div', { class: 'prev', style: { display: 'grid', placeItems: 'center' } },
        h('div', { style: { background: '#2E2A26', borderRadius: '18px', padding: '10px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' } },
          h('div', { style: { fontFamily: 'ui-monospace, Menlo, monospace', fontSize: '14px', color: '#1D2E1B', background: '#A9C595', borderRadius: '3px', padding: '2px 6px' } }, '0033'),
          h('div', { style: { width: '28px', height: '28px', borderRadius: '50%', background: 'var(--gold)' } })));
    }
    return h('button', { class: 'design-tile' + (cur === d.id ? ' on' : ''), 'aria-label': d.name + (cur === d.id ? ', selected' : ''),
      onclick: () => { haptics.select(); update(x => { x.settings.counterStyle = d.id; }); onPick?.(); } }, prev, d.name);
  }));
}

function dhikrPicker(closeOptions) {
  let q = '';
  sheet({
    title: 'Choose dhikr', full: true,
    content: (body, close) => {
      const lists = h('div', { style: { display: 'flex', flexDirection: 'column' } });
      const done = () => { close(); closeOptions(); };
      const t = state.data.tasbeeh;
      const row = (title, sub, ar, on, run) => h('button', { class: 'pick-row', onclick: run },
        h('div', { class: 'row-text' }, h('div', { class: 'row-title', style: { fontWeight: 400 } }, title), sub ? h('div', { class: 'row-sub wrap' }, sub) : null),
        ar ? h('span', { class: 'ar' }, ar) : null, on ? icon('check', 'check') : null);
      const draw = () => {
        const m = d => !q || [d.en, d.ar, d.m || ''].join(' ').toLowerCase().includes(q.toLowerCase());
        lists.replaceChildren(
          ...(!q ? [h('div', { class: 'list-head' }, 'Sequences'), h('div', { class: 'list' }, C.tasbeehSets.map(set =>
            row(set.t, set.steps.map(x => `${S.dhikr(x.id)?.en} ${x.n}`).join(' → '), null, t.seq === set.id, () => { S.startSequence(set.id); done(); })))] : []),
          h('div', { class: 'list-head' }, 'Daily dhikr'),
          h('div', { class: 'list' }, C.dhikr.filter(m).map(d => row(d.en, d.m, d.ar, !t.seq && t.id === d.id, () => { S.resumeDhikr(d.id); done(); }))),
          h('div', { class: 'list-head' }, 'Beautiful Names'),
          h('div', { class: 'list' }, nameDhikr.filter(m).map(d => row(`${d.num}. ${d.en}`, d.m, d.ar, t.id === d.id, () => { S.resumeDhikr(d.id); done(); }))));
      };
      draw();
      body.append(searchField('Search dhikr', '', v => { q = v; draw(); }), lists);
    },
  });
}
