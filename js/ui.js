// Small DOM helpers, icons, haptics, sheets, menus and dialogs shared by every screen.

/** h('div', {class: 'x', onclick: fn}, child, 'text', [more]) */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k in el && typeof v !== 'string') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, children);
  return el;
}
function append(el, children) {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

// replaceChildren with the same rules as h(): skip null/false, flatten arrays.
{
  const native = Element.prototype.replaceChildren;
  Element.prototype.replaceChildren = function (...kids) {
    native.call(this, ...kids.flat(Infinity).filter(c => c != null && c !== false));
  };
}

export const fmt = n => Number(n || 0).toLocaleString('en-US');

// Stroke icons, 24×24 (drawn for Labbaik, in the spirit of SF Symbols).
const P = {
  today: '<path d="M3 18h18M5 21h14"/><path d="M7 15a5 5 0 0 1 10 0"/><path d="M12 3v3M4.6 7.6l2 2M19.4 7.6l-2 2M2 13h2M20 13h2"/>',
  beads: '<circle cx="12" cy="5.5" r="2.6"/><circle cx="18" cy="9.5" r="2.6"/><circle cx="16" cy="16.5" r="2.6"/><circle cx="8" cy="16.5" r="2.6"/><circle cx="6" cy="9.5" r="2.6"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5z"/><path d="M12 6.5v13"/>',
  kaaba: '<path d="M12 3 4 7v10l8 4 8-4V7z"/><path d="M4 7l8 4 8-4M12 11v10"/><path d="M4 10.5l8 4 8-4"/>',
  settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', down: '<path d="M5 9l7 7 7-7"/>', up: '<path d="M5 15l7-7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  more: '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>',
  play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/>',
  next: '<path d="M4 5v14l9-7zM13 5v14l9-7z" fill="currentColor" stroke="none"/>',
  prev: '<path d="M20 5v14l-9-7zM11 5v14l-9-7z" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  bookmark: '<path d="M6 3.5h12v17l-6-4.5-6 4.5z"/>', bookmarkFill: '<path d="M6 3.5h12v17l-6-4.5-6 4.5z" fill="currentColor"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  starFill: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  location: '<path d="M20 4 3.5 11l7 2.5L13 20.5z" fill="currentColor"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', info: '<path d="M12 10.5v7M12 6.5v.5"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  moonStars: '<path d="M18 15.5A7 7 0 0 1 8.5 6a7 7 0 1 0 9.5 9.5z"/><path d="M17 3v3M15.5 4.5h3M20.5 8v2M19.5 9h2"/>',
  sunrise: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 3v6M9 6l3-3 3 3M4.6 11.6l1.4 1.4M19.4 11.6 18 13"/>',
  sunset: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 9V3M9 6l3 3 3-3M4.6 11.6l1.4 1.4M19.4 11.6 18 13"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  chart: '<path d="M5 20V11M10 20V5M15 20v-7M20 20V8"/>', flame: '<path d="M12 21c4 0 7-2.8 7-7 0-4-3-6-4-10-2 1.5-3 3.5-3 6-1-1-1.7-2-2-3.5C7.5 9 5 11 5 14c0 4.2 3 7 7 7z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
  palette: '<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.2 0 1.8-.8 1.8-1.6 0-1.2-1-1.5-1-2.6 0-.9.7-1.5 1.6-1.5H17a3.5 3.5 0 0 0 3.5-3.5c0-4.3-3.8-7.8-8.5-7.8z"/><circle cx="7.5" cy="11" r="1" fill="currentColor"/><circle cx="10" cy="7.5" r="1" fill="currentColor"/><circle cx="14.5" cy="7.5" r="1" fill="currentColor"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  shield: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/><path d="m9 12 2 2 4-4"/>',
  offline: '<path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4-2.4M19 13a10 10 0 0 0-2.3-1.6M2 9.5a15 15 0 0 1 4.3-2.7M22 9.5A15 15 0 0 0 11 5.6"/><circle cx="12" cy="20" r=".8" fill="currentColor"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>', upload: '<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>', share: '<path d="M12 15V3.5M8 7.5l4-4 4 4M7 10.5H5.5v10h13v-10H17"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="12" rx="2"/><path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2"/>',
  speaker: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  wave: '<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>', heart: '<path d="M12 20s-7.5-4.5-7.5-10A4.3 4.3 0 0 1 12 7.5 4.3 4.3 0 0 1 19.5 10C19.5 15.5 12 20 12 20z"/>',
  tap: '<path d="M9 11V5.5a1.7 1.7 0 0 1 3.4 0V11l3.9.8a2 2 0 0 1 1.6 2.2l-.6 4.5A2.5 2.5 0 0 1 14.8 21H11a3 3 0 0 1-2.4-1.2L5.2 15a1.6 1.6 0 0 1 2.4-2L9 14.5"/>',
  circle: '<circle cx="12" cy="12" r="8"/>', repeat: '<path d="M17 2.5 20.5 6 17 9.5"/><path d="M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13.5M7 21.5 3.5 18 7 14.5"/><path d="M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5"/>',
  translate: '<path d="M4 5h9M8.5 3v2M6 5c0 4 3 7 6 8M11 5c0 4-3 7-6.5 8.5"/><path d="m13 21 4-9 4 9M14.5 18h5"/>',
  hands: '<path d="M7.5 13 5 10.5a1.5 1.5 0 0 1 2-2.2l3.5 3.2V4.5a1.5 1.5 0 0 1 3 0V15"/><path d="M10.5 11.5V18a3 3 0 0 0 3 3h1.5a4 4 0 0 0 4-4v-3.5a1.5 1.5 0 0 0-3 0"/><path d="M18 3.5 19 2M20.5 6.5 22 6"/>',
  sparkles: '<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z"/><path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  list: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="m3.5 6 1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17"/>',
  textsize: '<path d="M3 19 8 6l5 13M5 14.5h6M14 19l3.5-9 3.5 9M15.2 16h4.6"/>', type: '<path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/>',
  bubble: '<path d="M4.5 5h15v10.5h-9L6 19.5v-4H4.5z"/>', drive: '<rect x="3.5" y="13" width="17" height="6.5" rx="2"/><path d="M5.5 13 8 5h8l2.5 8"/><circle cx="16.5" cy="16.2" r=".8" fill="currentColor"/>',
  person: '<circle cx="12" cy="6" r="2.5"/><path d="M8.5 21v-6.5L7 10.5h10l-1.5 4V21M12 15v6"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>', grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  reset: '<path d="M4 4.5v5h5"/><path d="M4.8 14a7.5 7.5 0 1 0 1.5-7.6L4 9.5"/>', box: '<rect x="4" y="4" width="16" height="16" rx="3"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z"/>',
};
export function icon(name, cls) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('width', '22'); s.setAttribute('height', '22');
  s.setAttribute('fill', 'none');
  s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '1.9');
  s.setAttribute('stroke-linecap', 'round');
  s.setAttribute('stroke-linejoin', 'round');
  if (cls) s.setAttribute('class', cls);
  s.innerHTML = P[name] || P.circle;
  return s;
}

