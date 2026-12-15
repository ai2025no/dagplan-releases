// Dagplan på PC: samme plan som telefonen, via skyen. Bruker den samme planleggingsmotoren som appen.
import * as Cloud from './cloud-web';
import { planDay } from '../src/logic/plan';
import { emptyState, ensureRepeats, makeTask, migrate } from '../src/logic/model';
import { parseTask } from '../src/logic/parse';
import { merge, stamp } from '../src/logic/merge';
import { projHue } from '../src/theme';
import { DAYN, MON, addDays, clock, fmtDur, fromKey, isoWeek, todayKey } from '../src/logic/dates';

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');

let S = null;          // planen
let day = todayKey();
let side = 'inbox';    // inbox | lists
let lists = null;
let openList = null;
let status = '';
let login = { step: 'email', email: '', err: '' };
let dirty = false;
let syncing = false;
let ossData = { list: null, items: [] };
// Fokus: { id, endAt (ms) | null, left (sek når pauset), startedAt, usedSec }
let focus = null;
try { focus = JSON.parse(localStorage.getItem('dagplan:pcfocus')) || null; } catch (e) { focus = null; }
const saveFocus = () => { try { localStorage.setItem('dagplan:pcfocus', JSON.stringify(focus)); } catch (e) { /* */ } };

function toast(t) {
  const el = $('#toast'); el.textContent = t; el.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2400);
}

// ---------- Synk ----------
async function sync() {
  if (syncing || !Cloud.user()) return;
  syncing = true; status = 'Synker …'; paintStatus();
  try {
    const remote = await Cloud.pull();
    if (remote) S = merge(S && S.tasks ? S : migrate(remote), remote);
    else if (!S) S = Object.assign(emptyState(), { onboarded: true });
    if (S) { S = ensureRepeats(migrate(S)); if (dirty || !remote) await Cloud.push(Object.assign({}, S, { focus: undefined, timer: undefined })); }
    dirty = false;
    ossData = await Cloud.oss().catch(() => ossData);
    status = 'Synket ' + new Date().toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });
  } catch (e) { status = 'Feil: ' + e.message; }
  syncing = false; render();
}
function change(fn) {
  const prev = S;
  S = stamp(prev, fn(prev));
  dirty = true; render();
  clearTimeout(change.t); change.t = setTimeout(sync, 1200);
}
const patch = (id, p) => change(s => Object.assign({}, s, { tasks: s.tasks.map(t => (t.id === id ? Object.assign({}, t, p) : t)) }));

// ---------- Visning ----------
function paintStatus() { const el = $('#status'); if (el) el.textContent = status; }

