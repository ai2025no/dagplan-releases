import { liveRemain } from './focus';
import { projHue } from '../theme';
import { addDays, clock, dkey, dow, fmtDur, holiday, nowMin, todayKey } from './dates';
import { repeatMatches } from './parse';
import { activityFor } from './activity';

export const DEFAULT_SETTINGS = {
  start: 480, end: 960, lunch: true, lunchAt: 690, cal: true, buffer: false,
  breaks: true, energy: 'morning', evening: true, eveningAt: 1230, review: true, reviewAt: 960,
  forgot: true, soon: true, haptics: true,
  density: 'compact', hideDone: false, tasksOnly: false,
  accent: 'indigo', bgMode: 'auto', design: 'glass',
  focusAlarm: 'alarm', focusHalf: false, focusFive: true, focusOpen: false, focusLen: 'task', focusAutoNext: true, focusLenV: 2, autoUpdate: true, focusSound: 'off', focusVolume: 0.6, theme: 'light',
  morning: true, weekReview: true, weekReviewAt: 1080, weekView: 'cards', learn: true,
  askTime: false, fridayBuffer: false, fridayBufferMin: 120, blocks: [], focusGoal: 240, pauseNudge: true, lockNotice: true,
  palette: 'frost', sfx: true, realityCheck: true, waitDays: 3, workDays: [1, 2, 3, 4, 5], holidays: true, zones: false, privFrom: 1020, privTo: 1320, quietDays: 10, calPC: 'off'
};

/** Er dette en arbeidsdag? Helg, røde dager og dager du har tatt fri er det ikke. */
/** Én påminnelse om kvelden. Eldre oppsett hadde to: da gjelder kvelden, ellers dagsavslutningen. */
export const wrapOn = S => !!(S.review || S.evening);
export const wrapAt = S => S.wrapAt || (S.evening ? S.eveningAt : S.reviewAt) || 1230;

export function isWorkDay(state, key) {
  const S = state.settings || {}, D = (state.days || {})[key] || {};
  if (D.off) return false;
  if (D.work) return true;
  return (S.workDays || [1, 2, 3, 4, 5]).indexOf(dow(key)) >= 0 && !(S.holidays !== false && holiday(key));
}

export function dayCfg(state, key) {
  const S = state.settings;
  // Fridag: romslig ramme, ingen lunsj eller arbeidsslutt å måle mot
  if (!isWorkDay(state, key)) return Object.assign({ s: Math.min(600, Math.max(S.start, 540)), e: 1320, smart: false, rest: true }, (state.days || {})[key] || {});
  let e = S.end;
  // Buffer-fredag: hold fredag ettermiddag ledig til det som sklir
  if (S.fridayBuffer && new Date(key + 'T12:00:00').getDay() === 5) e = Math.max(S.start + 120, S.end - (S.fridayBufferMin || 120));
  return Object.assign({ s: S.start, e, smart: false, buffered: e !== S.end }, (state.days || {})[key] || {});
}

/** Når på døgnet får du mest gjort? Ut fra fokuslogg. Returnerer { pick:'morning'|'evening'|null, hours:[24] }. */
export function energyCurve(state) {
  const hours = new Array(24).fill(0);
  (state.focusLog || []).forEach(f => { if (f.at && f.min > 0) { const h = new Date(f.at - f.min * 30000).getHours(); hours[h] += f.min; } });
  const am = hours.slice(5, 12).reduce((a, x) => a + x, 0), pm = hours.slice(12, 22).reduce((a, x) => a + x, 0);
  const tot = am + pm;
  return { hours, total: tot, pick: tot < 120 ? null : am / 7 >= pm / 10 ? 'morning' : 'evening' };
}

/** Blokker som gjelder en dag (f.eks. «Dyp jobb 09–11» på hverdager). */
export function blocksFor(state, key) {
  const wd = new Date(key + 'T12:00:00').getDay();
  return (state.settings.blocks || []).filter(b => b.days === 'all' || (b.days === 'weekend' ? wd === 0 || wd === 6 : wd > 0 && wd < 6));
}
const blockFits = (b, t) => (b.project === '!' ? !!t.imp : !!b.project && (t.project || '') === b.project);

