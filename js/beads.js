// The tilted loop of prayer beads, drawn on a canvas: a port of BeadLoop.swift.

export const STYLES = {
  wood: { name: 'Wood', body: ['#8F6248', '#55362A', '#2C1C15', '#140C09'], lit: ['#FFE4C4', '#FF9A5A', '#E2501F', '#7C1F09'], halo: '#FF6A2A' },
  amber: { name: 'Amber', body: ['#FFD28A', '#D98A2B', '#8A4B12', '#3D1E06'], lit: ['#FFF6DA', '#FFD66B', '#E7A62A', '#7A4A0A'], halo: '#FFC23A' },
  pearl: { name: 'Pearl', body: ['#FFFFFF', '#E9E4DA', '#B8B0A2', '#6E675C'], lit: ['#FFF8E1', '#F6D67D', '#D4A23C', '#7A5414'], halo: '#F2C14E' },
  emerald: { name: 'Emerald', body: ['#5FD3A0', '#1E8A5B', '#0E4A30', '#04200F'], lit: ['#FFF3CF', '#FFC970', '#E09A2E', '#6B4108'], halo: '#FFB347' },
  onyx: { name: 'Onyx', body: ['#6A6A70', '#2E2E33', '#121214', '#050505'], lit: ['#E6FFF6', '#7FF0C5', '#1FB386', '#07523A'], halo: '#3BE3A8' },
};
export const DESIGNS = [...Object.entries(STYLES).map(([id, s]) => ({ id, name: s.name, kind: 'beads' })), { id: 'ring', name: 'Ring', kind: 'ring' }, { id: 'digital', name: 'Digital', kind: 'digital' }];
export const design = id => DESIGNS.find(d => d.id === id) || DESIGNS[0];

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}
function radial(ctx, x, y, r, colors) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}
function ellipse(ctx, x, y, w, h) { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2); }

/** Size the canvas to its CSS box at device resolution; returns [ctx, width, height] in CSS pixels. */
export function prepare(canvas) {
  const dpr = Math.min(devicePixelRatio || 1, 3);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return [ctx, w, h];
}

