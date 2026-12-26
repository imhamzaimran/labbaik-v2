// Prayer times worked out on the device, the same maths as the iPhone app (Shared/PrayerTimes.swift).
import { C, state, methodKey, asrFactor, deviceTZ } from './state.js';

const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const sin = d => Math.sin(rad(d)), cos = d => Math.cos(rad(d)), tan = d => Math.tan(rad(d));
const acos = x => deg(Math.acos(Math.max(-1, Math.min(1, x))));
const fix = (a, b) => a - b * Math.floor(a / b);

function julian(year, month, day) {
  let y = year, m = month;
  if (m <= 2) { y -= 1; m += 12; }
  const a = Math.floor(y / 100), b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
}
function sun(jd) {
  const d = jd - 2451545.0;
  const g = fix(357.529 + 0.98560028 * d, 360);
  const q = fix(280.459 + 0.98564736 * d, 360);
  const l = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360);
  const e = 23.439 - 0.00000036 * d;
  const ra = fix(deg(Math.atan2(cos(e) * sin(l), cos(l))) / 15, 24);
  let eqt = q / 15 - ra;
  eqt -= 24 * Math.round(eqt / 24);
  return { decl: deg(Math.asin(sin(e) * sin(l))), eqt };
}
function hours(year, month, day, lat, lng, method, factor) {
  const s = sun(julian(year, month, day) + 0.5 - lng / 360);
  const noon = 12 - lng / 15 - s.eqt;
  const ha = alt => acos((-sin(alt) - sin(s.decl) * sin(lat)) / (cos(s.decl) * cos(lat))) / 15;
  const asrAlt = deg(Math.atan(1 / (factor + tan(Math.abs(lat - s.decl)))));
  const asrT = acos((sin(asrAlt) - sin(s.decl) * sin(lat)) / (cos(s.decl) * cos(lat))) / 15;
  const sunset = noon + ha(0.833);
  const isha = method.ishaMin != null ? sunset + method.ishaMin / 60 : noon + ha(method.isha ?? 17);
  return { fajr: noon - ha(method.fajr), sunrise: noon - ha(0.833), dhuhr: noon + 1 / 60, asr: noon + asrT, maghrib: sunset, isha };
}

/** The calendar date (y, m, d) that `date` falls on in a time zone. */
export function ymdIn(date, tz) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const g = t => +p.find(x => x.type === t).value;
  return [g('year'), g('month'), g('day')];
}

export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const prayerName = p => p[0].toUpperCase() + p.slice(1);

/** Times (Date objects) for the day `date` falls on at the saved location, or null with no location. */
export function prayerDay(date = new Date()) {
  const loc = state.data.settings.location;
  if (!loc) return null;
  const tz = validTZ(loc.tz);
  const [y, m, d] = ymdIn(date, tz);
  const method = C.methods[methodKey()] || C.methods.mwl;
  const h = hours(y, m, d, loc.lat, loc.lng, method, asrFactor());
  const base = Date.UTC(y, m - 1, d);
  const out = { tz };
  for (const [k, v] of Object.entries(h)) out[k] = new Date(base + v * 3600000);
  return out;
}
function validTZ(tz) { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } catch { return deviceTZ(); } }

/** "5:12" and "AM" in the location's time zone. */
export function timeParts(date, tz) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(date);
  const hm = p.filter(x => x.type === 'hour' || x.type === 'minute' || x.type === 'literal').map(x => x.value).join('').trim();
  return [hm.replace(/\s+$/, ''), (p.find(x => x.type === 'dayPeriod')?.value || '').toUpperCase()];
}

/** Which daily adhkar list fits now: morning after Fajr, evening from Asr, sleep after Isha. */
export function currentAdhkarSet(now = new Date()) {
  const day = prayerDay(now);
  if (day) {
    if (now >= day.isha || now < day.fajr) return 's';
    if (now >= day.asr) return 'e';
    return now < day.dhuhr ? 'm' : 'e';
  }
  const h = now.getHours();
  return h >= 4 && h < 12 ? 'm' : h >= 12 && h < 20 ? 'e' : 's';
}

/** The next prayer from now (today's, or tomorrow's Fajr). */
export function nextPrayer(now = new Date()) {
  const day = prayerDay(now);
  if (!day) return null;
  for (const p of PRAYERS) if (day[p] > now) return { p, at: day[p], day };
  const tomorrow = prayerDay(new Date(now.getTime() + 86400000));
  return { p: 'fajr', at: tomorrow.fajr, day, tomorrow: true };
}

/** Closest city in the list, for naming a GPS fix offline. */
export function nearestCity(lat, lng) {
  let best = null, bd = Infinity;
  for (const c of C.cities) {
    const d = (c.lat - lat) ** 2 + ((c.lng - lng) * Math.cos(rad(lat))) ** 2;
    if (d < bd) { bd = d; best = c; }
  }
  return best && Math.sqrt(bd) < 0.6 ? best : null;
}
