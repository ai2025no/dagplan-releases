// Prosjektpuls og oppfølging. Ren JS.
import { addDays, diffDays, dkey, todayKey } from './dates';
export function projectPulse(state, today) {
  const t0 = today || todayKey(), P = state.projects || {}, names = {};
  state.tasks.forEach(t => { if (t.project && !t.repeat) names[t.project] = 1; }); Object.keys(P).forEach(n => { names[n] = 1; });
  const proj = {}; state.tasks.forEach(t => { proj[t.id] = t.project; });
  return Object.keys(names).map(name => {
    const m = P[name] || {}, ts = state.tasks.filter(t => t.project === name && !t.repeat), open = ts.filter(t => !t.done);
    const doable = open.filter(t => !t.waiting && !t.someday);
    const pin = doable.find(t => t.id === m.nextId);
    const next = pin || doable.slice().sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : (a.date || '9') > (b.date || '9') ? 1 : (b.imp ? 1 : 0) - (a.imp ? 1 : 0) || (a.order || 0) - (b.order || 0))[0] || null;
    let last = m.created || null; const see = k => { if (k && k <= t0 && (!last || k > last)) last = k; };
    ts.forEach(t => t.doneAt && see(dkey(new Date(t.doneAt)))); (state.focusLog || []).forEach(f => proj[f.taskId] === name && see(f.date)); (m.log || []).forEach(l => see(l.date));
    const quiet = last ? diffDays(last, t0) : null, st = m.status || 'aktiv';
    const need = st !== 'aktiv' ? null : m.deadline && diffDays(t0, m.deadline) <= 7 && open.length ? 'frist' : !next && open.length ? 'venter' : !next ? 'mangler' : quiet != null && quiet >= (state.settings.quietDays || 10) ? 'stille' : null;
    return { name, status: st, zone: m.zone || null, next, quiet, last, open: open.length, waiting: open.filter(t => t.waiting).length, deadline: m.deadline || null, need };
  }).sort((a, b) => { const R = { frist: 0, mangler: 1, stille: 2, venter: 3 }; const s = { aktiv: 0, pause: 1, ide: 2, ferdig: 3 }; return s[a.status] - s[b.status] || (R[a.need] ?? 4) - (R[b.need] ?? 4) || (a.quiet ?? 999) - (b.quiet ?? 999); });
}
/** Hvem bør du ta kontakt med? next (fast dato) vinner over rytmen every (dager siden last). */
export function followUps(state, today) {
  const t0 = today || todayKey();
  const ppl = (state.people || []).filter(p => !p.archived).map(p => { const due = p.next || (p.every ? addDays(p.last || p.created || t0, p.every) : null); return { type: 'person', id: p.id, name: p.name, due, late: due ? diffDays(due, t0) : null, why: p.why || '' }; });
  const wait = state.tasks.filter(t => t.waiting && !t.done && !t.repeat).map(t => { const due = addDays(dkey(new Date(t.waiting.since)), state.settings.waitDays || 3); return { type: 'wait', id: t.id, name: t.waiting.who || '', title: t.title, due, late: diffDays(due, t0), person: t.waiting.pid || null }; });
  return ppl.concat(wait).sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1);
}
