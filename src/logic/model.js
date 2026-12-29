import { projectForecast, spreadTasks } from './week';
import { addDays, diffDays, fmtDur, monIdx, todayKey, uid, weekStart } from './dates';
import { DEFAULT_SETTINGS, dayTasks, habitDone, habitOn, planDay } from './plan';
import { repeatMatches } from './parse';

export const VERSION = 1;
export const FOCUS0 = { taskId: null, len: 25, remain: 1500, running: false, endAt: 0, startRemain: 1500, mode: 'focus', saved: {}, streak: 0 };

/** Bruker skrivemåten prosjektet alt har: «#nettside» havner i «Nettside». */
export function projName(state, name) {
  const n = String(name || '').trim(); if (!n) return '';
  const low = n.toLocaleLowerCase('nb'), same = k => k && k.trim().toLocaleLowerCase('nb') === low;
  const hit = Object.keys(state.projects || {}).find(same) || (state.tasks.find(t => same(t.project)) || {}).project;
  if (hit) return hit;
  // «#øk» er Økonomi når bare ett prosjekt begynner slik
  const all = {}; Object.keys(state.projects || {}).forEach(k => { all[k] = 1; }); state.tasks.forEach(t => { if (t.project) all[t.project] = 1; });
  const st = low.length >= 2 ? Object.keys(all).filter(k => k.toLocaleLowerCase('nb').indexOf(low) === 0) : [];
  return st.length === 1 ? st[0] : n;
}

export function makeTask(p, extra) {
  return Object.assign({
    id: uid(), title: p.title || 'Ny oppgave', min: p.min || 15, date: null, at: p.at != null ? p.at : null,
    project: p.project || '', imp: !!p.imp, done: false, doneAt: null, actual: 0, notes: '', subs: [],
    repeat: null, tplId: null, order: Date.now(), created: Date.now()
  }, p.zone ? { zone: p.zone } : {}, p.due ? { due: p.due } : {}, extra || {});
}

/** Lager forekomster av gjentakende maler for de neste dagene. */
export function ensureRepeats(state, days) {
  days = days || 14;
  const t0 = todayKey();
  const tpls = state.tasks.filter(t => t.repeat);
  if (!tpls.length) return state;
  const add = [];
  const seen = {};
  state.tasks.forEach(t => { if (t.tplId) seen[t.tplId + '|' + (t.occ || t.date)] = true; });
  for (const tpl of tpls) {
    for (let i = 0; i < days; i++) {
      const k = addDays(t0, i);
      if (tpl.start && k < tpl.start) continue;
      if (!repeatMatches(tpl.repeat, k)) continue;
      if ((tpl.skip || []).indexOf(k) >= 0) continue;
      // «occ» er dagen forekomsten hører til. Flytter du den, lages den ikke på nytt.
      if (seen[tpl.id + '|' + k]) continue;
      add.push(Object.assign({}, tpl, {
        id: tpl.id + '-' + k, upd: undefined, tplId: tpl.id, date: k, occ: k, repeat: null, done: false, doneAt: null, actual: 0,
        subs: (tpl.subs || []).map(s => Object.assign({}, s, { id: uid(), done: false })), order: tpl.order, skip: undefined, start: undefined
      }));
    }
  }
  return add.length ? Object.assign({}, state, { tasks: state.tasks.concat(add) }) : state;
}

