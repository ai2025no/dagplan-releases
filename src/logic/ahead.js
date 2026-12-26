// Fremover og søk. Ren JS.
import { addDays, todayKey } from './dates';
import { repeatMatches } from './parse';
/** Alt med dato fra og med `from`: [{ key, items:[{type,title,id,at,min}] }]. type: task | due | event | allday | project */
export function agenda(state, events, from, days) {
  const to = addDays(from, days || 90), by = {}, put = (k, x) => { if (k && k >= from && k <= to) (by[k] = by[k] || []).push(x); };
  state.tasks.forEach(t => {
    if (t.repeat || t.done) return;
    if (t.date) put(t.date, { type: 'task', id: t.id, title: t.title, at: t.at, min: t.min, project: t.project, imp: t.imp });
    if (t.due && t.due !== t.date) put(t.due, { type: 'due', id: t.id, title: t.title, project: t.project });
  });
  Object.keys(state.projects || {}).forEach(n => put(state.projects[n].deadline, { type: 'project', id: n, title: n }));
  // Gjentakelser lages bare 14 dager frem i appen (ensureRepeats). Ukentlig og månedlig vises som skygger etter det.
  const last = addDays(todayKey(), 13);
  state.tasks.filter(t => t.repeat && (t.repeat.kind !== 'daily' || t.repeat.every > 1) && t.repeat.kind !== 'weekdays').forEach(t => { for (let k = from > last ? from : addDays(last, 1); k <= to; k = addDays(k, 1)) if (repeatMatches(t.repeat, k) && (t.skip || []).indexOf(k) < 0) put(k, { type: 'task', ghost: true, id: t.id, title: t.title, at: t.at, min: t.min }); });
  (events || []).forEach(e => put(e.date, { type: e.allDay ? 'allday' : 'event', title: e.title, at: e.s, min: e.e - e.s }));
  const RANK = { allday: 0, project: 1, due: 2 };
  return Object.keys(by).sort().map(key => ({ key, items: by[key].sort((a, b) => (RANK[a.type] ?? 3) - (RANK[b.type] ?? 3) || (a.at == null ? 9999 : a.at) - (b.at == null ? 9999 : b.at)) }));
}
const norm = s => String(s || '').toLowerCase().normalize('NFC');
/** Alle ordene må treffe. Tittel teller mest, så prosjekt/person, så notat/deloppgave. Åpne før ferdige, nyest først. */
export function searchAll(state, q, max) {
  const w = norm(q).split(/\s+/).filter(Boolean); if (!w.length) return [];
  const out = [];
  const add = (type, id, title, fields, meta, at) => { let score = 0; for (const x of w) { const i = fields.findIndex(f => norm(f).includes(x)); if (i < 0) return; score += [10, 5, 5, 2, 2][i] || 1; if (norm(fields[0]).startsWith(x)) score += 5; } out.push(Object.assign({ type, id, title, score, at: at || 0 }, meta)); };
  state.tasks.forEach(t => { if (t.repeat) return; add('task', t.id, t.title, [t.title, t.project, (t.waiting || {}).who, t.notes, (t.subs || []).map(s => s.t).join(' ')], { done: !!t.done, date: t.date }, t.done ? t.doneAt : t.date ? new Date(t.date).getTime() : t.created); });
  Object.keys(state.projects || {}).forEach(n => add('project', n, n, [n, (state.projects[n].notes || '')], {}));
  (state.people || []).forEach(p => add('person', p.id, p.name, [p.name, p.org, p.phone, p.notes], {}));
  (state.habits || []).forEach(h => add('habit', h.id, h.name, [h.name], {}));
  return out.sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || b.score - a.score || b.at - a.at).slice(0, max || 40);
}
