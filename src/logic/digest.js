// Ukesoppsummering som sendes på e-post søndag kveld. Regnes ut i appen ved hver synk og lagres i skyen.
import { weekSummary } from './week';
import { planDay } from './plan';
import { DAYN, addDays, fmtDur, isoWeek, fromKey, monIdx, todayKey } from './dates';

export function makeDigest(state, today) {
  const t0 = today || todayKey();
  const ws = addDays(t0, -monIdx(t0));
  const W = weekSummary(state, ws, t0);
  const nws = addDays(ws, 7);
  const next = [];
  let nextMin = 0, nextN = 0;
  for (let i = 0; i < 7; i++) {
    const k = addDays(nws, i);
    const P = planDay(state, k, {});
    nextN += P.placed.length; nextMin += P.total;
    P.placed.filter(t => t.imp || t.at != null).slice(0, 3).forEach(t => next.push({ day: DAYN[fromKey(k).getDay()], title: t.title, imp: !!t.imp }));
  }
  const due = (state.tasks || []).filter(t => !t.done && t.due && t.due >= nws && t.due <= addDays(nws, 6))
    .map(t => ({ day: DAYN[fromKey(t.due).getDay()], title: t.title }));
  const inbox = (state.tasks || []).filter(t => !t.date && !t.done && !t.repeat && !t.someday).length;
  return {
    v: 1, at: Date.now(), week: isoWeek(fromKey(ws)), ws,
    title: 'Uke ' + isoWeek(fromKey(ws)),
    doneN: W.doneN, total: W.total, pct: W.pct, doneMin: W.doneMin, done: fmtDur(W.doneMin), focus: fmtDur(W.focusMin),
    habitPct: W.habitPct,
    best: W.best ? DAYN[fromKey(W.best.key).getDay()] + ' (' + W.best.done + ' gjort)' : null,
    biggest: W.biggest ? W.biggest.title : null,
    projects: W.projects.filter(p => p.name).slice(0, 4).map(p => ({ name: p.name, time: fmtDur(p.min) })),
    open: W.open.slice(0, 8).map(t => t.title), openN: W.open.length,
    habits: W.habits.map(h => ({ name: h.name, done: h.done, on: h.on })),
    nextN, next: fmtDur(nextMin), nextTop: next.slice(0, 8), due: due.slice(0, 6), inbox
  };
}
