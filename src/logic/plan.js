import { liveRemain } from './focus';
import { projHue } from '../theme';
import { addDays, clock, fmtDur, nowMin, todayKey } from './dates';
import { repeatMatches } from './parse';

export const DEFAULT_SETTINGS = {
  start: 480, end: 960, lunch: true, lunchAt: 690, cal: true, buffer: false, rolling: false,
  breaks: true, energy: 'morning', evening: true, eveningAt: 1230, review: true, reviewAt: 960,
  forgot: true, soon: true, haptics: true,
  density: 'compact', hideDone: false, tasksOnly: false,
  accent: 'indigo', bgMode: 'auto', design: 'glass',
  focusAlarm: 'alarm', focusHalf: false, focusFive: true, focusOpen: false, focusLen: 'task', focusAutoNext: true, focusLenV: 2, autoUpdate: true, focusSound: 'off', focusVolume: 0.6, theme: 'light',
  morning: true, weekReview: true, weekReviewAt: 1080, weekView: 'cards', learn: true,
  askTime: false, fridayBuffer: false, fridayBufferMin: 120, blocks: [], focusGoal: 240, pauseNudge: true, lockNotice: true,
  palette: 'frost', sfx: true, realityCheck: true, waitDays: 3
};

export function dayCfg(state, key) {
  const S = state.settings;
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
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < out.length; i++) {
      const t = out[i]; if (!t.after) continue;
      const j = out.findIndex(x => x.id === t.after);
      if (j > i) { out.splice(i, 1); out.splice(j, 0, t); i--; }
    }
  }
  return out;
}

export function dayTasks(state, key) {
  return state.tasks.filter(t => t.date === key && !t.repeat).sort((a, b) => (a.order || 0) - (b.order || 0));
}

export function habitDone(h, key) { return ((h.log || {})[key] || 0) >= (h.target || 1); }
export function habitOn(h, key) { if (h.off && h.off.indexOf(key) >= 0) return false; return h.repeat ? repeatMatches(h.repeat, key) : true; }