export function seedState() {
  const t = todayKey(), tm = addDays(t, 1);
  const mk = (title, min, date, extra) => makeTask({ title, min }, Object.assign({ date, demo: true }, extra || {}));
  let o = 0;
  const tasks = [
    mk('Svar på e-post', 20, t, { order: o++ }),
    mk('Skriv tilbud', 120, t, { project: 'Salg', imp: true, order: o++, subs: [{ id: uid(), t: 'Pris og vilkår', done: true }, { id: uid(), t: 'Referanser', done: false }, { id: uid(), t: 'Send til kunde', done: false }] }),
    mk('Ring regnskapsfører', 10, t, { order: o++ }),
    mk('Design forside', 90, t, { project: 'Nettside', order: o++, notes: 'Hero, tre fordeler, kundecase.' }),
    mk('Bestill varer', 15, t, { order: o++ }),
    mk('Gå gjennom budsjett', 45, t, { project: 'Økonomi', order: o++ }),
    mk('Ferdigstill presentasjon', 180, tm, { project: 'Lansering', imp: true, order: o++ }),
    mk('Lønn og fakturaer', 60, tm, { project: 'Økonomi', order: o++ }),
    mk('Rydd lager', 90, tm, { order: o++ }),
    mk('Les rapport', 30, tm, { order: o++ }),
    mk('Idé: nyhetsbrev hver måned', 30, null, { order: o++ }),
    mk('Bytt dekk på bilen', 45, null, { order: o++ })
  ];
  tasks.push(makeTask({ title: 'Ukeplan og innboks', min: 20 }, { repeat: { kind: 'weekly', dow: 1 }, start: t, order: o++, project: '', demo: true }));
  const habits = [
    { id: uid(), name: 'Drikk vann', icon: 'drop', color: 'hav', target: 8, unit: 'glass', at: null, min: 0, log: {}, repeat: null },
    { id: uid(), name: 'Trening', icon: 'run', color: 'korall', target: 1, unit: '', at: 420, min: 45, log: {}, repeat: { kind: 'weekdays' } },
    { id: uid(), name: 'Les 20 minutter', icon: 'book', color: 'rav', target: 1, unit: '', at: null, min: 0, log: {}, repeat: null },
    { id: uid(), name: 'Legg deg før 23', icon: 'moon', color: 'plomme', target: 1, unit: '', at: null, min: 0, log: {}, repeat: null }
  ];
  habits.forEach((h, hi) => { for (let i = 1; i <= 12; i++) { if ((i + hi) % 5 !== 0) h.log[addDays(t, -i)] = h.target; } });
  habits.forEach(h => { h.demo = true; });
  return ensureRepeats({
    v: VERSION, tasks, habits, projects: { Salg: { deadline: addDays(t, 10), color: 'salvie' }, Lansering: { deadline: addDays(t, 5), color: 'rose' }, Nettside: { color: 'hav' }, 'Økonomi': { color: 'rav' } },
    days: { [t]: { smart: true } }, settings: Object.assign({}, DEFAULT_SETTINGS), focusLog: [], timer: null, focus: Object.assign({}, FOCUS0), onboarded: false, seeded: true, updatedAt: Date.now()
  });
}

/** Eksempeldata du ikke har rørt. Skal aldri havne i den ekte planen når du logger inn. */
export function dropDemo(s) {
  const own = x => !x.demo || x.done || (x.upd && !x.carriedFrom);
  if (!s.tasks.some(t => !own(t)) && !s.habits.some(h => !own(h))) return s;
  const tasks = s.tasks.filter(own), used = {}; tasks.forEach(t => { if (t.project) used[t.project] = true; });
  const projects = {}; Object.keys(s.projects || {}).forEach(k => { if (used[k] || (((s.kUpd || {}).projects || {})[k])) projects[k] = s.projects[k]; });
  return Object.assign({}, s, { tasks, habits: s.habits.filter(own), projects, seeded: false });
}

export function emptyState() {
  return { v: VERSION, tasks: [], habits: [], people: [], projects: {}, days: {}, settings: Object.assign({}, DEFAULT_SETTINGS), focusLog: [], timer: null, focus: Object.assign({}, FOCUS0), onboarded: true, seeded: false, updatedAt: Date.now() };
}