/** Sørger for at en oppgave med «etter» havner etter den den venter på. */
function orderDeps(list) {
  const out = list.slice();
  let left = out.length * 4; // to oppgaver som venter på hverandre skal ikke gå i ring
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < out.length && left > 0; i++) {
      const t = out[i]; if (!t.after) continue;
      const j = out.findIndex(x => x.id === t.after);
      if (j > i) { out.splice(i, 1); out.splice(j, 0, t); i--; left--; }
    }
  }
  return out;
}

// Aktiviteter som nesten alltid er privatliv. Brukes bare når «Skill jobb og privat» er på, og ditt eget valg vinner.
const PRIV = {}; 'dog cat paw family kids partner friends visit birthday party wedding holiday xmas church pray bible cook meal groceries laundry clean shower haircut dentist doctor vaccine pill gym run walk hike yoga swim bike ski padel tennis football handball volleyball hockey floorball basketball golf canoe fishing camping cabin beach cinema concert theater gaming boardgame garden snow plant sleep meditate journal home'.split(' ').forEach(k => { PRIV[k] = true; });
export const looksPrivate = t => !t.project && !!PRIV[activityFor(t.title)];
/** Privat eller jobb? Oppgavens eget valg vinner, så prosjektets, så det teksten handler om. */
export const zoneOf = (state, t) => (!state.settings.zones ? 'jobb' : t.zone || ((state.projects || {})[t.project] || {}).zone || (looksPrivate(t) ? 'privat' : 'jobb'));

export function dayTasks(state, key) {
  return state.tasks.filter(t => t.date === key && !t.repeat).sort((a, b) => (a.order || 0) - (b.order || 0));
}

/** Målet som gjaldt en bestemt dag. Hever du målet i dag, står gamle dager (og rekka) som de var. */
export function habitTarget(h, key) { const o = (h.tgs || []).find(x => key <= x.until); return (o ? o.v : h.target) || 1; }
export function habitDone(h, key) { return ((h.log || {})[key] || 0) >= habitTarget(h, key); }
export function habitOn(h, key) { if (h.off && h.off.indexOf(key) >= 0) return false; return h.repeat ? repeatMatches(h.repeat, key) : true; }
/** Flere faste tidspunkt om dagen? Resten av logikken ligger i habits.js. */
export const isMulti = h => (h.times || []).length > 1;
const byAt = l => l.slice().sort((a, b) => a.at - b.at);

/** Tidspunktene en dag: [{ id, at, remind, done, n, of }]. Vaner med ett klokkeslett gir én, vaner uten gir ingen. */
export function habitSlots(h, key) {
  const n = (h.log || {})[key] || 0, full = habitDone(h, key);
  if (!isMulti(h)) return h.at != null ? [{ id: null, at: h.at, remind: !!h.remind, done: full, n: 1, of: 1 }] : [];
  const T = byAt(h.times), hit = ((h.hit || {})[key] || []).filter(id => T.some(t => t.id === id)), ok = hit.length === n;
  return T.map((t, i) => ({ id: t.id, at: t.at, remind: !!t.remind, done: full || (ok ? hit.indexOf(t.id) >= 0 : i < n), n: i + 1, of: T.length }));
}

const nextOf = (o, now) => o.find(t => t.running) || o.find(t => t.e > now) || o[0] || null;
const ceil5 = m => Math.ceil(m / 5) * 5;
const minOf = ts => { const d = new Date(ts); return d.getHours() * 60 + d.getMinutes(); };
/** Samlet lengde av overlappende tidsrom innenfor [lo, hi]. */
function covered(list, lo, hi) {
  let sum = 0, at = lo;
  list.filter(x => x.e > lo && x.s < hi).sort((a, b) => a.s - b.s).forEach(x => { const s = Math.max(at, x.s), e = Math.min(hi, x.e); if (e > s) { sum += e - s; at = e; } });
  return sum;
}

/**
 * Planlegger én dag: faste blokker (kalender, lunsj, faste tider, vaner med tid), smart rekkefølge, buffer og pauser.
 * I dag gjelder klokka: det som er gjort ligger der det ble gjort, oppgaven du holder på med ligger nå,
 * og resten starter tidligst nå. Planen kan derfor aldri ligge bak klokka.
 */
