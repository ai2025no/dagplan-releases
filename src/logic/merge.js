import { calMode, mergeCal, scrubCal } from './phonecal';
import { DEFAULT_SETTINGS } from './plan';

// Fletting av to versjoner av planen (telefon ↔ sky ↔ PC).
// Hver oppgave og vane har «upd» (sist endret). Slettede ligger i «deleted» {id: tidspunkt}.
// Den nyeste endringen vinner per oppgave/vane; innstillinger og dager flettes per nøkkel.

/** Stempler endrede oppgaver/vaner med upd og noterer slettede. Kalles på hver tilstandsendring. */
export function stamp(prev, next, now) {
  if (!prev || prev === next) return next;
  const t = now || Date.now();
  let out = next;
  for (const coll of ['tasks', 'habits', 'templates', 'checklists', 'people', 'focusLog']) {
    if (prev[coll] === next[coll] || !Array.isArray(next[coll])) continue;
    const old = {};
    (prev[coll] || []).forEach(x => { old[x.id] = x; });
    const seen = {};
    const arr = next[coll].map(x => { seen[x.id] = true; return old[x.id] === x ? x : Object.assign({}, x, { upd: t }); });
    let gone = (prev[coll] || []).filter(x => x.id && !seen[x.id]);
    // Tidsloggen kappes i lengden: det som faller ut fordi det er gammelt er ikke slettet
    if (coll === 'focusLog' && gone.length) { const first = next[coll].length ? Math.min.apply(null, next[coll].map(x => x.at || 0)) : 0; gone = gone.filter(x => (x.at || 0) >= first); }
    out = Object.assign({}, out, { [coll]: arr });
    if (gone.length) {
      const del = Object.assign({}, out.deleted || {});
      gone.forEach(x => { del[x.id] = t; });
      out.deleted = del;
    }
  }
  // Dager, prosjekter, humør og innstillinger: tidspunkt per nøkkel, så siste endring vinner
  for (const m of ['days', 'projects', 'mood', 'settings']) {
    if (prev[m] === next[m] || !next[m]) continue;
    const u = Object.assign({}, (out.kUpd || {})[m] || {});
    Object.keys(next[m]).forEach(k => { if ((prev[m] || {})[k] !== next[m][k]) u[k] = t; });
    // En nøkkel som er borte (f.eks. angret smart-plan) skal også vinne, ellers kommer den tilbake ved neste synk
    if (m !== 'settings') Object.keys(prev[m] || {}).forEach(k => { if (!(k in next[m])) u[k] = t; });
    out = Object.assign({}, out, { kUpd: Object.assign({}, out.kUpd || {}, { [m]: u }) });
  }
  if (prev.settings !== next.settings) out = Object.assign({}, out, { settingsUpd: t });
  return out;
}

function mergeColl(a, b, del) {
  const map = {};
  (a || []).forEach(x => { map[x.id] = x; });
  (b || []).forEach(x => { const m = map[x.id]; if (!m || (x.upd || 0) > (m.upd || 0)) map[x.id] = x; });
  return Object.keys(map).map(k => map[k]).filter(x => !(del[x.id] && del[x.id] >= (x.upd || 0)));
}

/** Samme runde av en rutine laget på to enheter → behold én (den som er gjort eller sist endret). */
function onePerDay(tasks) {
  const best = {}, rank = t => (t.done ? 1e15 : 0) + (t.upd || 0);
  tasks.forEach(t => { if (!t.tplId || !t.occ) return; const k = t.tplId + '|' + t.occ, b = best[k]; if (!b || rank(t) > rank(b) || (rank(t) === rank(b) && t.id < b.id)) best[k] = t; });
  return tasks.filter(t => !t.tplId || !t.occ || best[t.tplId + '|' + t.occ] === t);
}

/** Fletter lokal (a) og fjern (b). Begge kan mangle felt. */
export function merge(a, b) {
  if (!b || !b.tasks) return a;
  if (!a || !a.tasks) return b;
  const del = Object.assign({}, b.deleted || {}, a.deleted || {});
  Object.keys(b.deleted || {}).forEach(k => { del[k] = Math.max(del[k] || 0, b.deleted[k]); });
  // Tombstones eldre enn 60 dager trengs ikke
  const cut = Date.now() - 60 * 86400000;
  Object.keys(del).forEach(k => { if (del[k] < cut) delete del[k]; });
  const ka = a.kUpd || {}, kb = b.kUpd || {}, kUpd = {};
  const byKey = m => {
    const A = a[m] || {}, B = b[m] || {}, ua = ka[m] || {}, ub = kb[m] || {}, o = Object.assign({}, B, A);
    kUpd[m] = Object.assign({}, ub, ua);
    Object.keys(Object.assign({}, B, A, ub)).forEach(k => {
      const nb = (ub[k] || 0) > (ua[k] || 0);
      if (nb) kUpd[m][k] = ub[k];
      if (nb && k in B) o[k] = B[k];
      else if ((nb && !(k in B)) || (!nb && ua[k] && !(k in A))) delete o[k];
    });
    return o;
  };
  // Innstillinger: den nyeste endringen per valg. Er ingen av dem stemplet, viker standardverdien (en ny telefon skal ikke nullstille de andre)
  const settings = Object.assign({}, a.settings || {}), sa = ka.settings || {}, sb = kb.settings || {}, SB = syncable(b.settings);
  const bNewer = (b.settingsUpd || 0) > (a.settingsUpd || 0), same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  kUpd.settings = Object.assign({}, sb, sa);
  Object.keys(SB).forEach(k => {
    const ta = sa[k] || 0, tb = sb[k] || 0;
    if (tb > ta || (!ta && !tb && !same(SB[k], DEFAULT_SETTINGS[k]) && (bNewer || settings[k] === undefined || same(settings[k], DEFAULT_SETTINGS[k])))) { settings[k] = SB[k]; if (tb) kUpd.settings[k] = tb; }
  });
  const logId = f => (f.id ? f : Object.assign({ id: 'l' + (f.at || 0) + (f.taskId || '') }, f));
  const phoneCal = mergeCal(a.phoneCal, b.phoneCal, settings);
  return Object.assign({}, a, phoneCal ? { phoneCal } : {}, {
    tasks: onePerDay(mergeColl(a.tasks, b.tasks, del)),
    habits: mergeColl(a.habits, b.habits, del),
    deleted: del,
    days: byKey('days'), projects: byKey('projects'), mood: byKey('mood'), kUpd,
    templates: mergeColl(a.templates, b.templates, del),
    people: mergeColl(a.people, b.people, del),
    checklists: mergeColl(a.checklists, b.checklists, del),
    focusLog: mergeColl((a.focusLog || []).map(logId), (b.focusLog || []).map(logId), del).sort((x, y) => (x.at || 0) - (y.at || 0)).slice(-1500),
    settings,
    settingsUpd: Math.max(a.settingsUpd || 0, b.settingsUpd || 0)
  });
}

