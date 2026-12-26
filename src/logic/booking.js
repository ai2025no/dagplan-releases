// Booking-side: regner ut når du er ledig de neste dagene, og gjør bookinger om til oppgaver.
import { planDay } from './plan';
import { addDays, holiday, todayKey } from './dates';

export const BOOK_DEFAULTS = { minutes: 30, from: 540, to: 960, weekend: false, days: 14, gap: 15, notice: 12 };

const iso = (key, min) => { const d = new Date(key + 'T00:00:00'); d.setMinutes(min); return d.toISOString(); };

/** Ledige vinduer [{s,e}] (ISO). Opptatt = kalender, faste oppgaver, tidsblokker, lunsj, fortsettelser.
 *  Fleksible oppgaver regnes ikke som opptatt – de flytter seg rundt en booking. */
export function freeWindows(state, events, cfg, now) {
  const c = Object.assign({}, BOOK_DEFAULTS, cfg || {});
  const nowMs = now || Date.now();
  const earliest = nowMs + c.notice * 3600000;
  const out = [];
  for (let i = 0; i < c.days; i++) {
    const key = addDays(todayKey(), i);
    const dow = new Date(key + 'T12:00:00').getDay();
    if (!c.weekend && (dow === 0 || dow === 6)) continue;
    if (((state.days || {})[key] || {}).off || holiday(key)) continue;
    const P = planDay(state, key, { events });
    const busy = P.fixed.filter(f => f.type !== 'break' && f.type !== 'habit' && !(f.type === 'block' && f.project))
      .concat(P.placed.filter(t => t.at != null && !t.done).map(t => ({ s: t.s, e: t.e })))
      .map(b => ({ s: b.s - c.gap, e: b.e + c.gap })).sort((a, b) => a.s - b.s);
    let cur = c.from;
    const push = (s, e) => {
      const ss = iso(key, s);
      if (new Date(ss).getTime() < earliest) { const cut = Math.ceil((earliest - new Date(iso(key, 0)).getTime()) / 60000 / 15) * 15; s = Math.max(s, cut); }
      if (e - s >= c.minutes) out.push({ s: iso(key, s), e: iso(key, e) });
    };
    busy.forEach(b => { if (b.s > cur) push(cur, Math.min(b.s, c.to)); cur = Math.max(cur, b.e); });
    if (cur < c.to) push(cur, c.to);
  }
  return out;
}

/** Ledige starttider på siden (samme regel som web-siden bruker). */
export function slotsFrom(free, busy, minutes, step) {
  const st = (step || 15) * 60000, len = minutes * 60000;
  const B = (busy || []).map(b => [new Date(b.s).getTime(), new Date(b.e).getTime()]);
  const res = [];
  (free || []).forEach(w => {
    const a = new Date(w.s).getTime(), z = new Date(w.e).getTime();
    for (let t = Math.ceil(a / st) * st; t + len <= z; t += st) if (!B.some(b => b[0] < t + len && b[1] > t)) res.push(new Date(t).toISOString());
  });
  return res;
}

/** Bookinger som ikke er hentet inn ennå → nye faste oppgaver i planen. */
export function bookingTasks(state, bookings) {
  const have = {};
  state.tasks.forEach(t => { if (t.bookingId) have[t.bookingId] = true; });
  return (bookings || []).filter(b => !have[b.id]).map(b => {
    const d = new Date(b.start_at);
    const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return {
      bookingId: b.id, title: 'Møte: ' + b.name, date: key, at: d.getHours() * 60 + d.getMinutes(),
      min: Math.round((new Date(b.end_at) - d) / 60000), notes: [b.contact, b.note].filter(Boolean).join('\n')
    };
  });
}
