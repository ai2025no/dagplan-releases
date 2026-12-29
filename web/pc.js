// Dagplan på PC: samme plan som telefonen, via skyen. Bruker den samme planleggingsmotoren som appen.
import * as Cloud from './cloud-web';
import { applyOrder, habitDone, habitOn, habitSlots, habitTarget, isMulti, planDay, visibleOrder } from '../src/logic/plan';
import { setSlot, tickHabit } from '../src/logic/habits';
import { calEvents, setCalShare } from '../src/logic/phonecal';
import { findTemplate, planTemplate, putTemplate, suggestTemplates, templateFrom, templateSource } from '../src/logic/templates';
import { byNeed, distributeInbox, emptyState, ensureRepeats, habitStreak, makeTask, migrate, projName } from '../src/logic/model';
import { parseTask, repeatLabel } from '../src/logic/parse';
import { merge, rebase, stamp } from '../src/logic/merge';
import { projHue } from '../src/theme';
import { estimateFor } from '../src/logic/learn';
import { suggestSetup } from './pc-suggest';
import { planRest } from '../src/logic/projects';
import { parseMany } from '../src/logic/capture';
import { backlog, pausePlan, scopeTasks, spreadTasks, unpausePlan } from '../src/logic/week';
import { makeDigest } from '../src/logic/digest';
import { actIc, allDayLine, esc, ic, plural, sv } from './pc-ui';
import { hitRows, inboxOf, searchHits, viewClean, viewHelp, viewSaveTpl, viewTemplate, viewTemplates, viewProject, viewProjects, viewSearch, viewSettings, viewStats, viewWeek } from './pc-views';
import { DAYN, MON, addDays, clock, fmtDur, fromKey, isoWeek, shortDate, todayKey, uid, weekStart } from '../src/logic/dates';

const $ = s => document.querySelector(s);
const app = $('#app');
let S = null;          // planen
let day = todayKey();
let seenToday = day;   // for å merke at det er blitt en ny dag mens fanen står åpen
let view = 'day';      // day | week | projects | stats
let range = 'uke';     // perioden i Innsikt
let modal = null;      // { k: 'edit' | 'project' | 'search' | 'clean' | 'help' | 'settings', … }
let side = 'inbox';    // inbox | lists | habits
let lists = null;
let openList = null;
let status = '';
let login = { step: 'email', email: '', err: '' };
let dirty = 0; // teller endringer som ikke er lastet opp
const LS_PLAN = 'dagplan:pcplan';
const keepLocal = () => { if (!Cloud.user() || !S) return; try { localStorage.setItem(LS_PLAN, JSON.stringify({ u: Cloud.user().id, dirty: !!dirty, S })); } catch (e) { /* fullt eller privat modus */ } };
const loadLocal = () => { try { const o = JSON.parse(localStorage.getItem(LS_PLAN)); if (o && o.S && Cloud.user() && o.u === Cloud.user().id) { S = o.S; dirty = o.dirty ? 1 : 0; } } catch (e) { /* */ } };
let syncing = false;
// Valg som bare gjelder denne PC-en
let L = {};
try { L = JSON.parse(localStorage.getItem('dagplan:pclocal')) || {}; } catch (e) { L = {}; }
const setLocal = p => { L = Object.assign({}, L, p); try { localStorage.setItem('dagplan:pclocal', JSON.stringify(L)); } catch (e) { /* */ } };
/** Lys, mørk eller som PC-en: snur på de mørke reglene i stilarkene i stedet for å ha to sett. */
function applyTheme() {
  const want = L.theme === 'dark' ? 'all' : L.theme === 'light' ? 'not all' : '(prefers-color-scheme: dark)';
  [...document.styleSheets].forEach(sh => { let rules; try { rules = sh.cssRules; } catch (e) { return; } [...rules].forEach(x => { if (x.media && (x.dark || /prefers-color-scheme/.test(x.media.mediaText))) { x.dark = true; x.media.mediaText = want; } }); });
}
let ossData = { list: null, items: [] };
// Fokus: { id, endAt (ms) | null, left (sek når pauset), startedAt, usedSec }
let focus = null;
try { focus = JSON.parse(localStorage.getItem('dagplan:pcfocus')) || null; } catch (e) { focus = null; }
const saveFocus = () => { try { localStorage.setItem('dagplan:pcfocus', JSON.stringify(focus)); } catch (e) { /* */ } };

function toast(t, act) {
  const el = $('#toast'); el.textContent = t; el.classList.add('on');
  if (act) { const b = document.createElement('button'); b.textContent = act === true ? 'Angre' : act.label; b.onclick = act === true ? undo : () => { el.classList.remove('on'); act.fn(); }; el.appendChild(b); }
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), act ? 6000 : 2400);
}

// ---------- Synk ----------
async function sync() {
  if (syncing || !Cloud.user()) return;
  syncing = true; status = 'Synker …'; paintStatus();
  let sent = dirty;
  try {
    const remote = await Cloud.pull();
    if (remote) { const m = merge(S && S.tasks ? S : migrate(remote), remote); if (S) undos = undos.map(u => Object.assign({}, u, { to: rebase(u.to, S, m) })); S = m; }
    else if (!S) S = Object.assign(emptyState(), { onboarded: true });
    sent = dirty;
    if (S) { S = ensureRepeats(migrate(S)); if (dirty || !remote) await Cloud.push(Object.assign({}, S, { focus: undefined, timer: undefined, digest: makeDigest(S) })); }
    dirty -= sent; keepLocal();
    ossData = await Cloud.oss().catch(() => ossData);
    status = 'Synket ' + new Date().toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });
  } catch (e) { status = 'Feil: ' + e.message; }
  syncing = false; render();
  if (dirty && !/^Feil/.test(status)) { clearTimeout(change.t); change.t = setTimeout(sync, 300); }
}
// Angre (Ctrl+Z eller knappen i beskjeden): hver endring er ett steg. Går opptil 40 steg tilbake.
let undos = [];
function undo() {
  const u = undos.pop(); if (!u) { toast('Ingenting å angre'); return; }
  const n = Object.assign({}, S);
  ['tasks', 'habits', 'templates', 'checklists', 'focusLog'].forEach(c => { n[c] = u.to[c]; });
  // Dager, prosjekter og innstillinger: bare nøklene denne endringen rørte. En dag som ikke fantes, får smart-plan av (ellers kommer den tilbake fra skyen)
  ['days', 'projects', 'settings'].forEach(m => {
    const a = u.to[m] || {}, b = u.did[m] || {}; if (a === b) return;
    const o = Object.assign({}, S[m]);
    Object.keys(Object.assign({}, a, b)).forEach(k => { if (a[k] === b[k]) return; if (a[k] !== undefined) o[k] = a[k]; else if (m === 'days') o[k] = { smart: false }; else delete o[k]; });
    n[m] = o;
  });
  change(() => n, true); toast(undos.length ? 'Angret · Ctrl+Z tar ett steg til' : 'Angret');
}
const undoable = (fn, text) => { change(fn); toast(text, true); };
function change(fn, isUndo) {
  const prev = S;
  S = stamp(prev, fn(prev));
  if (!isUndo && S !== prev) undos = undos.concat([{ to: prev, did: S }]).slice(-40);
  dirty++; keepLocal(); render();
  clearTimeout(change.t); change.t = setTimeout(sync, 1200);
}
const mapT = (s, id, p) => Object.assign({}, s, { tasks: s.tasks.map(t => (t.id === id ? Object.assign({}, t, p) : t)) });
/** Flytt til en annen dag (null = innboksen). Teller utsettelser slik telefonen gjør. */
const moved = (t, date, order) => ({ date, at: null, someday: false, order: order || Date.now(), moves: (t.moves || 0) + (t.date && (date == null || date > t.date) ? 1 : 0) });
const task = id => S.tasks.find(t => t.id === id);
const moveIds = (s, ids, date) => { const now = Date.now(); return Object.assign({}, s, { tasks: s.tasks.map(t => { const i = ids.indexOf(t.id); return i < 0 ? t : Object.assign({}, t, moved(t, date, now + i), date > todayKey() && t.at != null ? { at: t.at } : {}); }) }); }; // klokkeslettet følger med til en ny dag
/** Sletter oppgaver. En gjentatt oppgave får dagen hoppet over, ellers kommer den tilbake. */
const without = (s, ids) => { const skip = {}; s.tasks.forEach(t => { if (t.tplId && ids.includes(t.id)) (skip[t.tplId] = skip[t.tplId] || []).push(t.occ || t.date); });
  return Object.assign({}, s, { tasks: s.tasks.filter(t => !ids.includes(t.id)).map(t => (skip[t.id] ? Object.assign({}, t, { skip: (t.skip || []).concat(skip[t.id]) }) : t)) }); };
const dayWord = k => (k == null ? 'innboksen' : k === todayKey() ? 'i dag' : k === addDays(todayKey(), 1) ? 'i morgen' : DAYN[fromKey(k).getDay()] + ' ' + fromKey(k).getDate() + '.');
/** Planen for en dag. Fokus på PC-en regnes med, så oppgaven du holder på med ligger nå. */
function withFocus(s) { return focus && focus.endAt ? Object.assign({}, s, { focus: { running: true, mode: 'focus', taskId: focus.id, len: focus.total / 60, endAt: focus.endAt, remain: focus.left } }) : s; }
/** Telefonens avtaler (når det er slått på) er opptatt tid også her. */
const cal = () => ({ events: calEvents(S) });
const plan = k => planDay(withFocus(S), k, cal());

// ---------- Visning ----------
function paintStatus() { const el = $('#status'); if (el) el.textContent = status; }

