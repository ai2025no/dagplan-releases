// Uke- og prosjektoppsummeringer: ukesgjennomgang, timer per uke og prognose mot frist.
import { addDays, diffDays, dkey, todayKey, weekStart } from './dates';
import { habitDone, habitOn, isWorkDay, planDay, zoneOf } from './plan';

const doneKey = t => (t.doneAt ? dkey(new Date(t.doneAt)) : t.date);
const worked = t => (t.actual > 0 ? t.actual : t.min);

/** Oppgaver med dato før i dag som ikke er gjort (etterslep). */
export function backlog(state, today, maxDays) {
  const t0 = today || todayKey();
  const lim = addDays(t0, -(maxDays || 30));
  return (state.tasks || []).filter(t => !t.repeat && !t.done && !t.missed && t.date && t.date < t0 && t.date >= lim)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.order || 0) - (b.order || 0)));
}

/** Hva du vil gjøre med det som ikke ble gjort i går: spør | i dag | innboks | la ligge. */
export const carryMode = S => S.carryMode || (S.autoCarry === false ? 'leave' : 'ask');

/** Oppgavene i et område, til «Rydd»: late (før i dag), today, ahead (etter i dag), inbox, all. Ferdige røres aldri. */
export function scopeTasks(state, scope, today) {
  const t0 = today || todayKey();
  return (state.tasks || []).filter(t => {
    if (t.done) return false;
    if (scope === 'all') return !t.missed;
    if (t.repeat) return false;
    if (scope.slice(0, 4) === 'day:') return t.date === scope.slice(4);
    if (scope === 'late') return !!t.date && t.date < t0 && !t.missed;
    if (scope === 'today') return t.date === t0;
    if (scope === 'ahead') return !!t.date && t.date > t0;
    return !t.date;
  });
}

/** Er dagen satt til fri/pause? */
export const isOff = (state, key) => !!(((state.days || {})[key]) || {}).off;

/** Ta fri fra og med `from` til og med `to`: planen venter til dagen etter. Avtaler med fast tid blir liggende. */
export function pausePlan(state, from, to) {
  const keys = []; for (let k = from; k <= to && keys.length < 60; k = addDays(k, 1)) keys.push(k);
  const K = {}; keys.forEach(k => { K[k] = true; });
  const next = addDays(to, 1), now = Date.now(), days = Object.assign({}, state.days);
  const hit = t => t.date && K[t.date] && !t.done && !t.repeat && t.at == null;
  keys.forEach(k => { days[k] = Object.assign({}, days[k] || {}, { off: true }); });
  return { keys, next, ids: state.tasks.filter(hit).map(t => t.id), state: Object.assign({}, state, {
    days, habits: (state.habits || []).map(h => Object.assign({}, h, { off: (h.off || []).filter(k => !K[k]).concat(keys) })),
    tasks: state.tasks.map((t, i) => (!hit(t) ? t : t.tplId ? Object.assign({}, t, { missed: true, pausedFrom: t.date }) : Object.assign({}, t, { pausedFrom: t.date, pausedOrder: t.order, date: next, order: now + i })))
  }) };
}
/** Start likevel: det som ble skjøvet på, kommer tilbake. */
export const unpausePlan = (state, key) => Object.assign({}, state, {
  days: Object.assign({}, state.days, { [key]: Object.assign({}, (state.days || {})[key] || {}, { off: false }) }),
  habits: (state.habits || []).map(h => Object.assign({}, h, { off: (h.off || []).filter(k => k !== key) })),
  tasks: state.tasks.map(t => (t.pausedFrom === key && !t.done ? Object.assign({}, t, { date: key, pausedFrom: null, pausedOrder: undefined, order: t.pausedOrder != null ? t.pausedOrder : t.order, missed: false }) : t))
});

