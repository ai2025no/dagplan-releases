export const DAYN = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];
export const MON = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
export const LET = ['M', 'T', 'O', 'T', 'F', 'L', 'S'];

export const pad = n => String(n).padStart(2, '0');
export const clock = m => pad(Math.floor(m / 60) % 24) + ':' + pad(((Math.round(m) % 60) + 60) % 60);
export const fmtDur = m => {
  m = Math.max(0, Math.round(m || 0));
  if (m < 60) return m + ' m';
  const h = Math.floor(m / 60), r = m % 60;
  return r ? h + ' t ' + r : h + ' t';
};
export const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export function dkey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
export function fromKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
export function addDays(k, n) { const d = fromKey(k); d.setDate(d.getDate() + n); return dkey(d); }
export function todayKey() { return dkey(new Date()); }
export function nowMin() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
export function dow(k) { return fromKey(k).getDay(); }
export function monIdx(k) { return (dow(k) + 6) % 7; }
export function diffDays(a, b) { return Math.round((fromKey(b) - fromKey(a)) / 86400000); }

export function dayTitle(k) {
  const t = todayKey();
  if (k === t) return 'I dag';
  if (k === addDays(t, 1)) return 'I morgen';
  if (k === addDays(t, -1)) return 'I går';
  return cap(DAYN[dow(k)]);
}
export function dateLabel(k) { const d = fromKey(k); return DAYN[d.getDay()] + ' ' + d.getDate() + '. ' + MON[d.getMonth()]; }
export function shortDate(k) { const d = fromKey(k); return d.getDate() + '. ' + MON[d.getMonth()].slice(0, 3); }
export function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 86400000 + 1) / 7);
}
/** Norske helligdager: navn, eller null. Regnes ut (påsken flytter seg), så det virker alle år. */
const HOL = {};
export function holiday(k) {
  const y = +k.slice(0, 4);
  if (!HOL[y]) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), j = c % 4, l = (32 + 2 * e + 2 * i - h - j) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1, p = y + '-' + pad(mo) + '-' + pad(da);
    HOL[y] = { [y + '-01-01']: '1. nyttårsdag', [addDays(p, -3)]: 'Skjærtorsdag', [addDays(p, -2)]: 'Langfredag', [p]: '1. påskedag', [addDays(p, 1)]: '2. påskedag', [y + '-05-01']: '1. mai', [y + '-05-17']: '17. mai',
      [addDays(p, 39)]: 'Kristi himmelfartsdag', [addDays(p, 49)]: '1. pinsedag', [addDays(p, 50)]: '2. pinsedag', [y + '-12-25']: '1. juledag', [y + '-12-26']: '2. juledag' };
  }
  return HOL[y][k] || null;
}
export function weekStart(k) { return addDays(k, -monIdx(k)); }
export function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
