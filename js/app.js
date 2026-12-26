// Labbaik web: start-up. Loads the content, the saved data and the five tabs.
import { setContent, init, state, subscribe } from './state.js';
import { haptics, h } from './ui.js';
import { registerRoot, start } from './router.js';
import { todayRoot } from './views/today.js';
import { dhikrRoot } from './views/dhikr.js';
import { quranRoot } from './views/quran.js';
import { umrahRoot } from './views/umrah.js';
import { settingsRoot } from './views/settings.js';
import { openCounter, counterWasOpen } from './views/counter.js';
import { loadQuran } from './quran-data.js';

function applySettings() {
  const s = state.data.settings;
  document.documentElement.style.setProperty('--ar-size', s.arabicSize + 'px');
  haptics.enabled = s.haptics;
}

async function boot() {
  const app = document.getElementById('app');
  try {
    const res = await fetch('data/content.json');
    setContent(await res.json());
  } catch {
    app.replaceChildren(h('div', { id: 'splash' }, h('div', { class: 'splash-ar' }, 'لَبَّيْك'),
      h('p', { class: 'muted center', style: { maxWidth: '280px' } }, "Labbaik couldn't load. Open it once with an internet connection; after that it works offline.")));
    return;
  }
  init();
  applySettings();
  subscribe(applySettings);
  registerRoot('today', todayRoot);
  registerRoot('dhikr', dhikrRoot);
  registerRoot('quran', quranRoot);
  registerRoot('umrah', umrahRoot);
  registerRoot('settings', settingsRoot);
  start(app);
  if (counterWasOpen()) openCounter();
  // Warm the Qur'an in the background so the tab opens at once (and is cached for offline).
  setTimeout(() => loadQuran().catch(() => {}), 1500);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
boot();