function viewLogin() {
  const cfgd = Cloud.configured();
  return `<div class="login glass">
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
    <button class="check" data-a="toggle" data-id="${t.id}" aria-label="Fullfør">${t.done ? '✓' : ''}</button>
    <div class="body" data-a="edit" data-id="${t.id}">
      <div class="title">${t.imp ? '<b class="imp">!</b> ' : ''}${esc(t.title)}</div>
      <div class="meta">${fmtDur(t.min)}${h ? ` · <span class="proj" style="color:${h.c};background:${h.soft}">#${esc(t.project)}</span>` : ''}${t.at != null ? ' · fast tid' : ''}${t.notes ? ' · 📝' : ''}</div>
    </div>
    ${!t.done ? `<button class="play ${focus && focus.id === t.id ? 'on' : ''}" data-a="focus" data-id="${t.id}" title="Start fokus">${focus && focus.id === t.id ? '◉' : '▶'}</button>` : ''}
    <div class="acts">
      <button data-a="tomorrow" data-id="${t.id}" title="Flytt til i morgen">→</button>
      <button data-a="inbox" data-id="${t.id}" title="Til innboksen">⇤</button>
      <button data-a="del" data-id="${t.id}" title="Slett">×</button>
    </div>
  </div>`;
}
function rowFixed(f) {
  const label = { event: 'Kalender', lunch: 'Lunsj', block: 'Tidsblokk', habit: 'Vane', carry: 'Fortsetter', break: 'Pause' }[f.type] || '';
  return `<div class="row fixed t-${f.type}"><div class="time">${clock(f.s)}<span>${clock(f.e)}</span></div><div class="dot"></div>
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
      <div class="nav"><button data-a="prev" title="Forrige dag (←)">‹</button><button data-a="today">I dag</button><button data-a="next" title="Neste dag (→)">›</button></div>
    </header>
    <div class="week">${week.join('')}</div>
    <div class="glass add"><input id="add" placeholder="Ny oppgave … f.eks. «Ring banken 15m #økonomi kl 14»  (trykk N)"><button class="btn" data-a="add">Legg til</button></div>
    <div class="glass sum">
      <div><b>${P.doneN}/${P.placed.length}</b><span>gjort</span></div>
      <div><b>${fmtDur(P.total)}</b><span>planlagt</span></div>
      <div><b class="${P.free < 0 ? 'neg' : ''}">${P.free < 0 ? '−' + fmtDur(-P.free) : fmtDur(P.free)}</b><span>${P.free < 0 ? 'for mye' : 'ledig'}</span></div>
      <div class="bar"><i style="width:${pct}%;${P.free < 0 ? 'background:var(--imp)' : ''}"></i></div>
    </div>
    ${viewOss()}
    <div class="list" data-drop="${day}">${rows.length ? rows.map(r => r.h).join('') : '<div class="empty">Ingenting planlagt. Dra noe inn fra innboksen →</div>'}</div>
  </section>`;
}

function viewOss() {
  const me = Cloud.user() && Cloud.user().id;
  const it = ossData.items.filter(i => i.date === day && i.created_by !== me).sort((a, b) => (a.at == null ? 9999 : a.at) - (b.at == null ? 9999 : b.at));
  if (!it.length) return '';
  return `<div class="glass oss"><div class="osshead">💞 Oss ${day === todayKey() ? 'i dag' : ''}<span>${it.filter(i => i.done).length}/${it.length}</span></div>
    ${it.map(i => `<div class="irow ${i.done ? 'done' : ''}"><button class="check pink" data-a="ossitem" data-id="${i.id}" data-done="${i.done ? 1 : 0}">${i.done ? '✓' : ''}</button>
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
    <svg width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="${R}" class="trk"/><circle cx="32" cy="32" r="${R}" class="prg" stroke-dasharray="${L}" stroke-dashoffset="${L * (1 - pct)}"/></svg>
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
  const inbox = S.tasks.filter(t => !t.date && !t.done && !t.repeat && !t.someday);
  let body = '';
  if (side === 'inbox') {
    body = inbox.length ? inbox.map(t => `<div class="irow" draggable="true" data-id="${t.id}">
        <div class="body" data-a="edit" data-id="${t.id}"><div class="title">${esc(t.title)}</div><div class="meta">${fmtDur(t.min)}${t.project ? ' · #' + esc(t.project) : ''}</div></div>
        <button class="mini" data-a="plan" data-id="${t.id}" title="Planlegg denne dagen">＋</button></div>`).join('')
      : '<div class="empty">Tom innboks 🎉</div>';
  } else {
    if (lists === null) body = '<div class="empty">Henter lister …</div>';
    else if (!lists.length) body = '<div class="empty">Ingen delte lister ennå. Lag en i appen: Uke → Lister.</div>';
    else {
      const L = lists.find(l => l.id === openList) || lists[0];
      body = `<div class="tabs small">${lists.map(l => `<button class="${l.id === L.id ? 'on' : ''}" data-a="list" data-id="${l.id}">${esc(l.emoji || '')} ${esc(l.name)}</button>`).join('')}</div>
        <input id="addItem" placeholder="Legg til i ${esc(L.name)} …" data-list="${L.id}">
        ${L.items.map(i => `<div class="irow ${i.done ? 'done' : ''}"><button class="check" data-a="item" data-id="${i.id}" data-done="${i.done ? 1 : 0}">${i.done ? '✓' : ''}</button>
          <div class="body"><div class="title">${esc(i.title)}</div>${i.assignee ? `<div class="meta">${esc(i.assignee)} tar den</div>` : ''}</div></div>`).join('')}`;
    }
  }
  return `<aside class="side glass">
    <div class="tabs"><button class="${side === 'inbox' ? 'on' : ''}" data-a="side" data-k="inbox">Innboks${inbox.length ? ' · ' + inbox.length : ''}</button><button class="${side === 'lists' ? 'on' : ''}" data-a="side" data-k="lists">Delte lister</button></div>
    <div class="sidebody" data-drop="inbox">${body}</div>
  </aside>`;
}

function viewEdit(t) {
  return `<div class="modal" data-a="close"><div class="glass dlg" onclick="event.stopPropagation()">
    <input id="eTitle" class="big" value="${esc(t.title)}">
    <div class="grid">
      <label>Varighet (min)<input id="eMin" type="number" min="5" step="5" value="${t.min}"></label>
      <label>Dato<input id="eDate" type="date" value="${t.date || ''}"></label>
      <label>Fast tid<input id="eAt" type="time" value="${t.at != null ? clock(t.at) : ''}"></label>
      <label>Prosjekt<input id="eProj" value="${esc(t.project || '')}"></label>
    </div>
    <div class="row2"><label class="chk"><input id="eImp" type="checkbox" ${t.imp ? 'checked' : ''}> Viktig</label>${ossData.list ? `<label class="chk"><input id="eOss" type="checkbox" ${t.oss ? 'checked' : ''}> 💞 Del i Oss</label>` : ''}</div>
    <label>Notater<textarea id="eNotes" rows="4">${esc(t.notes || '')}</textarea></label>
    <div class="row2"><button class="btn" data-a="save" data-id="${t.id}">Lagre</button><button class="btn soft" data-a="close">Avbryt</button></div>
  </div></div>`;
}

let editing = null;
function render() {
  if (!Cloud.user() || !S) {
    app.innerHTML = Cloud.user() ? '<div class="login glass"><div class="logo">Dagplan</div><p class="muted">Henter planen din …</p></div>' : viewLogin();
    return;
  }
  const focusId = document.activeElement && document.activeElement.id;
  const val = focusId === 'add' ? $('#add').value : null;
  app.innerHTML = `<div class="top"><div class="logo">Dagplan</div><div id="status" class="muted">${esc(status)}</div>
      <button class="link" data-a="sync">Synk nå</button><button class="link" data-a="logout">${esc(Cloud.user().email)} · logg ut</button></div>
    <div class="cols">${viewDay()}${viewSide()}</div>${viewFocus()}${editing ? viewEdit(S.tasks.find(t => t.id === editing) || {}) : ''}`;
  if (focusId === 'add') { const i = $('#add'); i.value = val; i.focus(); }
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
    else if (a === 'logout') { Cloud.logout(); S = null; render(); }
    else if (a === 'sync') sync();
    else if (a === 'prev') { day = addDays(day, -1); render(); }
    else if (a === 'next') { day = addDays(day, 1); render(); }
    else if (a === 'today') { day = todayKey(); render(); }
    else if (a === 'day') { day = b.dataset.k; render(); }
    else if (a === 'add') addFromInput();
    else if (a === 'toggle') { const t = S.tasks.find(x => x.id === id); patch(id, { done: !t.done, doneAt: t.done ? null : Date.now() }); }
    else if (a === 'tomorrow') { patch(id, { date: addDays(day, 1), at: null }); toast('Flyttet til ' + DAYN[fromKey(addDays(day, 1)).getDay()]); }
    else if (a === 'inbox') { patch(id, { date: null, at: null }); toast('Lagt i innboksen'); }
    else if (a === 'plan') { patch(id, { date: day }); toast('Planlagt'); }
    else if (a === 'del') { change(s => Object.assign({}, s, { tasks: s.tasks.filter(t => t.id !== id) })); toast('Slettet'); }
    else if (a === 'edit') { editing = id; render(); setTimeout(() => $('#eTitle') && $('#eTitle').focus(), 0); }
    else if (a === 'close') { if (e.target === b) { editing = null; render(); } }
    else if (a === 'save') {
      const at = $('#eAt').value;
      patch(id, { title: $('#eTitle').value.trim() || 'Oppgave', min: Math.max(5, parseInt($('#eMin').value, 10) || 15), date: $('#eDate').value || null,
        at: at ? +at.slice(0, 2) * 60 + +at.slice(3, 5) : null, project: $('#eProj').value.trim().replace(/^#/, ''), imp: $('#eImp').checked, notes: $('#eNotes').value, oss: $('#eOss') ? $('#eOss').checked : !!(S.tasks.find(x => x.id === id) || {}).oss });
      editing = null; render();
    }
    else if (a === 'focus') startFocus(id);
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
  const t = makeTask(p, { title: p.title || v, date });
  change(s => Object.assign({}, s, { tasks: s.tasks.concat([t]) }));
  i.value = ''; i.focus(); toast(date ? 'Lagt til' : 'Lagt i innboksen');
}

app.addEventListener('keydown', async e => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'add') addFromInput();
  else if (e.target.id === 'email') $('[data-a="send"]').click();
  else if (e.target.id === 'code') $('[data-a="verify"]').click();
  else if (e.target.id === 'addItem' && e.target.value.trim()) { const v = e.target.value.trim(); e.target.value = ''; await Cloud.addItem(e.target.dataset.list, v); loadLists(); }
});
document.addEventListener('keydown', e => {
  if (!S || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) { if (e.key === 'Escape' && editing) { editing = null; render(); } return; }
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); $('#add') && $('#add').focus(); }
  else if (e.key === 'ArrowLeft') { day = addDays(day, -1); render(); }
  else if (e.key === 'ArrowRight') { day = addDays(day, 1); render(); }
  else if (e.key === 't') { day = todayKey(); render(); }
  else if (e.key === ' ' && focus) { e.preventDefault(); document.querySelector('[data-a=fpause]').click(); }
  else if (e.key === 'f' && !focus) { const P = planDay(S, todayKey(), {}); const t = P.placed.find(x => !x.done); if (t) startFocus(t.id); }
});

// Dra oppgaver mellom dager, til innboksen eller fra innboksen inn i dagen
app.addEventListener('dragstart', e => { const r = e.target.closest('[draggable][data-id]'); if (r) { e.dataTransfer.setData('text/plain', r.dataset.id); r.classList.add('drag'); } });
app.addEventListener('dragover', e => { const z = e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.add('over'); } });
app.addEventListener('dragleave', e => { const z = e.target.closest('[data-drop]'); if (z) z.classList.remove('over'); });
app.addEventListener('drop', e => {
  const z = e.target.closest('[data-drop]'); if (!z) return;
  e.preventDefault();
  const id = e.dataTransfer.getData('text/plain'); const k = z.dataset.drop;
  patch(id, k === 'inbox' ? { date: null, at: null } : { date: k });
  toast(k === 'inbox' ? 'Lagt i innboksen' : 'Flyttet');
});

window.addEventListener('focus', sync);
setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 30000);
setInterval(() => { if (S && !editing && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) render(); }, 60000);
render();
if (Cloud.user()) sync();