function viewLogin() {
  const cfgd = Cloud.configured();
  return `<div class="login glass"><img src="../img/ill/morning.webp" width="150" alt="">
    <div class="logo">Dagplan</div>
    <p class="muted">Samme plan som på telefonen. Logg inn med e-posten du bruker i appen.</p>
    ${!cfgd ? `<label>Server (Supabase URL)</label><input id="srvUrl" placeholder="https://xxxx.supabase.co">
      <label>anon-nøkkel</label><input id="srvKey" placeholder="eyJ…"><button class="btn" data-a="server">Lagre server</button>` :
    login.step === 'email' ? `<input id="email" type="email" placeholder="din@epost.no" value="${esc(login.email)}" autofocus>
      <button class="btn" data-a="send">Send kode</button>` :
    `<p class="muted">Kode sendt til ${esc(login.email)}</p><input id="code" class="code" inputmode="numeric" placeholder="123456" autofocus>
      <button class="btn" data-a="verify">Logg inn</button><button class="link" data-a="back">Annen e-post</button>`}
    ${login.err ? `<p class="err">${esc(login.err)}</p>` : ''}
  </div>`;
}

function rowTask(t, P) {
  const h = t.project ? projHue(S, t.project) : null;
  const now = P.isToday && !t.done && t.s <= P.now && t.e > P.now, subs = t.subs || [], rm = t.remind != null ? t : t.tplId ? task(t.tplId) || {} : {};
  return `<div class="row ${t.done ? 'done' : ''} ${now ? 'now' : ''}" draggable="true" data-id="${t.id}">
    <div class="time">${clock(t.s)}<span>${clock(t.e)}</span></div>
    <button class="check" data-a="toggle" data-id="${t.id}" aria-label="Fullfør">${t.done ? ic('done', 32, t.id === justDone ? 'pop' : '') : ''}</button>
    ${!t.done && actIc(t.title) ? ic(actIc(t.title), 34) : ''}
    <div class="body" data-a="edit" data-id="${t.id}" role="button" tabindex="0">
      <div class="title">${t.imp ? '<b class="imp">!</b> ' : ''}${esc(t.title)}</div>
      <div class="meta">${!t.done && t.len && t.len < t.min ? fmtDur(t.len) + " igjen av " + fmtDur(t.min) : fmtDur(t.min)}${h ? ` · <span class="proj" style="--p:${h.c}">${esc(t.project)}</span>` : ''}${t.at != null ? ' · fast tid' : ''}${t.due ? ' · frist ' + shortDate(t.due) : ''}${subs.length ? ` · <span class="subn">${sv('check', 12)}${subs.filter(x => x.done).length}/${subs.length}</span>` : ''}${rm.remind != null ? ' ' + sv('bell', 13) : ''}${t.notes ? ' ' + sv('note', 13) : ''}</div>
    </div>
    ${!t.done ? `<button class="play ${focus && focus.id === t.id ? 'on' : ''}" data-a="focus" data-id="${t.id}" title="Start fokus">${sv(focus && focus.id === t.id && focus.endAt ? 'pause' : 'play', 14)}</button>` : ''}
    <div class="acts">
      <button data-a="tomorrow" data-id="${t.id}" title="Flytt til dagen etter (M)" aria-label="Flytt til dagen etter">${sv('next')}</button>
      <button data-a="inbox" data-id="${t.id}" title="Til innboksen (I)" aria-label="Til innboksen">${sv('inbox')}</button>
      <button data-a="del" data-id="${t.id}" title="Slett (Delete)" aria-label="Slett">${sv('x')}</button>
    </div>
  </div>`;
}
function rowFixed(f) {
  const label = { event: 'Kalender', lunch: 'Lunsj', block: 'Tidsblokk', habit: 'Vane', carry: 'Fortsetter', break: 'Pause' }[f.type] || '';
  return `<div class="row fixed t-${f.type} ${f.type === 'habit' && f.done ? 'done' : ''}"><div class="time">${clock(f.s)}<span>${clock(f.e)}</span></div>${ic({ event: 'calendar', lunch: 'lunch', block: 'lock', habit: 'calcheck', break: 'coffee' }[f.type] || 'clock', 28)}
    <div class="body"><div class="title">${esc(f.title || label)}</div>${f.title && f.title !== label ? `<div class="meta">${label}${f.of ? ' · ' + f.n + ' av ' + f.of : ''}</div>` : ''}</div>${f.slot ? `<button class="check" data-a="slot" data-id="${f.id}" data-k="${f.slot}" aria-label="${esc(f.title)} ${clock(f.s)}" aria-pressed="${!!f.done}">${f.done ? ic('done', 30) : ''}</button>` : ''}</div>`;
}

function viewDay() {
  const P = plan(day);
  const rows = P.placed.map(t => ({ s: t.s, h: rowTask(t, P) }))
    .concat(P.fixed.filter(f => f.type !== 'break' && f.type !== 'carry').map(f => ({ s: f.s, h: rowFixed(f) })))
    .sort((a, b) => a.s - b.s);
  const d = fromKey(day);
  const pct = P.avail > 0 ? Math.min(100, Math.round((P.total / P.avail) * 100)) : 0;
  const week = []; const ws = addDays(day, -((d.getDay() + 6) % 7));
  for (let i = 0; i < 7; i++) {
    const k = addDays(ws, i), q = plan(k);
    const p = q.avail > 0 ? Math.min(100, Math.round((q.total / q.avail) * 100)) : 0;
    week.push(`<button class="wd ${k === day ? 'on' : ''} ${k === todayKey() ? 'today' : ''}" data-a="day" data-k="${k}" data-drop="${k}">
      <span>${DAYN[fromKey(k).getDay()].slice(0, 3)}</span><b>${fromKey(k).getDate()}</b><i><em style="width:${p}%;${q.free < 0 ? 'background:var(--imp)' : ''}"></em></i><small>${q.placed.length ? q.doneN + '/' + q.placed.length : '–'}</small></button>`);
  }
  return `<section class="main">
    <header>
      <div><div class="label">Uke ${isoWeek(d)} · ${DAYN[d.getDay()]}</div><h1>${day === todayKey() ? 'I dag' : day === addDays(todayKey(), 1) ? 'I morgen' : d.getDate() + '. ' + MON[d.getMonth()]}</h1></div>
      <div class="nav"><button class="lbl2 ${P.D.smart ? 'on' : ''}" data-a="smart" aria-pressed="${!!P.D.smart}" title="Viktig og frister først, så tunge oppgaver, så småting (P)">${ic('wand', 26)}<span>${P.D.smart ? 'Smart-plan på' : 'Planlegg dagen'}</span></button><button class="lbl2" data-a="cleanup" title="Flytt, tøm eller slett (R)">${ic('sparkle', 26)}<span>Rydd</span></button><button data-a="prev" title="Forrige dag (←)">${sv('left', 18)}</button><button data-a="today">I dag</button><button data-a="next" title="Neste dag (→)">${sv('right', 18)}</button></div>
    </header>
    <div class="week">${week.join('')}</div>
    ${P.off ? `<div class="glass late">${ic('coffee', 38)}<div class="body"><div class="title">Fri ${day === todayKey() ? 'i dag' : 'denne dagen'}</div><div class="meta">Planen venter til du er tilbake.</div></div><button class="btn" data-a="unoff">Start likevel</button></div>` : viewLate()}
    <div class="glass add"><input id="add" placeholder="Ny oppgave … f.eks. «Ring banken 15m #økonomi kl 14»  (trykk N)"><button class="btn" data-a="add">Legg til</button></div>
    <div class="glass sum">
      <svg width="58" height="58" viewBox="0 0 58 58" class="ring"><circle cx="29" cy="29" r="24" class="trk"/>${P.doneN ? `<circle cx="29" cy="29" r="24" class="prg" stroke-dasharray="${150.8 * P.doneN / P.placed.length} 200"/>` : ''}</svg>
      <div><b>${P.doneN} av ${P.placed.length}</b><span>gjort</span></div>
      <div><b>${fmtDur(P.total)}</b><span>planlagt</span></div>
      <div><b class="${P.free < 0 ? 'neg' : ''}">${P.free < 0 ? '−' + fmtDur(-P.free) : fmtDur(P.free)}</b><span>${P.free < 0 ? 'for mye' : 'ledig'}</span></div>
      <div class="bar"><i style="width:${pct}%;${P.free < 0 ? 'background:var(--imp)' : ''}"></i></div>
    </div>
    ${viewOss()}${allDayLine(P)}
    <div class="list" data-drop="${day}">${rows.length ? rows.map(r => r.h).join('') : '<div class="empty"><img src="../img/ill/empty-day.webp" width="170" alt=""><b>Ingenting planlagt</b><span>Dra noe inn fra innboksen, eller trykk N og skriv.</span></div>'}</div>
  </section>`;
}

/** Det som henger igjen fra dagene før. Vises bare når du ser på i dag. */
function viewLate() {
  if (day !== todayKey()) return '';
  const l = backlog(S); if (!l.length) return '';
  return `<div class="glass late">${ic('carry', 38)}<div class="body"><div class="title">${plural(l.length, 'oppgave', 'oppgaver')} henger igjen fra før</div><div class="meta">${esc(l.slice(0, 3).map(t => t.title).join(', '))}${l.length > 3 ? ' …' : ''}</div></div>
    <button class="btn" data-a="late" data-m="today">Ta med i dag</button><button class="btn soft" data-a="late" data-m="inbox">Til innboksen</button><button class="btn soft del" data-a="late" data-m="del">Slett</button></div>`;
}

function viewOss() {
  const me = Cloud.user() && Cloud.user().id;
  const it = ossData.items.filter(i => i.date === day && i.created_by !== me).sort((a, b) => (a.at == null ? 9999 : a.at) - (b.at == null ? 9999 : b.at));
  if (!it.length) return '';
  return `<div class="glass oss"><div class="osshead">${ic('heart', 24)}Oss ${day === todayKey() ? 'i dag' : ''}<span>${it.filter(i => i.done).length}/${it.length}</span></div>
    ${it.map(i => `<div class="irow ${i.done ? 'done' : ''}"><button class="check pink" data-a="ossitem" data-id="${i.id}" data-done="${i.done ? 1 : 0}">${i.done ? ic('done', 30) : ''}</button>
      <div class="body"><div class="title">${esc(i.title)}</div><div class="meta">${[i.at != null ? clock(i.at) : '', i.min ? fmtDur(i.min) : '', esc(i.by_name || '')].filter(Boolean).join(' · ')}</div></div></div>`).join('')}</div>`;
}

