// Uke- og prosjektoppsummeringer: ukesgjennomgang, timer per uke og prognose mot frist.
import { addDays, diffDays, dkey, todayKey, weekStart } from './dates';
import { habitDone, habitOn, planDay } from './plan';

const doneKey = t => (t.doneAt ? dkey(new Date(t.doneAt)) : t.date);
const worked = t => (t.actual > 0 ? t.actual : t.min);

/** Oppgaver med dato før i dag som ikke er gjort (etterslep). */
export function backlog(state, today, maxDays) {
  const t0 = today || todayKey();
  const lim = addDays(t0, -(maxDays || 30));
  return (state.tasks || []).filter(t => !t.repeat && !t.done && !t.missed && t.date && t.date < t0 && t.date >= lim)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.order || 0) - (b.order || 0)));
}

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

/** Fordeler oppgaver utover de neste dagene med ledig tid (hopper over helg). Returnerer ny state og antall flyttet. */
export function spreadTasks(state, ids, fromKey, days, opts) {
  let s = state, moved = 0;
  const list = ids.map(id => s.tasks.find(t => t.id === id)).filter(Boolean).sort((a, b) => (b.imp ? 1 : 0) - (a.imp ? 1 : 0) || (a.order || 0) - (b.order || 0));
  for (const task of list) {
    let placed = false;
    for (let i = 0; i < (days || 7) && !placed; i++) {
      const k = addDays(fromKey, i);
      const wd = new Date(k + 'T12:00:00').getDay();
      if (wd === 0 || wd === 6) continue;
      const base = Object.assign({}, s, { tasks: s.tasks.map(x => (x.id === task.id ? Object.assign({}, x, { date: null }) : x)) });
      if (planDay(base, k, opts).free >= task.min) {
        s = Object.assign({}, s, { tasks: s.tasks.map(x => (x.id === task.id ? Object.assign({}, x, { date: k, at: null, order: Date.now() + moved }) : x)) });
        moved++; placed = true;
      }
    }
    if (!placed) {
      s = Object.assign({}, s, { tasks: s.tasks.map(x => (x.id === task.id ? Object.assign({}, x, { date: null, at: null }) : x)) });
    }
  }
  return { state: s, moved, inbox: list.length - moved };
}
