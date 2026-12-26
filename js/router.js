// Tabs, each with its own stack of screens (push / back, swipe from the left edge to go back).
import { h, icon } from './ui.js';
import { subscribe } from './state.js';

export const TABS = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'dhikr', label: 'Dhikr', icon: 'beads' },
  { id: 'quran', label: "Qur'an", icon: 'book' },
  { id: 'umrah', label: 'Umrah', icon: 'kaaba' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const roots = {};        // tab id → () => screen spec
const stacks = {};       // tab id → [mounted screens]
const views = {};        // tab id → container element
let active = 'today';
let tabbar;
let covered = false;     // a full-screen overlay (the counter) hides the tabs

export function registerRoot(tab, spec) { roots[tab] = spec; }
export const activeTab = () => active;

/**
 * A screen spec: {title, large, build(screen) → Node | Node[], right(screen) → Node, left, live, onShow, onHide, flush}
 * build runs again whenever saved data changes (unless live === false), keeping the scroll position.
 */
function mount(spec, tab) {
  const el = h('section', { class: 'screen' + (spec.large ? ' large-title' : '') });
  const screen = { spec, el, tab, dirty: false, rerender: () => render(screen) };
  el.addEventListener('scroll', () => el.classList.toggle('scrolled', el.scrollTop > (spec.large ? 40 : 4)), { passive: true });
  return screen;
}

function render(screen) {
  const { spec, el } = screen;
  const top = el.scrollTop;
  const stack = stacks[screen.tab];
  const canBack = stack && stack.indexOf(screen) > 0;
  const left = canBack
    ? h('button', { class: 'glass-btn', 'aria-label': 'Back', onclick: () => pop(screen.tab) }, icon('left'))
    : (spec.left ? spec.left(screen) : '');
  const nav = h('header', { class: 'navbar' + (spec.solidNav ? ' solid' : '') },
    h('div', { class: 'nav-left' }, left),
    h('div', { class: 'nav-title' }, typeof spec.title === 'function' ? spec.title() : spec.title || ''),
    h('div', { class: 'nav-right' }, spec.right ? spec.right(screen) : ''));
  const body = h('div', { class: 'screen-body' + (spec.bodyClass ? ' ' + spec.bodyClass : '') });
  const built = [spec.build(screen, body)].flat(Infinity).filter(Boolean);
  if (spec.flush) el.replaceChildren(nav, ...built);
  else { body.append(...built); el.replaceChildren(nav, body); }
  el.scrollTop = top;
  screen.dirty = false;
  spec.afterRender?.(screen);
}

export function push(spec, tab = active) {
  const stack = stacks[tab];
  const prev = stack[stack.length - 1];
  const screen = mount(spec, tab);
  stack.push(screen);
  screen.el.classList.add('enter');
  views[tab].append(screen.el);
  render(screen);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    screen.el.classList.remove('enter');
    prev?.el.classList.add('under');
  }));
  setTimeout(() => { if (prev && stack.includes(prev)) prev.el.style.visibility = 'hidden'; }, 360);
  prev?.spec.onHide?.(prev);
  spec.onShow?.(screen);
  return screen;
}

export function pop(tab = active) {
  const stack = stacks[tab];
  if (stack.length < 2) return;
  const screen = stack.pop();
  const prev = stack[stack.length - 1];
  prev.el.style.visibility = '';
  if (prev.dirty) render(prev);
  screen.el.classList.add('leave');
  prev.el.classList.remove('under');
  screen.spec.onHide?.(screen);
  screen.spec.onClose?.(screen);
  prev.spec.onShow?.(prev);
  setTimeout(() => screen.el.remove(), 360);
}
export function popToRoot(tab = active) { while (stacks[tab].length > 1) pop(tab); }
export function topScreen(tab = active) { const s = stacks[tab]; return s[s.length - 1]; }

export function selectTab(id) {
  if (id === active) { popToRoot(id); topScreen(id).el.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  topScreen(active)?.spec.onHide?.(topScreen(active));
  views[active].classList.remove('active');
  active = id;
  views[id].classList.add('active');
  const top = topScreen(id);
  if (top.dirty) render(top);
  top.spec.onShow?.(top);
  for (const b of tabbar.children) b.classList.toggle('on', b.dataset.tab === id);
  try { sessionStorage.setItem('labbaik.tab', id); } catch { /* ignore */ }
  dispatchEvent(new Event('labbaik:tab'));
}

export function setCovered(on) {
  covered = on;
  if (!on) refresh();
  dispatchEvent(new Event('labbaik:tab'));
}
/** Redraw what is visible; mark the rest to redraw when shown. */
export function refresh() {
  for (const tab of TABS) {
    for (const s of stacks[tab.id] || []) {
      const visible = !covered && tab.id === active && s === topScreen(tab.id);
      if (visible && s.spec.live !== false) render(s); else s.dirty = true;
    }
  }
}

export function start(app) {
  app.replaceChildren();
  for (const tab of TABS) {
    const v = h('div', { class: 'tabview' + (tab.id === active ? ' active' : '') });
    views[tab.id] = v;
    stacks[tab.id] = [];
    app.append(v);
    const screen = mount(roots[tab.id](), tab.id);
    stacks[tab.id].push(screen);
    render(screen);
    v.append(screen.el);
  }
  tabbar = h('nav', { class: 'tabbar', role: 'tablist' }, TABS.map(t =>
    h('button', { 'data-tab': t.id, role: 'tab', class: t.id === active ? 'on' : '', onclick: () => selectTab(t.id) }, icon(t.icon), h('span', null, t.label))));
  document.body.append(tabbar);
  subscribe(refresh);
  edgeSwipeBack(app);
  let saved = null;
  try { saved = sessionStorage.getItem('labbaik.tab'); } catch { /* ignore */ }
  if (saved && saved !== active && roots[saved]) selectTab(saved);
}

// Swipe from the left edge to go back, as on iPhone.
function edgeSwipeBack(app) {
  let sx = null, sy = 0, screen = null, dx = 0;
  app.addEventListener('touchstart', e => {
    const t = e.touches[0];
    if (t.clientX > 24 || stacks[active].length < 2 || covered) { sx = null; return; }
    sx = t.clientX; sy = t.clientY; dx = 0; screen = topScreen(active);
  }, { passive: true });
  app.addEventListener('touchmove', e => {
    if (sx == null) return;
    const t = e.touches[0];
    dx = t.clientX - sx;
    if (Math.abs(t.clientY - sy) > Math.abs(dx) && dx < 20) { sx = null; screen.el.style.transform = ''; return; }
    if (dx > 0) { screen.el.style.transition = 'none'; screen.el.style.transform = `translateX(${dx}px)`; }
  }, { passive: true });
  app.addEventListener('touchend', () => {
    if (sx == null) return;
    screen.el.style.transition = ''; screen.el.style.transform = '';
    if (dx > innerWidth * 0.3) pop(active);
    sx = null;
  });
}