// ---------- Haptics ----------
// Android: the vibration API. iOS 18+: clicking a switch's label plays the system's light tap.
const hapticLabel = () => document.getElementById('haptic');
export const haptics = {
  enabled: true,
  tap() { buzz(8); },
  select() { buzz(5); },
  success() { buzz([10, 60, 14]); },
};
function buzz(pattern) {
  if (!haptics.enabled) return;
  if (navigator.vibrate) { try { navigator.vibrate(pattern); return; } catch { /* ignore */ } }
  hapticLabel()?.click();
}

// ---------- Overlays ----------
let sheetDepth = 0;
/** A bottom sheet. Returns {close, body, el}. content: (body, close) => void */
export function sheet({ title, full = false, left, right, content, onClose }) {
  const back = h('div', { class: 'backdrop' });
  const body = h('div', { class: 'sheet-body' });
  const el = h('div', { class: 'sheet' + (full ? ' full' : ''), role: 'dialog', 'aria-modal': 'true' },
    h('div', { class: 'grabber' }),
    (title || left || right) ? h('div', { class: 'sheet-head' },
      h('div', { class: 'l' }, left || ''), h('h3', null, title || ''), h('div', { class: 'r' }, right || '')) : null,
    body);
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    el.classList.remove('show'); back.classList.remove('show');
    setTimeout(() => { el.remove(); back.remove(); }, 320);
    sheetDepth--;
    onClose?.();
  };
  back.addEventListener('click', close);
  dragToClose(el, close);
  document.body.append(back, el);
  sheetDepth++;
  content(body, close);
  requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.add('show'); back.classList.add('show'); }));
  return { close, body, el };
}
export const sheetOpen = () => sheetDepth > 0;

function dragToClose(el, close) {
  let y0 = null, dy = 0;
  el.addEventListener('touchstart', e => {
    const scroller = e.target.closest('.sheet-body');
    if (scroller && scroller.scrollTop > 0) { y0 = null; return; }
    y0 = e.touches[0].clientY; dy = 0;
  }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (dy > 0) { el.style.transition = 'none'; el.style.transform = `translateY(${dy}px)`; }
  }, { passive: true });
  el.addEventListener('touchend', () => {
    if (y0 == null) return;
    el.style.transition = ''; el.style.transform = '';
    if (dy > 110) close();
    y0 = null;
  });
}

