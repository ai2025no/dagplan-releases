// Fletting av to versjoner av planen (telefon ↔ sky ↔ PC).
// Hver oppgave og vane har «upd» (sist endret). Slettede ligger i «deleted» {id: tidspunkt}.
// Den nyeste endringen vinner per oppgave/vane; innstillinger og dager flettes per nøkkel.

/** Stempler endrede oppgaver/vaner med upd og noterer slettede. Kalles på hver tilstandsendring. */
export function stamp(prev, next, now) {
  if (!prev || prev === next) return next;
  const t = now || Date.now();
  let out = next;
  for (const coll of ['tasks', 'habits']) {
    if (prev[coll] === next[coll] || !Array.isArray(next[coll])) continue;
    const old = {};
    (prev[coll] || []).forEach(x => { old[x.id] = x; });
    const seen = {};
    const arr = next[coll].map(x => { seen[x.id] = true; return old[x.id] === x ? x : Object.assign({}, x, { upd: t }); });
    const gone = (prev[coll] || []).filter(x => !seen[x.id]);
    out = Object.assign({}, out, { [coll]: arr });
    if (gone.length) {
      const del = Object.assign({}, out.deleted || {});
      gone.forEach(x => { del[x.id] = t; });
      out.deleted = del;
    }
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

/** Fletter lokal (a) og fjern (b). Begge kan mangle felt. */
export function merge(a, b) {
  if (!b || !b.tasks) return a;
  if (!a || !a.tasks) return b;
  const del = Object.assign({}, b.deleted || {}, a.deleted || {});
  Object.keys(b.deleted || {}).forEach(k => { del[k] = Math.max(del[k] || 0, b.deleted[k]); });
  // Tombstones eldre enn 60 dager trengs ikke
  const cut = Date.now() - 60 * 86400000;
  Object.keys(del).forEach(k => { if (del[k] < cut) delete del[k]; });
  const newerSettings = (b.settingsUpd || 0) > (a.settingsUpd || 0);
  const logKey = f => (f.id || '') + '|' + (f.at || '') + '|' + (f.taskId || '');
  const logs = {};
  (a.focusLog || []).concat(b.focusLog || []).forEach(f => { logs[logKey(f)] = f; });
  return Object.assign({}, a, {
    tasks: mergeColl(a.tasks, b.tasks, del),
    habits: mergeColl(a.habits, b.habits, del),
    deleted: del,
    days: Object.assign({}, b.days || {}, a.days || {}),
    projects: Object.assign({}, b.projects || {}, a.projects || {}),
    mood: Object.assign({}, b.mood || {}, a.mood || {}),
    templates: unionBy(a.templates, b.templates),
    checklists: unionBy(a.checklists, b.checklists),
    focusLog: Object.keys(logs).map(k => logs[k]).sort((x, y) => (x.at || 0) - (y.at || 0)).slice(-1500),
    settings: newerSettings ? Object.assign({}, a.settings, syncable(b.settings)) : a.settings,
    settingsUpd: Math.max(a.settingsUpd || 0, b.settingsUpd || 0)
  });
}

function unionBy(a, b) {
  const m = {};
  (b || []).forEach(x => { m[x.id] = x; });
  (a || []).forEach(x => { m[x.id] = x; });
  return Object.keys(m).map(k => m[k]);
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
  return o;
}
