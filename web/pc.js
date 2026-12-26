// Dagplan på PC: samme plan som telefonen, via skyen. Bruker den samme planleggingsmotoren som appen.
import * as Cloud from './cloud-web';
import { applyOrder, habitDone, habitOn, habitTarget, planDay, visibleOrder } from '../src/logic/plan';
import { byNeed, emptyState, ensureRepeats, habitStreak, makeTask, migrate } from '../src/logic/model';
import { parseTask, repeatLabel } from '../src/logic/parse';
import { merge, rebase, stamp } from '../src/logic/merge';
import { projHue } from '../src/theme';
import { ACT_FALLBACK, activityFor } from '../src/logic/activity';
import { DAYN, MON, addDays, clock, fmtDur, fromKey, isoWeek, todayKey, uid, weekStart } from '../src/logic/dates';

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');
// 3D-ikonene fra appen (kopieres til img/ic av scripts/build-web.sh)
const ic = (n, s = 34, cls = '') => `<img class="ic ${cls}" src="../img/ic/${n}.webp" width="${s}" height="${s}" alt="" draggable="false">`;
const actIc = title => ACT_FALLBACK[activityFor(title)] || null;
const SVG = { play: '<path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>', pause: '<path d="M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z" fill="currentColor" stroke="none"/>', next: '<path d="M5 12h14M13 6l6 6-6 6"/>', inbox: '<path d="M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6z"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>', note: '<path d="M5 4h10l4 4v12H5zM8 13h8M8 17h5"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>' };
const sv = (n, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[n]}</svg>`;

let S = null;          // planen
let day = todayKey();
let side = 'inbox';    // inbox | lists | habits
let lists = null;
let openList = null;
let status = '';
let login = { step: 'email', email: '', err: '' };
let dirty = 0; // teller endringer som ikke er lastet opp
const LS_PLAN = 'dagplan:pcplan';
const keepLocal = () => { try { localStorage.setItem(LS_PLAN, JSON.stringify({ u: Cloud.user() && Cloud.user().id, dirty: !!dirty, S })); } catch (e) { /* fullt eller privat modus */ } };
const loadLocal = () => { try { const o = JSON.parse(localStorage.getItem(LS_PLAN)); if (o && o.S && Cloud.user() && o.u === Cloud.user().id) { S = o.S; dirty = o.dirty ? 1 : 0; } } catch (e) { /* */ } };
let syncing = false;
let ossData = { list: null, items: [] };
// Fokus: { id, endAt (ms) | null, left (sek når pauset), startedAt, usedSec }
let focus = null;
try { focus = JSON.parse(localStorage.getItem('dagplan:pcfocus')) || null; } catch (e) { focus = null; }
const saveFocus = () => { try { localStorage.setItem('dagplan:pcfocus', JSON.stringify(focus)); } catch (e) { /* */ } };

function toast(t, canUndo) {
  const el = $('#toast'); el.textContent = t; el.classList.add('on');
  if (canUndo) { const b = document.createElement('button'); b.textContent = 'Angre'; b.onclick = undo; el.appendChild(b); }
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), canUndo ? 5000 : 2400);
}

// ---------- Synk ----------
async function sync() {
  if (syncing || !Cloud.user()) return;
  syncing = true; status = 'Synker …'; paintStatus();
  let sent = dirty;
  try {
    const remote = await Cloud.pull();
    if (remote) { const m = merge(S && S.tasks ? S : migrate(remote), remote); if (undoTo && S) undoTo = rebase(undoTo, S, m); S = m; }
    else if (!S) S = Object.assign(emptyState(), { onboarded: true });
    sent = dirty;
    if (S) { S = ensureRepeats(migrate(S)); if (dirty || !remote) await Cloud.push(Object.assign({}, S, { focus: undefined, timer: undefined })); }
    dirty -= sent; keepLocal();
    ossData = await Cloud.oss().catch(() => ossData);
    status = 'Synket ' + new Date().toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });
  } catch (e) { status = 'Feil: ' + e.message; }
  syncing = false; render();
  if (dirty && !/^Feil/.test(status)) { clearTimeout(change.t); change.t = setTimeout(sync, 300); }
}
// Angre: tar tilbake den siste endringen (Ctrl+Z eller knappen i beskjeden)
let undoTo = null;
function undo() { if (!undoTo) return; const u = undoTo; undoTo = null; change(() => u); toast('Angret'); }
const undoable = (fn, text) => { const before = S; change(fn); undoTo = before; toast(text, true); };
function change(fn) {
  const prev = S;
  S = stamp(prev, fn(prev));
  dirty++; keepLocal(); render();
  clearTimeout(change.t); change.t = setTimeout(sync, 1200);
}
const mapT = (s, id, p) => Object.assign({}, s, { tasks: s.tasks.map(t => (t.id === id ? Object.assign({}, t, p) : t)) });
const patch = (id, p) => change(s => mapT(s, id, p));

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
  const now = P.isToday && !t.done && t.s <= P.now && t.e > P.now;
  return `<div class="row ${t.done ? 'done' : ''} ${now ? 'now' : ''}" draggable="true" data-id="${t.id}">
    <div class="time">${clock(t.s)}<span>${clock(t.e)}</span></div>
    <button class="check" data-a="toggle" data-id="${t.id}" aria-label="Fullfør">${t.done ? ic('done', 32) : ''}</button>
    ${!t.done && actIc(t.title) ? ic(actIc(t.title), 34) : ''}
    <div class="body" data-a="edit" data-id="${t.id}" role="button" tabindex="0">
      <div class="title">${t.imp ? '<b class="imp">!</b> ' : ''}${esc(t.title)}</div>
      <div class="meta">${fmtDur(t.min)}${h ? ` · <span class="proj" style="--p:${h.c}">${esc(t.project)}</span>` : ''}${t.at != null ? ' · fast tid' : ''}${t.notes ? ' ' + sv('note', 13) : ''}</div>
    </div>
    ${!t.done ? `<button class="play ${focus && focus.id === t.id ? 'on' : ''}" data-a="focus" data-id="${t.id}" title="Start fokus">${sv(focus && focus.id === t.id && focus.endAt ? 'pause' : 'play', 14)}</button>` : ''}
    <div class="acts">
      <button data-a="tomorrow" data-id="${t.id}" title="Flytt til i morgen">${sv('next')}</button>
      <button data-a="inbox" data-id="${t.id}" title="Til innboksen">${sv('inbox')}</button>
      <button data-a="del" data-id="${t.id}" title="Slett">${sv('x')}</button>
    </div>
  </div>`;
}
function rowFixed(f) {
  const label = { event: 'Kalender', lunch: 'Lunsj', block: 'Tidsblokk', habit: 'Vane', carry: 'Fortsetter', break: 'Pause' }[f.type] || '';
  return `<div class="row fixed t-${f.type}"><div class="time">${clock(f.s)}<span>${clock(f.e)}</span></div>${ic({ event: 'calendar', lunch: 'lunch', block: 'lock', habit: 'calcheck', break: 'coffee' }[f.type] || 'clock', 28)}
    <div class="body"><div class="title">${esc(f.title || label)}</div>${f.title && f.title !== label ? `<div class="meta">${label}</div>` : ''}</div></div>`;
}

function viewDay() {
  const P = planDay(S, day, {});
  const rows = P.placed.map(t => ({ s: t.s, h: rowTask(t, P) }))
    .concat(P.fixed.filter(f => f.type !== 'break' && f.type !== 'carry').map(f => ({ s: f.s, h: rowFixed(f) })))
    .sort((a, b) => a.s - b.s);
  const d = fromKey(day);
  const pct = P.avail > 0 ? Math.min(100, Math.round((P.total / P.avail) * 100)) : 0;
  const week = []; const ws = addDays(day, -((d.getDay() + 6) % 7));
  for (let i = 0; i < 7; i++) {
    const k = addDays(ws, i), q = planDay(S, k, {});
    const p = q.avail > 0 ? Math.min(100, Math.round((q.total / q.avail) * 100)) : 0;
    week.push(`<button class="wd ${k === day ? 'on' : ''} ${k === todayKey() ? 'today' : ''}" data-a="day" data-k="${k}" data-drop="${k}">
      <span>${DAYN[fromKey(k).getDay()].slice(0, 3)}</span><b>${fromKey(k).getDate()}</b><i><em style="width:${p}%;${q.free < 0 ? 'background:var(--imp)' : ''}"></em></i><small>${q.placed.length ? q.doneN + '/' + q.placed.length : '–'}</small></button>`);
  }
  return `<section class="main">
    <header>
      <div><div class="label">Uke ${isoWeek(d)} · ${DAYN[d.getDay()]}</div><h1>${day === todayKey() ? 'I dag' : day === addDays(todayKey(), 1) ? 'I morgen' : d.getDate() + '. ' + MON[d.getMonth()]}</h1></div>
      <div class="nav"><button data-a="prev" title="Forrige dag (←)">${sv('left', 18)}</button><button data-a="today">I dag</button><button data-a="next" title="Neste dag (→)">${sv('right', 18)}</button></div>
    </header>
    <div class="week">${week.join('')}</div>
    <div class="glass add"><input id="add" placeholder="Ny oppgave … f.eks. «Ring banken 15m #økonomi kl 14»  (trykk N)"><button class="btn" data-a="add">Legg til</button></div>
    <div class="glass sum">
      <svg width="58" height="58" viewBox="0 0 58 58" class="ring"><circle cx="29" cy="29" r="24" class="trk"/>${P.doneN ? `<circle cx="29" cy="29" r="24" class="prg" stroke-dasharray="${150.8 * P.doneN / P.placed.length} 200"/>` : ''}</svg>
      <div><b>${P.doneN} av ${P.placed.length}</b><span>gjort</span></div>
      <div><b>${fmtDur(P.total)}</b><span>planlagt</span></div>
      <div><b class="${P.free < 0 ? 'neg' : ''}">${P.free < 0 ? '−' + fmtDur(-P.free) : fmtDur(P.free)}</b><span>${P.free < 0 ? 'for mye' : 'ledig'}</span></div>
      <div class="bar"><i style="width:${pct}%;${P.free < 0 ? 'background:var(--imp)' : ''}"></i></div>
    </div>
    ${viewOss()}
    <div class="list" data-drop="${day}">${rows.length ? rows.map(r => r.h).join('') : '<div class="empty"><img src="../img/ill/empty-day.webp" width="170" alt=""><b>Ingenting planlagt</b><span>Dra noe inn fra innboksen, eller trykk N og skriv.</span></div>'}</div>
  </section>`;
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
function viewFocus() {
  if (!focus) return '';
  const t = S.tasks.find(x => x.id === focus.id);
  if (!t) return '';
  const left = leftSec(), total = focus.total || 1;
  const pct = Math.max(0, Math.min(1, 1 - left / total));
  const R = 26, L = 2 * Math.PI * R;
  return `<div class="focus glass ${focus.endAt ? '' : 'paused'} ${left < 0 ? 'over' : ''}">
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
  const t = S.tasks.find(x => x.id === id);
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
  toast(done ? 'Ferdig' + (min ? ' · ' + fmtDur(min) + ' logget' : '') : min ? fmtDur(min) + ' logget' : 'Fokus stoppet');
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
  const left = leftSec(); const el = document.querySelector('#fclock');
  if (el) el.textContent = mmss(left);
  const t = S.tasks.find(x => x.id === focus.id);
  document.title = mmss(left) + ' · ' + (t ? t.title : 'Fokus');
  if (left <= 0 && focus.endAt && !focus.rang) {
    focus.rang = true; saveFocus(); ding(); render();
    try { if (window.Notification && Notification.permission === 'granted') new Notification('Tiden er ute', { body: t ? t.title : '' }); } catch (e) { /* */ }
  }
}, 1000);