/** Legger det som nettopp kom fra skyen (cur → merged) inn i et angre-punkt, så Angre bare tar tilbake det du selv gjorde. */
export function rebase(snap, cur, merged) {
  const out = Object.assign({}, snap);
  for (const coll of ['tasks', 'habits', 'templates', 'checklists', 'people', 'focusLog']) {
    const c = {}, m = {}, ch = {};
    (cur[coll] || []).forEach(x => { c[x.id] = x; });
    (merged[coll] || []).forEach(x => { m[x.id] = x; if (!c[x.id] || (x.upd || 0) > (c[x.id].upd || 0)) ch[x.id] = x; });
    const list = (snap[coll] || []).filter(x => !(c[x.id] && !m[x.id])).map(x => { const n = ch[x.id]; delete ch[x.id]; return n || x; });
    out[coll] = list.concat(Object.keys(ch).map(k => ch[k]));
  }
  out.deleted = Object.assign({}, merged.deleted || {});
  if (merged.phoneCal) out.phoneCal = merged.phoneCal;
  return out;
}

// Innstillinger som er knyttet til den enkelte enheten følger ikke med i synk
const LOCAL = ['haptics', 'sfx', 'focusVolume', 'focusSound', 'lockNotice', 'autoUpdate', 'updateSkip', 'lastBuild', 'cloudUrl', 'cloudKey', 'hintsSeen', 'density'];
export function syncable(S) {
  const o = Object.assign({}, S || {});
  LOCAL.forEach(k => { delete o[k]; });
  return o;
}

/** Det som lastes opp: uten enhetslokale ting (fokus som går, tidtaker, varsler). */
export function forCloud(state) {
  const o = Object.assign({}, state);
  ['focus', 'timer', 'fromWidget'].forEach(k => { delete o[k]; });
  o.settings = syncable(state.settings);
  if (o.phoneCal) o.phoneCal = scrubCal(o.phoneCal, calMode(state.settings));
  return o;
}

/**
 * Angre én handling: `before` → `after` er det handlingen gjorde, `cur` er planen nå.
 * Bare det handlingen rørte settes tilbake. Vaner krysset av, notater og fokustid som kom etterpå, blir stående.
 */
export function undoDiff(before, after, cur) {
  const out = Object.assign({}, cur);
  for (const c of ['tasks', 'habits', 'templates', 'checklists', 'people', 'focusLog']) {
    if (before[c] === after[c]) continue;
    const B = {}, A = {}, had = {}; (before[c] || []).forEach(x => { B[x.id] = x; }); (after[c] || []).forEach(x => { A[x.id] = x; }); (cur[c] || []).forEach(x => { had[x.id] = true; });
    const back = (b, a, x) => { const n = Object.assign({}, x); new Set(Object.keys(b).concat(Object.keys(a))).forEach(k => { if (k !== 'upd' && b[k] !== a[k]) { if (b[k] === undefined) delete n[k]; else n[k] = b[k]; } }); return n; };
    out[c] = (cur[c] || []).filter(x => B[x.id] || !A[x.id]).map(x => (B[x.id] && A[x.id] && B[x.id] !== A[x.id] ? back(B[x.id], A[x.id], x) : x))
      .concat((before[c] || []).filter(x => !A[x.id] && !had[x.id]));
  }
  for (const m of ['days', 'projects', 'mood', 'settings']) {
    if (before[m] === after[m]) continue;
    const b = before[m] || {}, a = after[m] || {}, o = Object.assign({}, cur[m]);
    new Set(Object.keys(b).concat(Object.keys(a))).forEach(k => { if (b[k] !== a[k]) { if (b[k] === undefined) delete o[k]; else o[k] = b[k]; } });
    out[m] = o;
  }
  ['timer', 'focus', 'carryNote'].forEach(k => { if (before[k] !== after[k] && cur[k] === after[k]) out[k] = before[k]; });
  return out;
}
