// Prosjektrommet: etapper, budsjett, logg, forslag og tidslinje. Ren JS.
import { addDays, cap, dateLabel, diffDays, dkey, fmtDur, shortDate, todayKey, uid } from './dates';
import { isWorkDay, planDay } from './plan';
import { projectForecast } from './week';
import { projectPulse } from './pulse';

export const metaOf = (state, name) => (state.projects || {})[name] || {};
export const tasksOf = (state, name) => (state.tasks || []).filter(t => !t.repeat && t.project === name);
export const linkOf = l => (typeof l === 'string' ? { url: l, name: l.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') } : { url: l.url, name: l.name || l.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') });
const byDay = (a, b) => ((a.date || '9') < (b.date || '9') ? -1 : (a.date || '9') > (b.date || '9') ? 1 : (a.order || 0) - (b.order || 0));
export const kr = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' kr';
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);

/** Alle tidsposter i et prosjekt: tidslogg, pluss ferdige oppgaver uten logg (anslått tid). */
export function projMinutes(state, name) {
  const ids = {}; tasksOf(state, name).concat((state.tasks || []).filter(t => t.repeat && t.project === name)).forEach(t => { ids[t.id] = t; });
  const out = (state.focusLog || []).filter(f => ids[f.taskId]).map(f => ({ date: f.date, min: f.min, title: ids[f.taskId].title }));
  const logged = {}; (state.focusLog || []).forEach(f => { logged[f.taskId] = true; });
  Object.keys(ids).forEach(id => { const t = ids[id]; if (t.done && !logged[id] && !t.repeat) out.push({ date: t.doneAt ? dkey(new Date(t.doneAt)) : t.date || '', min: t.actual > 0 ? t.actual : t.min, title: t.title }); });
  return out.filter(e => e.date);
}