export function planDay(state, key, opts) {
  opts = opts || {};
  const S = state.settings;
  const D = dayCfg(state, key);
  const today = opts.today || todayKey();
  const now = key === today ? (opts.now != null ? opts.now : nowMin()) : key < today ? 100000 : -1;
  const isToday = key === today;

  let fixed = [];
  if (S.cal) fixed = fixed.concat((opts.events || []).filter(e => e.date === key && !e.allDay).map(e => Object.assign({ type: 'event' }, e)));
  if (S.lunch && !D.rest) fixed.push({ s: S.lunchAt, e: S.lunchAt + 30, title: 'Lunsj', src: '', type: 'lunch' });
  (state.habits || []).forEach(h => {
    if (h.at != null && h.min && habitOn(h, key)) habitSlots(h, key).forEach(x => fixed.push(Object.assign({ s: x.at, e: x.at + h.min, title: h.name, type: 'habit', id: h.id, done: x.done }, x.of > 1 ? { slot: x.id, n: x.n, of: x.of } : {})));
  });
  // Oppgaver fra i går som gikk forbi midnatt fortsetter her (vises som «fortsetter fra i går»)
  let carryEnd = 0;
  if (!opts.noCarry) {
    const prev = planDay(state, addDays(key, -1), Object.assign({}, opts, { noCarry: true }));
    prev.placed.filter(t => t.e > 1440 && !t.done && !t.pushed).forEach(t => {
      const s = Math.max(0, t.s - 1440), e = t.e - 1440;
      fixed.push({ s, e, title: t.title, type: 'carry', id: t.id, total: t.min, project: t.project, imp: t.imp, from: t.s });
      carryEnd = Math.max(carryEnd, e);
    });
  }

  const all = dayTasks(state, key);
  const placed = [];
  // Er noe alt gjort på oppgaven, trenger planen bare resten av tiden
  const lenOf = t => (!t.done && t.actual > 0 ? Math.max(10, Math.ceil((t.min - t.actual) / 5) * 5) : t.min);
  // Gjort: ligger der det faktisk ble gjort
  const didHere = t => t.done && t.at == null && t.doneAt && key <= today && dkey(new Date(t.doneAt)) === key;
  let edge = 1440;
  all.filter(didHere).sort((a, b) => b.doneAt - a.doneAt).forEach(t => {
    const e = Math.max(1, Math.min(edge, minOf(t.doneAt))), len = Math.max(5, Math.round(t.actual > 0 ? t.actual : t.min));
    const s = Math.max(0, e - len);
    placed.push(Object.assign({}, t, { s, e, over: false, pinned: false, crosses: false }));
    edge = s;
  });
  // Pågår: oppgaven med fokus eller tidtaker ligger nå
  const f = state.focus || {}, tm = state.timer;
  const runId = !isToday ? null : f.running && f.mode !== 'break' && f.taskId ? f.taskId : tm ? tm.taskId : null;
  const run = runId ? all.find(t => t.id === runId && !t.done) : null;
  let runEnd = 0;
  if (run) {
    const used = Math.max(0, f.taskId === runId && f.running ? (f.len * 60 - liveRemain(f, Date.now())) / 60 : (Date.now() - tm.start) / 60000);
    const left = f.taskId === runId && f.running ? liveRemain(f, Date.now()) / 60 : Math.max(0, run.min - (run.actual || 0) - used);
    const s = Math.max(0, Math.round(now - used)), e = Math.max(s + 5, Math.round(now + left));
    placed.push(Object.assign({}, run, { s, e, over: !D.rest && e > D.e && run.at == null, pinned: run.at != null, crosses: e > 1440, running: true }));
    runEnd = e;
  }
  const rest = all.filter(t => !didHere(t) && t !== run).map(t => Object.assign({}, t, { len: lenOf(t) }));
  const pinned = rest.filter(t => t.at != null);
  const blocks = fixed.concat(pinned.map(t => ({ s: t.at, e: t.at + t.len, type: 'pin' }))).sort((a, b) => a.s - b.s);
  const priv = D.rest ? [] : rest.filter(t => t.at == null && zoneOf(state, t) === 'privat');
  let list = rest.filter(t => t.at == null && priv.indexOf(t) < 0);
  const from = Math.max(D.s, carryEnd, isToday ? Math.max(ceil5(now), ceil5(runEnd)) : 0);
  const pushed = isToday && from > Math.max(D.s, carryEnd);

  if (D.smart) {
    const done = list.filter(t => t.done), open = list.filter(t => !t.done);
    // Frist innen 2 dager regnes som viktig
    const urgent = t => t.imp || (t.due && t.due <= addDays(key, 2));
    const imp = open.filter(urgent).sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : b.min - a.min);
    const big = open.filter(t => !urgent(t) && t.min >= 45).sort((a, b) => b.min - a.min);
    const small = open.filter(t => !urgent(t) && t.min < 45).sort((a, b) => a.min - b.min);
    const energy = S.energy === 'auto' ? (energyCurve(state).pick || 'morning') : S.energy;
    list = energy === 'evening' ? done.concat(small, imp, big) : done.concat(imp, big, small);
  }
  list = orderDeps(list);

  // Tidsblokker: fyll hver blokk med oppgaver som hører til den, resten av blokka holdes av
  const afterEnd = t => { if (!t.after) return 0; const x = pinned.find(p => p.id === t.after && !p.done); if (x) return x.at + x.len; const y = placed.find(p => p.id === t.after); return y && y.e <= 1440 ? y.e : 0; };
  const blockList = blocksFor(state, key).map(b => ({ s: b.s, e: b.e, title: b.title, project: b.project, type: 'block', id: b.id }));
  blockList.forEach(b => {
    let from0 = Math.max(b.s, carryEnd, isToday ? from : 0);
    for (const t of list.slice()) {
      // «Kan ikke starte før» gjelder også inne i en blokk
      if (!blockFits(b, t) || list.some(x => x !== t && x.id === t.after)) continue;
      let c = Math.max(from0, afterEnd(t)), hit;
      while (c + t.len <= b.e && (hit = blocks.find(x => x.s < c + t.len && x.e > c))) c = hit.e;
      if (c + t.len > b.e) continue;
      placed.push(Object.assign({}, t, { s: c, e: c + t.len, over: !D.rest && c + t.len > D.e, pinned: false, inBlock: b.title }));
      list.splice(list.indexOf(t), 1);
      from0 = c + t.len;
    }
    fixed.push(b);
    // En blokk som er i gang eller forbi skal ikke holde av tid som ikke kan brukes til den
    if (!isToday || now < b.s || placed.some(t => t.inBlock === b.title)) blocks.push(b);
  });
  // Privat tid legges først, i sitt eget vindu etter jobb, og er opptatt for arbeidet
  const pFrom = S.privFrom != null ? S.privFrom : 1020, pTo = S.privTo != null ? S.privTo : 1320;
  let pc = Math.max(pFrom, carryEnd, isToday ? Math.max(ceil5(now), ceil5(runEnd)) : 0);
  orderDeps(priv).forEach(t => {
    for (let hit; (hit = blocks.find(x => x.s < pc + t.len && x.e > pc));) pc = hit.e;
    placed.push(Object.assign({}, t, { s: pc, e: pc + t.len, over: false, pinned: false, priv: true, pushed: isToday, crosses: pc < 1440 && pc + t.len > 1440 }));
    blocks.push({ s: pc, e: pc + t.len, type: 'priv' }); pc += t.len;
  });
  blocks.sort((a, b) => a.s - b.s);

  const queue = list.slice(), breaks = [];
  const ready = t => !t.after || !queue.some(x => x.id === t.after);
  // En oppgave som er for lang for hvert hull i dagen får gå gjennom lunsjen (lunsjen teller ikke som arbeid)
  const hole = (t, at) => { let c = at; for (const x of blocks) { if (x.e <= c) continue; if (x.s - c >= t.len) return true; c = Math.max(c, x.e); } return D.e - c >= t.len; };
  let cur = from, cont = 0, guard = 0;
  while (queue.length && guard++ < 800) {
    const nf = blocks.find(x => x.e > cur);
    if (nf && cur >= nf.s) { if (nf.type === 'lunch') cont = 0; cur = nf.e; continue; }
    const room = nf ? nf.s - cur : Infinity;
    // Får ikke den neste plass i hullet, tar vi den første som gjør det – ledig tid skal ikke stå tom mens dagen er full
    let idx = queue.findIndex(t => t.len <= room && ready(t) && afterEnd(t) <= cur);
    if (nf && nf.type === 'lunch' && room >= 30) {
      const i = queue.findIndex(t => ready(t) && afterEnd(t) <= cur && !hole(t, cur)), t = queue[i], e = t ? cur + t.len + nf.e - nf.s : 0, nx = blocks.find(x => x !== nf && x.e > nf.s);
      if (t && (idx < 0 || i < idx) && e <= D.e && (!nx || nx.s >= e)) { queue.splice(i, 1); placed.push(Object.assign({}, t, { s: cur, e, over: false, pinned: false, pushed, overLunch: true })); cont = 0; cur = e; continue; }
    }
    if (idx === -1) {
      if (!nf) { queue[0] = Object.assign({}, queue[0], { after: null }); continue; } // to oppgaver som venter på hverandre
      if (nf.type === 'lunch') cont = 0; cur = nf.e; continue;
    }
    const t = queue.splice(idx, 1)[0];
    placed.push(Object.assign({}, t, { s: cur, e: cur + t.len, over: !D.rest && cur + t.len > D.e, pinned: false, pushed, crosses: cur < 1440 && cur + t.len > 1440 }));
    cur += t.len; cont += t.len;
    if (S.buffer && t.min >= 60) { cur += 10; cont = 0; }
    else if (S.breaks && !D.rest && cont >= 90 && queue.length) {
      const nb = blocks.find(x => x.e > cur);
      if (!nb || nb.s >= cur + 10) { breaks.push({ s: cur, e: cur + 10, title: 'Pause', type: 'break' }); cur += 10; }
      cont = 0;
    }
  }
  // Fast tid er et valg: den gjør aldri dagen «for full», selv om den ligger etter arbeidstid
  pinned.forEach(t => placed.push(Object.assign({}, t, { s: t.at, e: t.at + t.len, over: false, pinned: true, crosses: t.at < 1440 && t.at + t.len > 1440 })));
  placed.sort((a, b) => a.s - b.s);
  const allFixed = fixed.concat(breaks).sort((a, b) => a.s - b.s);
  const isPriv = t => t.priv || (S.zones && !D.rest && zoneOf(state, t) === 'privat');
  const open = placed.filter(t => !t.done && !isPriv(t));
  const pl = placed.filter(t => !t.done && isPriv(t));
  const total = placed.reduce((a, t) => a + t.min, 0);
  const doneMin = placed.filter(t => t.done).reduce((a, t) => a + t.min, 0);
  const busy = fixed.filter(x => x.type !== 'block');
  const avail = D.e - D.s - covered(busy, D.s, D.e);
  // Ledig = det som er igjen av arbeidsdagen fra nå, minus avtaler, faste tider, pauser og det som ikke er gjort
  const lo = isToday ? Math.min(D.e, Math.max(D.s, now)) : D.s;
  const fast = busy.concat(placed.filter(t => t.pinned && !t.running && (!t.done || !isToday)), breaks);
  const flex = placed.filter(t => !t.priv && (!t.done || !isPriv(t)) && (!t.pinned || t.running) && (!t.done || !isToday));
  const work = flex.reduce((a, t) => a + (t.running ? Math.max(0, t.e - now) : t.len || t.min), 0);
  const free = Math.round(D.e - lo - covered(fast, lo, D.e) - work);
  const inDay = placed.filter(t => !isPriv(t) && !(t.pinned && t.s >= D.e));
  const ends = inDay.filter(t => !t.done).length ? inDay.filter(t => !t.done) : inDay;
  const end = ends.reduce((a, t) => Math.max(a, t.e), D.s);
  const doneN = placed.filter(t => t.done).length;
  return {
    key, D, now, fixed: allFixed, placed, total, doneMin, left: Math.round(open.reduce((a, t) => a + (t.running ? Math.max(0, t.e - now) : t.len || t.min), 0)), avail, free, end, doneN,
    overdue: isToday ? open.concat(pl).filter(t => !t.running && t.e <= now) : [], next: nextOf(open.concat(pl).sort((a, b) => a.s - b.s), now),
    closed: isToday && !D.rest && now >= D.e, off: !!D.off, rest: !!D.rest,
    over: placed.filter(t => t.over && !t.done), isToday,
    // Etter midnatt: oppgaver som starter etter 24:00 hører egentlig til i morgen tidlig
    late: placed.filter(t => !t.done && t.s >= 1440), crossing: placed.filter(t => !t.done && t.crosses),
    priv: { n: pl.length, min: pl.reduce((a, t) => a + (t.len || t.min), 0), from: pFrom, to: pTo },
    allDay: (opts.events || []).filter(e => e.date === key && e.allDay),
    carry: fixed.filter(x => x.type === 'carry')
  };
}