/** Planlegger én dag: faste blokker (kalender, lunsj, faste tider, vaner med tid), smart rekkefølge, buffer, pauser, rullerende dag. */
export function planDay(state, key, opts) {
  opts = opts || {};
  const S = state.settings;
  const D = dayCfg(state, key);
  const today = opts.today || todayKey();
  const now = key === today ? (opts.now != null ? opts.now : nowMin()) : key < today ? 100000 : -1;

  let fixed = [];
  if (S.cal) fixed = fixed.concat((opts.events || []).filter(e => e.date === key).map(e => Object.assign({ type: 'event' }, e)));
  if (S.lunch) fixed.push({ s: S.lunchAt, e: S.lunchAt + 30, title: 'Lunsj', src: '', type: 'lunch' });
  (state.habits || []).forEach(h => {
    if (h.at != null && h.min && habitOn(h, key)) fixed.push({ s: h.at, e: h.at + h.min, title: h.name, type: 'habit', id: h.id, done: habitDone(h, key) });
  });
  // Oppgaver fra i går som gikk forbi midnatt fortsetter her (vises som «fortsetter fra i går»)
  let carryEnd = 0;
  if (!opts.noCarry) {
    const prev = planDay(state, addDays(key, -1), Object.assign({}, opts, { noCarry: true }));
    prev.placed.filter(t => t.e > 1440 && !t.done).forEach(t => {
      const s = Math.max(0, t.s - 1440), e = t.e - 1440;
      fixed.push({ s, e, title: t.title, type: 'carry', id: t.id, total: t.min, project: t.project, imp: t.imp, from: t.s });
      carryEnd = Math.max(carryEnd, e);
    });
  }

  const all = dayTasks(state, key);
  const pinned = all.filter(t => t.at != null);
  const blocks = fixed.concat(pinned.map(t => ({ s: t.at, e: t.at + t.min, type: 'pin' }))).sort((a, b) => a.s - b.s);
  let list = all.filter(t => t.at == null);
  const rolling = key === today && (S.rolling || D.rolling);

  if (D.smart) {
    const done = list.filter(t => t.done), open = list.filter(t => !t.done);
    // Frist innen 2 dager regnes som viktig
    const urgent = t => t.imp || (t.due && t.due <= addDays(key, 2));
    const imp = open.filter(urgent).sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : b.min - a.min);
    const big = open.filter(t => !urgent(t) && t.min >= 45).sort((a, b) => b.min - a.min);
    const small = open.filter(t => !urgent(t) && t.min < 45).sort((a, b) => a.min - b.min);
    const energy = S.energy === 'auto' ? (energyCurve(state).pick || 'morning') : S.energy;
    list = energy === 'evening' ? done.concat(small, imp, big) : done.concat(imp, big, small);
  } else if (rolling) {
    list = list.filter(t => t.done).concat(list.filter(t => !t.done));
  }
  list = orderDeps(list);

  // Tidsblokker: fyll hver blokk med oppgaver som hører til den, resten av blokka holdes av
  const preplaced = [];
  const blockList = blocksFor(state, key).map(b => ({ s: b.s, e: b.e, title: b.title, project: b.project, type: 'block', id: b.id }));
  blockList.forEach(b => {
    let c = Math.max(b.s, carryEnd);
    for (const t of list.slice()) {
      if (t.done && !blockFits(b, t)) continue;
      if (!blockFits(b, t)) continue;
      const hit = blocks.find(f => f.s < c + t.min && f.e > c);
      if (hit) { if (hit.e < b.e) c = hit.e; else break; }
      if (c + t.min > b.e) continue;
      preplaced.push(Object.assign({}, t, { s: c, e: c + t.min, over: c + t.min > D.e, pinned: false, inBlock: b.title }));
      list.splice(list.indexOf(t), 1);
      c += t.min;
    }
    fixed.push(b);
    blocks.push(b);
  });
  blocks.sort((a, b) => a.s - b.s);

  const queue = list.slice(), placed = preplaced.slice(), breaks = [];
  let cur = Math.max(D.s, carryEnd), cont = 0, guard = 0;
  while (queue.length && guard++ < 800) {
    if (rolling && cur < now && !queue.some(t => t.done)) { cur = Math.ceil(now / 5) * 5; cont = 0; }
    const nf = blocks.find(f => f.e > cur);
    if (nf && cur >= nf.s) { if (nf.type === 'lunch') cont = 0; cur = nf.e; continue; }
    const room = nf ? nf.s - cur : Infinity;
    const idx = D.smart ? queue.findIndex(t => t.min <= room) : (queue[0].min <= room ? 0 : -1);
    if (idx === -1) { if (nf.type === 'lunch') cont = 0; cur = nf.e; continue; }
    const t = queue.splice(idx, 1)[0];
    placed.push(Object.assign({}, t, { s: cur, e: cur + t.min, over: cur + t.min > D.e, pinned: false, crosses: cur < 1440 && cur + t.min > 1440 }));
    cur += t.min; cont += t.min;
    if (S.buffer && t.min >= 60) { cur += 10; cont = 0; }
    else if (S.breaks && cont >= 90 && queue.length) {
      const nb = blocks.find(f => f.e > cur);
      if (!nb || nb.s >= cur + 10) { breaks.push({ s: cur, e: cur + 10, title: 'Pause', type: 'break' }); cur += 10; }
      cont = 0;
    }
  }
  pinned.forEach(t => placed.push(Object.assign({}, t, { s: t.at, e: t.at + t.min, over: t.at + t.min > D.e, pinned: true, crosses: t.at < 1440 && t.at + t.min > 1440 })));
  placed.sort((a, b) => a.s - b.s);
  const allFixed = fixed.concat(breaks).sort((a, b) => a.s - b.s);
  const total = placed.reduce((a, t) => a + t.min, 0);
  const doneMin = placed.filter(t => t.done).reduce((a, t) => a + t.min, 0);
  const avail = (D.e - D.s) - fixed.filter(f => f.type !== 'habit' && f.type !== 'block').reduce((a, f) => a + Math.max(0, Math.min(f.e, D.e) - Math.max(f.s, D.s)), 0);
  const end = placed.reduce((a, t) => Math.max(a, t.e), D.s);
  const doneN = placed.filter(t => t.done).length;
  const overdue = key === today ? placed.filter(t => !t.done && t.e <= now) : [];
  return {
    key, D, now, fixed: allFixed, placed, total, doneMin, avail, free: avail - total, end, doneN, overdue,
    over: placed.filter(t => t.over && !t.done), isToday: key === today,
    // Etter midnatt: oppgaver som starter etter 24:00 hører egentlig til i morgen tidlig
    late: placed.filter(t => !t.done && t.s >= 1440), crossing: placed.filter(t => !t.done && t.crosses),
    carry: fixed.filter(f => f.type === 'carry')
  };
}