/** Etappene med oppgavene sine. Den siste raden (id null) er det som ikke ligger i en etappe. */
export function stagesOf(state, name) {
  const t0 = todayKey(), ts = tasksOf(state, name), S = metaOf(state, name).stages || [], known = {};
  S.forEach(s => { known[s.id] = 1; });
  const row = (s, list) => {
    const open = list.filter(t => !t.done).sort(byDay), done = list.filter(t => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    const all = list.reduce((a, t) => a + t.min, 0), got = done.reduce((a, t) => a + t.min, 0), ready = !!s.done || (list.length > 0 && !open.length);
    return { ...s, open, done, n: list.length, min: all, left: open.reduce((a, t) => a + t.min, 0), pct: ready ? 100 : all ? Math.round(got / all * 100) : 0, ready, late: !ready && !!s.due && s.due < t0 };
  };
  const out = S.map(s => row(s, ts.filter(t => t.stage === s.id)));
  const cur = out.find(s => !s.ready); if (cur) cur.current = true;
  const loose = ts.filter(t => !t.stage || !known[t.stage]);
  if (loose.length || !S.length) out.push(row({ id: null, name: S.length ? 'Uten etappe' : 'Oppgaver', due: null, done: false }, loose));
  return out;
}

/** Tallene i toppen: fremdrift, brukt tid, budsjett og det som ikke er fakturert. */
export function projectStats(state, name) {
  const m = metaOf(state, name), ts = tasksOf(state, name), open = ts.filter(t => !t.done), log = projMinutes(state, name), t0 = todayKey();
  const total = ts.reduce((a, t) => a + t.min, 0), doneMin = ts.filter(t => t.done).reduce((a, t) => a + t.min, 0), used = log.reduce((a, e) => a + e.min, 0);
  const sum = f => log.filter(f).reduce((a, e) => a + e.min, 0), pm = new Date(t0 + 'T12:00:00'); pm.setDate(1); pm.setMonth(pm.getMonth() - 1);
  const fresh = sum(e => !m.billedTo || e.date > m.billedTo), budget = (m.budget || 0) * 60;
  return {
    n: ts.length, open: open.length, doneN: ts.length - open.length, left: open.reduce((a, t) => a + Math.max(5, t.min - (t.actual || 0)), 0), pct: total ? Math.round(doneMin / total * 100) : 0,
    used, budget, budgetPct: budget ? Math.round(used / budget * 100) : 0, unbilled: fresh, rate: m.rate || 0, amount: (fresh / 60) * (m.rate || 0),
    month: sum(e => e.date.slice(0, 7) === t0.slice(0, 7)), prev: sum(e => e.date.slice(0, 7) === dkey(pm).slice(0, 7)),
    today: open.filter(t => t.date === t0).length, late: open.filter(t => t.date && t.date < t0).length, undated: open.filter(t => !t.date && !t.waiting && !t.someday).length, waiting: open.filter(t => t.waiting).length
  };
}

/** Det som bør gjøres med prosjektet, viktigst først. act: hva knappen gjør. */
export function projectHints(state, name) {
  const m = metaOf(state, name), s = projectStats(state, name), F = projectForecast(state, name), t0 = todayKey(), out = [], st = m.status || 'aktiv';
  if (st === 'ferdig') return s.rate && s.unbilled > 0 ? [{ k: 'bill', icon: 'note', text: fmtDur(s.unbilled) + ' er ikke fakturert (' + kr(s.amount) + ')', label: 'Se tid', act: 'time' }] : [];
  if (s.late) out.push({ k: 'late', icon: 'undo', text: plural(s.late, 'oppgave ligger', 'oppgaver ligger') + ' igjen fra tidligere dager', label: 'Flytt til i dag', act: 'today' });
  if (m.deadline && F.daysLeft != null && F.status === 'late' && s.left && (F.daysLeft < 0 || !s.undated)) out.push({ k: 'pace', icon: 'flag', text: F.daysLeft < 0 ? 'Fristen gikk ut ' + shortDate(m.deadline) : 'Du trenger ' + fmtDur(F.need) + ' i uka for å nå fristen', label: 'Se planen', act: 'plan' });
  if (s.undated) out.push({ k: 'undated', icon: 'cal', text: plural(s.undated, 'oppgave mangler', 'oppgaver mangler') + ' dag', label: 'Planlegg resten', act: 'spread' });
  if (s.budget && s.budgetPct >= 85) out.push({ k: 'budget', icon: 'timer', text: s.budgetPct > 100 ? fmtDur(s.used - s.budget) + ' over budsjettet' : s.budgetPct + ' % av timebudsjettet er brukt', label: 'Se tid', act: 'time' });
  if (s.waiting) out.push({ k: 'wait', icon: 'users', text: 'Venter på svar i ' + plural(s.waiting, 'oppgave', 'oppgaver'), label: 'Vis', act: 'waiting' });
  if (!s.open && s.n) out.push({ k: 'ready', icon: 'check', text: 'Alt er gjort', label: 'Marker som ferdig', act: 'finish' });
  if (s.open && !m.deadline) out.push({ k: 'deadline', icon: 'flag', text: 'Med en frist får du se om du er i rute', label: 'Sett frist', act: 'edit' });
  if (s.open >= 6 && !(m.stages || []).length) out.push({ k: 'stages', icon: 'list', text: s.open + ' oppgaver. Etapper gjør det lettere å se veien', label: 'Lag etapper', act: 'plan' });
  if (s.rate && s.unbilled >= 300) out.push({ k: 'bill', icon: 'note', text: fmtDur(s.unbilled) + ' er ikke fakturert (' + kr(s.amount) + ')', label: 'Se tid', act: 'time' });
  return out.filter((h, i) => i < 4);
}

/** Loggen: egne notater, ferdige oppgaver og økter, samlet per dag, nyest først. */
export function projectFeed(state, name, max) {
  const D = {}, day = k => D[k] || (D[k] = { date: k, items: [], min: 0 }), m = metaOf(state, name), T = {};
  tasksOf(state, name).forEach(t => { T[t.id] = t; if (t.done && t.doneAt) day(dkey(new Date(t.doneAt))).items.push({ k: t.id, type: 'done', text: t.title, id: t.id, at: t.doneAt }); });
  (state.focusLog || []).forEach(f => { if (T[f.taskId]) day(f.date).min += f.min; });
  (m.log || []).forEach(l => day(l.date).items.push({ k: l.id, type: 'note', text: l.text, id: l.id, at: l.at || 0 }));
  return Object.keys(D).sort().reverse().slice(0, max || 30).map(k => { D[k].items.sort((a, b) => (a.type === b.type ? b.at - a.at : a.type === 'note' ? -1 : 1)); return D[k]; });
}

/** Kort status du kan sende til kunden. */
export function statusText(state, name) {
  const m = metaOf(state, name), s = projectStats(state, name), t0 = todayKey(), from = addDays(t0, -7), S = stagesOf(state, name).filter(x => x.id);
  const done = tasksOf(state, name).filter(t => t.done && t.doneAt && dkey(new Date(t.doneAt)) >= from).sort((a, b) => a.doneAt - b.doneAt), next = tasksOf(state, name).filter(t => !t.done && !t.waiting).sort(byDay).slice(0, 4), wait = tasksOf(state, name).filter(t => !t.done && t.waiting);
  const L = [name + ' – status ' + shortDate(t0), '', s.pct + ' % ferdig' + (m.deadline ? ' · frist ' + dateLabel(m.deadline) : '')];
  if (S.length) L.push('', ...S.map(x => (x.ready ? '✓ ' : x.current ? '→ ' : '○ ') + x.name + (x.ready ? '' : x.due ? ' (' + shortDate(x.due) + ')' : '')));
  if (done.length) L.push('', 'Gjort siste uke:', ...done.slice(-8).map(t => '– ' + t.title));
  if (next.length) L.push('', 'Neste:', ...next.map(t => '– ' + t.title + (t.date && t.date >= t0 ? ' (' + shortDate(t.date) + ')' : '')));
  if (wait.length) L.push('', 'Venter på:', ...wait.map(t => '– ' + t.title + (t.waiting.who ? ' (' + t.waiting.who + ')' : '')));
  return L.join('\n');
}

/** Timeliste. from–to er datoer; uten dem tas denne og forrige måned. */
export function timesheet(state, name, rate, from, to) {
  const cut = new Date(); cut.setDate(1); cut.setMonth(cut.getMonth() - 1); const a = from || dkey(cut), b = to || '9', by = {};
  projMinutes(state, name).filter(r => r.date >= a && r.date <= b).sort((x, y) => (x.date < y.date ? -1 : 1)).forEach(r => { const k = r.date + '|' + r.title; by[k] = (by[k] || 0) + r.min; });
  const h = min => (Math.round(min / 6) / 10).toString().replace('.', ','), keys = Object.keys(by), total = keys.reduce((s, k) => s + by[k], 0);
  return 'Timeliste – ' + name + '\n\n' + keys.map(k => { const i = k.indexOf('|'); return k.slice(0, i) + '  ' + k.slice(i + 1) + '  ' + h(by[k]) + ' t'; }).join('\n') + '\n\nTotalt: ' + h(total) + ' t' + (rate ? ' × ' + rate + ' kr = ' + kr((total / 60) * rate) : '');
}

/**
 * Legger oppgavene uten dag utover arbeidsdagene frem mot fristen, i etapperekkefølge. Fristen til etappen går foran prosjektets.
 * Gir { state, moved, left, first, last }.
 */
export function planRest(state, name, opts) {
  const t0 = todayKey(), m = metaOf(state, name), S = stagesOf(state, name), list = [];
  S.forEach(s => s.open.filter(t => !t.date && !t.waiting && !t.someday).sort((a, b) => (a.order || 0) - (b.order || 0)).forEach(t => list.push({ t, due: [t.due, s.due, m.deadline].filter(d => d && d >= t0).sort()[0] || null })));
  const end = m.deadline && m.deadline >= t0 ? m.deadline : addDays(t0, Math.max(14, Math.min(60, list.length * 2)));
  const days = []; for (let k = t0, i = 0; k <= end && i < 200 && days.length < 60; k = addDays(k, 1), i++) if (isWorkDay(state, k)) days.push({ k, free: planDay(state, k, opts).free });
  const to = {}; let at = 0;
  // Jevnt utover, men aldri før oppgaven foran
  list.forEach((x, i) => {
    const due = x.due || end, D = days.filter(d => d.k <= due), aim = Math.max(at, Math.min(D.length - 1, Math.floor(i * D.length / Math.max(1, list.length))));
    let j = D.findIndex((d, n) => n >= aim && d.free >= x.t.min); if (j < 0) for (let n = Math.min(aim, D.length) - 1; n >= 0; n--) if (D[n].free >= x.t.min) { j = n; break; }
    if (j < 0) return;
    D[j].free -= x.t.min; to[x.t.id] = D[j].k; at = Math.max(at, j);
  });
  const now = Date.now(), ks = Object.keys(to).map(id => to[id]).sort();
  return { moved: ks.length, left: list.length - ks.length, first: ks[0] || null, last: ks[ks.length - 1] || null, state: Object.assign({}, state, { tasks: state.tasks.map((x, i) => (to[x.id] ? Object.assign({}, x, { date: to[x.id], order: now + i }) : x)) }) };
}

/** Kopi med samme etapper og oppgaver, uten datoer, logg og fakturering. */
export function duplicateProject(state, name) {
  let to = name + ' kopi', n = 2; const used = {}; projectPulse(state).forEach(p => { used[p.name.toLowerCase()] = 1; }); while (used[to.toLowerCase()]) to = name + ' kopi ' + n++;
  const m = metaOf(state, name), now = Date.now(), ids = {}; (m.stages || []).forEach(s => { ids[s.id] = uid(); });
  const meta = Object.assign({}, m, { created: todayKey(), status: 'aktiv', deadline: null, billedTo: null, nextId: null, log: [], stages: (m.stages || []).map(s => ({ id: ids[s.id], name: s.name, due: null, done: false })) });
  const add = tasksOf(state, name).filter(t => !t.tplId).map((t, i) => Object.assign({}, t, { id: uid() + i, project: to, date: null, at: null, due: null, done: false, doneAt: null, actual: 0, waiting: null, moves: 0, order: now + i, created: now, stage: ids[t.stage] || null, subs: (t.subs || []).map(x => Object.assign({}, x, { done: false })) }));
  return { name: to, state: Object.assign({}, state, { projects: Object.assign({}, state.projects, { [to]: meta }), tasks: state.tasks.concat(add) }) };
}

/** Rader til den felles tidslinja: fra første til siste dag, med etapper og frist. */
export function timelineRows(state, status) {
  const t0 = todayKey();
  return projectPulse(state).filter(p => p.status === (status || 'aktiv')).map(p => {
    const m = metaOf(state, p.name), ts = tasksOf(state, p.name), S = stagesOf(state, p.name).filter(s => s.id && s.due), open = ts.filter(t => !t.done && t.date).map(t => t.date);
    const starts = ts.filter(t => t.done && t.doneAt).map(t => dkey(new Date(t.doneAt))).concat(open, m.created ? [m.created] : []).sort(), ends = open.concat(m.deadline || [], S.map(s => s.due)).sort();
    const a = starts[0] && starts[0] < t0 ? starts[0] : t0, b = ends[ends.length - 1];
    return { name: p.name, from: a, to: b && b > a ? b : addDays(a, 1), open: !b, deadline: m.deadline || null, stages: S.map(s => ({ name: s.name, due: s.due, ready: s.ready })), pct: projectStats(state, p.name).pct, need: p.need };
  }).sort((x, y) => (x.deadline || '9') < (y.deadline || '9') ? -1 : 1);
}
export { cap, diffDays };