// ---------- Fokus ----------
const leftSec = () => (!focus ? 0 : focus.endAt ? Math.round((focus.endAt - Date.now()) / 1000) : focus.left);
const mmss = s => { const a = Math.abs(s); return (s < 0 ? '+' : '') + Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0'); };
let focusShown = null;
function viewFocus() {
  if (!focus) return '';
  const t = S.tasks.find(x => x.id === focus.id);
  if (!t) return '';
  const left = leftSec(), total = focus.total || 1;
  const pct = Math.max(0, Math.min(1, 1 - left / total));
  const R = 26, L = 2 * Math.PI * R;
  return `<div class="focus glass ${focusShown === focus.id ? '' : 'in'} ${focus.endAt ? '' : 'paused'} ${left < 0 ? 'over' : ''}">
    <svg class="ring" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="${R}" class="trk"/><circle cx="32" cy="32" r="${R}" class="prg" stroke-dasharray="${L}" stroke-dashoffset="${L * (1 - pct)}"/></svg>
    <div class="fbody"><div class="label">${focus.endAt ? 'Fokus' : 'På pause'}</div><div class="ftitle">${esc(t.title)}</div></div>
    <div id="fclock" class="fclock">${mmss(left)}</div>
    <button class="btn soft" data-a="fpause">${focus.endAt ? 'Pause' : 'Fortsett'}</button>
    <button class="btn soft" data-a="fplus">+5</button>
    <button class="btn" data-a="fdone">Ferdig</button>
    <button class="link" data-a="fstop" title="Avslutt uten å fullføre">Stopp</button>
  </div>`;
}
function startFocus(id) {
  if (focus && focus.id === id) return;
  if (focus) stopFocus(false);
  const t = task(id);
  const sec = Math.max(60, Math.round(((t.min || 25) - (t.actual || 0)) * 60));
  focus = { id, total: sec, endAt: Date.now() + sec * 1000, left: sec, startedAt: Date.now(), used: 0, rang: false };
  saveFocus(); askNotify(); render();
}
function usedMin() { const run = focus.endAt ? focus.total - leftSec() : focus.total - focus.left; return Math.max(0, Math.round(run / 60)); }
function stopFocus(done) {
  if (!focus) return;
  const min = usedMin(), id = focus.id;
  focus = null; saveFocus();
  change(s => Object.assign({}, s, {
    focusLog: min ? (s.focusLog || []).concat([{ id: Date.now().toString(36), date: todayKey(), min, taskId: id, at: Date.now(), kind: 'pc' }]).slice(-1500) : s.focusLog,
    tasks: s.tasks.map(t => (t.id !== id ? t : Object.assign({}, t, { actual: Math.round(((t.actual || 0) + min) * 10) / 10 }, done ? { done: true, doneAt: Date.now() } : {})))
  }));
  toast(done ? 'Ferdig' + (min ? ' · ' + fmtDur(min) + ' logget' : '') : min ? fmtDur(min) + ' logget' : 'Fokus stoppet', done || !!min);
}
function askNotify() { try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* */ } }
function ding() {
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35].forEach((d, i) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = i ? 660 : 880; o.connect(g); g.connect(A.destination);
      g.gain.setValueAtTime(0.001, A.currentTime + d); g.gain.exponentialRampToValueAtTime(0.25, A.currentTime + d + 0.02); g.gain.exponentialRampToValueAtTime(0.001, A.currentTime + d + 1.2); o.start(A.currentTime + d); o.stop(A.currentTime + d + 1.3); });
  } catch (e) { /* */ }
}
setInterval(() => {
  if (!focus || !S) { if (document.title !== 'Dagplan') document.title = 'Dagplan'; return; }
  const left = leftSec(); const el = document.querySelector('#fclock'), ring = document.querySelector('.focus .prg');
  if (el) el.textContent = mmss(left);
  if (ring) ring.style.strokeDashoffset = +ring.getAttribute('stroke-dasharray') * Math.min(1, Math.max(0, left / focus.total));
  const t = S.tasks.find(x => x.id === focus.id);
  document.title = mmss(left) + ' · ' + (t ? t.title : 'Fokus');
  if (left <= 0 && focus.endAt && !focus.rang) {
    focus.rang = true; saveFocus(); ding(); render();
    try { if (window.Notification && Notification.permission === 'granted') new Notification('Tiden er ute', { body: t ? t.title : '' }); } catch (e) { /* */ }
  }
}, 1000);

function viewSide() {
  const inbox = inboxOf(S).sort(byNeed);
  let body = '';
  if (side === 'inbox') {
    body = inbox.length ? inbox.map(t => `<div class="irow" draggable="true" data-id="${t.id}">
        <div class="body" data-a="edit" data-id="${t.id}"><div class="title">${esc(t.title)}</div><div class="meta">${fmtDur(t.min)}${t.project ? ' · #' + esc(t.project) : ''}</div></div>
        <button class="mini" data-a="plan" data-id="${t.id}" title="Planlegg denne dagen" aria-label="Planlegg denne dagen">${sv('plus', 15)}</button></div>`).join('')
      : '<div class="empty"><img src="../img/ill/inbox-empty.webp" width="130" alt=""><b>Innboksen er tom</b></div>';
  } else if (side === 'habits') {
    const hs = (S.habits || []).filter(h => habitOn(h, day));
    body = hs.length ? hs.map(h => { const n = (h.log || {})[day] || 0, g = habitTarget(h, day), dn = habitDone(h, day), st = habitStreak(h);
      return `<div class="irow ${dn ? 'done' : ''}"><button class="check" data-a="habit" data-id="${h.id}" aria-label="${esc(h.name)}">${dn ? ic('done', 30) : ''}</button>
        <div class="body"><div class="title">${esc(h.name)}</div><div class="meta">${[g > 1 ? n + ' av ' + g + (h.unit ? ' ' + esc(h.unit) : '') : '', st > 1 ? st + ' dager på rad' : ''].filter(Boolean).join(' · ') || 'I dag'}</div>${isMulti(h) ? `<div class="slots">${habitSlots(h, day).map(x => `<button data-a="slot" data-id="${h.id}" data-k="${x.id}" class="${x.done ? 'on' : ''}" aria-pressed="${x.done}" aria-label="${esc(h.name)} ${clock(x.at)}">${x.done ? sv('check', 13) : ''}${clock(x.at)}</button>`).join('')}</div>` : ''}</div></div>`; }).join('')
      : '<div class="empty"><b>Ingen vaner denne dagen</b></div>';
  } else {
    if (lists === null) body = '<div class="empty">Henter lister …</div>';
    else if (!lists.length) body = '<div class="empty">Ingen delte lister ennå. Lag en i appen: Uke → Lister.</div>';
    else {
      const L = lists.find(l => l.id === openList) || lists[0];
      body = `<div class="tabs small">${lists.map(l => `<button class="${l.id === L.id ? 'on' : ''}" data-a="list" data-id="${l.id}">${esc(l.emoji || '')} ${esc(l.name)}</button>`).join('')}</div>
        <input id="addItem" placeholder="Legg til i ${esc(L.name)} …" data-list="${L.id}">
        ${L.items.map(i => `<div class="irow ${i.done ? 'done' : ''}"><button class="check" data-a="item" data-id="${i.id}" data-done="${i.done ? 1 : 0}">${i.done ? ic('done', 30) : ''}</button>
          <div class="body"><div class="title">${esc(i.title)}</div>${i.assignee ? `<div class="meta">${esc(i.assignee)} tar den</div>` : ''}</div></div>`).join('')}`;
    }
  }
  return `<aside class="side glass">
    <div class="tabs"><button class="${side === 'inbox' ? 'on' : ''}" data-a="side" data-k="inbox">Innboks${inbox.length ? ' · ' + inbox.length : ''}</button><button class="${side === 'lists' ? 'on' : ''}" data-a="side" data-k="lists">Lister</button><button class="${side === 'habits' ? 'on' : ''}" data-a="side" data-k="habits">Vaner</button></div>
    <div class="sidebody" data-drop="inbox" data-scroll="side">${body}</div>
  </aside>`;
}