/** Alt som trengs til ukesgjennomgangen for uka som starter mandag `ws`. */
export function weekSummary(state, ws, today) {
  const t0 = today || todayKey();
  const we = addDays(ws, 6);
  const inWeek = k => !!k && k >= ws && k <= we;
  const tasks = (state.tasks || []).filter(t => !t.repeat && inWeek(t.date));
  const done = tasks.filter(t => t.done);
  const open = tasks.filter(t => !t.done && t.date <= t0);
  const later = tasks.filter(t => !t.done && t.date > t0);
  const focusMin = (state.focusLog || []).filter(f => inWeek(f.date)).reduce((a, f) => a + f.min, 0);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const k = addDays(ws, i);
    const ts = tasks.filter(t => t.date === k);
    const d = ts.filter(t => t.done);
    days.push({ key: k, total: ts.length, done: d.length, min: d.reduce((a, t) => a + worked(t), 0), future: k > t0, today: k === t0 });
  }
  const best = days.filter(d => d.done > 0).sort((a, b) => b.done - a.done || b.min - a.min)[0] || null;
  let hOn = 0, hDone = 0;
  const habits = (state.habits || []).map(h => {
    let on = 0, dn = 0;
    for (let i = 0; i < 7; i++) { const k = addDays(ws, i); if (k > t0 || !habitOn(h, k)) continue; on++; if (habitDone(h, k)) dn++; }
    hOn += on; hDone += dn;
    return { id: h.id, name: h.name, icon: h.icon, color: h.color, on, done: dn };
  });
  const proj = {};
  done.forEach(t => { const k = t.project || ''; proj[k] = (proj[k] || 0) + worked(t); });
  const projects = Object.keys(proj).map(k => ({ name: k, min: proj[k] })).sort((a, b) => b.min - a.min);
  const biggest = done.slice().sort((a, b) => worked(b) - worked(a))[0] || null;
  return {
    ws, we, total: tasks.length, doneN: done.length, doneMin: done.reduce((a, t) => a + worked(t), 0),
    pct: tasks.length ? Math.round((done.length / tasks.length) * 100) : 0,
    open, later, focusMin, days, best, habits, habitPct: hOn ? Math.round((hDone / hOn) * 100) : null, projects, biggest
  };
}

/** Hvilken uke gjennomgangen gjelder: på mandag ser vi tilbake på forrige uke, ellers uka vi er i. */
export function reviewWeek(today) {
  const t0 = today || todayKey();
  const ws = weekStart(t0);
  return t0 === ws ? addDays(ws, -7) : ws;
}

/** Arbeid per uke i et prosjekt (minutter), eldste først. Ferdige oppgaver telles i uka de ble gjort, fokus på åpne oppgaver i uka det skjedde. */
export function projectWeeks(state, name, n, today) {
  const t0 = today || todayKey();
  const ws0 = weekStart(t0);
  const weeks = [];
  for (let i = (n || 8) - 1; i >= 0; i--) weeks.push({ ws: addDays(ws0, -7 * i), min: 0, cur: i === 0 });
  const idx = k => { if (!k) return -1; const w = weekStart(k); return weeks.findIndex(x => x.ws === w); };
  const ts = (state.tasks || []).filter(t => !t.repeat && (t.project || '') === (name || ''));
  const openIds = {};
  ts.forEach(t => {
    if (t.done) { const i = idx(doneKey(t)); if (i >= 0) weeks[i].min += worked(t); }
    else openIds[t.id] = true;
  });
  (state.focusLog || []).forEach(f => { if (openIds[f.taskId]) { const i = idx(f.date); if (i >= 0) weeks[i].min += f.min; } });
  return weeks;
}

/** Ligger prosjektet an til fristen? Sammenligner det som gjenstår med tempoet de siste fire ukene. */
export function projectForecast(state, name, today) {
  const t0 = today || todayKey();
  const ts = (state.tasks || []).filter(t => !t.repeat && (t.project || '') === (name || ''));
  const openT = ts.filter(t => !t.done);
  const left = openT.reduce((a, t) => a + Math.max(5, t.min - (t.actual || 0)), 0);
  const total = ts.reduce((a, t) => a + t.min, 0);
  const doneMin = ts.filter(t => t.done).reduce((a, t) => a + t.min, 0);
  const weeks = projectWeeks(state, name, 4, t0);
  const pace = weeks.reduce((a, w) => a + w.min, 0) / 4;
  const deadline = ((state.projects || {})[name] || {}).deadline || null;
  const out = { left, total, doneMin, open: openT.length, pace, deadline, daysLeft: null, need: null, status: 'none', eta: null, unplanned: openT.filter(t => !t.date).length };
  if (pace > 0 && left > 0) out.eta = addDays(t0, Math.ceil((left / pace) * 7));
  if (!left) { out.status = ts.length ? 'done' : 'none'; return out; }
  if (!deadline) return out;
  const days = diffDays(t0, deadline);
  out.daysLeft = days;
  if (days < 0) { out.status = 'late'; out.need = left; return out; }
  out.need = left / (Math.max(1, days) / 7);
  // Planlagt før fristen teller også: er alt lagt på dager innen fristen, er vi i rute selv uten historikk
  const plannedInTime = openT.every(t => t.date && t.date <= deadline);
  if (pace >= out.need * 0.9 || (plannedInTime && out.need <= 900)) out.status = 'ok';
  else if (pace >= out.need * 0.55 || plannedInTime) out.status = 'tight';
  else out.status = 'late';
  return out;
}