/** Så lite som mulig å flytte når dagen er for full: de minst viktige, bakfra, til resten får plass. */
export function tooMuch(P) {
  let need = -P.free; const out = [];
  if (need <= 0) return out;
  const c = P.placed.filter(t => !t.done && !t.priv && !t.pinned && !t.running).reverse();
  c.filter(t => !t.imp).concat(c.filter(t => t.imp)).forEach(t => { if (need > 0) { out.push(t); need -= t.len || t.min; } });
  return out.reverse();
}

/** Første arbeidsdag med plass til oppgaven (fra og med i morgen). */
export function nextFreeDay(state, t, opts) {
  const t0 = todayKey();
  for (let i = 1; i <= 21; i++) { const k = addDays(t0, i); if (isWorkDay(state, k) && planDay(state, k, opts).free >= t.min) return k; }
  return addDays(t0, 1);
}

/** Bygger tidslinjeradene: oppgaver, faste blokker, ledige hull (med «fyll»-kandidat) og nå-linja. */
export function buildRows(P) {
  const items = P.placed.map(t => Object.assign({ kind: 'task' }, t))
    .concat(P.fixed.map(f => Object.assign({ kind: f.type }, f)))
    .sort((a, b) => a.s - b.s || (a.kind === 'task' ? 1 : -1));
  const rows = [];
  let last = P.D.s, nowDone = !P.isToday, midDone = false, zoned = false;
  const open = P.placed.filter(t => !t.done && !t.pinned && !t.running);
  const nowRow = { kind: 'now', key: 'now', time: clock(P.now) };
  // Hull som er forbi vises ikke, og et hull som er i gang begynner nå
  const gap = (gs0, ge, tail) => {
    const gs = P.isToday ? Math.max(gs0, ceil5(P.now)) : gs0, len = ge - gs;
    if (len < 15) return;
    if (!nowDone && gs0 <= P.now && P.now < ge) { rows.push(nowRow); nowDone = true; }
    if (tail) { rows.push({ kind: 'gap', key: 'gapend', time: clock(gs), s: gs, e: ge, label: 'Ledig ' + fmtDur(len) + ' til ' + clock(ge), cand: null }); return; }
    const cand = open.filter(t => t.s >= ge && t.min <= len).sort((a, b) => b.min - a.min)[0] || null;
    rows.push({ kind: 'gap', key: 'gap' + gs0, time: clock(gs), s: gs, e: ge, label: 'Ledig ' + fmtDur(len), cand: cand ? cand.id : null, candTitle: cand ? cand.title : '' });
  };
  const midnight = () => { rows.push({ kind: 'midnight', key: 'midnight', s: 1440, late: P.late.length, crossing: P.crossing.length }); midDone = true; };
  for (const it of items) {
    if (!midDone && (it.s >= 1440 || last > 1440)) midnight();
    if (!nowDone && P.now < last && it.s > P.now) { rows.push(nowRow); nowDone = true; }
    if (it.s - last >= 15 && it.s <= 1440) gap(last, it.s);
    if (!nowDone && it.s > P.now) { rows.push(nowRow); nowDone = true; }
    if (it.priv && !zoned) { rows.push({ kind: 'zone', key: 'zone', s: it.s, n: P.priv.n, min: P.priv.min }); zoned = true; }
    if (it.kind === 'task') rows.push(Object.assign({}, it, { key: it.id, time: clock(it.s), overdue: P.isToday && !it.done && !it.running && it.e <= P.now }));
    else rows.push(Object.assign({}, it, { key: it.type + it.s + (it.id || ''), time: clock(it.s) }));
    last = Math.max(last, it.e);
  }
  if (!midDone && last > 1440) midnight();
  if (P.placed.length) gap(last, P.D.e, true);
  if (!nowDone && P.isToday) rows.push(nowRow);
  return rows;
}