const tplOf = t => (t.tplId ? S.tasks.find(x => x.id === t.tplId) : null);
function repOpts(t) {
  const r = (tplOf(t) || {}).repeat || null, d = fromKey(t.date || day);
  const o = [['', 'Aldri'], ['daily', 'Hver dag'], ['weekdays', 'Hverdager'], ['weekly', 'Hver ' + DAYN[d.getDay()]], ['every2', 'Annenhver ' + DAYN[d.getDay()]], ['monthly', 'Hver måned den ' + d.getDate() + '.']];
  const cur = !r ? '' : r.kind === 'weekly' && r.every === 2 ? 'every2' : r.kind;
  const own = r && (r.dows || (r.kind === 'weekly' && r.dow !== d.getDay()) || (r.kind === 'monthly' && r.day !== d.getDate()));
  if (own) o.unshift(['keep', repeatLabel(r)]);
  return o.map(([v, l]) => [v, l, own ? v === 'keep' : v === cur]);
}
function setRepeat(s, id, v) {
  const t = s.tasks.find(x => x.id === id), tpl = t.tplId ? s.tasks.find(x => x.id === t.tplId) : null, k = t.date || todayKey(), d = fromKey(k);
  const r = !v ? null : v === 'every2' ? { kind: 'weekly', dow: d.getDay(), every: 2, from: weekStart(k) } : v === 'weekly' ? { kind: 'weekly', dow: d.getDay() } : v === 'monthly' ? { kind: 'monthly', day: d.getDate() } : { kind: v };
  const later = x => x.tplId && x.tplId === t.tplId && !x.done && x.date > k;
  if (tpl) return ensureRepeats(Object.assign({}, s, { tasks: s.tasks.filter(x => !later(x) && (r || x.id !== tpl.id)).map(x => (x.id === tpl.id ? Object.assign({}, x, { repeat: r }) : !r && x.id === id ? Object.assign({}, x, { tplId: null }) : x)) }));
  if (!r) return s;
  const n = Object.assign({}, t, { id: uid(), repeat: r, start: k, date: null, done: false, tplId: null, skip: [k] });
  return ensureRepeats(Object.assign({}, s, { tasks: s.tasks.map(x => (x.id === id ? Object.assign({}, x, { tplId: n.id, occ: k, date: k }) : x)).concat([n]) }));
}
const openEdit = (id, typed) => {
  const t = task(id); if (!t) return;
  const back = modal && modal.k === 'project' ? modal : null;
  modal = { k: 'edit', id, back, was: editVals(t), subs: (typed ? typed.subs : t.subs || []).map(x => Object.assign({}, x)) };
  render(); if (typed) fillEdit(typed);
  setTimeout(() => $('#eTitle') && $('#eTitle').focus({ preventScroll: true }), 0);
};
/** Det dialogen viser for en oppgave. Lagre sender bare det du har endret, så en endring på telefonen i mellomtiden ikke overskrives. */
const editVals = t => ({ title: t.title, min: t.min, date: t.date || null, at: t.at != null ? t.at : null, project: t.project || '', due: t.due || null, rep: (repOpts(t).find(x => x[2]) || [''])[0], imp: !!t.imp, oss: !!t.oss, notes: t.notes || '',
  remind: t.remind != null ? t.remind : null, alarm: !!t.alarm, wait: t.waiting ? t.waiting.who || '' : null, subs: JSON.stringify((t.subs || []).map(x => [x.id, x.t, !!x.done])) });