function viewSide() {
  const inbox = S.tasks.filter(t => !t.date && !t.done && !t.repeat && !t.someday).sort(byNeed);
  let body = '';
  if (side === 'inbox') {
    body = inbox.length ? inbox.map(t => `<div class="irow" draggable="true" data-id="${t.id}">
        <div class="body" data-a="edit" data-id="${t.id}"><div class="title">${esc(t.title)}</div><div class="meta">${fmtDur(t.min)}${t.project ? ' · #' + esc(t.project) : ''}</div></div>
        <button class="mini" data-a="plan" data-id="${t.id}" title="Planlegg denne dagen">${sv('plus', 15)}</button></div>`).join('')
      : '<div class="empty"><img src="../img/ill/inbox-empty.webp" width="130" alt=""><b>Innboksen er tom</b></div>';
  } else if (side === 'habits') {
    const hs = (S.habits || []).filter(h => habitOn(h, day));
    body = hs.length ? hs.map(h => { const n = (h.log || {})[day] || 0, g = habitTarget(h, day), dn = habitDone(h, day), st = habitStreak(h);
      return `<div class="irow ${dn ? 'done' : ''}"><button class="check" data-a="habit" data-id="${h.id}" aria-label="${esc(h.name)}">${dn ? ic('done', 30) : ''}</button>
        <div class="body"><div class="title">${esc(h.name)}</div><div class="meta">${[g > 1 ? n + ' av ' + g + (h.unit ? ' ' + esc(h.unit) : '') : '', st > 1 ? st + ' dager på rad' : ''].filter(Boolean).join(' · ') || 'I dag'}</div></div></div>`; }).join('')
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
    <div class="sidebody" data-drop="inbox">${body}</div>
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
const closeEdit = () => { editing = null; render(); };
function viewEdit(t) {
  return `<div class="modal" data-a="close"><div class="glass dlg" data-id="${t.id}" role="dialog" aria-modal="true" aria-label="Rediger oppgave">
    <input id="eTitle" class="big" value="${esc(t.title)}">
    <div class="grid">
      <label>Varighet (min)<input id="eMin" type="number" min="5" step="5" value="${t.min}"></label>
      <label>Dato<input id="eDate" type="date" value="${t.date || ''}"></label>
      <label>Fast tid<input id="eAt" type="time" value="${t.at != null ? clock(t.at) : ''}"></label>
      <label>Prosjekt<input id="eProj" list="projs" value="${esc(t.project || '')}"></label>
      <label>Frist<input id="eDue" type="date" value="${t.due || ''}"></label>
      <label>Gjenta<select id="eRep">${repOpts(t).map(([v, l, on]) => `<option value="${v}" ${on ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    <div class="row2"><label class="chk"><input id="eImp" type="checkbox" ${t.imp ? 'checked' : ''}> Viktig</label>${ossData.list ? `<label class="chk"><input id="eOss" type="checkbox" ${t.oss ? 'checked' : ''}> Del i Oss</label>` : ''}</div>
    <label>Notater<textarea id="eNotes" rows="4">${esc(t.notes || '')}</textarea></label>
    <div class="row2"><button class="btn" data-a="save" data-id="${t.id}">Lagre</button><button class="btn soft" data-a="close">Avbryt</button><button class="btn soft del" data-a="del" data-id="${t.id}">Slett</button></div>
    <datalist id="projs">${[...new Set(S.tasks.map(x => x.project).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>
  </div></div>`;
}

let editing = null;
function render() {
  if (!Cloud.user() || !S) {
    app.innerHTML = Cloud.user() ? '<div class="login glass"><div class="logo">Dagplan</div><p class="muted">Henter planen din …</p></div>' : viewLogin();
    return;
  }
  // Det du holder på å skrive skal ikke forsvinne når siden tegnes på nytt
  const act = document.activeElement, focusId = act && act.id, sel = act && act.selectionStart != null ? [act.selectionStart, act.selectionEnd] : null;
  const typed = {}; const dlg = document.querySelector('.dlg');
  document.querySelectorAll('#add,#addItem').forEach(i => { typed[i.id] = i.value; });
  if (dlg && dlg.dataset.id === editing) dlg.querySelectorAll('[id]').forEach(i => { if ('value' in i) typed[i.id] = i.type === 'checkbox' ? !!i.checked : i.value; });
  app.innerHTML = `<div class="top"><div class="logo">${ic('calcheck', 38)}Dagplan</div><div id="status" class="muted">${esc(status)}</div>
      <button class="link" data-a="sync">Synk nå</button><button class="link" data-a="logout">${esc(Cloud.user().email)} · logg ut</button></div>
    <div class="cols">${viewDay()}${viewSide()}</div>${viewFocus()}<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="au" x1="1" y1=".5" x2="0" y2=".5"><stop offset="0" stop-color="#F4B496"/><stop offset=".5" stop-color="#B49BEA"/><stop offset="1" stop-color="#6F86EC"/></linearGradient></defs></svg>${editing ? viewEdit(S.tasks.find(t => t.id === editing) || {}) : ''}`;
  if (mark) paintMark();
  Object.keys(typed).forEach(k => { const i = document.getElementById(k); if (i) { if (i.type === 'checkbox') i.checked = typed[k]; else i.value = typed[k]; } });
  if (focusId) { const i = document.getElementById(focusId); if (i) { i.focus({ preventScroll: true }); if (sel && i.setSelectionRange && /text|textarea/.test(i.type)) { try { i.setSelectionRange(sel[0], sel[1]); } catch (e) { /* */ } } } }
}

// ---------- Handlinger ----------
async function loadLists() { try { lists = await Cloud.lists(); } catch (e) { lists = []; toast(e.message); } render(); }

app.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, id = b.dataset.id;
  try {
    if (a === 'server') { Cloud.setServer($('#srvUrl').value.trim(), $('#srvKey').value.trim()); render(); }
    else if (a === 'send') { login.email = $('#email').value; await Cloud.sendCode(login.email); login.step = 'code'; login.err = ''; render(); }
    else if (a === 'verify') { await Cloud.verify(login.email, $('#code').value); login.err = ''; render(); await sync(); }
    else if (a === 'back') { login.step = 'email'; render(); }
    else if (a === 'logout') { if (dirty) await sync(); try { localStorage.removeItem(LS_PLAN); } catch (x) { /* */ } Cloud.logout(); S = null; render(); }
    else if (a === 'sync') sync();
    else if (a === 'prev') { day = addDays(day, -1); render(); }
    else if (a === 'next') { day = addDays(day, 1); render(); }
    else if (a === 'today') { day = todayKey(); render(); }
    else if (a === 'day') { day = b.dataset.k; render(); }
    else if (a === 'add') addFromInput();
    else if (a === 'toggle') { const t = S.tasks.find(x => x.id === id); if (!t.done && focus && focus.id === id) stopFocus(true); else undoable(s => mapT(s, id, { done: !t.done, doneAt: t.done ? null : Date.now() }), t.done ? 'Åpnet igjen' : 'Ferdig: ' + t.title); }
    else if (a === 'tomorrow') undoable(s => mapT(s, id, { date: addDays(day, 1), at: null, order: Date.now() }), 'Flyttet til ' + DAYN[fromKey(addDays(day, 1)).getDay()]);
    else if (a === 'inbox') undoable(s => mapT(s, id, { date: null, at: null }), 'Lagt i innboksen');
    else if (a === 'plan') undoable(s => mapT(s, id, { date: day, order: Date.now() }), 'Planlagt');
    else if (a === 'del') { if (focus && focus.id === id) stopFocus(false); undoable(s => { const t = s.tasks.find(x => x.id === id) || {}; return Object.assign({}, s, { tasks: s.tasks.filter(x => x.id !== id).map(x => (t.tplId && x.id === t.tplId ? Object.assign({}, x, { skip: (x.skip || []).concat([t.occ || t.date]) }) : x)) }); }, 'Slettet'); editing = null; render(); }
    else if (a === 'edit') { editing = id; render(); setTimeout(() => $('#eTitle') && $('#eTitle').focus(), 0); }
    else if (a === 'close') { if (e.target === b) closeEdit(); }
    else if (a === 'save') {
      const at = $('#eAt').value;
      const rv = $('#eRep').value, was = repOpts(S.tasks.find(x => x.id === id)).find(x => x[2]);
      const vals = { due: $('#eDue').value || null, title: $('#eTitle').value.trim() || 'Oppgave', min: Math.max(5, parseInt($('#eMin').value, 10) || 15), date: $('#eDate').value || null,
        at: at ? +at.slice(0, 2) * 60 + +at.slice(3, 5) : null, project: $('#eProj').value.trim().replace(/^#/, ''), imp: $('#eImp').checked, notes: $('#eNotes').value, oss: $('#eOss') ? $('#eOss').checked : !!(S.tasks.find(x => x.id === id) || {}).oss };
      editing = null;
      undoable(s => { const n = mapT(s, id, vals); return was && was[0] === rv ? n : setRepeat(n, id, rv); }, 'Lagret');
    }
    else if (a === 'habit') change(s => Object.assign({}, s, { habits: s.habits.map(h => { if (h.id !== id) return h; const n = (h.log || {})[day] || 0, g = habitTarget(h, day), st = h.step || (g >= 50 ? Math.round(g / 10) : 1); return Object.assign({}, h, { log: Object.assign({}, h.log, { [day]: n >= g ? 0 : Math.min(g, n + st) }) }); }) }));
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

function addFromInput() {
  const i = $('#add'); const v = i.value.trim(); if (!v) return;
  const p = parseTask(v, todayKey());
  const date = p.inbox ? null : p.date !== undefined ? p.date : day;
  i.value = ''; i.focus();
  if (p.repeat) {
    const tpl = makeTask(p, { title: p.title || v, repeat: p.repeat, start: todayKey(), date: null });
    change(s => ensureRepeats(Object.assign({}, s, { tasks: s.tasks.concat([tpl]) })));
    toast('Gjentas ' + repeatLabel(p.repeat)); return;
  }
  const t = makeTask(p, { title: p.title || v, date, due: p.due || null });
  change(s => Object.assign({}, s, { tasks: s.tasks.concat([t]) }));
  toast(!date ? 'Lagt i innboksen' : date === day ? 'Lagt til' : 'Lagt til ' + DAYN[fromKey(date).getDay()] + ' ' + fromKey(date).getDate() + '. ' + MON[fromKey(date).getMonth()]);
}

app.addEventListener('keydown', async e => {
  if (e.key !== 'Enter') return;
  if (e.target.getAttribute('role') === 'button') { e.preventDefault(); e.target.click(); return; }
  if (e.target.id === 'add') addFromInput();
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
  if (e.key === 'Escape') { if (editing) closeEdit(); else { mark = null; paintMark(); if (document.activeElement) document.activeElement.blur(); } return; }
  if (editing && e.key === 'Enter' && (e.ctrlKey || e.metaKey || document.activeElement.tagName === 'INPUT')) { e.preventDefault(); $('[data-a="save"]').click(); return; }
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || editing) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), act = (n, id) => { const r = rowsNow(), i = r.findIndex(x => x.dataset.id === id), b = document.querySelector(`.list [data-a="${n}"][data-id="${id}"]`); if (!b) return; const nx = r[i + 1] || r[i - 1]; b.click(); if (n !== 'focus' && n !== 'edit' && nx) mark = nx.dataset.id; paintMark(); };
  if (k === 'n' || k === '/') { e.preventDefault(); $('#add') && $('#add').focus(); }
  else if (k === 'arrowleft') { day = addDays(day, -1); mark = null; render(); }
  else if (k === 'arrowright') { day = addDays(day, 1); mark = null; render(); }
  else if (k === 't') { day = todayKey(); render(); }
  else if (k === 'j' || k === 'arrowdown') { e.preventDefault(); go(1); }
  else if (k === 'k' || k === 'arrowup') { e.preventDefault(); go(-1); }
  else if (mark && k === 'x') act('toggle', mark);
  else if (mark && k === 'e') { e.preventDefault(); act('edit', mark); }
  else if (mark && k === 'm') act('tomorrow', mark);
  else if (mark && k === 'i') act('inbox', mark);
  else if (mark && (k === 'delete' || k === 'backspace')) act('del', mark);
  else if (k === ' ' && focus) { e.preventDefault(); document.querySelector('[data-a=fpause]').click(); }
  else if (k === 'f') { if (mark) act('focus', mark); else if (!focus) { const P = planDay(S, todayKey(), {}); if (P.next && !P.next.done) startFocus(P.next.id); } }
  else if (k === '?') toast('N ny · J/K velg · X ferdig · E rediger · M i morgen · I innboks · F fokus · Ctrl+Z angre');
});

// Dra oppgaver mellom dager, til innboksen eller fra innboksen inn i dagen
app.addEventListener('dragstart', e => { const r = e.target.closest('[draggable][data-id]'); if (r) { e.dataTransfer.setData('text/plain', r.dataset.id); r.classList.add('drag'); } });
app.addEventListener('dragover', e => { const z = e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.add('over'); } });
app.addEventListener('dragleave', e => { const z = e.target.closest('[data-drop]'); if (z) z.classList.remove('over'); });
app.addEventListener('drop', e => {
  const z = e.target.closest('[data-drop]'); if (!z) return;
  e.preventDefault();
  const id = e.dataTransfer.getData('text/plain'); const k = z.dataset.drop;
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  if (k === 'inbox') { if (t.date) undoable(s => mapT(s, id, { date: null, at: null }), 'Lagt i innboksen'); return; }
  // Slipper du oppgaven på en annen oppgave samme dag, legges den foran den
  const on = e.target.closest('.row[data-id]');
  if (on && k === day && on.dataset.id !== id) {
    undoable(s0 => {
      const s1 = t.date === k ? s0 : mapT(s0, id, { date: k, at: null });
      const ids = visibleOrder(s1, k, {}).filter(x => x !== id), i = ids.indexOf(on.dataset.id);
      return applyOrder(s1, k, i < 0 ? ids.concat([id]) : ids.slice(0, i).concat([id], ids.slice(i)));
    }, 'Ny rekkefølge');
  } else if (t.date !== k) undoable(s => mapT(s, id, { date: k, at: null, order: Date.now() }), 'Flyttet til ' + DAYN[fromKey(k).getDay()]);
});

window.addEventListener('focus', sync);
setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 30000);
setInterval(() => { if (S && !editing && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) render(); }, 60000);
if (Cloud.user()) loadLocal();
render();
if (Cloud.user()) sync();
window.addEventListener('online', sync);
// Lukkes siden med noe ulagret, ligger det trygt i nettleseren og lastes opp neste gang
window.addEventListener('pagehide', keepLocal);