export function migrate(s) {
  if (!s || typeof s !== 'object') return seedState();
  const base = emptyState();
  const out = Object.assign(base, s);
  out.settings = Object.assign({}, DEFAULT_SETTINGS, s.settings || {});
  if (!(s.settings || {}).focusLenV) { out.settings.focusLen = 'task'; out.settings.focusLenV = 2; }
  out.focus = Object.assign({}, FOCUS0, s.focus || {}, { saved: Object.assign({}, (s.focus || {}).saved || {}) });
  if (s.onboarded === undefined) out.onboarded = true;
  out.tasks = (s.tasks || []).map(t => Object.assign({ subs: [], notes: '', actual: 0, order: 0 }, t, t.tplId && !t.occ ? { occ: t.date } : {}));
  // Eldre versjoner lagret hele arbeidstiden på dagen når du dro i rekkefølgen, så nye arbeidstider ikke slo inn
  const days = {};
  Object.keys(s.days || {}).forEach(k => { const d = Object.assign({}, s.days[k]); if ('buffered' in d) { if (d.s === out.settings.start) delete d.s; if (d.e === out.settings.end || d.buffered) delete d.e; delete d.buffered; } days[k] = d; });
  out.days = days;
  out.focusLog = (s.focusLog || []).map(f => (f.id ? f : Object.assign({ id: 'l' + (f.at || 0) + (f.taskId || '') }, f)));
  return ensureRepeats(out);
}

export function habitStreak(h, fromKey) {
  let k = typeof fromKey === 'string' ? fromKey : todayKey(), n = 0;
  if (!habitDone(h, k)) k = addDays(k, -1);
  for (let i = 0; i < 400; i++) {
    if (!habitOn(h, k)) { k = addDays(k, -1); continue; }
    if (!habitDone(h, k)) break;
    n++; k = addDays(k, -1);
  }
  return n;
}

/** Sto oppgaven på planen denne dagen? Også når den senere ble flyttet videre av seg selv. */
export const wasOn = (t, k) => t.date === k || (t.hist || []).indexOf(k) >= 0;

/** Statistikk til Innsikt-fanen – alt fra ekte data. */
export function computeStats(state, range, opts) {
  const t = todayKey();
  const ws = weekStart(t);
  const sizeOf = m => (m <= 15 ? 'Korte' : m >= 60 ? 'Store' : 'Middels');
  const inRange = k => k && (range === 'mnd' ? k >= addDays(ws, -21) && k <= t : k >= ws && k <= t);
  const tasks = state.tasks.filter(x => !x.repeat && x.date);
  const scope = tasks.filter(x => inRange(x.date));
  const done = scope.filter(x => x.done);
  const focusMin = (state.focusLog || []).filter(f => inRange(f.date)).reduce((a, f) => a + f.min, 0);
  const focusToday = (state.focusLog || []).filter(f => f.date === t);

  const acc = {};
  tasks.filter(x => x.done && x.actual > 0).forEach(x => {
    const k = sizeOf(x.min); acc[k] = acc[k] || { sum: 0, n: 0 };
    acc[k].sum += (x.actual - x.min) / x.min; acc[k].n++;
  });
  const accRows = ['Korte', 'Middels', 'Store'].map(k => ({ label: k, v: acc[k] ? Math.round(acc[k].sum / acc[k].n * 100) : null, n: acc[k] ? acc[k].n : 0 }));
  const accAll = tasks.filter(x => x.done && x.actual > 0);
  const accAvg = accAll.length ? Math.round(accAll.reduce((a, x) => a + (x.actual - x.min) / x.min, 0) / accAll.length * 100) : null;

  let bars;
  if (range === 'mnd') {
    bars = [3, 2, 1, 0].map(w => {
      const s0 = addDays(ws, -7 * w);
      const ks = []; for (let i = 0; i < 7; i++) ks.push(addDays(s0, i));
      const ts = tasks.filter(x => ks.some(k => wasOn(x, k)));
      return { key: s0, label: w === 0 ? 'Nå' : '-' + w + ' u', name: w === 0 ? 'Denne uka' : w + ' uke' + (w > 1 ? 'r' : '') + ' siden', plan: ts.reduce((a, x) => a + x.min, 0), done: ts.filter(x => x.done && ks.indexOf(x.date) >= 0).reduce((a, x) => a + x.min, 0), cur: w === 0 };
    });
  } else {
    bars = [0, 1, 2, 3, 4, 5, 6].map(i => {
      const k = addDays(ws, i);
      const ts = tasks.filter(x => wasOn(x, k));
      return { key: k, label: 'MTOTFLS'[i], name: k, plan: ts.reduce((a, x) => a + x.min, 0), done: ts.filter(x => x.done && x.date === k).reduce((a, x) => a + x.min, 0), cur: k === t };
    });
  }

  const proj = {};
  scope.forEach(x => { const k = x.project || 'Uten prosjekt'; proj[k] = (proj[k] || 0) + (x.done ? (x.actual || x.min) : x.min); });
  const projects = Object.keys(proj).map(k => ({ name: k, min: proj[k] })).sort((a, b) => b.min - a.min).slice(0, 6);

  const heat = [];
  const hs = addDays(ws, -28);
  for (let i = 0; i < 35; i++) {
    const k = addDays(hs, i);
    if (k > t) { heat.push({ key: k, v: null }); continue; }
    const ts = tasks.filter(x => wasOn(x, k));
    heat.push({ key: k, v: ts.length ? ts.filter(x => x.done && x.date === k).length / ts.length : 0, today: k === t, empty: !ts.length });
  }

  const best = (state.habits || []).map(h => ({ name: h.name, n: habitStreak(h) })).sort((a, b) => b.n - a.n)[0] || { name: '', n: 0 };
  const P = planDay(state, t, opts);
  return {
    doneN: done.length, total: scope.length, pct: scope.length ? Math.round(done.length / scope.length * 100) : 0,
    focusMin, focusTodayMin: focusToday.reduce((a, f) => a + f.min, 0), sessionsToday: focusToday.length,
    accRows, accAvg, bars, projects, heat, best, today: P
  };
}

