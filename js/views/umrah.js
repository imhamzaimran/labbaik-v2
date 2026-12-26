// Umrah tab (guide, duas, checklist) and the Statistics screen.
import { h, icon, haptics, fmt, progress, segmented, sectionTitle, confirmBox } from '../ui.js';
import { C, state, update, todayCount, streak, dayKey, daysAgo, dhikr, resumeDhikr } from '../state.js';
import { push } from '../router.js';
import { duaList, guideStepCard } from './common.js';
import { openCounter } from './counter.js';

export function umrahRoot() {
  let section = 'guide';
  return {
    title: 'Umrah', large: true,
    build: screen => [
      h('div', { class: 'large-title-text' }, 'Umrah'),
      h('div', { class: 'subline' }, 'Your step-by-step guide · عمرہ'),
      segmented([['guide', 'Guide'], ['duas', 'Duas'], ['checklist', 'Checklist']], section, v => { section = v; screen.rerender(); }),
      section === 'duas' ? duaList(C.umrahDuas) : section === 'checklist' ? checklist() : C.guide.map(s => guideStepCard(s, { open: s.id === 'g0', scope: 'umrah' })),
    ],
  };
}

function checklist() {
  const items = C.umrahChecklist, ready = items.filter(i => state.data.checklist[i.id]).length;
  return [
    h('div', { style: { display: 'flex', alignItems: 'center', gap: '16px', padding: '0 4px' } },
      h('div', { style: { flex: 1 } },
        h('div', { class: 'eyebrow' }, 'PRIVATE ON THIS DEVICE'),
        h('div', { style: { fontSize: '22px', fontWeight: 700 } }, `${ready} of ${items.length} ready`),
        h('div', { class: 'muted', style: { fontSize: '13.5px' } }, "A personal reminder; it doesn't replace your group guide or scholar.")),
      h('div', { class: 'ring-badge tnum' }, `${ready}/${items.length}`)),
    h('div', { style: { padding: '0 4px 4px' } }, progress(ready / Math.max(items.length, 1))),
    items.map(it => {
      const on = !!state.data.checklist[it.id];
      return h('button', { class: 'check-row' + (on ? ' on' : ''), 'aria-pressed': String(on),
        onclick: () => { update(d => { if (on) delete d.checklist[it.id]; else d.checklist[it.id] = true; }); on ? haptics.select() : haptics.tap(); } },
        h('span', { class: 'check-box' }, icon('check')),
        h('div', { class: 'row-text' }, h('div', { class: 'row-title' }, it.t), h('div', { class: 'urdu', style: { fontSize: '13px', color: 'var(--muted)', textAlign: 'left', lineHeight: '2' } }, it.tu)));
    }),
    ready > 0 ? h('button', { class: 'plain-btn muted', onclick: () => confirmBox('Reset checklist?', 'All items are unticked.', 'Reset', () => update(d => { d.checklist = {}; })) }, 'Reset checklist') : null,
  ];
}

// ---------- Statistics ----------
export function openStats() {
  push({
    title: 'Statistics',
    build: () => {
      const t = state.data.tasbeeh, ring = state.data.settings.ring;
      const week = [6, 5, 4, 3, 2, 1, 0].map(i => { const d = daysAgo(i); return { d, v: t.hist[dayKey(d)] || 0 }; });
      const weekTotal = week.reduce((a, x) => a + x.v, 0);
      let month = 0; for (let i = 0; i < 30; i++) month += t.hist[dayKey(daysAgo(i))] || 0;
      const vals = Object.values(t.hist);
      const best = vals.length ? Math.max(...vals) : 0, active = vals.filter(v => v > 0).length;
      const top = Object.entries(t.per).filter(([k, v]) => v > 0 && dhikr(k)).sort((a, b) => b[1] - a[1]).slice(0, 6);
      const maxY = Math.max(ring, ...week.map(x => x.v)) * 1.15 || 1;
      const tile = (ic, value, label) => h('div', { class: 'stat-tile' }, icon(ic), h('b', null, value), h('span', null, label));
      return [
        h('div', { class: 'subline', style: { marginTop: 0 } }, 'Your dhikr over time'),
        h('div', { class: 'grid2' }, tile('sunrise', fmt(todayCount()), 'Today'), tile('flame', String(streak()), 'Day streak'), tile('calendar', fmt(weekTotal), 'Last 7 days'), tile('beads', fmt(t.total), 'All time')),
        h('div', { class: 'panel', style: { display: 'flex', flexDirection: 'column', gap: '14px' } },
          h('div', { style: { display: 'flex', alignItems: 'baseline' } }, h('b', { style: { fontSize: '18px' } }, 'This week'), h('span', { class: 'spacer' }), h('span', { class: 'muted', style: { fontSize: '12.5px' } }, `Ring: ${fmt(ring)} a day`)),
          h('div', null,
            h('div', { class: 'chart' },
              h('div', { class: 'rule', style: { bottom: `${ring / maxY * 100}%` } }),
              week.map(x => h('div', { class: 'bar' }, x.v > 0 ? h('span', null, fmt(x.v)) : null, h('i', { class: x.v >= ring ? 'met' : '', style: { height: `${x.v / maxY * 100}%`, minHeight: x.v > 0 ? '3px' : '0' } })))),
            h('div', { class: 'chart-days' }, week.map(x => h('span', null, x.d.toLocaleDateString('en-GB', { weekday: 'narrow' })))))),
        h('div', { class: 'grid2' }, tile('chart', fmt(month), 'Last 30 days'), tile('star', fmt(best), 'Best day'), tile('check', fmt(active), 'Active days'), tile('repeat', fmt(t.rounds), 'Rounds now')),
        sectionTitle('Most recited'),
        top.length ? h('div', { class: 'group' }, top.map(([id, v]) => {
          const d = dhikr(id);
          return h('button', { class: 'row', onclick: () => { resumeDhikr(id); openCounter(); } },
            h('div', { class: 'row-text', style: { display: 'flex', flexDirection: 'column', gap: '7px' } }, h('div', { class: 'row-title', style: { fontSize: '15.5px' } }, d.en), progress(v / top[0][1])),
            h('span', { class: 'muted tnum', style: { fontSize: '14px' } }, fmt(v)));
        })) : h('div', { class: 'muted', style: { padding: '24px 0' } }, 'Start counting and your dhikr will show here.'),
        h('div', { class: 'foot-note' }, 'Statistics stay private on this device.'),
      ];
    },
  });
}
