// Maler: en rekke steg med avstand i arbeidsdager. Ren JS, brukes av både telefonen og PC-en.
// Mal: { id, name, kind: 'plan' | undefined (en dag), project, hint, tasks: [{ title, min, off, imp, at, notes, subs, zone, remind, alarm }] }
// «off» er antall arbeidsdager etter start. Maler laget av en dag (fra før) har ingen «off» og ligger på dagen du velger.
import { addDays, todayKey, uid } from './dates';
import { makeTask, projName } from './model';
import { parseTask } from './parse';
import { isWorkDay } from './plan';
import { spreadTasks } from './week';

const s = (off, title, min, x) => Object.assign({ off, title, min }, x || {});
/** Ferdige maler som følger med. */
export const READY = [
  { id: 'std-kunde', name: 'Ny kunde', kind: 'plan', ready: true, icon: 'users', hint: 'Kundens navn', tasks: [
    s(0, 'Første samtale: behov, mål og budsjett', 30, { imp: true }), s(0, 'Skrive tilbud', 60), s(1, 'Sende tilbudet', 15, { imp: true }), s(4, 'Følge opp tilbudet', 15),
    s(5, 'Avtale og forskuddsfaktura', 30), s(6, 'Hente inn tekst, bilder og tilganger', 30), s(10, 'Statusmøte med kunden', 30)] },
  { id: 'std-nettside', name: 'Ny nettside', kind: 'plan', ready: true, icon: 'folder', hint: 'Navn på nettsiden', tasks: [
    s(0, 'Avklare mål, sider og målgruppe', 45), s(1, 'Samle tekst, bilder og logo', 45), s(2, 'Skisse av forsiden', 120), s(4, 'Vise skissen til kunden', 30, { imp: true }),
    s(5, 'Bygge forsiden', 180), s(6, 'Bygge undersidene', 180), s(8, 'Sjekke mobil, skjema og fart', 90), s(9, 'Gjennomgang med kunden', 45), s(10, 'Rettelser', 90),
    s(11, 'Lansere: domene og sporing', 60, { imp: true }), s(16, 'Sjekke tallene etter en uke', 30)] },
  { id: 'std-maned', name: 'Månedsslutt', kind: 'plan', ready: true, icon: 'chart', hint: 'Prosjekt', project: 'Økonomi', tasks: [
    s(0, 'Sende fakturaer', 45, { imp: true }), s(0, 'Føre bilag og kvitteringer', 60), s(1, 'Purre på ubetalte fakturaer', 20), s(1, 'Se over inntekter og utgifter', 30), s(2, 'Plan for neste måned', 30)] }
];

/** Alle maler: dine egne først. En egen mal med samme navn som en ferdig, erstatter den i lista. */
export function allTemplates(state) {
  const own = (state && state.templates) || [], has = {};
  own.forEach(t => { has[low(t.name)] = true; });
  return own.concat(READY.filter(t => !has[low(t.name)]));
}
export const findTemplate = (state, id) => allTemplates(state).find(t => t.id === id) || READY.find(t => t.id === id) || null;
const low = x => String(x || '').trim().toLocaleLowerCase('nb');
const sum = t => (t.tasks || []).reduce((a, x) => a + (x.min || 0), 0);
export const templateSpan = t => (t.tasks || []).reduce((a, x) => Math.max(a, x.off || 0), 0);
/** «7 steg · 3 t 30 · over 11 arbeidsdager» i tall. */
export const templateInfo = t => ({ n: (t.tasks || []).length, min: sum(t), days: templateSpan(t) + 1 });

/**
 * Forslag mens man skriver. «ny k» → Ny kunde. «Ny kunde Fjordbygg mandag» → Ny kunde med prosjekt og startdato.
 * Skriver du bare «mal» eller «maler», kommer alle. Gir [{ id, name, icon, n, min, days, project, start }].
 */
export function suggestTemplates(state, text, max) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim(), all = /^(?:sett inn )?mal(?:er)?:?$/i.test(raw);
  const q = raw.replace(/^(?:sett inn )?mal:?\s+/i, ''), l = low(q);
  if (!all && l.length < 3) return [];
  const w = l.split(' '), out = [];
  allTemplates(state).forEach(t => {
    const n = low(t.name), nw = n.split(/\s+/); let rest = '', score = 0;
    if (!n || !(t.tasks || []).length) return;
    if (all) score = 1;
    else if (n.startsWith(l)) score = 10;
    // Navnet er skrevet helt ut, resten er prosjekt og dag. Ett ord er for lite til å være sikker («Mandag møte»)
    else if (nw.length > 1 && l.startsWith(n + ' ')) { score = 9; rest = q.slice(n.length).replace(/^[\s:–-]+/, ''); }
    else if (w.every(x => x.length > 1 && nw.some(y => y.startsWith(x))) && l.length >= 4) score = 5;
    if (!score) return;
    const p = rest ? parseTask(rest, todayKey()) : null, i = templateInfo(t);
    out.push({ id: t.id, name: t.name, icon: t.icon || 'list', n: i.n, min: i.min, days: i.days, project: p ? p.project || p.title : '', start: (p && p.date) || null, score });
  });
  return out.sort((a, b) => b.score - a.score).slice(0, max || 3);
}

