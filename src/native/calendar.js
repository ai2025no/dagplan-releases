import * as Calendar from 'expo-calendar';
import { addDays, dkey, fromKey } from '../logic/dates';

const CAL_NAME = 'Dagplan';

/** Henter avtaler for de neste dagene fra alle kalendere på telefonen (Google, Outlook, osv.). */
export async function loadEvents(days = 8) {
  try {
    const perm = await Calendar.requestCalendarPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const cals = (await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT)).filter(c => c.title !== CAL_NAME);
    const ids = cals.map(c => c.id);
    if (!ids.length) return [];
    const names = {}; cals.forEach(c => { names[c.id] = c.title; });
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + days * 86400000);
    const evs = await Calendar.getEventsAsync(ids, start, end);
    const out = [];
    evs.forEach(e => {
      const src = names[e.calendarId] || 'Kalender', title = e.title || 'Avtale';
      const s = new Date(e.startDate), en = new Date(e.endDate);
      if (e.allDay) {
        // Android lagrer heldagsavtaler i UTC, med slutt dagen etter
        const u = d => d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
        const last = u(new Date(en.getTime() - 1));
        for (let k = u(s), i = 0; i < 60 && (k <= last || i === 0); i++, k = addDays(k, 1)) out.push({ date: k, s: 0, e: 0, allDay: true, title, src });
        return;
      }
      // Går avtalen over midnatt, får hver dag sin del
      for (let k = dkey(s), i = 0; i < 14 && k <= dkey(en); i++, k = addDays(k, 1)) {
        const a = i ? 0 : s.getHours() * 60 + s.getMinutes(), z = k === dkey(en) ? en.getHours() * 60 + en.getMinutes() : 1440;
        if (z > a) out.push({ date: k, s: a, e: z, title, src });
      }
    });
    return out;
  } catch (e) { return null; }
}

async function dagplanCalendar() {
  const cals = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const found = cals.find(c => c.title === CAL_NAME);
  if (found) return found.id;
  return Calendar.createCalendarAsync({
    title: CAL_NAME, name: CAL_NAME, color: '#4F5BEA', entityType: Calendar.EntityTypes.EVENT,
    source: { isLocalAccount: true, name: CAL_NAME, type: 'LOCAL' }, ownerAccount: CAL_NAME,
    accessLevel: Calendar.CalendarAccessLevel ? Calendar.CalendarAccessLevel.OWNER : 'owner'
  });
}

/**
 * Legger dagens plan inn i en egen «Dagplan»-kalender på telefonen (erstatter det som lå der for dagen).
 * Avtalene i den kalenderen hentes ikke tilbake inn i planen, så ingenting dobles.
 */
export async function exportDay(key, placed) {
  try {
    const perm = await Calendar.requestCalendarPermissionsAsync();
    if (perm.status !== 'granted') return { ok: false, reason: 'perm' };
    const id = await dagplanCalendar();
    const d0 = fromKey(key); d0.setHours(0, 0, 0, 0);
    const d1 = new Date(d0.getTime() + 2 * 86400000);
    const old = await Calendar.getEventsAsync([id], d0, d1);
    for (const e of old) { if (dkey(new Date(e.startDate)) === key) await Calendar.deleteEventAsync(e.id); }
    const at = m => new Date(d0.getFullYear(), d0.getMonth(), d0.getDate(), 0, Math.round(m)); // riktig også når klokka stilles
    let n = 0;
    for (const t of placed) {
      if (t.done) continue;
      await Calendar.createEventAsync(id, {
        title: t.title, notes: (t.project ? '#' + t.project + '\n' : '') + (t.notes || ''),
        startDate: at(t.s), endDate: at(t.e), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
      });
      n++;
    }
    return { ok: true, n };
  } catch (e) { return { ok: false, reason: 'err', msg: String(e && e.message || e) }; }
}
