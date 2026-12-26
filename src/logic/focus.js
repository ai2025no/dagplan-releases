// Fokus-timer som ren logikk. Tiden regnes fra endAt, så den overlever fanebytte, låst skjerm og omstart.
// Hver oppgave husker sin egen fremdrift i `saved`, så du kan bytte oppgave og fortsette der du slapp.

/** Hele (gjenstående) oppgaven som én økt – en oppgave på 4 t gir en økt på 4 t. */
export function taskLen(task) {
  const left = Math.round((task.min || 25) - (task.actual || 0));
  return Math.max(5, Math.min(600, left >= 5 ? left : task.min || 25));
}

/** 59:12 eller 3:59:12 */
export function fmtClock(sec) {
  sec = Math.max(0, Math.round(sec));
  const p = n => (n < 10 ? '0' : '') + n;
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? h + ':' + p(m) + ':' + p(s) : p(m) + ':' + p(s);
}

export function liveRemain(f, now) {
  return f.running ? Math.max(0, Math.round((f.endAt - now) / 1000)) : f.remain;
}

export function progressOf(f, taskId, now) {
  if (f.taskId === taskId) {
    const r = liveRemain(f, now);
    if (r < f.len * 60) return { len: f.len, remain: r, running: f.running, current: true };
    return null;
  }
  const s = (f.saved || {})[taskId];
  return s ? { len: s.len, remain: s.remain, running: false, current: false } : null;
}

export function fPause(f, now) {
  if (!f.running) return { focus: f, logSec: 0 };
  const r = liveRemain(f, now);
  return { focus: Object.assign({}, f, { running: false, remain: r, startRemain: r }), logSec: f.mode === 'focus' ? f.startRemain - r : 0 };
}

export function fStart(f, now) {
  if (f.running) return f;
  const r = f.remain > 0 ? f.remain : f.len * 60;
  return Object.assign({}, f, { running: true, remain: r, startRemain: r, endAt: now + r * 1000 });
}

/** Bytter oppgave: lagrer fremdriften på den forrige og henter den nye sin (eller starter på nytt). */
export function fSelect(f, task, now, defLen) {
  const p = fPause(f, now);
  const fo = p.focus;
  const saved = Object.assign({}, fo.saved || {});
  let savedPrev = null;
  if (fo.taskId && fo.mode === 'focus' && fo.remain > 0 && fo.remain < fo.len * 60 && (!task || task.id !== fo.taskId)) {
    saved[fo.taskId] = { len: fo.len, remain: fo.remain };
    savedPrev = { id: fo.taskId, remain: fo.remain };
  }
  if (task && task.id === fo.taskId && fo.mode === 'focus') return { focus: Object.assign({}, fo, { saved }), logSec: p.logSec, savedPrev: null, resumed: fo.remain < fo.len * 60 };
  const sv = task ? saved[task.id] : null;
  if (task) delete saved[task.id];
  const len = sv ? sv.len : task ? (typeof defLen === 'number' ? Math.max(5, Math.min(task.min, defLen)) : taskLen(task)) : 25;
  const remain = sv ? sv.remain : len * 60;
  return {
    focus: Object.assign({}, fo, { taskId: task ? task.id : null, len, remain, startRemain: remain, running: false, mode: 'focus', saved }),
    logSec: p.logSec, savedPrev, resumed: !!sv
  };
}

/** Ny lengde på økten. Tiden du alt har brukt, er fortsatt brukt. */
export function fSetLen(f, m) {
  const used = Math.max(0, f.len * 60 - f.remain), r = Math.max(60, m * 60 - used);
  return Object.assign({}, f, { running: false, len: m, remain: r, startRemain: r });
}

export function fReset(f) {
  const saved = Object.assign({}, f.saved || {}); delete saved[f.taskId];
  return Object.assign({}, f, { running: false, remain: f.len * 60, startRemain: f.len * 60, saved });
}

/** Avslutter en økt. Foreslår pause etter 50 min (5 min) eller 90 min (10 min) sammenhengende fokus. */
export function fFinish(f, now, breaksOn) {
  const p = fPause(f, now);
  const fo = p.focus;
  const saved = Object.assign({}, fo.saved || {}); if (fo.taskId) delete saved[fo.taskId];
  if (fo.mode === 'focus') {
    const streak = (fo.streak || 0) + p.logSec;
    if (breaksOn && streak >= 3000) {
      const b = streak >= 5400 ? 10 : 5;
      return { focus: Object.assign({}, fo, { mode: 'break', len: b, remain: b * 60, startRemain: b * 60, running: false, saved, streak: 0 }), logSec: p.logSec, breakMin: b };
    }
    return { focus: Object.assign({}, fo, { remain: fo.len * 60, startRemain: fo.len * 60, running: false, saved, streak }), logSec: p.logSec, breakMin: 0 };
  }
  const sv = fo.taskId ? saved[fo.taskId] : null;
  const len = sv ? sv.len : 25;
  return { focus: Object.assign({}, fo, { mode: 'focus', len, remain: sv ? sv.remain : len * 60, startRemain: sv ? sv.remain : len * 60, running: false }), logSec: 0, breakMin: 0 };
}

/** «5 min til»: ny kort økt på samme oppgave som starter med en gang. */
export function fExtend(f, m, now) {
  return fStart(Object.assign({}, f, { mode: 'focus', len: m, remain: m * 60, startRemain: m * 60, running: false }), now);
}

/** Start en pause med valgt lengde. */
export function fBreak(f, m, now) {
  const p = fPause(f, now);
  return { focus: fStart(Object.assign({}, p.focus, { mode: 'break', len: m, remain: m * 60, startRemain: m * 60, running: false, streak: 0 }), now), logSec: p.logSec };
}

/** Ren variant av appens logging (brukes av widgeten): legger fokustid til i logg og oppgave. */
export function applyFocusLog(state, r, tid, today) {
  const sec = r.logSec || 0;
  const n = Object.assign({}, state, { focus: r.focus });
  if (sec >= 5 && tid) {
    const min = Math.round(sec / 6) / 10;
    n.focusLog = (state.focusLog || []).concat([{ id: 'w' + Date.now().toString(36), date: today, min, taskId: tid, at: Date.now() }]).slice(-1500);
    n.tasks = n.tasks.map(x => (x.id === tid ? Object.assign({}, x, { actual: Math.round(((x.actual || 0) + min) * 10) / 10 }) : x));
  }
  return n;
}
