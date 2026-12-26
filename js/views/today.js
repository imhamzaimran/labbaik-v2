// Today: the current dhikr, goal, ring, prayer times, Umrah, daily adhkar and the dua of the day.
import { h, icon, haptics, fmt, progress, sheet, segmented, searchField, sectionTitle } from '../ui.js';
import { C, state, update, todayCount, streak, dhikr, duaOfTheDay, adhkarDone, adhkarFor, adhkarCount, dayKey, methodKey, asrFactor, deviceTZ } from '../state.js';
import { prayerDay, PRAYERS, prayerName, timeParts, currentAdhkarSet, nextPrayer, nearestCity } from '../prayer.js';
import { drawBeads } from '../beads.js';
import { push, selectTab } from '../router.js';
import { recitationCard, closeCard } from './common.js';
import { openCounter } from './counter.js';

export function dateLine(now = new Date()) {
  const day = now.toLocaleDateString('en-GB', { weekday: 'long', month: 'long', day: 'numeric' });
  let hijri = '';
  try {
    hijri = new Intl.DateTimeFormat('en-GB-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(now).replace(/\s*AH$/, '') + ' AH';
  } catch { /* no Hijri calendar in this browser */ }
  return hijri ? `${day} · ${hijri}` : day;
}

export function todayRoot() {
  return {
    title: 'Today', large: true,
    build: () => [
      h('div', { class: 'large-title-text' }, 'Today'),
      h('div', { class: 'subline' }, dateLine()),
      heroCard(),
      goalCard(),
      ringCard(),
      prayerCard(),
      umrahCard(),
      sectionTitle('Daily adhkar', 'روزانہ اذکار'),
      dailyAdhkarList(),
      sectionTitle('Dua of the day', 'آج کی دعا'),
      recitationCard(duaOfTheDay(), { key: 'today-dua' }),
      h('div', { class: 'foot-note' }, 'Works fully offline · مکمل طور پر آف لائن'),
    ],
    onShow: s => { s.timer = setInterval(() => s.rerender(), 30000); },
    onHide: s => clearInterval(s.timer),
  };
}

function heroCard() {
  const t = state.data.tasbeeh;
  const showLast = t.count === 0 && t.last && dhikr(t.last.id);
  const d = dhikr(showLast ? t.last.id : t.id) || C.dhikr[0];
  const n = showLast ? t.last.n : t.count;
  const of = showLast ? t.last.n : t.target;
  const label = showLast ? 'Completed' : t.count > 0 ? 'In progress' : t.seq ? 'After-prayer tasbih' : 'Start counting';
  const frac = of > 0 ? Math.min(1, n / of) : (n % 33) / 33;
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const card = h('button', { class: 'panel hero pressable', 'aria-label': 'Open the counter', onclick: () => openCounter() },
    h('div', { style: { position: 'relative', zIndex: 1, minWidth: 0, flex: 1, paddingRight: '100px' } },
      h('div', { class: 'hero-label' }, label),
      h('div', { class: 'hero-ar' }, d.ar),
      h('div', { class: 'hero-en' }, d.en),
      h('div', { class: 'hero-n tnum' }, fmt(n), of > 0 ? h('small', null, ` / ${fmt(of)}`) : null)),
    canvas);
  requestAnimationFrame(() => drawBeads(canvas, { count: 26, lit: Math.round(frac * 26), maxBead: 7.5, gap: 0.5, style: 'wood' }));
  return card;
}

function goalCard() {
  const today = todayCount(), goal = state.data.settings.goal;
  return h('div', { class: 'panel', style: { padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' } },
    h('div', { class: 'goal-top' },
      h('span', { class: 'muted', style: { fontSize: '14px' } }, 'Daily goal'), h('span', { class: 'spacer' }),
      h('span', { class: 'big-of tnum' }, fmt(today), h('small', null, ` / ${fmt(goal)}`)),
      h('button', { class: 'mini-btn', onclick: () => choiceSheet('Daily goal', 'Choose how many dhikr you want to do each day.', [100, 500, 1000, 2000, 5000, 10000], goal, v => update(d => { d.settings.goal = v; })) }, 'Edit')),
    progress(today / Math.max(goal, 1)));
}

function ringCard() {
  const today = todayCount(), ring = state.data.settings.ring, st = streak();
  const dots = 30, lit = Math.floor(dots * Math.min(today, ring) / Math.max(ring, 1));
  const dotEls = [];
  for (let i = 0; i < dots; i++) {
    const a = i / dots * 2 * Math.PI, r = 44;
    dotEls.push(h('i', { class: i < lit ? 'on' : '', style: { left: `${48 + r * Math.sin(a) - 3.25}px`, top: `${48 - r * Math.cos(a) - 3.25}px` } }));
  }
  return h('div', { class: 'panel ring-card' },
    h('div', { class: 'dot-ring' }, dotEls, h('div', { class: 'mid' }, h('b', null, st), h('span', null, st === 1 ? 'day' : 'days'))),
    h('div', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' } },
      h('div', { class: 'goal-top' }, h('span', { class: 'muted', style: { fontSize: '14px' } }, 'Daily ring'), h('span', { class: 'spacer' }),
        h('button', { class: 'mini-btn', onclick: () => choiceSheet('Daily ring', 'Close your ring each day to keep your streak going.', [33, 99, 100, 300, 500, 1000], ring, v => update(d => { d.settings.ring = v; })) }, 'Edit')),
      h('div', { class: 'big-of tnum', style: { fontSize: '22px' } }, fmt(Math.min(today, ring)), h('small', { style: { fontSize: '15px' } }, ` / ${fmt(ring)}`)),
      h('div', { class: 'gold', style: { fontSize: '13px', fontWeight: 600 } }, today >= ring ? 'Ring closed today ✓' : `${fmt(ring - today)} more to go`),
      weekDots()));
}

function weekDots() {
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const start = new Date(today); start.setDate(today.getDate() - today.getDay());
  const els = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const isToday = dayKey(d) === dayKey(today);
    const met = (state.data.tasbeeh.hist[dayKey(d)] || 0) >= state.data.settings.ring;
    els.push(h('div', { class: (isToday ? 'today ' : '') + (d > today && !isToday ? 'future' : '') },
      d.toLocaleDateString('en-GB', { weekday: 'short' }), h('i', { class: met ? 'met' : '' })));
  }
  return h('div', { class: 'week' }, els);
}

export function choiceSheet(title, note, options, value, apply) {
  sheet({
    content: (body, close) => body.append(
      h('h2', null, title), h('p', { class: 'muted', style: { margin: '0 0 10px', fontSize: '14px' } }, note),
      h('div', { class: 'choice-grid' }, options.map(v => h('button', { class: v === value ? 'on' : '', onclick: () => { apply(v); haptics.select(); close(); } }, fmt(v))))),
  });
}

// ---------- Prayer times ----------
const until = ms => { const m = Math.max(1, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };

function timeline(nodes) {
  return h('div', { class: 'timeline' }, nodes.map(n => {
    const [hm, ap] = n.time.split(' ');
    return h('div', { class: n.next ? 'next' : n.passed ? 'passed' : '' }, h('i'), h('span', null, n.name), h('b', null, hm, ap ? h('small', null, ap) : null));
  }));
}

let locating = false, locError = '';
export function useMyLocation(done) {
  if (!navigator.geolocation) { locError = 'Location is not available in this browser. Search for your city instead.'; done?.(false); return; }
  locating = true; locError = ''; update(() => {}, { quiet: false });
  navigator.geolocation.getCurrentPosition(pos => {
    locating = false;
    const { latitude: lat, longitude: lng } = pos.coords;
    const city = nearestCity(lat, lng);
    update(d => { d.settings.location = { name: city ? city.name : 'My location', lat, lng, tz: deviceTZ() }; });
    haptics.success();
    done?.(true);
  }, err => {
    locating = false;
    locError = err.code === 1 ? 'Location permission was denied. Allow it in your browser settings, or search for your city.' : "Couldn't get your location. Try again, or search for your city.";
    update(() => {});
    done?.(false);
  }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
}

function prayerCard() {
  const now = new Date(), day = prayerDay(now), loc = state.data.settings.location;
  if (!day || !loc) {
    return h('div', { class: 'panel' },
      h('div', { style: { fontSize: '20px', fontWeight: 700 } }, 'Your prayer times'),
      h('div', { class: 'muted', style: { fontSize: '13.5px', marginTop: '2px' } }, "Set your location to see today's times. They're worked out on your device, even offline."),
      timeline(PRAYERS.map(p => ({ name: prayerName(p), time: '--:--' }))),
      h('button', { class: 'gold-btn', onclick: () => useMyLocation() }, locating ? icon('reset', 'spin') : icon('location'), 'Use my location'),
      locError ? h('div', { style: { fontSize: '12.5px', color: '#FF8F6B', paddingTop: '8px' } }, locError) : null,
      h('button', { class: 'plain-btn', onclick: citySheet }, 'Search city'));
  }
  const np = nextPrayer(now);
  const nodes = PRAYERS.map(p => ({ name: prayerName(p), time: timeParts(day[p], day.tz).join(' '), passed: day[p] <= now, next: p === np.p }));
  return h('div', { class: 'panel' },
    h('div', { style: { display: 'flex', alignItems: 'flex-start', gap: '8px' } },
      h('div', { style: { flex: 1, minWidth: 0 } },
        h('div', { style: { fontSize: '20px', fontWeight: 700 } }, 'Your prayer times'),
        h('div', { class: 'muted', style: { fontSize: '13.5px', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' } },
          icon('pin'), `${loc.name} · `, h('b', { class: 'gold' }, prayerName(np.p)), ` in ${until(np.at - now)}`)),
      h('button', { class: 'mini-btn', onclick: citySheet }, 'Change')),
    timeline(nodes),
    h('div', { class: 'dim center', style: { fontSize: '11.5px' } },
      `Sunrise ${timeParts(day.sunrise, day.tz).join(' ')} · ${C.methods[methodKey()]?.t || ''} · Asr ${asrFactor() === 2 ? 'Hanafi' : 'standard'}`));
}

export function citySheet() {
  let query = '';
  sheet({
    title: 'Prayer times location', full: true,
    content: (body, close) => {
      const list = h('div', { class: 'list' });
      const err = h('div', { style: { fontSize: '12.5px', color: '#FF8F6B' } });
      const draw = () => {
        const cur = state.data.settings.location?.name;
        list.replaceChildren(...C.cities.filter(c => !query || c.name.toLowerCase().includes(query.toLowerCase())).map(c =>
          h('button', { class: 'row', onclick: () => { update(d => { d.settings.location = { name: c.name, lat: c.lat, lng: c.lng, tz: c.tz }; }); haptics.select(); close(); } },
            h('div', { class: 'row-text' }, h('div', { class: 'row-title' }, c.name), h('div', { class: 'row-sub' }, c.tz.replace(/_/g, ' '))),
            cur === c.name ? icon('check', 'gold') : null)));
      };
      draw();
      body.append(
        searchField('Search city', '', v => { query = v; draw(); }),
        h('div', { class: 'list' }, h('button', { class: 'row gold', onclick: () => useMyLocation(ok => { if (ok) close(); else err.textContent = locError; }) },
          h('span', { class: 'ic' }, icon('location')), h('div', { class: 'row-text' }, h('div', { class: 'row-title gold' }, 'Use my location')))),
        err,
        h('div', { class: 'list-head', style: { padding: '8px 4px 0' } }, 'Cities'),
        list);
    },
  });
}

function umrahCard() {
  const total = C.umrahChecklist.length, ready = C.umrahChecklist.filter(c => state.data.checklist[c.id]).length;
  return h('button', { class: 'umrah-card pressable', onclick: () => selectTab('umrah') },
    h('div', null,
      h('div', { class: 'muted', style: { fontSize: '13px' } }, 'Umrah companion'),
      h('div', { style: { fontSize: '20px', fontWeight: 700, margin: '3px 0' } }, 'Your Umrah guide'),
      h('div', { class: 'muted', style: { fontSize: '14px' } }, 'From Ihram to Halq or Taqsir, step by step with duas.')),
    h('span', { class: 'pill-soft', style: { alignSelf: 'flex-start' } }, icon('list'), `${ready}/${total} ready`));
}

// ---------- Daily adhkar ----------
export const ADHKAR_INFO = { m: ['Morning', 'صبح کے اذکار', 'sunrise'], e: ['Evening', 'شام کے اذکار', 'sunset'], s: ['Before sleep', 'سونے سے پہلے', 'moonStars'] };

function dailyAdhkarList() {
  const now = currentAdhkarSet();
  const order = [now, ...['m', 'e', 's'].filter(x => x !== now)];
  return h('div', { class: 'group' }, order.map(set => {
    const [name, urdu, ic] = ADHKAR_INFO[set], p = adhkarDone(set);
    return h('button', { class: 'row', onclick: () => openAdhkar(set) },
      h('span', { class: 'tile' + (set === now ? ' soft' : '') }, icon(ic)),
      h('div', { class: 'row-text' },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, h('span', { class: 'row-title' }, name), set === now ? h('span', { class: 'badge-now' }, 'NOW') : null),
        h('div', { class: 'urdu', style: { fontSize: '12px', color: 'var(--muted)', textAlign: 'left' } }, urdu)),
      h('span', { class: 'tnum', style: { fontSize: '14px', color: p.done === p.total ? 'var(--gold)' : 'var(--muted)' } }, `${p.done}/${p.total}`),
      icon('right', 'chev'));
  }));
}

/** One adhkar list with expandable cards and a tap-to-count button on each. */
export function openAdhkar(initial) {
  let set = initial;
  push({
    title: () => ADHKAR_INFO[set][0],
    build: screen => {
      const items = adhkarFor(set), p = adhkarDone(set), today = dayKey();
      const isDone = it => it.id === 's-mulk' ? state.data.mulkDay === today : adhkarCount(`${set}:${it.id}`) >= (it.n || 1);
      return [
        segmented([['m', 'Morning'], ['e', 'Evening'], ['s', 'Sleep']], set, v => { set = v; screen.rerender(); screen.el.querySelector('.nav-title').textContent = ADHKAR_INFO[set][0]; }),
        set === 's' ? h('div', { class: 'panel', style: { padding: '14px', fontSize: '14px', color: '#D8D0C4' } }, C.sleepTip.en) : null,
        h('div', { style: { padding: '0 4px', display: 'flex', flexDirection: 'column', gap: '6px' } },
          h('div', { class: 'muted', style: { fontSize: '13px' } }, `${p.done} of ${p.total} done today`), progress(p.done / Math.max(p.total, 1))),
        items.map(it => {
          const n = it.n || 1, mulk = it.id === 's-mulk', key = `${set}:${it.id}`;
          const c = mulk ? (state.data.mulkDay === today ? 1 : 0) : adhkarCount(key), done = c >= n;
          const btn = h('button', {
            class: 'count-btn' + (done ? ' done' : ''),
            onclick: e => {
              e.stopPropagation();
              update(d => {
                if (mulk) d.mulkDay = done ? '' : today;
                else { if (d.adhkarDay !== today) { d.adhkarDay = today; d.adhkarProgress = {}; } d.adhkarProgress[key] = done ? 0 : c + 1; }
              });
              if (!done && c + 1 >= n) { haptics.success(); closeCard('adhkar:' + key); } else haptics.tap();
            },
          }, icon(done ? 'check' : n > 1 ? 'tap' : 'circle'), done ? 'Done · مکمل' : n > 1 ? `Tap to count · ${c} / ${n}` : 'Tap when done');
          return recitationCard(it, { key: 'adhkar:' + key, showFavourite: false, done: isDone(it), footer: btn });
        }),
      ];
    },
  });
}
