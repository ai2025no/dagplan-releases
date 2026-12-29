// Hvilke automatiske kopier som skal bli liggende, og hva som skal inn i dem. Ren JS.
// Filnavn: dag-2026-12-28.json (én per dag) og for-1766912345678.json (rett før noe stort, f.eks. gjenoppretting).
import { addDays, dkey, weekStart } from './dates';

export const DAYS = 7, WEEKS = 4, BEFORE = 2;
export const dayName = key => 'dag-' + key + '.json';
export const beforeName = ts => 'for-' + ts + '.json';
/** { kind: 'dag' | 'for', key, ts } eller null når fila ikke er en kopi. */
export function readName(n) {
  const d = /^dag-(\d{4}-\d{2}-\d{2})\.json$/.exec(n), f = /^for-(\d{10,})\.json$/.exec(n);
  return d ? { kind: 'dag', key: d[1], ts: 0 } : f ? { kind: 'for', key: dkey(new Date(+f[1])), ts: +f[1] } : null;
}
/** Navnene som kan slettes: behold de siste 7 dagene, så den nyeste i hver av de 4 ukene før, og de 2 siste «før»-kopiene. */
export function toDelete(names, today) {
  const all = names.map(n => ({ n, r: readName(n) })).filter(x => x.r), from = addDays(today, 1 - DAYS), keep = {}, weeks = {};
  all.filter(x => x.r.kind === 'dag').sort((a, b) => (a.r.key < b.r.key ? 1 : -1)).forEach(x => {
    if (x.r.key >= from) { keep[x.n] = true; return; }
    const w = weekStart(x.r.key);
    if (!weeks[w] && Object.keys(weeks).length < WEEKS) { weeks[w] = true; keep[x.n] = true; }
  });
  all.filter(x => x.r.kind === 'for').sort((a, b) => b.r.ts - a.r.ts).slice(0, BEFORE).forEach(x => { keep[x.n] = true; });
  return all.filter(x => !keep[x.n]).map(x => x.n);
}
/** Kopien skal ikke ha med telefonkalenderen: den er andres avtaler, og den hentes på nytt uansett. */
export function strip(state) { const o = Object.assign({}, state); ['phoneCal', 'fromWidget'].forEach(k => { delete o[k]; }); return o; }
/** Tom plan eller urørt eksempelplan er ikke noe å ta vare på (og skal ikke skyve ut de gode kopiene). */
export const worthSaving = s => !!s && !!s.onboarded && ((s.tasks || []).some(t => !t.demo) || (s.habits || []).some(h => !h.demo) || (s.people || []).length > 0);
export const summary = s => ({ at: Date.now(), tasks: (s.tasks || []).filter(t => !t.repeat).length, open: (s.tasks || []).filter(t => !t.repeat && !t.done).length, habits: (s.habits || []).length, projects: Object.keys(s.projects || {}).length });
export const valid = d => !!d && Array.isArray(d.tasks) && !!d.settings && typeof d.settings === 'object';