/** Arbeid per uke for alle prosjekter (til stablet graf i Innsikt). */
export function allProjectWeeks(state, n, today) {
  const names = {};
  (state.tasks || []).forEach(t => { if (!t.repeat) names[t.project || ''] = true; });
  const rows = Object.keys(names).map(name => ({ name, weeks: projectWeeks(state, name, n, today) }));
  rows.forEach(r => { r.total = r.weeks.reduce((a, w) => a + w.min, 0); });
  return rows.filter(r => r.total > 0).sort((a, b) => b.total - a.total);
}

/** Fordeler oppgaver utover arbeidsdagene: hver oppgave går til dagen med mest ledig tid (innen fristen). opts.first: den første dagen med plass. */
export function spreadTasks(state, ids, fromKey, days, opts) {
  const I = {}; ids.forEach(id => { I[id] = true; });
  let s = Object.assign({}, state, { tasks: state.tasks.map(x => (I[x.id] ? Object.assign({}, x, { date: null, at: null }) : x)) });
  const list = ids.map(id => s.tasks.find(t => t.id === id)).filter(Boolean)
    .sort((a, b) => ((a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : (b.imp ? 1 : 0) - (a.imp ? 1 : 0) || b.min - a.min));
  const slots = [];
  for (let i = 0; i < (days || 7) + 7 && slots.length < 5; i++) { const k = addDays(fromKey, i); if (isWorkDay(state, k)) slots.push({ k, free: planDay(s, k, opts).free, n: 0 }); }
  // Privat: hvilken som helst dag med plass etter jobb, også helg
  const pv = {};
  const privDay = t => { for (let i = 0; i < 10; i++) { const k = addDays(fromKey, i); if (isOff(state, k)) continue; if (pv[k] == null) { const p = planDay(s, k, opts); pv[k] = p.rest ? p.free : p.priv.to - p.priv.from - p.priv.min; } if (pv[k] >= t.min) { pv[k] -= t.min; return k; } } return null; };
  const to = {}; let moved = 0; const extra = {};
  list.forEach(t => {
    if (zoneOf(state, t) === 'privat') { const k = privDay(t); if (k) { to[t.id] = k; moved++; extra[k] = (extra[k] || 0) + 1; } return; }
    const fit = slots.filter(d => d.free >= t.min && (!t.due || d.k <= t.due)), any = fit.length ? fit : slots.filter(d => d.free >= t.min);
    if (!any.length) return;
    // Viktig eller med frist: så tidlig som mulig. Resten: dit det er best plass.
    const d = t.imp || t.due || (opts && opts.first) ? any[0] : any.slice().sort((a, b) => b.free - a.free || (a.k < b.k ? -1 : 1))[0];
    d.free -= t.min; d.n++; to[t.id] = d.k; moved++;
  });
  const now = Date.now();
  s = Object.assign({}, s, { tasks: s.tasks.map((x, i) => (to[x.id] ? Object.assign({}, x, { date: to[x.id], order: now + i }) : x)) });
  return { state: s, moved, inbox: list.length - moved, days: slots.filter(d => d.n).map(d => ({ key: d.k, n: d.n + (extra[d.k] || 0) })).concat(Object.keys(extra).filter(k => !slots.some(d => d.n && d.k === k)).map(k => ({ key: k, n: extra[k] }))).sort((a, b) => (a.key < b.key ? -1 : 1)) };
}