/** Arbeidsdag nummer `n` fra og med `from` (0 = den første). Hopper over helg, røde dager og dager du har fri. */
export function workDayAt(state, from, n) {
  let k = from, left = n || 0;
  for (let i = 0; i < 1500; i++, k = addDays(k, 1)) { if (!isWorkDay(state, k)) continue; if (left <= 0) return k; left--; }
  return addDays(from, n || 0); // ingen arbeidsdager i det hele tatt
}
/** Hvor mange arbeidsdager det er fra a til b. */
export function workDaysBetween(state, a, b) {
  let n = 0;
  for (let k = addDays(a, 1), i = 0; k <= b && i < 800; k = addDays(k, 1), i++) if (isWorkDay(state, k)) n++;
  return n;
}

/**
 * Regner ut hva malen blir til. o: { start, project, spread, skip: [stegnummer], opts }
 * spread: hvert steg går til den første dagen med ledig tid fra og med dagen sin, og aldri før steget foran.
 * Gir { state, tasks, first, last, project }. Oppgavene har dato og er klare til å vises eller lagres.
 */
export function planTemplate(state, tpl, o) {
  o = o || {};
  const start = o.start || todayKey(), plan = tpl.kind === 'plan', now = Date.now(), skip = o.skip || [];
  const project = plan ? projName(state, String(o.project || '').trim().replace(/^#/, '') || tpl.project || tpl.name) : '';
  const list = (tpl.tasks || []).map((p, i) => ({ p, i })).filter(x => skip.indexOf(x.i) < 0);
  let st = state, prev = null; const ids = [];
  list.forEach(({ p }, i) => {
    let date = plan ? workDayAt(state, start, p.off || 0) : start;
    if (plan && prev && date < prev) date = prev;
    const t = makeTask(p, { date, at: p.at != null ? p.at : null, project: project || p.project || '', notes: p.notes || '', order: now + i, subs: (p.subs || []).map(x => ({ id: uid(), t: x, done: false })) });
    ['remind', 'alarm'].forEach(k => { if (p[k] != null) t[k] = p[k]; });
    ids.push(t.id);
    st = Object.assign({}, st, { tasks: st.tasks.concat([t]) });
    if (o.spread && t.at == null) {
      const r = spreadTasks(st, [t.id], date, 14, Object.assign({}, o.opts, { first: true }));
      const got = r.state.tasks.find(x => x.id === t.id);
      if (got.date) { date = got.date; st = Object.assign({}, st, { tasks: st.tasks.map(x => (x.id === t.id ? Object.assign({}, t, { date }) : x)) }); }
    }
    if (o.spread || !prev || date > prev) prev = date;
  });
  if (plan && project && ids.length && !(st.projects || {})[project]) st = Object.assign({}, st, { projects: Object.assign({}, st.projects, { [project]: {} }) });
  const tasks = st.tasks.filter(t => ids.indexOf(t.id) >= 0), ds = tasks.map(t => t.date).sort();
  return { state: st, tasks, first: ds[0] || null, last: ds[ds.length - 1] || null, project };
}

/** Oppgavene som kan bli en mal: alt i prosjektet, også det som er gjort. Rutiner er ikke steg. */
export const templateSource = (state, project) => byStep((state.tasks || []).filter(t => t.project === project && !t.repeat && !t.tplId));
const byStep = l => l.slice().sort((a, b) => ((a.date || '9') < (b.date || '9') ? -1 : (a.date || '9') > (b.date || '9') ? 1 : (a.order || 0) - (b.order || 0)));

/** Lager en mal av oppgaver. Avstanden mellom dem telles i arbeidsdager. De uten dag legges etter hverandre, omtrent tre timer per dag. */
export function templateFrom(state, ids, name) {
  const I = {}; ids.forEach(id => { I[id] = true; });
  const list = byStep((state.tasks || []).filter(t => I[t.id] && !t.repeat)), first = (list.find(t => t.date) || {}).date;
  let off = 0, load = 0;
  const tasks = list.map((t, i) => {
    if (t.date) off = Math.max(off, workDaysBetween(state, first, t.date));
    else { if (i && (load + t.min > 180 || (list[i - 1] || {}).date)) { off++; load = 0; } load += t.min; }
    const x = { title: t.title, min: t.min, off };
    if (t.imp) x.imp = true; if (t.at != null) x.at = t.at; if (t.notes) x.notes = t.notes; if (t.zone) x.zone = t.zone; if (t.remind != null) x.remind = t.remind; if (t.alarm) x.alarm = true;
    if ((t.subs || []).length) x.subs = t.subs.map(y => y.t);
    return x;
  });
  return { id: uid(), name: String(name || '').trim() || 'Min mal', kind: 'plan', tasks };
}
/** Legger malen inn blant dine egne. Finnes navnet fra før, oppdateres den. */
export function putTemplate(state, tpl) {
  const own = state.templates || [], old = own.find(t => low(t.name) === low(tpl.name));
  return Object.assign({}, state, { templates: old ? own.map(t => (t === old ? Object.assign({}, tpl, { id: old.id }) : t)) : own.concat([tpl]) });
}