/** Synlig rekkefølge (uten faste tider) – brukes før man drar eller flytter. */
export function visibleOrder(state, key, opts) {
  return planDay(state, key, opts).placed.filter(t => !t.pinned).map(t => t.id);
}

/** Setter rekkefølge for en dag og slår av smart-plan for dagen. */
export function applyOrder(state, key, ids) {
  const pos = {}; ids.forEach((id, i) => { pos[id] = i; });
  const tasks = state.tasks.map(t => (t.date === key && !t.repeat && pos[t.id] != null ? Object.assign({}, t, { order: pos[t.id] }) : t));
  const days = Object.assign({}, state.days, { [key]: Object.assign({}, (state.days || {})[key] || {}, { smart: false }) });
  return Object.assign({}, state, { tasks, days });
}

export function fillGapOrder(state, key, gapEnd, candId, opts) {
  const P = planDay(state, key, opts);
  const order = P.placed.filter(t => !t.pinned);
  const without = order.map(t => t.id).filter(x => x !== candId);
  const after = order.find(t => t.id !== candId && t.s >= gapEnd);
  const p = after ? without.indexOf(after.id) : without.length;
  return without.slice(0, p).concat([candId], without.slice(p));
}

/** Kompakt bilde av dagen for widgeten. */
export function widgetSnap(state, opts) {
  const key = todayKey();
  const P = planDay(state, key, opts);
  const open = P.placed.filter(t => !t.done);
  const hueOf = t => (t.imp ? '#D3263A' : t.project ? projHue(state, t.project).c : '#9AA0B4');
  const items = open.slice(0, 4).map(t => ({ id: t.id, title: t.title, time: clock(t.s), dur: fmtDur(t.min), done: false, c: hueOf(t) }));
  const next = P.next;
  // Fokusstatus til widgeten
  const f = state.focus || {};
  const ft = f.taskId ? (state.tasks || []).find(t => t.id === f.taskId) : null;
  const remain = f.taskId || f.mode === 'break' ? liveRemain(f, Date.now()) : 0;
  const active = !!(f.running || (ft && remain < (f.len || 0) * 60));
  const endAt = new Date(Date.now() + remain * 1000);
  const after = open.find(t => !ft || t.id !== ft.id);
  const focus = active ? {
    title: f.mode === 'break' ? 'Pause' : ft ? ft.title : 'Fokus', running: !!f.running, mode: f.mode,
    line: f.running ? 'ferdig ' + clock(endAt.getHours() * 60 + endAt.getMinutes()) : 'pauset · ' + fmtDur(Math.ceil(remain / 60)) + ' igjen',
    end: clock(endAt.getHours() * 60 + endAt.getMinutes()), left: fmtDur(Math.ceil(remain / 60)),
    pct: Math.max(0, Math.min(1, 1 - remain / Math.max(1, (f.len || 1) * 60))), hasNext: !!after
  } : null;
  const HC = { korall: '#E8705A', rav: '#E0A23A', salvie: '#4FAE85', hav: '#3A9AD0', indigo: '#5E69EC', plomme: '#9B66E0', rose: '#E0608E', skifer: '#66708A' };
  const habits = (state.habits || []).filter(h => habitOn(h, key)).map(h => {
    const n = (h.log || {})[key] || 0;
    let st = 0, k = key; if (!habitDone(h, key)) k = addDays(k, -1);
    for (let i = 0; i < 400; i++) { if (!habitOn(h, k)) { k = addDays(k, -1); continue; } if (!habitDone(h, k)) break; st++; k = addDays(k, -1); }
    return { id: h.id, name: h.name, n, target: h.target || 1, done: n >= (h.target || 1), c: HC[h.color] || '#5E69EC', streak: st };
  });
  const off = (state.habits || []).length > 0 && (state.habits || []).every(h => (h.off || []).indexOf(key) >= 0);
  return {
    habits, off,
    title: 'I dag', done: P.doneN, total: P.placed.length, items, focus,
    startId: !active && next && !next.done ? next.id : null, startTitle: !active && next ? next.title : '',
    next: next ? clock(next.s) + ' · ' + next.title : (P.placed.length ? 'Alt er gjort' : 'Ingen oppgaver'),
    free: P.rest ? 'fri' : P.free >= 0 ? fmtDur(P.free) + ' ledig' : fmtDur(-P.free) + ' for mye',
    stamp: Date.now()
  };
}

export function nextDays(n) { const t = todayKey(); const a = []; for (let i = 0; i < n; i++) a.push(addDays(t, i)); return a; }