/** Bygger tidslinjeradene: oppgaver, faste blokker, ledige hull (med «fyll»-kandidat) og nå-linja. */
export function buildRows(P) {
  const items = P.placed.map(t => Object.assign({ kind: 'task' }, t))
    .concat(P.fixed.map(f => Object.assign({ kind: f.type }, f)))
    .sort((a, b) => a.s - b.s || (a.kind === 'task' ? 1 : -1));
  const rows = [];
  let last = P.D.s, nowDone = !P.isToday, midDone = false;
  const open = P.placed.filter(t => !t.done && !t.pinned);
  const nowRow = { kind: 'now', key: 'now', time: clock(P.now) };
  for (const it of items) {
    if (!midDone && (it.s >= 1440 || last > 1440)) { rows.push({ kind: 'midnight', key: 'midnight', s: 1440, late: P.late.length, crossing: P.crossing.length }); midDone = true; }
    if (!nowDone && it.s - last >= 15 && P.now < last) { rows.push(nowRow); nowDone = true; }
    if (it.s - last >= 15) {
      const gs = last, ge = it.s, len = ge - gs;
      const cand = (!P.isToday || gs >= P.now - 5) ? open.filter(t => t.s >= ge && t.min <= len).sort((a, b) => b.min - a.min)[0] : null;
      rows.push({ kind: 'gap', key: 'gap' + gs, time: clock(gs), s: gs, e: ge, label: 'Ledig ' + fmtDur(len), cand: cand ? cand.id : null, candTitle: cand ? cand.title : '' });
    }
    if (!nowDone && it.s > P.now) { rows.push(nowRow); nowDone = true; }
    if (it.kind === 'task') rows.push(Object.assign({}, it, { key: it.id, time: clock(it.s), overdue: P.isToday && !it.done && it.e <= P.now }));
    else rows.push(Object.assign({}, it, { key: it.type + it.s + (it.id || ''), time: clock(it.s) }));
    last = Math.max(last, it.e);
  }
  if (!nowDone && P.isToday) rows.push(nowRow);
  if (!midDone && last > 1440) rows.push({ kind: 'midnight', key: 'midnight', s: 1440, late: P.late.length, crossing: P.crossing.length });
  if (P.D.e - last >= 15 && P.placed.length) rows.push({ kind: 'gap', key: 'gapend', time: clock(last), s: last, e: P.D.e, label: 'Ledig ' + fmtDur(P.D.e - last) + ' til ' + clock(P.D.e), cand: null });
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
  const days = Object.assign({}, state.days, { [key]: Object.assign({}, dayCfg(state, key), { smart: false }) });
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
  const next = open.find(t => t.e > P.now);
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
    let st = 0, k = key; if (n < (h.target || 1)) k = addDays(k, -1);
    for (let i = 0; i < 400; i++) { if (!habitOn(h, k)) { k = addDays(k, -1); continue; } if (((h.log || {})[k] || 0) < (h.target || 1)) break; st++; k = addDays(k, -1); }
    return { id: h.id, name: h.name, n, target: h.target || 1, done: n >= (h.target || 1), c: HC[h.color] || '#5E69EC', streak: st };
  });
  const off = (state.habits || []).length > 0 && (state.habits || []).every(h => (h.off || []).indexOf(key) >= 0);
  return {
    habits, off,
    title: 'I dag', done: P.doneN, total: P.placed.length, items, focus,
    startId: !active && next && !next.done ? next.id : null, startTitle: !active && next ? next.title : '',
    next: next ? clock(next.s) + ' · ' + next.title : (P.placed.length ? 'Alt er gjort' : 'Ingen oppgaver'),
    free: P.free >= 0 ? fmtDur(P.free) + ' ledig' : fmtDur(-P.free) + ' for mye',
    stamp: Date.now()
  };
}

export function nextDays(n) { const t = todayKey(); const a = []; for (let i = 0; i < n; i++) a.push(addDays(t, i)); return a; }