function readSubs() { document.querySelectorAll('.dlg [data-sub]').forEach(i => { const x = modal.subs.find(y => y.id === i.dataset.sub); if (x) x.t = i.value; }); return modal.subs; }
function readEdit() {
  const at = $('#eAt').value, r = $('#eRemind').value, nu = $('#eSubAdd').value.trim();
  const subs = readSubs().concat(nu ? [{ id: uid(), t: nu, done: false }] : []).map(x => Object.assign({}, x, { t: x.t.trim() })).filter(x => x.t);
  return { title: $('#eTitle').value.trim() || modal.was.title || 'Oppgave', min: Math.min(600, Math.max(5, parseInt($('#eMin').value, 10) || 15)), date: $('#eDate').value || null, at: at ? +at.slice(0, 2) * 60 + +at.slice(3, 5) : null,
    project: projName(S, $('#eProj').value.trim().replace(/^#/, '')), due: $('#eDue').value || null, rep: $('#eRep').value, imp: $('#eImp').checked, oss: $('#eOss') ? $('#eOss').checked : modal.was.oss, notes: $('#eNotes').value,
    remind: r === '' ? null : +r, alarm: r !== '' && $('#eAlarm').checked, wait: $('#eWaitOn').checked ? $('#eWait').value.trim() : null, subs };
}
function fillEdit(v) { const set = (q, x) => { const i = $(q); if (i) i.value = x == null ? '' : x; }; set('#eTitle', v.title); set('#eMin', v.min); set('#eDate', v.date); set('#eAt', v.at == null ? '' : clock(v.at)); set('#eProj', v.project); set('#eDue', v.due); set('#eRep', v.rep); set('#eNotes', v.notes); set('#eRemind', v.remind); set('#eWait', v.wait); $('#eImp').checked = v.imp; $('#eAlarm').checked = v.alarm; $('#eWaitOn').checked = v.wait != null; if ($('#eOss')) $('#eOss').checked = v.oss; }
const editDiff = v => { const w = modal.was, o = {}; Object.keys(w).forEach(k => { const x = k === 'subs' ? JSON.stringify(v.subs.map(y => [y.id, y.t, !!y.done])) : v[k]; if (x !== w[k]) o[k] = v[k]; }); return o; };
function saveEdit() {
  const id = modal.id, v = readEdit(), d = editDiff(v), t = task(id) || {}; modal = modal.back || null;
  if (!Object.keys(d).length) { render(); return; }
  if (!task(id)) { // slettet på en annen enhet mens du skrev: behold det du skrev
    const n = makeTask({ title: v.title, min: v.min, project: v.project, imp: v.imp, at: v.at }, { date: v.date, due: v.due, notes: v.notes, subs: v.subs });
    undoable(s => Object.assign({}, s, { tasks: s.tasks.concat([n]) }), 'Den var slettet på en annen enhet. Lagret som ny.'); return;
  }
  const p = Object.assign({}, d); delete p.rep; delete p.wait;
  if ('wait' in d) p.waiting = d.wait == null ? null : { who: d.wait, since: (t.waiting && t.waiting.since) || Date.now() };
  if ('date' in d) { if (d.date) p.someday = false; if (!('at' in d) && !d.date) p.at = null; }
  undoable(s => { const n = mapT(s, id, p); return 'rep' in d ? setRepeat(n, id, v.rep) : n; }, 'Lagret');
}
function closeModal(how) {
  if (!modal) return;
  // Escape med noe ulagret: lukk, men la det kunne hentes tilbake. Klikk utenfor lagrer.
  if (modal.k === 'edit' && how) { const v = readEdit(), id = modal.id; if (Object.keys(editDiff(v)).length) { if (how === 'outside') { saveEdit(); return; } toast('Ikke lagret', { label: 'Hent tilbake', fn: () => openEdit(id, v) }); } }
  modal = (modal.k === 'edit' && modal.back) || null; render();
}
const REMIND = [['', 'Av'], [0, 'Når den starter'], [5, '5 min før'], [15, '15 min før'], [30, '30 min før'], [60, '1 time før']];
function viewEdit(t) {
  const subs = modal.subs, dn = subs.filter(x => x.done).length;
  return `<div class="glass dlg big edit" data-id="${t.id}" role="dialog" aria-modal="true" aria-label="Rediger oppgave">
    <input id="eTitle" class="big" value="${esc(t.title)}" aria-label="Tittel">
    <div class="scroll" data-scroll="edit"><div class="ed"><div class="ecol"><div class="grid">
      <label>Varighet (min)<input id="eMin" type="number" min="5" step="5" value="${t.min}"></label>
      <label>Dato<input id="eDate" type="date" value="${t.date || ''}"></label>
      <label>Fast tid<input id="eAt" type="time" value="${t.at != null ? clock(t.at) : ''}"></label>
      <label>Prosjekt<input id="eProj" list="projs" value="${esc(t.project || '')}"></label>
      <label>Frist<input id="eDue" type="date" value="${t.due || ''}"></label>
      <label>Gjenta<select id="eRep">${repOpts(t).map(([v, l, on]) => `<option value="${v}" ${on ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    <div class="box"><div class="bh">${ic('bell', 26)}Påminnelse</div><select id="eRemind" aria-label="Påminnelse">${REMIND.map(([v, l]) => `<option value="${v}" ${(t.remind == null ? '' : t.remind) === v ? 'selected' : ''}>${l}</option>`).join('')}</select><label class="chk"><input id="eAlarm" type="checkbox" ${t.alarm ? 'checked' : ''}> Ring som alarm</label><small class="muted">Ringer på telefonen når Dagplan er åpnet der etter at du lagret.</small></div>
    <div class="row2"><label class="chk"><input id="eImp" type="checkbox" ${t.imp ? 'checked' : ''}> Viktig</label>${ossData.list ? `<label class="chk"><input id="eOss" type="checkbox" ${t.oss ? 'checked' : ''}> Del i Oss</label>` : ''}</div></div>
    <div class="ecol"><div class="box"><div class="bh">${ic('list', 26)}Deloppgaver${subs.length ? `<span>${dn} av ${subs.length}</span>` : ''}</div>
      ${subs.map(x => `<div class="sub ${x.done ? 'done' : ''}"><button class="check" data-a="subtog" data-id="${x.id}" aria-label="Fullfør deloppgave" aria-pressed="${!!x.done}">${x.done ? ic('done', 24) : ''}</button><input id="sub-${x.id}" data-sub="${x.id}" value="${esc(x.t)}" aria-label="Deloppgave"><button class="mini" data-a="subdel" data-id="${x.id}" title="Fjern" aria-label="Fjern deloppgave">${sv('x', 13)}</button></div>`).join('')}
      <input id="eSubAdd" placeholder="Ny deloppgave, trykk Enter" aria-label="Ny deloppgave"></div>
    <label>Notater<textarea id="eNotes" rows="4">${esc(t.notes || '')}</textarea></label>
    <div class="box"><div class="bh">${ic('clock', 26)}Venter på svar</div><label class="chk"><input id="eWaitOn" type="checkbox" ${t.waiting ? 'checked' : ''}> Ja, jeg venter på noen</label><input id="eWait" placeholder="Hvem?" value="${esc(t.waiting ? t.waiting.who || '' : '')}" aria-label="Hvem venter du på"></div></div></div></div>
    <div class="row2"><button class="btn" data-a="save" data-id="${t.id}">Lagre</button><button class="btn soft" data-a="close">Avbryt</button><button class="btn soft del" data-a="del" data-id="${t.id}">Slett</button></div>
    <datalist id="projs">${[...new Set(S.tasks.map(x => x.project).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>
  </div>`;
}
function viewModal() {
  if (!modal) return '';
  const m = modal, t = m.k === 'edit' ? task(m.id) : null;
  if (m.k === 'edit' && !t) { modal = null; return ''; } // slettet på telefonen imens
  return `<div class="modal ${m.k === 'search' ? 'top0' : ''}" data-a="close">${m.k === 'edit' ? viewEdit(t) : m.k === 'project' ? viewProject(S, m.name) : m.k === 'search' ? viewSearch() : m.k === 'clean' ? viewClean(S, day) : m.k === 'help' ? viewHelp() : m.k === 'templates' ? viewTemplates(S) : m.k === 'template' ? viewTemplate(S, m, planTemplate(S, findTemplate(S, m.id) || { tasks: [] }, { start: m.start, project: m.project, spread: m.spread, skip: m.skip, opts: cal() })) : m.k === 'savetpl' ? viewSaveTpl(S, m, templateSource(S, m.name)) : viewSettings(S, L, (Cloud.user() || {}).email)}</div>`;
}
const openModal = m => { modal = m; render(); const i = $(m.k === 'search' ? '#q' : '.dlg input:not([type=date]), .dlg button:not(.x)'); if (i) i.focus({ preventScroll: true }); if (m.k === 'search') paintHits(); };

// Siden er delt i felt, og bare felt som faktisk er endret tegnes på nytt. Da beholder du rulling, markør og drag når det synkes i bakgrunnen.
const SLOTS = ['sTop', 'sMain', 'sFocus', 'sModal'];
let painted = {}, lastView = '', justDone = null, dragging = false, pending = false;
const VIEWS = [['day', 'Dag'], ['week', 'Uke'], ['projects', 'Prosjekter'], ['stats', 'Innsikt']];
const viewTop = () => `<div class="top"><div class="logo">${ic('calcheck', 38)}Dagplan</div>
    <nav class="tabs seg vs" aria-label="Visning">${VIEWS.map(([k, l]) => `<button data-a="view" data-v="${k}" class="${view === k ? 'on' : ''}" ${view === k ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav>
    <div id="status" class="muted" role="status">${esc(status)}</div>
    <button class="find" data-a="search" aria-label="Søk">${sv('search', 16)}<span>Søk</span><kbd>Ctrl K</kbd></button>
    <button class="icb" data-a="help" title="Hurtigtaster (?)" aria-label="Hurtigtaster">?</button><button class="icb" data-a="settings" title="Innstillinger" aria-label="Innstillinger">${ic('settings', 28)}</button></div>`;
const viewMain = () => (view === 'week' ? viewWeek(S, day, plan, inboxOf(S).sort(byNeed)) : view === 'projects' ? viewProjects(S) : view === 'stats' ? viewStats(S, range) : `<div class="cols">${viewDay()}${viewSide()}</div>`);
const rectsOf = () => { const o = {}; document.querySelectorAll('#sMain .row[data-id], #sMain .wk[data-id]').forEach(e => { o[e.dataset.id] = e.getBoundingClientRect(); }); return o; };
/** Rader som bytter plass glir dit i stedet for å hoppe. */
function glide(from) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('#sMain .row[data-id], #sMain .wk[data-id]').forEach(e => { const a = from[e.dataset.id]; if (!a) return; const b = e.getBoundingClientRect(), x = a.left - b.left, y = a.top - b.top; if (Math.abs(x) + Math.abs(y) > 3 && b.top < innerHeight && e.animate) e.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.25,1)' }); });
}
function render() {
  if (!Cloud.user() || !S) {
    painted = {}; modal = null;
    app.innerHTML = Cloud.user() ? '<div class="login glass"><div class="logo">Dagplan</div><p class="muted">Henter planen din …</p></div>' : viewLogin();
    return;
  }
  if (dragging) { pending = true; return; } // ikke riv bort det du drar i
  // Fanen har stått åpen over midnatt: «I dag» skal bli den nye dagen
  const t0 = todayKey(); if (t0 !== seenToday) { if (day === seenToday) day = t0; seenToday = t0; }
  if (!$('#sMain')) { app.innerHTML = SLOTS.map(i => `<div class="slot" id="${i}"></div>`).join('') + '<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="au" x1="1" y1=".5" x2="0" y2=".5"><stop offset="0" stop-color="#F4B496"/><stop offset=".5" stop-color="#B49BEA"/><stop offset="1" stop-color="#6F86EC"/></linearGradient></defs></svg>'; painted = {}; }
  app.className = 'v-' + view;
  const tick = h => h.replace(/stroke-dashoffset="[^"]*"/, '').replace(/class="fclock">[^<]*/, '').replace('focus glass in', 'focus glass ');
  const html = { sTop: viewTop(), sMain: viewMain(), sFocus: viewFocus(), sModal: viewModal() };
  const key = view + day + range, same = key === lastView; lastView = key; focusShown = focus ? focus.id : null;
  SLOTS.forEach(id => {
    const k = id === 'sFocus' ? tick(html[id]) : id === 'sTop' ? html[id].replace(esc(status), '') : html[id];
    if (painted[id] === k) return;
    const el = document.getElementById(id), act = document.activeElement, mine = el.contains(act), sel = mine && act.selectionStart != null ? [act.selectionStart, act.selectionEnd] : null;
    const find = mine ? (act.id ? '#' + CSS.escape(act.id) : act.dataset.a ? `[data-a="${act.dataset.a}"]` + ['id', 'k', 'v', 'm', 'r'].filter(x => act.dataset[x]).map(x => `[data-${x}="${CSS.escape(act.dataset[x])}"]`).join('') : null) : null;
    const from = id === 'sMain' && same && painted[id] ? rectsOf() : null;
    // Det du holder på å skrive skal ikke forsvinne når feltet tegnes på nytt
    const sameDlg = id !== 'sModal' || (painted.dlg === (modal && modal.k + (modal.id || modal.name || ''))), typed = {}, scroll = {};
    if (sameDlg) { el.querySelectorAll('input[id],textarea[id],select[id]').forEach(i => { if (!i.dataset.c) typed[i.id] = i.type === 'checkbox' ? !!i.checked : i.value; }); el.querySelectorAll('[data-scroll]').forEach(x => { scroll[x.dataset.scroll] = x.scrollTop; }); }
    el.innerHTML = html[id]; painted[id] = k;
    if (id === 'sModal') { painted.dlg = modal && modal.k + (modal.id || modal.name || ''); if (sameDlg) el.querySelectorAll('.modal,.dlg').forEach(x => { x.style.animation = 'none'; }); }
    Object.keys(typed).forEach(q => { const i = document.getElementById(q); if (i) { if (i.type === 'checkbox') i.checked = typed[q]; else i.value = typed[q]; } });
    el.querySelectorAll('[data-scroll]').forEach(x => { if (scroll[x.dataset.scroll]) x.scrollTop = scroll[x.dataset.scroll]; });
    if (find) { const i = el.querySelector(find); if (i) { i.focus({ preventScroll: true }); if (sel && i.setSelectionRange && /text|textarea/.test(i.type)) { try { i.setSelectionRange(sel[0], sel[1]); } catch (e) { /* */ } } } }
    if (from) glide(from);
    if (id === 'sModal' && modal && modal.k === 'search') paintHits();
  });
  justDone = null; paintStatus();
  document.body.style.paddingRight = modal ? innerWidth - document.documentElement.clientWidth + (parseInt(document.body.style.paddingRight, 10) || 0) + 'px' : ''; document.body.classList.toggle('lock', !!modal);
  if (mark) paintMark();
}

// ---------- Søk ----------
let hits = [];
const COMMANDS = () => [
  { icon: 'wand', label: 'Planlegg dagen', words: 'smart plan', sub: 'viktig og tungt først', key: 'P', run: () => { view = 'day'; smart(day); } },
  { icon: 'calendar', label: 'Vis uka', words: 'ukevisning', key: '2', run: () => { view = 'week'; } },
  { icon: 'folder', label: 'Vis prosjekter', key: '3', run: () => { view = 'projects'; } },
  { icon: 'chart', label: 'Vis innsikt', words: 'statistikk tall', key: '4', run: () => { view = 'stats'; } },
  { icon: 'sparkle', label: 'Rydd dagen', words: 'tøm slett flytt innboks start på nytt', key: 'R', run: () => { view = 'day'; modal = { k: 'clean' }; } },
  { icon: 'list', label: 'Maler', words: 'mal sett inn ny kunde ny nettside', sub: 'faste steg fra en startdato', run: () => { modal = { k: 'templates' }; } },
  { icon: 'calcheck', label: 'Gå til i dag', key: 'T', run: () => { view = 'day'; day = todayKey(); } },
  { icon: 'list', label: 'Hurtigtaster', words: 'hjelp tastatur', key: '?', run: () => { modal = { k: 'help' }; } },
  { icon: 'settings', label: 'Innstillinger', words: 'mørk lys arbeidstid lunsj tema logg ut', run: () => { modal = { k: 'settings' }; } }];
function paintHits() { const q = $('#q'); if (!q) return; hits = searchHits(S, q.value, COMMANDS(), suggestTemplates(S, q.value, 2)); modal.sel = Math.max(0, Math.min(hits.length - 1, modal.sel || 0)); $('#hits').innerHTML = hitRows(hits, modal.sel); q.setAttribute('aria-activedescendant', 'hit' + modal.sel); const on = $('.hit.on'); if (on) on.scrollIntoView({ block: 'nearest' }); }
function runHit(i) {
  const h = hits[i], q = $('#q').value; if (!h) return;
  modal = null;
  if (h.kind === 'task') { const t = task(h.id); if (t && t.date) { day = t.date; if (view !== 'week') view = 'day'; } openEdit(h.id); return; }
  if (h.kind === 'template') { openTpl(h.id, h); return; }
  if (h.kind === 'project') { view = 'projects'; openModal({ k: 'project', name: h.id }); return; }
  if (h.kind === 'new') { render(); addText(q, day); return; }
  h.run(); if (modal) openModal(modal); else render();
}

// ---------- Planlegg, rydd og fordel ----------
function smart(k) {
  const on = !((S.days || {})[k] || {}).smart;
  undoable(s => Object.assign({}, s, { days: Object.assign({}, s.days, { [k]: Object.assign({}, (s.days || {})[k], { smart: on }) }) }), on ? 'Dagen er lagt opp: viktig og frister først' : 'Smart-plan er av');
}
const freeFocus = ids => { if (focus && ids.includes(focus.id)) stopFocus(false); };
function spread(ids, from) { const r = spreadTasks(S, ids, from, 7, cal()); undoable(() => r.state, plural(r.moved, 'oppgave', 'oppgaver') + ' fordelt' + (r.inbox ? ' · ' + r.inbox + ' fikk ikke plass og ligger i innboksen' : '')); }
function clean(m) {
  const all = S.tasks.filter(t => t.date === day && !t.repeat), P = plan(day).placed.map(t => t.id), ids = (m === 'all' ? all : all.filter(t => !t.done)).map(t => t.id).sort((a, b) => P.indexOf(a) - P.indexOf(b)), nx = addDays(day, 1), n = plural(ids.length, 'oppgave', 'oppgaver');
  modal = null; if (!ids.length) { render(); return; }
  freeFocus(ids);
  if (m === 'spread') spread(ids, nx);
  else if (m === 'next' || m === 'inbox') undoable(s => moveIds(s, ids, m === 'next' ? nx : null), n + ' flyttet til ' + dayWord(m === 'next' ? nx : null));
  else undoable(s => without(s, ids), n + ' slettet');
}
function scope(k, m) {
  const ids = scopeTasks(S, k).map(t => t.id), n = plural(ids.length, 'oppgave', 'oppgaver');
  modal = null; if (!ids.length) { render(); return; }
  freeFocus(ids);
  if (m === 'delete') undoable(s => without(s, ids), n + ' slettet');
  else undoable(s => moveIds(s, ids, null), n + ' flyttet til innboksen');
}
function takeOff(to) {
  const r = pausePlan(S, day, to); modal = null; freeFocus(r.ids);
  undoable(() => r.state, (r.keys.length === 1 ? 'Fri. ' : 'Fri i ' + r.keys.length + ' dager. ') + 'Planen venter til ' + dayWord(r.next));
}
function late(m) {
  const t0 = todayKey(), l = backlog(S).slice().reverse(), n = plural(l.length, 'oppgave', 'oppgaver');
  // En rutine som også har en runde i dag, skal ikke stå to ganger: den gamle er bare glippet (som på telefonen)
  const again = t => t.tplId && S.tasks.some(x => x.tplId === t.tplId && x.id !== t.id && x.date === t0), miss = l.filter(again).map(t => t.id), ids = l.filter(t => !again(t)).map(t => t.id), base = -1e9 + Date.now() / 1e4;
  if (m === 'del') { undoable(s => without(s, l.map(t => t.id)), n + ' slettet'); return; }
  undoable(s => Object.assign({}, s, { tasks: s.tasks.map(t => { const i = ids.indexOf(t.id); if (miss.includes(t.id)) return Object.assign({}, t, { missed: true }); if (i < 0) return t;
    return Object.assign({}, t, moved(t, m === 'today' ? t0 : null, base + i), m === 'today' ? { carriedFrom: t.date, hist: (t.hist || []).concat([t.date]).slice(-30) } : {}); }) }), plural(ids.length, 'oppgave', 'oppgaver') + (m === 'today' ? ' lagt øverst i dag' : ' lagt i innboksen'));
}

// ---------- Maler ----------
const openTpl = (id, o) => { const t = findTemplate(S, id); if (t) openModal({ k: 'template', id, start: (o && o.start) || (day >= todayKey() ? day : todayKey()), project: (o && o.project) || '', spread: false, skip: [] }); };
function insertTpl() {
  const m = modal, t = findTemplate(S, m.id), r = planTemplate(S, t, { start: m.start, project: m.project, spread: m.spread, skip: m.skip, opts: cal() });
  modal = null; if (!r.tasks.length) { render(); return; }
  if (r.project) view = 'projects';
  undoable(() => r.state, t.name + ': ' + r.tasks.length + ' steg lagt inn');
}

// ---------- Handlinger ----------
async function loadLists() { try { lists = await Cloud.lists(); } catch (e) { lists = []; toast(e.message); } render(); }

app.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, id = b.dataset.id;
  try {
    if (a === 'server') { Cloud.setServer($('#srvUrl').value.trim(), $('#srvKey').value.trim()); render(); }
    else if (a === 'send') { login.email = $('#email').value; await Cloud.sendCode(login.email); login.step = 'code'; login.err = ''; render(); }
    else if (a === 'verify') { await Cloud.verify(login.email, $('#code').value); login.err = ''; if (!S) loadLocal(); render(); await sync(); }
    else if (a === 'back') { login.step = 'email'; render(); }
    else if (a === 'logout') { if (dirty) await sync(); if (dirty && !confirm('Du har endringer som ikke er lastet opp (ingen kontakt med skyen). Logger du ut nå, blir de borte. Logge ut likevel?')) return; try { localStorage.removeItem(LS_PLAN); } catch (x) { /* */ } Cloud.logout(); S = null; undos = []; render(); }
    else if (a === 'sync') sync();
    else if (a === 'view') { view = b.dataset.v; mark = null; render(); scrollTo(0, 0); }
    else if (a === 'open') { day = b.dataset.k; view = 'day'; render(); scrollTo(0, 0); }
    else if (a === 'wprev' || a === 'wnext') { day = addDays(day, a === 'wprev' ? -7 : 7); render(); }
    else if (a === 'range') { range = b.dataset.r; render(); }
    else if (a === 'smart') smart(day);
    else if (a === 'cleanup') openModal({ k: 'clean' });
    else if (a === 'clean') clean(b.dataset.m);
    else if (a === 'late') late(b.dataset.m);
    else if (a === 'scope') scope(b.dataset.k, b.dataset.m);
    else if (a === 'off') takeOff(b.dataset.to);
    else if (a === 'unoff') { const k = day; undoable(s => unpausePlan(s, k), 'Dagen er i gang igjen'); }
    else if (a === 'spreadinbox') { const x = distributeInbox(S, 7, cal()); if (x.moved) undoable(() => x.state, plural(x.moved, 'oppgave', 'oppgaver') + ' fordelt på dager med ledig tid'); else toast('Fant ikke ledig plass de neste dagene'); }
    else if (a === 'project') openModal({ k: 'project', name: id });
    else if (a === 'newproj') { const i = $('#newProj'), v = i.value.trim().replace(/^#/, '').replace(/\s+/g, '-'); if (!v) { i.focus(); return; } i.value = ''; openModal({ k: 'project', name: v }); $('#pAdd').focus(); }
    else if (a === 'color') setProject(id, { color: b.dataset.k2 });
    else if (a === 'templates') openModal({ k: 'templates' });
    else if (a === 'tpl') openTpl(id);
    else if (a === 'tplstart') { modal.start = b.dataset.k; render(); }
    else if (a === 'tplmode') { modal.spread = b.dataset.r === 'free'; render(); }
    else if (a === 'tplskip') { const i = +b.dataset.i; modal.skip = modal.skip.includes(i) ? modal.skip.filter(x => x !== i) : modal.skip.concat([i]); render(); }
    else if (a === 'tplgo') insertTpl();
    else if (a === 'tpldel') { modal = { k: 'templates' }; undoable(s => Object.assign({}, s, { templates: (s.templates || []).filter(x => x.id !== id) }), 'Malen er slettet'); }
    else if (a === 'savetpl') openModal({ k: 'savetpl', name: id, tname: '', drop: [] });
    else if (a === 'stskip') { modal.drop = modal.drop.includes(id) ? modal.drop.filter(x => x !== id) : modal.drop.concat([id]); render(); }
    else if (a === 'stgo') { const m = modal, ids = templateSource(S, m.name).map(t => t.id).filter(x => !m.drop.includes(x)); if (!m.tname.trim() || !ids.length) { $('#stName').focus(); return; } modal = { k: 'project', name: m.name }; undoable(s => putTemplate(s, templateFrom(s, ids, m.tname)), 'Mal lagret: ' + m.tname.trim()); }
    else if (a === 'slot') { const k = b.dataset.k, k0 = day; change(s => Object.assign({}, s, { habits: s.habits.map(h => (h.id !== id ? h : setSlot(h, k0, k, !(habitSlots(h, k0).find(x => x.id === k) || {}).done))) })); }
    else if (a === 'calshare') { const m = b.dataset.r; change(s => setCalShare(s, m)); }
    else if (a === 'stagedone' || a === 'stagedel') { const k = b.dataset.k2, P = (S.projects || {})[id] || {}; if (a === 'stagedel') change(s => Object.assign({}, s, { projects: Object.assign({}, s.projects, { [id]: Object.assign({}, P, { stages: P.stages.filter(x => x.id !== k) }) }), tasks: s.tasks.map(t => (t.stage === k ? Object.assign({}, t, { stage: null }) : t)) })); else setProject(id, { stages: P.stages.map(x => (x.id === k ? Object.assign({}, x, { done: !x.done }) : x)) }); }
    else if (a === 'spreadproj') { const x = planRest(S, id, cal()); if (x.moved) undoable(() => x.state, plural(x.moved, 'oppgave', 'oppgaver') + ' lagt ut' + (x.left ? ' · ' + x.left + ' fikk ikke plass' : '')); else toast('Fant ikke ledig tid før fristen'); }
    else if (a === 'search' || a === 'help' || a === 'settings') openModal({ k: a });
    else if (a === 'hit') runHit(+b.dataset.i);
    else if (a === 'setseg') setSetting(id, b.dataset.r);
    else if (a === 'localseg') { setLocal({ [id]: b.dataset.r }); applyTheme(); render(); }
    else if (a === 'subtog' || a === 'subdel') { readSubs(); if (a === 'subdel') modal.subs = modal.subs.filter(x => x.id !== id); else { const x = modal.subs.find(y => y.id === id); x.done = !x.done; } render(); }
    else if (a === 'prev') { day = addDays(day, -1); render(); }
    else if (a === 'next') { day = addDays(day, 1); render(); }
    else if (a === 'today') { day = todayKey(); render(); }
    else if (a === 'day') { day = b.dataset.k; render(); }
    else if (a === 'add') addFromInput();
    else if (a === 'toggle') { const t = task(id); if (!t.done) justDone = id; if (!t.done && focus && focus.id === id) stopFocus(true); else undoable(s => mapT(s, id, { done: !t.done, doneAt: t.done ? null : Date.now() }), t.done ? 'Åpnet igjen' : 'Ferdig: ' + t.title); }
    else if (a === 'tomorrow') undoable(s => moveIds(s, [id], addDays(day, 1)), 'Flyttet til ' + dayWord(addDays(day, 1)));
    else if (a === 'inbox') undoable(s => moveIds(s, [id], null), 'Lagt i innboksen');
    else if (a === 'plan') undoable(s => mapT(s, id, { date: day, order: Date.now() }), 'Planlagt');
    else if (a === 'del') { const t = task(id); if (!t) return; if (modal && modal.k === 'edit') modal = modal.back || null; freeFocus([id]); undoable(s => without(s, [id]), 'Slettet: ' + t.title); }
    else if (a === 'edit') openEdit(id);
    else if (a === 'close') { if (e.target === b && b.classList.contains('modal')) { if (downOn === b) closeModal('outside'); } else if (!b.classList.contains('modal')) closeModal(); }
    else if (a === 'save') saveEdit();
    else if (a === 'habit') { const k = day, d = new Date(), now = k === todayKey() ? d.getHours() * 60 + d.getMinutes() : null; change(s => Object.assign({}, s, { habits: s.habits.map(h => (h.id !== id ? h : tickHabit(h, k, habitTarget(h, k), now))) })); }
    else if (a === 'focus') { if (focus && focus.id === id) document.querySelector('[data-a=fpause]').click(); else startFocus(id); }
    else if (a === 'fpause') { if (focus.endAt) { focus.left = leftSec(); focus.endAt = null; } else focus.endAt = Date.now() + focus.left * 1000; saveFocus(); render(); }
    else if (a === 'fplus') { if (focus.endAt) focus.endAt += 300000; else focus.left += 300; focus.total += 300; focus.rang = false; saveFocus(); render(); }
    else if (a === 'fdone') stopFocus(true);
    else if (a === 'fstop') stopFocus(false);
    else if (a === 'ossitem') { const done = b.dataset.done !== '1'; ossData.items = ossData.items.map(i => (i.id === id ? Object.assign({}, i, { done }) : i)); render(); await Cloud.setItem(id, { done }); }
    else if (a === 'side') { side = b.dataset.k; render(); if (side === 'lists') loadLists(); }
    else if (a === 'list') { openList = id; render(); }
    else if (a === 'item') { await Cloud.setItem(id, { done: b.dataset.done !== '1' }); loadLists(); }
  } catch (err) { login.err = err.message; toast(err.message); if (!Cloud.user()) render(); }
});

function addFromInput() { const i = $('#add'), v = i.value; if (!v.trim()) return; i.value = ''; i.focus(); addText(v, day); }
/** Ny oppgave fra tekst. Står det ingen dag i teksten, legges den på `dflt` (null = innboksen). */
function addText(v, dflt, project, over) {
  v = v.trim(); if (!v) return;
  const p = parseTask(v, todayKey()); if (over) { Object.assign(p, over); if (over.date !== undefined) p.inbox = over.date === null; }
  const title = p.title || v; if (project && !p.project) p.project = project; p.project = projName(S, p.project);
  const date = p.inbox ? null : p.date !== undefined ? p.date : dflt;
  // Ingen varighet skrevet: bruk det like oppgaver pleier å ta (som på telefonen)
  const est = p.min == null && S.settings.learn !== false ? estimateFor(S, title) : null, learned = est && est.kind !== 'similar' ? est.min : 0; if (learned) p.min = learned;
  if (p.repeat) {
    const tpl = makeTask(p, { title, repeat: p.repeat, start: p.date && p.date > todayKey() ? p.date : p.at != null && p.at < new Date().getHours() * 60 + new Date().getMinutes() ? addDays(todayKey(), 1) : todayKey(), date: null });
    undoable(s => ensureRepeats(Object.assign({}, s, { tasks: s.tasks.concat([tpl]) })), 'Gjentas ' + repeatLabel(p.repeat)); return;
  }
  undoable(s => Object.assign({}, s, { tasks: s.tasks.concat([makeTask(p, { title, date, due: p.due || null })]) }), (!date ? 'Lagt i innboksen' : date === day && view === 'day' ? 'Lagt til' : 'Lagt til ' + dayWord(date)) + (learned ? ' · ' + fmtDur(learned) + ' (lært)' : ''));
}
/** Flere oppgaver på én gang (limt inn eller delt opp). */
function addMany(L, d, pr) {
  undoable(s => ensureRepeats(Object.assign({}, s, { tasks: s.tasks.concat(L.map((p, n) => makeTask(p, Object.assign({ title: p.title, project: projName(S, p.project || pr), order: Date.now() + n, due: p.due || null }, p.repeat ? { repeat: p.repeat, start: p.date || todayKey(), date: null } : { date: p.inbox ? null : p.date !== undefined ? p.date : d })))) })), L.length + ' oppgaver lagt til');
}
const setSetting = (k, v) => S.settings[k] !== v && change(s => Object.assign({}, s, { settings: Object.assign({}, s.settings, { [k]: v }) }));
const setProject = (n, p) => change(s => Object.assign({}, s, { projects: Object.assign({}, s.projects, { [n]: Object.assign({}, (s.projects || {})[n], p) }) }));
// Felt som virker med en gang (innstillinger, frist på prosjekt)
app.addEventListener('change', e => {
  const c = e.target.dataset.c, id = e.target.dataset.id, v = e.target.value; if (!c) return;
  if (c === 'set') setSetting(id, e.target.checked);
  else if (c === 'local') { setLocal({ [id]: e.target.checked }); if (e.target.checked) askNotify(); render(); }
  else if (c === 'tplstart') { if (v) { modal.start = v < todayKey() ? todayKey() : v; render(); } }
  else if (c === 'pmeta') setProject(id, { [e.target.dataset.k2]: v });
  else if (c === 'stage') change(s => Object.assign({}, s, { tasks: s.tasks.map(t => (t.id === id ? Object.assign({}, t, { stage: v || null }) : t)) }));
  else if (c === 'stagedue') setProject(id, { stages: (((S.projects || {})[id] || {}).stages || []).map(x => (x.id === e.target.dataset.k2 ? Object.assign({}, x, { due: v || null }) : x)) });
  else if (c === 'deadline') setProject(id, { deadline: v || null });
  else if (c === 'time' && v) { const m = +v.slice(0, 2) * 60 + +v.slice(3, 5), s = S.settings; if (id === 'start' ? m > s.end - 60 : m < s.start + 60) { toast('Arbeidsdagen må være minst en time'); painted.sModal = null; render(); } else setSetting(id, m); }
});
suggestSetup({ state: () => S, day: () => day, add: addText, opts: cal, template: r => openTpl(r.id, r), many: (v, d, pr) => addMany(parseMany(v).filter(p => p.title), d, pr),
  open: id => openEdit(id), move: (id, date, more) => undoable(s => { const n = moveIds(s, [id], date); return Object.assign({}, n, { tasks: n.tasks.map(t => (t.id === id ? Object.assign({}, t, more) : t)) }); }, date ? 'Flyttet til ' + dayWord(date) : 'Flyttet til innboksen') });
// Klikk i varighet merker hele tallet, så «45» ikke blir «3045»
app.addEventListener('focusin', e => { if (e.target.id === 'eMin') setTimeout(() => e.target.select && e.target.select(), 0); });
app.addEventListener('mouseup', e => { if (e.target.id === 'eMin' && e.target.dataset.sel !== '1') { e.preventDefault(); e.target.dataset.sel = '1'; e.target.select(); } });
app.addEventListener('focusout', e => { if (e.target.id === 'eMin') { delete e.target.dataset.sel; if (+e.target.value > 600) { e.target.value = 600; toast('Lengste varighet er 10 timer'); } } });
// Limer du inn flere linjer, blir det én oppgave per linje
app.addEventListener('paste', e => {
  if (!e.target.matches('#add,.wadd,#pAdd')) return;
  const t = (e.clipboardData || { getData: () => '' }).getData('text'); if (!/\n/.test(t.trim())) return;
  const L = parseMany(t).filter(p => p.title); if (L.length < 2) return; e.preventDefault();
  const i = e.target; addMany(L, i.dataset.date || (i.id === 'pAdd' ? null : day), i.id === 'pAdd' ? i.dataset.id : '');
});
app.addEventListener('input', e => {
  if (e.target.id === 'q') { modal.sel = 0; paintHits(); }
  else if (e.target.id === 'tplProj') { modal.project = e.target.value; render(); }
  else if (e.target.id === 'stName') { modal.tname = e.target.value; render(); }
});
// Drar du markøren ut av dialogen mens du merker tekst, skal den ikke lukkes
let downOn = null; app.addEventListener('mousedown', e => { downOn = e.target; });

app.addEventListener('keydown', async e => {
  if (e.key !== 'Enter') return;
  if (e.target.getAttribute('role') === 'button') { e.preventDefault(); e.stopPropagation(); e.target.click(); return; }
  if (e.target.id === 'add') addFromInput();
  else if (e.target.dataset.date) { const v = e.target.value; e.target.value = ''; addText(v, e.target.dataset.date); }
  else if (e.target.id === 'tplProj') insertTpl();
  else if (e.target.id === 'stName') $('[data-a="stgo"]').click();
  else if (e.target.id === 'newProj') $('[data-a="newproj"]').click();
  else if (e.target.id === 'pStage' || e.target.id === 'pLog') { const v = e.target.value.trim(), n = e.target.dataset.id, P = (S.projects || {})[n] || {}, sid = e.target.id; if (!v) return; e.target.value = ''; setProject(n, sid === 'pStage' ? { stages: (P.stages || []).concat([{ id: uid(), name: v, due: null, done: false }]) } : { log: [{ id: uid(), date: todayKey(), at: Date.now(), text: v }].concat(P.log || []).slice(0, 200) }); const f = document.getElementById(sid); if (f) f.focus(); }
  else if (e.target.id === 'pAdd') { const v = e.target.value; e.target.value = ''; addText(v, null, e.target.dataset.id); }
  else if (e.target.id === 'email') $('[data-a="send"]').click();
  else if (e.target.id === 'code') $('[data-a="verify"]').click();
  else if (e.target.id === 'addItem' && e.target.value.trim()) { const v = e.target.value.trim(); e.target.value = ''; await Cloud.addItem(e.target.dataset.list, v); loadLists(); }
});
let mark = null; // raden som er valgt med J/K
const rowsNow = () => [...document.querySelectorAll('.list .row[data-id]')];
function paintMark(scroll) { rowsNow().forEach(r => { const on = r.dataset.id === mark; r.classList.toggle('mark', on); if (on && scroll) r.scrollIntoView({ block: 'nearest' }); }); }
function go(d) { const r = rowsNow(); if (!r.length) return; const i = r.findIndex(x => x.dataset.id === mark); mark = r[Math.max(0, Math.min(r.length - 1, i < 0 ? 0 : i + d))].dataset.id; paintMark(true); }
document.addEventListener('keydown', e => {
  if (!S) return;
  const ae = document.activeElement, typing = /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && ae.type !== 'checkbox';
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (modal && modal.k === 'search') closeModal(); else if (modal && modal.k === 'edit') toast('Lagre eller lukk oppgaven først'); else openModal({ k: 'search' }); return; }
  if (e.key === 'Escape') { if (modal) closeModal('esc'); else { mark = null; paintMark(); ae.blur(); } return; }
  if (modal) {
    if (modal.k === 'search') { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); modal.sel = (modal.sel + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length; paintHits(); } else if (e.key === 'Enter') { e.preventDefault(); runHit(modal.sel); } }
    else if (modal.k === 'edit' && e.key === 'Enter') {
      if (ae.id === 'eSubAdd' && ae.value.trim() && !e.ctrlKey && !e.metaKey) { e.preventDefault(); readSubs().push({ id: uid(), t: ae.value.trim(), done: false }); ae.value = ''; render(); return; }
      if (e.ctrlKey || e.metaKey || ae.tagName === 'INPUT') { e.preventDefault(); saveEdit(); }
    }
    // Tab blir i dialogen
    if (e.key === 'Tab') { const f = [...document.querySelectorAll('.dlg button:not([disabled]):not([tabindex="-1"]),.dlg input,.dlg select,.dlg textarea,.dlg [tabindex="0"]')].filter(x => x.offsetParent), i = f.indexOf(ae); if (f.length && (i < 0 || (e.shiftKey ? i === 0 : i === f.length - 1))) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
    if (!typing && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && modal.k !== 'edit') { e.preventDefault(); undo(); }
    return;
  }
  if (typing) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), step = view === 'week' ? 7 : 1, act = (n, id) => { const r = rowsNow(), i = r.findIndex(x => x.dataset.id === id), b = document.querySelector(`.list [data-a="${n}"][data-id="${id}"]`); if (!b) return; const nx = r[i + 1] || r[i - 1]; b.click(); if (n !== 'focus' && n !== 'edit' && nx) mark = nx.dataset.id; paintMark(); };
  if (k === 'n' || k === '/') { e.preventDefault(); if (view === 'week') { const i = $('#wa-' + todayKey()) || $('.wadd'); if (i) { i.focus(); return; } } if (view !== 'day') { view = 'day'; render(); } $('#add').focus(); }
  else if ('1234'.includes(k) && k) { view = VIEWS[k - 1][0]; mark = null; render(); scrollTo(0, 0); }
  else if ((k === 'arrowleft' || k === 'arrowright') && (view === 'day' || view === 'week')) { day = addDays(day, k === 'arrowleft' ? -step : step); mark = null; render(); }
  else if (k === 'p' && view === 'day') smart(day);
  else if (k === 'r' && view === 'day') openModal({ k: 'clean' });
  else if (k === 't') { day = todayKey(); render(); }
  else if (k === 'j' || k === 'arrowdown') { e.preventDefault(); go(1); }
  else if (k === 'k' || k === 'arrowup') { e.preventDefault(); go(-1); }
  else if (mark && k === 'x') act('toggle', mark);
  else if (mark && k === 'e') { e.preventDefault(); act('edit', mark); }
  else if (mark && k === 'm') act('tomorrow', mark);
  else if (mark && k === 'i') act('inbox', mark);
  else if (mark && (k === 'delete' || k === 'backspace')) act('del', mark);
  else if (k === ' ' && focus) { e.preventDefault(); document.querySelector('[data-a=fpause]').click(); }
  else if (k === 'f') { if (mark) act('focus', mark); else if (!focus) { const P = plan(todayKey()); if (P.next && !P.next.done) startFocus(P.next.id); } }
  else if (k === '?') openModal({ k: 'help' });
});

// Dra oppgaver mellom dager, til innboksen eller fra innboksen inn i dagen
const overOff = () => document.querySelectorAll('.over,.before').forEach(x => { if (x.tagName !== 'I') x.classList.remove('over', 'before'); });
const dropRow = e => { const r = e.target.closest('.row[data-id],.wk[data-id]'); return r && !r.classList.contains('drag') ? r : null; };
app.addEventListener('dragstart', e => { const r = e.target.closest('[draggable][data-id]'); if (r) { e.dataTransfer.setData('text/plain', r.dataset.id); e.dataTransfer.effectAllowed = 'move'; dragging = true; setTimeout(() => r.classList.add('drag'), 0); } });
document.addEventListener('dragend', () => { dragging = false; overOff(); document.querySelectorAll('.drag').forEach(x => x.classList.remove('drag')); if (pending) { pending = false; render(); } });
app.addEventListener('dragover', e => { const z = e.target.closest('[data-drop]'), r = dropRow(e); if (!z) return; e.preventDefault(); if (!z.classList.contains('over') || (r ? !r.classList.contains('before') : document.querySelector('.before'))) { overOff(); z.classList.add('over'); if (r && z.dataset.drop !== 'inbox') r.classList.add('before'); } });
app.addEventListener('dragleave', e => { const z = e.target.closest('[data-drop]'); if (z && !z.contains(e.relatedTarget)) overOff(); });
app.addEventListener('drop', e => {
  const z = e.target.closest('[data-drop]'); if (!z) return;
  e.preventDefault(); dragging = false; pending = false; overOff();
  const id = e.dataTransfer.getData('text/plain'), k = z.dataset.drop, t = task(id), on = dropRow(e); if (!t) return;
  const lost = t.at != null && t.date !== k ? ' · kl. ' + clock(t.at) + ' ble fjernet' : '';
  if (k === 'inbox') { if (t.date) undoable(s => moveIds(s, [id], null), 'Lagt i innboksen' + lost); else render(); return; }
  // Slipper du oppgaven på en annen oppgave, legges den foran den
  if (on && on.dataset.id !== id) {
    const auto = ((S.days || {})[k] || {}).smart;
    undoable(s0 => {
      const s1 = t.date === k ? s0 : moveIds(s0, [id], k);
      const ids = visibleOrder(s1, k, {}).filter(x => x !== id), i = ids.indexOf(on.dataset.id);
      return applyOrder(s1, k, i < 0 ? ids.concat([id]) : ids.slice(0, i).concat([id], ids.slice(i)));
    }, (t.date === k ? 'Ny rekkefølge' : 'Flyttet til ' + dayWord(k)) + (auto ? ' · smart-plan er av for dagen' : '') + lost);
  } else if (t.date !== k) undoable(s => moveIds(s, [id], k), 'Flyttet til ' + dayWord(k) + lost);
  else render();
});

/** Påminnelser i nettleseren, for deg som sitter ved PC-en (valgfritt). */
const rung = {};
function remindTick() {
  if (!S || !L.remind || !window.Notification || Notification.permission !== 'granted') return;
  const P = plan(todayKey());
  P.placed.forEach(t => {
    const src = t.remind != null ? t : t.tplId ? task(t.tplId) : null, id = t.id + todayKey(); if (t.done || t.running || !src || src.remind == null || rung[id]) return;
    const at = t.s - src.remind; if (P.now < at || P.now > at + 5) return;
    rung[id] = true; if (src.alarm) ding();
    try { new Notification((t.s > P.now ? 'Om ' + (t.s - P.now) + ' min: ' : 'Nå: ') + t.title, { body: clock(t.s) + '–' + clock(t.e), tag: id }); } catch (e) { /* */ }
  });
}
setInterval(remindTick, 20000);

window.addEventListener('focus', sync);
// To faner åpne: ta inn det den andre fanen lagret, i stedet for å skrive over det
window.addEventListener('storage', e => {
  if (e.key !== LS_PLAN || !e.newValue || !S || !Cloud.user()) return;
  try { const o = JSON.parse(e.newValue); if (!o.S || o.u !== Cloud.user().id) return; S = merge(S, o.S); if (o.dirty && !dirty) dirty = 1; render(); } catch (x) { /* */ }
});
setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 30000);
setInterval(() => { if (S) render(); }, 30000);
applyTheme(); window.addEventListener('load', applyTheme);
if (Cloud.user()) loadLocal();
render();
if (Cloud.user()) sync();
window.addEventListener('online', sync);
// Lukkes siden med noe ulagret, ligger det trygt i nettleseren og lastes opp neste gang
window.addEventListener('pagehide', keepLocal);