export function projectList(state) {
  const names = {};
  state.tasks.filter(t => !t.repeat && t.project).forEach(t => { names[t.project] = true; });
  Object.keys(state.projects || {}).forEach(k => { names[k] = true; });
  const t0 = todayKey();
  return Object.keys(names).map(name => {
    const ts = state.tasks.filter(t => !t.repeat && t.project === name);
    const total = ts.reduce((a, t) => a + t.min, 0);
    const doneM = ts.filter(t => t.done).reduce((a, t) => a + t.min, 0);
    const left = total - doneM;
    const deadline = ((state.projects || {})[name] || {}).deadline || null;
    let status = 'ok', note = 'Ingen frist';
    if (deadline) {
      const days = diffDays(t0, deadline);
      const F = projectForecast(state, name, t0);
      const perDay = days > 0 ? left / days : left;
      if (left === 0) { status = 'done'; note = 'Alt gjort'; }
      else if (days < 0) { status = 'late'; note = 'Fristen gikk ut for ' + (days === -1 ? '1 dag' : -days + ' dager') + ' siden · ' + fmtDur(left) + ' igjen'; }
      else if (days === 0) { status = 'late'; note = 'Frist i dag · ' + fmtDur(left) + ' igjen'; }
      else if (perDay > 150 || F.status === 'late') { status = 'late'; note = 'Ligger etter · trenger ' + fmtDur(perDay) + ' per dag'; }
      else { status = 'ok'; note = 'I rute · ' + (days === 1 ? '1 dag' : days + ' dager') + ' igjen'; }
      const unplanned = ts.filter(t => !t.done && !t.date).length;
      if (unplanned) note += ' · ' + unplanned + ' uten dato';
    }
    return { name, tasks: ts, total, doneM, left, deadline, status, note, open: ts.filter(t => !t.done).length };
  }).sort((a, b) => (a.status === 'late' ? -1 : 0) - (b.status === 'late' ? -1 : 0) || b.left - a.left);
}

/** Hva haster mest? Frist først, så viktig, så rekkefølgen du har lagt dem i. */
export const byNeed = (a, b) => ((a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : (b.imp ? 1 : 0) - (a.imp ? 1 : 0) || (a.order || 0) - (b.order || 0));

/** Fordeler innboks-oppgaver utover de neste dagene der det er ledig tid. */
export function distributeInbox(state, days, opts) {
  const ids = state.tasks.filter(t => !t.date && !t.repeat && !t.done && !t.someday && !t.waiting).sort(byNeed).map(t => t.id);
  return ids.length ? spreadTasks(state, ids, addDays(todayKey(), 1), days, opts) : { state, moved: 0, days: [] };
}

export { dayTasks, monIdx };
