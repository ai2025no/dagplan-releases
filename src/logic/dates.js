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
export function weekStart(k) { return addDays(k, -monIdx(k)); }
export function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