/** A small menu by a point, like iOS's long-press menus. items: [{label, icon, danger, run}] */
export function menu(x, y, items) {
  const catchEl = h('div', { class: 'menu-catch' });
  const m = h('div', { class: 'menu' }, items.map(it =>
    h('button', { class: it.danger ? 'danger' : '', onclick: () => { done(); it.run(); } }, h('span', null, it.label), it.icon ? icon(it.icon) : null)));
  const done = () => { m.remove(); catchEl.remove(); };
  catchEl.addEventListener('click', done);
  catchEl.addEventListener('touchstart', e => { e.preventDefault(); done(); }, { passive: false });
  document.body.append(catchEl, m);
  const r = m.getBoundingClientRect();
  const left = Math.min(Math.max(10, x - r.width / 2), innerWidth - r.width - 10);
  let top = y - r.height - 12;
  if (top < 50) top = y + 16;
  m.style.left = left + 'px'; m.style.top = Math.min(top, innerHeight - r.height - 10) + 'px';
  return done;
}

/** An alert with buttons. buttons: [{label, danger, bold, run}] */
export function dialog({ title, message, input, buttons }) {
  const back = h('div', { class: 'backdrop show' });
  const field = input ? h('input', { type: input.type || 'text', inputmode: input.inputmode, placeholder: input.placeholder || '' }) : null;
  const box = h('div', { class: 'dialog', role: 'alertdialog' },
    h('div', { class: 'd-body' }, h('h4', null, title), message ? h('p', null, message) : null, field),
    h('div', { class: 'd-btns' }, buttons.map(b => h('button', { class: b.danger ? 'danger' : '', onclick: () => { close(); b.run?.(field?.value); } }, b.label))));
  const close = () => { box.remove(); back.remove(); };
  back.addEventListener('click', close);
  document.body.append(back, box);
  field?.focus();
}
export const confirmBox = (title, message, label, run, danger = true) =>
  dialog({ title, message, buttons: [{ label: 'Cancel' }, { label, danger, run }] });

let toastTimer;
export function toast(text) {
  document.querySelector('.toast')?.remove();
  const t = h('div', { class: 'toast' }, text);
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 2200);
}

/** Press and hold: calls fn(x, y) after 450 ms without moving; a normal tap still reaches onclick. */
export function onHold(el, fn) {
  let timer = null, sx = 0, sy = 0, fired = false;
  const start = (x, y) => { fired = false; sx = x; sy = y; timer = setTimeout(() => { fired = true; timer = null; fn(x, y); }, 450); };
  const cancel = () => { clearTimeout(timer); timer = null; };
  el.addEventListener('touchstart', e => { const t = e.touches[0]; start(t.clientX, t.clientY); }, { passive: true });
  el.addEventListener('touchmove', e => { const t = e.touches[0]; if (Math.hypot(t.clientX - sx, t.clientY - sy) > 8) cancel(); }, { passive: true });
  el.addEventListener('touchend', e => { cancel(); if (fired) e.preventDefault(); });
  el.addEventListener('contextmenu', e => { e.preventDefault(); cancel(); if (!fired) fn(e.clientX, e.clientY); fired = true; });
  el.addEventListener('click', e => { if (fired) { e.stopPropagation(); e.preventDefault(); fired = false; } }, true);
}

export function switchEl(checked, onchange) {
  const input = h('input', { type: 'checkbox', checked, onchange: e => onchange(e.target.checked) });
  return h('label', { class: 'switch' }, input, h('i'));
}
export function segmented(options, value, onpick) {
  return h('div', { class: 'segmented', role: 'tablist' }, options.map(([v, label]) =>
    h('button', { class: v === value ? 'on' : '', role: 'tab', 'aria-selected': String(v === value), onclick: () => { haptics.select(); onpick(v); } }, label)));
}
export function progress(value) {
  return h('div', { class: 'progress' }, h('i', { style: { width: Math.max(0, Math.min(1, value)) * 100 + '%' } }));
}
export function sectionTitle(title, urdu) {
  return h('div', { class: 'section-title' }, h('h2', null, title), urdu ? h('span', { class: 'urdu' }, urdu) : null);
}
export function searchField(placeholder, value, oninput) {
  const input = h('input', { type: 'search', placeholder, value: value || '', autocomplete: 'off', oninput: e => oninput(e.target.value) });
  return h('label', { class: 'search' }, icon('search'), input);
}

/** Share text (or a file) with the system sheet where there is one; otherwise copy text. */
export async function shareText(text) {
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copyText(text);
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied'); }
  catch { toast('Could not copy'); }
}