/** opts: {count, lit, level, restLevel, imamLit, style, maxBead, gap} */
export function drawBeads(canvas, opts) {
  const [ctx, w] = prepare(canvas);
  if (!w) return;
  const { count, lit = 0, level = 1, restLevel = 0, imamLit = false, maxBead = 11.5, gap = 0.44 } = opts;
  const style = STYLES[opts.style] || STYLES.wood;
  const cx = w / 2, rx = w * 0.40, ry = w * 0.235, cy = ry + w * 0.07;
  const perim = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
  const n = Math.max(count, 2);
  const base = Math.min(maxBead, perim * (1 - gap / (2 * Math.PI)) / (n - 1) * 0.52);
  const angle = k => gap / 2 + (2 * Math.PI - gap) * k / (n - 1);
  const at = t => [cx + rx * Math.sin(t), cy + ry * Math.cos(t)];
  const depth = y => (y - (cy - ry)) / (2 * ry);

  const items = [];
  for (let k = 0; k < n; k++) {
    const [x, y] = at(angle(k)); const d = depth(y);
    items.push({ k, x, y, r: base * (0.72 + 0.36 * d), depth: d, spacer: false });
  }
  if (n >= 20) {
    for (const k of [Math.round(n / 3) - 1, Math.round(2 * n / 3) - 1]) {
      const [x, y] = at((angle(k) + angle(k + 1)) / 2); const d = depth(y);
      items.push({ k: -1, x, y, r: base * (0.42 + 0.2 * d), depth: d, spacer: true });
    }
  }

  // warm light behind the loop
  ctx.fillStyle = radial(ctx, cx, cy + 8, rx + 30, [rgba('#6B4426', 0.32), 'rgba(0,0,0,0)']);
  ellipse(ctx, cx - rx - 30, cy - ry - 26, 2 * rx + 60, 2 * ry + 70); ctx.fill();
  ctx.strokeStyle = '#3A261B'; ctx.lineWidth = 1.2;
  ellipse(ctx, cx - rx, cy - ry, 2 * rx, 2 * ry); ctx.stroke();

  const levelOf = b => Math.min(b.k < lit ? level : restLevel, 4);
  const grownR = b => b.r * (1 + 0.035 * Math.max(levelOf(b) - 1, 0));

  for (const b of items) {
    if (b.spacer || levelOf(b) <= 0) continue;
    const boost = levelOf(b) - 1, r = grownR(b);
    const hr = Math.min(r * (2.5 + 0.3 * boost), Math.max(b.y - 6, r * 1.6));
    ctx.fillStyle = radial(ctx, b.x, b.y, hr, [rgba(style.halo, 0.55 + 0.1 * boost), rgba(style.halo, 0.12 + 0.04 * boost), rgba(style.halo, 0)]);
    ellipse(ctx, b.x - hr, b.y - hr, 2 * hr, 2 * hr); ctx.fill();
  }

  for (const b of [...items].sort((a, c) => a.y - c.y)) {
    if (b.spacer) {
      const x0 = b.x - b.r * 0.8, y0 = b.y - b.r * 1.15, ww = b.r * 1.6, hh = b.r * 2.3;
      const g = ctx.createLinearGradient(x0, 0, x0 + ww, 0);
      g.addColorStop(0, '#5F5F5F'); g.addColorStop(0.5, '#F0F0F0'); g.addColorStop(1, '#4F4F4F');
      ctx.fillStyle = g; ellipse(ctx, x0, y0, ww, hh); ctx.fill();
      continue;
    }
    const lv = levelOf(b), isLit = lv > 0, boost = Math.max(lv - 1, 0), r = grownR(b);
    const cxp = b.x - r * 0.24, cyp = b.y - r * 0.36;
    ctx.fillStyle = radial(ctx, cxp, cyp, r * 1.45, isLit ? style.lit : style.body);
    ellipse(ctx, b.x - r, b.y - r, 2 * r, 2 * r); ctx.fill();
    ctx.fillStyle = `rgba(0,0,0,${(1 - b.depth) * (isLit ? 0.1 : 0.45)})`; ctx.fill();
    if (lv > 1) {
      ctx.fillStyle = radial(ctx, b.x - r * 0.1, b.y - r * 0.2, r * 1.05, [`rgba(255,255,255,${0.14 * boost})`, `rgba(255,255,255,${0.04 * boost})`, 'rgba(255,255,255,0)']);
      ellipse(ctx, b.x - r, b.y - r, 2 * r, 2 * r); ctx.fill();
    }
    ctx.fillStyle = `rgba(255,255,255,${isLit ? 0.55 : 0.2})`;
    ellipse(ctx, b.x - r * 0.68, b.y - r * 0.62, r * 0.72, r * 0.44); ctx.fill();
  }

  // tassel
  const s = base / 11.5, tx = cx, ty = cy + ry + base * 0.5, len = 112 * s;
  const kx = tx - 7.5 * s, ky = ty - 1 * s, kw = 15 * s, kh = 26 * s, kmid = ky + kh / 2;
  if (imamLit) {
    const hr = 40 * s;
    ctx.fillStyle = radial(ctx, tx, kmid, hr, [rgba(style.halo, 0.85), rgba(style.halo, 0.25), rgba(style.halo, 0)]);
    ellipse(ctx, tx - hr, kmid - hr, 2 * hr, 2 * hr); ctx.fill();
  }
  ctx.fillStyle = radial(ctx, tx - 2 * s, ty + 6 * s, 16 * s, imamLit ? style.lit : style.body);
  ellipse(ctx, kx, ky, kw, kh); ctx.fill();
  if (imamLit) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ellipse(ctx, tx - 4.5 * s, ty + 2 * s, 5 * s, 8 * s); ctx.fill(); }
  const cap = ctx.createLinearGradient(tx - 4.5 * s, 0, tx + 4.5 * s, 0);
  cap.addColorStop(0, '#5F5F5F'); cap.addColorStop(0.5, '#F0F0F0'); cap.addColorStop(1, '#4F4F4F');
  ctx.fillStyle = cap; ctx.beginPath(); ctx.roundRect(tx - 4.5 * s, ty + 24 * s, 9 * s, 11 * s, 2.5 * s); ctx.fill();
  const top = ty + 34 * s;
  ctx.beginPath();
  ctx.moveTo(tx - 3.5 * s, top);
  ctx.bezierCurveTo(tx - 6 * s, top + len * 0.27, tx - 22 * s, top + len * 0.52, tx - 21 * s, top + len);
  ctx.lineTo(tx + 21 * s, top + len);
  ctx.bezierCurveTo(tx + 22 * s, top + len * 0.52, tx + 6 * s, top + len * 0.27, tx + 3.5 * s, top);
  ctx.closePath();
  const fr = ctx.createLinearGradient(0, top, 0, top + len);
  fr.addColorStop(0, '#4C342A'); fr.addColorStop(1, '#1A110D');
  ctx.fillStyle = fr; ctx.fill();
  ctx.strokeStyle = rgba('#69493A', 0.55); ctx.lineWidth = 0.8;
  for (let j = 0; j < 11; j++) {
    const d = (j - 5) * s;
    ctx.beginPath(); ctx.moveTo(tx + d * 0.5, top);
    ctx.quadraticCurveTo(tx + d * 1.7, top + len * 0.45, tx + d * 3.9, top + len); ctx.stroke();
  }
}
