import { duplicateProject, planRest } from './logic/projects';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addDays, cap, clock, dateLabel, diffDays, fmtDur, nowMin, todayKey, uid } from './logic/dates';
import { parseTask, repeatLabel } from './logic/parse';
import { applyOrder, fillGapOrder, habitTarget, planDay, visibleOrder } from './logic/plan';
import { distributeInbox, emptyState, ensureRepeats, habitStreak, makeTask, migrate, projName, seedState } from './logic/model';
import { haptic } from './native/haptics';
import { playSfx } from './native/sound';
import { celebrate } from './components/Celebrate';
import { HUES } from './theme';
import { fBreak, fExtend, fFinish, fPause, fReset, fSelect, fSetLen, fStart, liveRemain } from './logic/focus';
import { cancelFocusNotice, scheduleFocusNotice } from './native/notify';
import { estimateFor } from './logic/learn';
import { parseTimes, setCount, setSlot, timesPatch } from './logic/habits';
import { setCalShare, withPhoneCal } from './logic/phonecal';
import { findTemplate, planTemplate, putTemplate, templateFrom } from './logic/templates';
import { copyBefore, latestCopy } from './native/autobackup';
import { carryMode, scopeTasks, spreadTasks, pausePlan, unpausePlan } from './logic/week';

import { fmtClock as mmss } from './logic/focus';

import { STATE_KEY } from './keys';
import { stamp, undoDiff } from './logic/merge';

const LOCAL_KEYS = ['haptics', 'sfx', 'focusVolume', 'focusSound', 'lockNotice', 'autoUpdate', 'updateSkip', 'lastBuild', 'cloudUrl', 'cloudKey', 'hintsSeen', 'density'];
const dayLbl = k => (k == null ? 'innboksen' : k === todayKey() ? 'i dag' : k === addDays(todayKey(), 1) ? 'i morgen' : dateLabel(k));
const DayLbl = k => cap(dayLbl(k == null ? null : k)).replace('Innboksen', 'Innboks');
const spreadSay = r => (r.moved ? r.days.map(d => d.n + ' ' + dateLabel(d.key).slice(0, 3)).join(' · ') : 'Fant ikke ledig plass') + (r.inbox ? ' · ' + r.inbox + ' i innboksen' : '');
const localOnly = S => { const o = {}; LOCAL_KEYS.forEach(k => { if (S && S[k] !== undefined) o[k] = S[k]; }); return o; };
export const KEY = STATE_KEY;
const Ctx = createContext(null);

/** Klokkeslettet følger med til en ny dag. I innboksen, eller når tiden er forbi i dag, blir oppgaven løs. */
function keepAt(t, date) {
  if (t.at == null || !date) return null;
  const d = new Date();
  return date === todayKey() && t.at < d.getHours() * 60 + d.getMinutes() ? null : t.at;
}

/** Sletter du en gjentatt oppgave, skal den dagen hoppes over – ellers dukker den opp igjen. */
function withSkips(tasks, ids) {
  const by = {};
  tasks.forEach(t => { if (t.tplId && ids.indexOf(t.id) >= 0) (by[t.tplId] = by[t.tplId] || []).push(t.occ || t.date); });
  return tasks.map(t => (by[t.id] ? Object.assign({}, t, { skip: (t.skip || []).concat(by[t.id]) }) : t));
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(null);
  const [toast, setToast] = useState(null);
  const [events, setEvents] = useState([]);
  const undoRef = useRef([]); // de siste stegene, nyeste sist: { s: tilstand, at }
  const saveT = useRef(null), unread = useRef(false);
  const toastT = useRef(null);
  const stateRef = useRef(null);
  stateRef.current = state;

  useEffect(() => {
    (async () => {
      let raw = null;
      // Et lager som er låst et øyeblikk er ikke det samme som en ødelagt plan: prøv noen ganger til
      const read = async i => { try { return await AsyncStorage.getItem(KEY); } catch (e) { if (i >= 3) throw e; await new Promise(r => setTimeout(r, 250 * (i + 1))); return read(i + 1); } };
      try {
        raw = await read(0);
        setState(raw ? migrate(JSON.parse(raw)) : seedState());
      } catch (e) {
        if (raw) await AsyncStorage.setItem(KEY + ':skadet', raw).catch(() => {}); // kan kanskje reddes senere
        // Planen kunne ikke leses (ødelagt, eller for stor for telefonens lager): bruk den siste kopien før vi begynner på nytt
        const d = await latestCopy();
        unread.current = !d; // uten kopi: ikke skriv over planen med eksemplene
        setState(d ? migrate(d) : seedState());
        if (d) setTimeout(() => say('Planen kunne ikke leses. Hentet den siste kopien på telefonen.'), 1200);
      }
    })();
  }, []);

  useEffect(() => {
    if (!state || (unread.current && !state.onboarded)) return;
    clearTimeout(saveT.current);
    saveT.current = setTimeout(() => { AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {}); }, 350);
  }, [state]);

  // Widgeten kan krysse av oppgaver mens appen ligger i bakgrunnen – hent inn endringer når appen åpnes igjen.
  useEffect(() => {
    const sub = AppState.addEventListener('change', async s => {
      if (s !== 'active') return;
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (!raw) return;
        const disk = JSON.parse(raw);
        if (stateRef.current && disk.updatedAt > (stateRef.current.updatedAt || 0) && disk.fromWidget) { const n = migrate(Object.assign(disk, { fromWidget: false })); stateRef.current = n; setState(n); }
        else if (stateRef.current) { const n = ensureRepeats(stateRef.current); if (n !== stateRef.current) { stateRef.current = n; setState(n); } }
      } catch (e) {}
    });
    return () => sub.remove();
  }, []);

  // Tilstanden oppdateres med en gang (stateRef), ikke først ved neste tegning.
  // Ellers kan to handlinger rett etter hverandre regne på gammel tilstand – f.eks. føre en fokusøkt to ganger.
  const apply = useCallback(fn => { const s = stateRef.current, n = fn(s); if (!n || n === s) return; stateRef.current = n; setState(n); }, []);
  const set = useCallback(fn => apply(s => {
    if (!s) return s;
    const n = typeof fn === 'function' ? fn(s) : fn;
    return n === s ? s : Object.assign({}, stamp(s, n), { updatedAt: Date.now() });
  }), [apply]);

  // Et angre-steg er { s: før, after: etter }. «Etter» settes når handlingen er ferdig (for draing: når meldingen kommer)
  const seal = () => { const u = undoRef.current[undoRef.current.length - 1]; if (u) Promise.resolve().then(() => { u.after = stateRef.current; }); };
  const say = useCallback((text, undo, act) => {
    if (undo) seal();
    clearTimeout(toastT.current);
    setToast({ text, undo: !!undo, act: act || null, id: uid() });
    toastT.current = setTimeout(() => setToast(null), undo || act ? 4500 : 2600);
  }, []);

  const snap = () => { undoRef.current = undoRef.current.filter(x => Date.now() - x.at < 120000).concat([{ s: stateRef.current, after: null, at: Date.now() }]).slice(-10); seal(); };

  const A = useMemo(() => {
    const opts = () => ({ events });
    const mapTasks = fn => set(s => Object.assign({}, s, { tasks: s.tasks.map(fn) }));
    const patch = (id, p) => mapTasks(t => (t.id === id ? Object.assign({}, t, typeof p === 'function' ? p(t) : p) : t));
    const task = id => (stateRef.current ? stateRef.current.tasks.find(t => t.id === id) : null);

    const api = {
      opts,
      undo() {
        const top = undoRef.current.pop(); if (!top) return;
        set(s => undoDiff(top.s, top.after || s, s)); haptic('light');
        const f = stateRef.current.focus; if (f && f.running) api._notice(f); // alarmen ble tatt bort da oppgaven ble krysset av
        // Flere steg bakover så lenge det finnes noe å ta tilbake
        say('Angret', undoRef.current.length > 0 && Date.now() - undoRef.current[undoRef.current.length - 1].at < 120000);
      },
      addFromText(text, ctx) {
        const p = parseTask(text, todayKey());
        // Det du har valgt med et trykk (forslag, varighet, dag …) går foran det teksten sier
        if (ctx.over) { Object.assign(p, ctx.over); if (ctx.over.date !== undefined) { p.inbox = ctx.over.date === null; if (p.inbox) p.at = null; } }
        p.project = projName(stateRef.current, p.project);
        const title = p.title || 'Ny oppgave';
        // Ingen varighet skrevet? Bruk det appen har lært at slike oppgaver faktisk tar.
        let learned = null;
        if (p.min == null && stateRef.current.settings.learn !== false) {
          learned = estimateFor(stateRef.current, title);
          // Bare når oppgaven er den samme. «Lignende» er for usikkert til å settes uten å spørre.
          if (learned && learned.kind === 'similar') learned = null;
          if (learned) p.min = learned.min;
        }
        let date = p.inbox ? null : p.date !== undefined ? p.date : ctx.inbox ? null : ctx.date || todayKey();
        if (p.repeat) {
          const n0 = new Date(), gone = p.at != null && p.at < n0.getHours() * 60 + n0.getMinutes();
          const tpl = makeTask(p, { title, repeat: p.repeat, start: p.date && p.date > todayKey() ? p.date : gone ? addDays(todayKey(), 1) : todayKey(), date: null });
          snap();
          set(s => ensureRepeats(Object.assign({}, s, { tasks: s.tasks.concat([tpl]) })));
          say('Gjentas ' + repeatLabel(p.repeat) + (gone ? ' fra i morgen' : '') + ': ' + title, true);
          haptic('light');
          return null;
        }
        const t = makeTask(p, { title, date });
        if (ctx.project && !t.project) t.project = ctx.project;
        if (ctx.pid || p.pid) t.pid = ctx.pid || p.pid;
        if (p.due) t.due = p.due;
        snap();
        set(s => Object.assign({}, s, { tasks: s.tasks.concat([t]) }));
        haptic('light');
        if (date) {
          const pl = planDay(stateRef.current, date, opts()).placed.find(x => x.id === t.id);
          const where = date === ctx.date ? '' : DayLbl(date) + ': ';
          const P = planDay(stateRef.current, date, opts());
          // Kolliderer den med en annen avtale? Si fra med en gang.
          const hit = pl && pl.pinned ? P.placed.filter(x => x.id !== t.id && x.pinned && !x.done).concat(P.fixed.filter(x => x.type === 'event')).find(x => x.s < pl.e && x.e > pl.s) : null;
          const late = pl && !pl.pinned && pl.over;
          say(hit ? title + ' kolliderer med ' + hit.title + ' ' + clock(hit.s) + '–' + clock(hit.e)
            : late ? title + ' får ikke plass i arbeidsdagen · ' + clock(pl.s)
              : (where || 'La til ') + title + (pl ? ' · ' + clock(pl.s) : '') + (learned ? ' · ' + fmtDur(learned.min) + ' (som sist)' : ''), true, Math.abs(diffDays(todayKey(), date)) > 6 ? { label: 'Åpne', date } : null);
        } else say('I innboksen: ' + title + (learned ? ' · ' + fmtDur(learned.min) + ' (som sist)' : ''), true);
        return t.id;
      },
      patch,
      /** Oppgaver som er ferdige, slettet eller borte skal ikke fortsette å telle. Tiden som er brukt, føres i loggen. */
      _release(ids) {
        const s0 = stateRef.current, f = s0.focus;
        if (s0.timer && ids.indexOf(s0.timer.taskId) >= 0 && !s0.tasks.some(t => t.id === s0.timer.taskId && t.done)) api.stopTimer(true);
        if (!f || !f.taskId || ids.indexOf(f.taskId) < 0) return;
        const r = fPause(f, Date.now()), saved = Object.assign({}, r.focus.saved || {}); delete saved[f.taskId];
        api._focusApply({ focus: Object.assign({}, r.focus, { taskId: null, running: false, remain: f.len * 60, startRemain: f.len * 60, mode: 'focus', done: null, saved }), logSec: r.logSec });
        cancelFocusNotice();
      },
      setMin(id, m) { const t = task(id); if (!t || t.min === m) return; snap(); patch(id, { min: m }); say(t.title + ' · ' + fmtDur(m), true); },
      toggleDone(id, keepFocus) {
        const t = task(id); if (!t) return;
        const s0 = stateRef.current;
        snap();
        if (!keepFocus && !t.done && s0.focus.taskId === id && s0.focus.mode !== 'break') api._release([id]);
        let extra = 0;
        if (!t.done && s0.timer && s0.timer.taskId === id) extra = Math.round((Date.now() - s0.timer.start) / 60000);
        set(s => Object.assign({}, s, {
          timer: !t.done && s.timer && s.timer.taskId === id ? null : s.timer,
          focusLog: extra > 0 ? (s.focusLog || []).concat([{ id: uid(), date: todayKey(), min: extra, taskId: id, at: Date.now(), kind: 'timer' }]).slice(-1500) : s.focusLog,
          tasks: s.tasks.map(x => (x.id === id ? Object.assign({}, x, { done: !x.done, doneAt: !x.done ? Date.now() : null, actual: (x.actual || 0) + extra }, !x.done ? Object.assign({ waiting: null }, x.date ? {} : { date: todayKey(), fromInbox: true, someday: false }) : x.fromInbox ? { date: null, fromInbox: undefined } : {}) : x))
        }));
        if (!t.done) { haptic('success'); say('Ferdig: ' + t.title, true); if (stateRef.current.settings.sfx !== false) playSfx('tick'); api._milestoneDay(); } else { haptic('light'); say('Åpnet igjen: ' + t.title, true); }
      },
      moveTask(id, date) {
        const t = task(id); snap();
        patch(id, x => ({ date, at: keepAt(x, date), order: Date.now(), moves: (x.moves || 0) + (x.date && (date == null || date > x.date) ? 1 : 0), someday: false }));
        haptic('medium');
        const at = t ? keepAt(t, date) : null;
        say(DayLbl(date) + (at != null ? ' kl. ' + clock(at) : '') + ': ' + (t ? t.title : ''), true);
      },
      deleteTask(id) {
        const t = task(id); if (!t) return; snap(); api._release([id]);
        set(s => Object.assign({}, s, {
          tasks: s.tasks.filter(x => x.id !== id).map(x => (t.tplId && x.id === t.tplId ? Object.assign({}, x, { skip: (x.skip || []).concat([t.occ || t.date]) }) : x))
        }));
        haptic('medium'); say('Slettet: ' + t.title, true);
      },
      reorder(key, ids) { set(s => applyOrder(s, key, ids)); },
      materialize(key) { snap(); set(s => applyOrder(s, key, visibleOrder(s, key, opts()))); },
      setDay(key, p) { set(s => Object.assign({}, s, { days: Object.assign({}, s.days, { [key]: Object.assign({}, (s.days || {})[key] || {}, p) }) })); },
      setSetting(k, v) { set(s => Object.assign({}, s, { settings: Object.assign({}, s.settings, { [k]: v }) })); },
      moveStep(id, key, dir) {
        const s0 = stateRef.current;
        const ids = visibleOrder(s0, key, opts());
        const i = ids.indexOf(id), j = i + dir;
        if (i < 0 || j < 0 || j >= ids.length) { say(dir < 0 ? 'Den ligger allerede først' : 'Den ligger allerede sist'); return; }
        const n = ids.slice(); n[i] = ids[j]; n[j] = id;
        snap();
        const s2 = applyOrder(s0, key, n);
        set(() => s2);
        const p = planDay(s2, key, opts()).placed.find(t => t.id === id);
        haptic('light');
        say((dir < 0 ? 'Flyttet tidligere' : 'Flyttet senere') + (p ? ' · starter ' + clock(p.s) : ''), true);
      },
      fillGap(key, gapEnd, candId) {
        const s0 = stateRef.current; const c = task(candId); if (!c) return;
        snap();
        set(() => applyOrder(s0, key, fillGapOrder(s0, key, gapEnd, candId, opts())));
        haptic('light'); say('Fylte hullet med ' + c.title, true);
      },
      split(id) {
        const t = task(id); if (!t) return; snap();
        const half = Math.max(5, Math.round(t.min / 2 / 5) * 5);
        set(s => {
          const i = s.tasks.findIndex(x => x.id === id); const arr = s.tasks.slice();
          arr[i] = Object.assign({}, t, { min: half, title: t.title + ' (1/2)' });
          arr.splice(i + 1, 0, Object.assign({}, t, { id: uid(), min: Math.max(5, t.min - half), title: t.title + ' (2/2)', done: false, doneAt: null, actual: 0, at: null, order: (t.order || 0) + 0.5, subs: [], after: t.id, tplId: null, occ: undefined, bookingId: undefined, files: undefined }));
          return Object.assign({}, s, { tasks: arr });
        });
        say('Delt i to økter', true);
      },
      setRepeat(id, repeat) {
        const t = task(id); if (!t) return; snap();
        if (t.tplId) {
          if (!repeat) {
            set(s => Object.assign({}, s, { tasks: s.tasks.filter(x => x.id !== t.tplId && !(x.tplId === t.tplId && !x.done && x.date > t.date)).map(x => (x.id === id ? Object.assign({}, x, { tplId: null }) : x)) }));
            say('Gjentakelse stoppet', true);
          } else {
            set(s => ensureRepeats(Object.assign({}, s, { tasks: s.tasks.filter(x => !(x.tplId === t.tplId && !x.done && x.date > t.date)).map(x => (x.id === t.tplId ? Object.assign({}, x, { repeat }) : x)) })));
            say('Gjentakelse endret', true);
          }
          return;
        }
        if (!repeat) return;
        const tpl = Object.assign({}, t, { id: uid(), repeat, start: t.date || todayKey(), date: null, done: false, doneAt: null, actual: 0, moves: 0, hist: undefined, carriedFrom: undefined, waiting: null, due: null, after: null, bookingId: undefined, src: undefined, tplId: null, skip: [t.date || todayKey()] });
        set(s => ensureRepeats(Object.assign({}, s, { tasks: s.tasks.map(x => (x.id === id ? Object.assign({}, x, { tplId: tpl.id, occ: x.date || todayKey(), date: x.date || todayKey() }) : x)).concat([tpl]) })));
        say('Gjentas ' + repeatLabel(repeat), true);
      },
      fillRepeats(days) { set(s => ensureRepeats(s, days)); },
      /** Endringen på denne runden gjelder også malen og alle senere runder som ikke er gjort. */
      applySeries(id) {
        const t = task(id); if (!t || !t.tplId) return; snap();
        const p = {}; ['title', 'min', 'at', 'project', 'imp', 'remind', 'alarm', 'notes'].forEach(k => { p[k] = t[k]; });
        mapTasks(x => (x.id === t.tplId || (x.tplId === t.tplId && !x.done && x.date > t.date) ? Object.assign({}, x, p) : x));
        haptic('success'); say('Endret for alle framtidige', true);
      },
      startTimer(id) {
        const t = task(id);
        set(s => {
          let tasks = s.tasks, focusLog = s.focusLog;
          if (s.timer && s.timer.taskId !== id) {
            const m = Math.round((Date.now() - s.timer.start) / 60000);
            tasks = tasks.map(x => (x.id === s.timer.taskId ? Object.assign({}, x, { actual: (x.actual || 0) + m }) : x));
            if (m > 0) focusLog = (focusLog || []).concat([{ id: uid(), date: todayKey(), min: m, taskId: s.timer.taskId, at: Date.now(), kind: 'timer' }]).slice(-1500);
          }
          return Object.assign({}, s, { tasks, focusLog, timer: { taskId: id, start: Date.now() } });
        });
        haptic('light'); say('Tidtaking: ' + (t ? t.title : ''));
      },
      stopTimer(quiet) {
        const s0 = stateRef.current; if (!s0.timer) return;
        const m = Math.max(0, Math.round((Date.now() - s0.timer.start) / 60000));
        const id = s0.timer.taskId;
        set(s => Object.assign({}, s, { timer: null, tasks: s.tasks.map(x => (x.id === id ? Object.assign({}, x, { actual: (x.actual || 0) + m }) : x)),
          focusLog: m > 0 ? (s.focusLog || []).concat([{ id: uid(), date: todayKey(), min: m, taskId: id, at: Date.now(), kind: 'timer' }]).slice(-1500) : s.focusLog }));
        if (!quiet) say('Logget ' + fmtDur(m));
      },
      logFocus(id, min) {
        if (min <= 0) return;
        set(s => Object.assign({}, s, {
          focusLog: (s.focusLog || []).concat([{ id: uid(), date: todayKey(), min, taskId: id, at: Date.now() }]).slice(-1500),
          tasks: s.tasks.map(x => (x.id === id ? Object.assign({}, x, { actual: (x.actual || 0) + min }) : x))
        }));
      },
      // ---- fokus (husker fremdrift per oppgave) ----
      _focusApply(r, extra) {
        const s0 = stateRef.current;
        const tid = s0.focus.taskId;
        const sec = r.logSec || 0;
        set(s => {
          let n = Object.assign({}, s, { focus: r.focus }, extra || {});
          if (Math.abs(sec) >= 5 && tid) {
            const min = Math.round(sec / 6) / 10;
            n.focusLog = (s.focusLog || []).concat([{ id: uid(), date: todayKey(), min, taskId: tid, at: Date.now(), kind: sec < 0 ? 'manual' : undefined }]).slice(-1500);
            n.tasks = n.tasks.map(x => (x.id === tid ? Object.assign({}, x, { actual: Math.max(0, Math.round(((x.actual || 0) + min) * 10) / 10) }) : x));
            if (r.focus.mode === 'focus') n.focus = Object.assign({}, n.focus, { streak: (r.focus.streak || 0) + (r.breakMin != null ? 0 : sec) });
          }
          return n;
        });
      },
      _notice(f) {
        const S = stateRef.current.settings;
        const t = task(f.taskId);
        const br = f.mode === 'break';
        scheduleFocusNotice(liveRemain(f, Date.now()), br ? 'Pausen er over' : 'Fokusøkt ferdig', br ? 'Klar for neste økt?' : (t ? t.title + ' · ' + f.len + ' min' : 'Bra jobba'),
          { mode: S.focusAlarm || 'alarm', half: !br && S.focusHalf, five: !br && S.focusFive, total: f.len * 60 });
      },
      focusSelect(id, autostart) {
        const s0 = stateRef.current; const t = task(id);
        const r = fSelect(s0.focus, t, Date.now(), s0.settings.focusLen);
        if (autostart) r.focus = fStart(r.focus, Date.now());
        api._focusApply(r);
        cancelFocusNotice();
        if (autostart) api._notice(r.focus);
        if (r.savedPrev) { const pt = task(r.savedPrev.id); say('Lagret ' + mmss(r.savedPrev.remain) + ' igjen på ' + (pt ? pt.title : 'forrige')); }
        else if (r.resumed) say('Fortsetter der du slapp · ' + mmss(r.focus.remain) + ' igjen');
        else if (autostart) say('Fokus startet · ' + r.focus.len + ' min på ' + (t ? t.title : 'oppgaven'));
        haptic(autostart ? 'medium' : 'select');
      },
      /** Start/pause fokus rett fra en oppgave – uten å forlate skjermen du står på. */
      focusTask(id) {
        const f = stateRef.current.focus;
        if (f.taskId === id && f.mode === 'focus') { api.focusToggle(); return; }
        api.focusSelect(id, true);
      },
      focusStart() {
        const f = fStart(stateRef.current.focus, Date.now());
        api._focusApply({ focus: Object.assign({}, f, { done: null }), logSec: 0 });
        api._notice(f);
        haptic('medium');
      },
      focusPause() { api._focusApply(fPause(stateRef.current.focus, Date.now())); cancelFocusNotice(); haptic('light'); },
      focusToggle() { if (stateRef.current.focus.running) api.focusPause(); else api.focusStart(); },
      focusReset() { const p = fPause(stateRef.current.focus, Date.now()); api._focusApply({ focus: fReset(p.focus), logSec: p.logSec }); cancelFocusNotice(); },
      focusSetLen(m) {
        const s0 = stateRef.current;
        const was = s0.focus.running;
        const p = fPause(s0.focus, Date.now());
        let f = fSetLen(p.focus, Math.max(1, Math.min(600, m)));
        if (was) f = fStart(f, Date.now());
        api._focusApply({ focus: f, logSec: p.logSec });
        cancelFocusNotice(); if (was) api._notice(f);
        haptic('select');
      },
      /** Dra i fokus-ringen: sett hvor mye av økten som er brukt. Forskjellen føres i tidsloggen. */
      focusSetElapsed(sec) {
        const s0 = stateRef.current, f0 = s0.focus, now = Date.now();
        const was = f0.running;
        const p = fPause(f0, now);
        const total = p.focus.len * 60;
        const oldRemain = p.focus.remain;
        const newRemain = Math.max(0, Math.min(total, Math.round(total - sec)));
        let f = Object.assign({}, p.focus, { remain: newRemain, startRemain: newRemain });
        if (was && newRemain > 0) f = fStart(f, now);
        api._focusApply({ focus: f, logSec: p.focus.mode === 'focus' ? p.logSec + (oldRemain - newRemain) : 0 });
        cancelFocusNotice(); if (was && newRemain > 0) api._notice(f);
        say(newRemain > 0 ? 'Brukt ' + mmss(total - newRemain) + ' · ' + mmss(newRemain) + ' igjen' : 'Hele økten er brukt');
      },
      focusExtend(m) {
        const f = fExtend(Object.assign({}, stateRef.current.focus, { done: null }), m, Date.now());
        api._focusApply({ focus: f, logSec: 0 }); api._notice(f); haptic('medium');
        say(m + ' minutter til – du klarer det');
      },
      focusBreak(m) {
        const r = fBreak(Object.assign({}, stateRef.current.focus, { done: null }), m, Date.now());
        api._focusApply(r); api._notice(r.focus); haptic('medium');
      },
      /** Oppgaven er ferdig: logg tiden, kryss av og gå rett videre til neste (valgfritt med autostart). */
      focusCompleteTask(nextId, autostart) {
        const s0 = stateRef.current, now = Date.now();
        const curId = s0.focus.taskId;
        const p = fPause(s0.focus, now);
        const saved = Object.assign({}, p.focus.saved || {}); if (curId) delete saved[curId];
        const f = Object.assign({}, p.focus, { saved, remain: p.focus.len * 60, startRemain: p.focus.len * 60, done: null, mode: 'focus' });
        api._focusApply({ focus: f, logSec: p.logSec });
        cancelFocusNotice();
        const ct = task(curId);
        if (ct && !ct.done) api.toggleDone(curId, true); // tiden er alt ført over
        const nt = nextId ? task(nextId) : null;
        if (nt) {
          const sel = fSelect(f, nt, now, s0.settings.focusLen);
          if (autostart) sel.focus = fStart(sel.focus, now);
          set(s => Object.assign({}, s, { focus: sel.focus }));
          if (autostart) api._notice(sel.focus);
          say((autostart ? 'Videre til ' : 'Neste opp: ') + nt.title + ' · ' + mmss(sel.focus.remain));
        } else set(s => Object.assign({}, s, { focus: Object.assign({}, f, { taskId: null }) }));
      },
      /** Hvor mye tid som er brukt på en oppgave akkurat nå (logget + tidtaker + fokus som går). */
      usedNow(id) {
        const s0 = stateRef.current, t = task(id); if (!t) return 0;
        let m = t.actual || 0;
        if (s0.timer && s0.timer.taskId === id) m += (Date.now() - s0.timer.start) / 60000;
        if (s0.focus.taskId === id && s0.focus.mode === 'focus') m += fPause(s0.focus, Date.now()).logSec / 60;
        return Math.round(m);
      },
      /**
       * Sett brukt tid manuelt (f.eks. glemte å starte telleren) og ev. merk som ferdig.
       * Stopper tidtaker og fokus på oppgaven uten å legge til mer tid – verdien du valgte er fasit.
       */
      setUsed(id, min, done) {
        const s0 = stateRef.current, t = task(id); if (!t) return;
        snap();
        // Rettelsen føres i tidsloggen, så loggen og oppgavens tid alltid stemmer overens
        const before = (t.actual || 0) + (s0.focus.taskId === id ? fPause(s0.focus, Date.now()).logSec / 60 : 0) + (s0.timer && s0.timer.taskId === id ? (Date.now() - s0.timer.start) / 60000 : 0);
        const delta = Math.round(min - before);
        if (delta) set(s => Object.assign({}, s, { focusLog: (s.focusLog || []).concat([{ id: uid(), date: todayKey(), min: delta, taskId: id, at: Date.now(), kind: 'manual' }]).slice(-1500) }));
        const onFocus = s0.focus.taskId === id;
        if (onFocus) cancelFocusNotice();
        set(s => {
          let focus = s.focus;
          const saved = Object.assign({}, focus.saved || {}); delete saved[id];
          if (onFocus) focus = Object.assign({}, focus, { running: false, taskId: null, remain: focus.len * 60, startRemain: focus.len * 60, saved, done: null, mode: 'focus' });
          else focus = Object.assign({}, focus, { saved });
          return Object.assign({}, s, {
            focus,
            timer: s.timer && s.timer.taskId === id ? null : s.timer,
            tasks: s.tasks.map(x => (x.id === id ? Object.assign({}, x, { actual: Math.max(0, Math.round(min)) }, done && !x.done ? { done: true, doneAt: Date.now() } : {}) : x))
          });
        });
        haptic(done ? 'success' : 'light');
        say((done && !t.done ? 'Ferdig: ' + t.title + ' · ' : 'Brukt tid: ') + fmtDur(Math.round(min)), true);
      },
      focusAck() { set(s => Object.assign({}, s, { focus: Object.assign({}, s.focus, { done: null }) })); },
      focusFinish(natural) {
        const s0 = stateRef.current;
        if (!natural && !s0.focus.running && s0.focus.remain >= s0.focus.len * 60 && s0.focus.mode === 'focus') { say('Økten er ikke startet ennå'); return; }
        const wasBreak = s0.focus.mode === 'break';
        const prevLen = s0.focus.len;
        const r = fFinish(s0.focus, Date.now(), s0.settings.breaks);
        if (natural) r.focus = Object.assign({}, r.focus, { done: { taskId: s0.focus.taskId, wasBreak, min: prevLen, breakMin: r.breakMin || 0, at: Date.now() } });
        api._focusApply(r);
        if (!natural) cancelFocusNotice();
        haptic('success');
        if (natural) return;
        if (wasBreak) say('Pausen er over – klar for neste økt');
        else if (r.breakMin) say('Godt jobba – ta ' + r.breakMin + ' min pause');
        else say('Økt ferdig · ' + fmtDur(r.logSec / 60) + ' logget');
      },
      focusCheck() {
        const f = stateRef.current && stateRef.current.focus;
        if (f && f.running && liveRemain(f, Date.now()) === 0) api.focusFinish(true);
      },
      addSub(id, text) { if (!text.trim()) return; patch(id, t => ({ subs: (t.subs || []).concat([{ id: uid(), t: text.trim(), done: false }]) })); },
      toggleSub(id, sid) { patch(id, t => ({ subs: (t.subs || []).map(x => (x.id === sid ? Object.assign({}, x, { done: !x.done }) : x)) })); haptic('light'); },
      delSub(id, sid) { patch(id, t => ({ subs: (t.subs || []).filter(x => x.id !== sid) })); },
      saveTemplate(name, key) {
        const src = stateRef.current.tasks.filter(t => t.date === key && !t.repeat && !t.tplId);
        if (!src.length) { say('Ingen oppgaver å lagre'); return; }
        const tpl = { id: uid(), name: (name || '').trim() || 'Min dag', tasks: src.map(t => ({ title: t.title, min: t.min, project: t.project, imp: t.imp, at: t.at, notes: t.notes, subs: (t.subs || []).map(x => x.t) })) };
        set(s => Object.assign({}, s, { templates: (s.templates || []).concat([tpl]) }));
        say('Mal lagret: ' + tpl.name + ' · ' + tpl.tasks.length + ' oppgaver');
        haptic('success');
      },
      applyTemplate(id, key) {
        const tpl = (stateRef.current.templates || []).find(x => x.id === id);
        if (!tpl) return;
        snap();
        const now = Date.now();
        const add = tpl.tasks.map((p, i) => makeTask(p, { date: key, at: p.at != null ? p.at : null, notes: p.notes || '', order: now + i, subs: (p.subs || []).map(t => ({ id: uid(), t, done: false })) }));
        set(s => Object.assign({}, s, { tasks: s.tasks.concat(add) }));
        say(tpl.name + ': ' + add.length + ' oppgaver lagt inn', true);
        haptic('success');
      },
      /** Lagrer oppgaver (et prosjekt eller et utvalg) som en mal med steg. */
      saveTemplateFrom(ids, name) {
        if (!ids.length) { say('Velg minst én oppgave'); return null; }
        const tpl = templateFrom(stateRef.current, ids, name);
        snap(); set(s => putTemplate(s, tpl));
        haptic('success'); say('Mal lagret: ' + tpl.name + ' · ' + ids.length + ' steg', true);
        return tpl.id;
      },
      /** Setter inn en mal. o: { start, project, spread, skip } – se planTemplate. Gir prosjektnavnet, eller null. */
      insertTemplate(id, o) {
        const tpl = findTemplate(stateRef.current, id); if (!tpl) return null;
        const r = planTemplate(stateRef.current, tpl, Object.assign({}, o, { opts: opts() }));
        if (!r.tasks.length) { say('Velg minst ett steg'); return null; }
        snap(); set(() => r.state); haptic('success');
        say(tpl.name + ': ' + r.tasks.length + ' steg lagt inn, ' + (r.first === r.last ? dayLbl(r.first) : 'ferdig ' + dayLbl(r.last)), true, { label: 'Åpne', date: r.first });
        return r.project || null;
      },
      deleteTemplate(id) { snap(); say('Mal slettet', true); set(s => Object.assign({}, s, { templates: (s.templates || []).filter(x => x.id !== id) })); },
      addHabit(text) {
        const mt = parseTimes(text), p = parseTask(mt ? mt.text : text);
        const used = (stateRef.current.habits || []).map(x => x.color);
        const free = HUES.find(x => !used.includes(x.key)) || HUES[(stateRef.current.habits || []).length % HUES.length];
        const h = { id: uid(), name: p.title || text.trim(), icon: 'leaf', color: free.key, target: 1, unit: '', at: p.at, min: p.at != null ? (p.min || 30) : (p.min || 0), log: {}, repeat: p.repeat };
        if (mt) Object.assign(h, timesPatch(h, mt.times.map(at => ({ id: uid(), at, remind: true }))));
        set(s => Object.assign({}, s, { habits: s.habits.concat([h]) }));
        haptic('light'); say('Ny vane: ' + h.name + (mt ? ' · ' + mt.times.map(clock).join(' og ') : h.at != null ? ' · i tidslinja ' + clock(h.at) : ''));
      },
      habitSet(id, key, n) {
        const h0 = stateRef.current.habits.find(h => h.id === id);
        const before = h0 ? habitStreak(h0) : 0;
        const now = key === todayKey() ? nowMin() : null;
        set(s => Object.assign({}, s, { habits: s.habits.map(h => (h.id === id ? setCount(h, key, Math.max(0, Math.min(Math.max(h.target, habitTarget(h, key)), n)), now) : h)) }));
        api._milestone(id, before);
      },
      /** Ett bestemt tidspunkt på en vane med flere (tur morgen og kveld). */
      habitSlot(id, key, slot, on) {
        const h0 = stateRef.current.habits.find(h => h.id === id); if (!h0) return;
        const before = habitStreak(h0);
        set(s => Object.assign({}, s, { habits: s.habits.map(h => (h.id === id ? setSlot(h, key, slot, on) : h)) }));
        haptic(on ? 'success' : 'light');
        api._milestone(id, before);
      },
      _milestone(id, before) {
        // Milepæler: 7, 30, 100, 365 dager på rad
        setTimeout(() => {
          const h1 = stateRef.current.habits.find(h => h.id === id); if (!h1) return;
          const after = habitStreak(h1);
          if (after > before && [7, 30, 50, 100, 200, 365].indexOf(after) >= 0) { celebrate('confetti'); say(after + ' dager på rad med ' + h1.name + '! 🔥'); haptic('success'); }
        }, 50);
      },
      /** Fri-dag: vanene gjelder ikke denne dagen, så rekkene brytes ikke. */
      dayOff(key, on) {
        set(s => Object.assign({}, s, { habits: s.habits.map(h => Object.assign({}, h, { off: on ? (h.off || []).filter(k => k !== key).concat([key]) : (h.off || []).filter(k => k !== key) })) }));
        say(on ? 'Fri-dag – rekkene dine er trygge' : 'Fri-dag fjernet'); haptic('select');
      },
      setMood(key, v) { set(s => Object.assign({}, s, { mood: Object.assign({}, s.mood || {}, { [key]: v }) })); haptic('select'); },
      // ---- Tidslogg ----
      logAdd(taskId, min, date, at, kind) {
        if (!min) return;
        set(s => Object.assign({}, s, {
          focusLog: (s.focusLog || []).concat([{ id: uid(), date: date || todayKey(), min, taskId, at: at || Date.now(), kind: kind || 'manual' }]).slice(-1500),
          tasks: s.tasks.map(x => (x.id === taskId ? Object.assign({}, x, { actual: Math.max(0, Math.round(((x.actual || 0) + min) * 10) / 10) }) : x))
        }));
      },
      /** Sett brukt tid uten beskjed. Forskjellen føres i tidsloggen, på dagen arbeidet hørte til. */
      setActual(id, min, date) { const t = task(id); if (t) api.logAdd(id, Math.round(min - (t.actual || 0)), date || t.date || todayKey(), t.doneAt || Date.now(), 'manual'); },
      logEdit(entry, min) {
        const d = min - entry.min; if (!d) return;
        set(s => Object.assign({}, s, {
          focusLog: (s.focusLog || []).map(f => (f === entry || (f.at === entry.at && f.taskId === entry.taskId) ? Object.assign({}, f, { min }) : f)),
          tasks: s.tasks.map(x => (x.id === entry.taskId ? Object.assign({}, x, { actual: Math.max(0, Math.round(((x.actual || 0) + d) * 10) / 10) }) : x))
        }));
      },
      logDelete(entry) {
        snap();
        set(s => Object.assign({}, s, {
          focusLog: (s.focusLog || []).filter(f => !(f === entry || (f.at === entry.at && f.taskId === entry.taskId))),
          tasks: s.tasks.map(x => (x.id === entry.taskId ? Object.assign({}, x, { actual: Math.max(0, Math.round(((x.actual || 0) - entry.min) * 10) / 10) }) : x))
        }));
        say('Fjernet ' + fmtDur(entry.min) + ' fra loggen', true);
      },
      /** «Glemt å starte?»: start fokus nå med tiden som allerede har gått telt med. */
      startLate(id, min) {
        if (min > 0) api.logAdd(id, min, todayKey(), Date.now(), 'manual');
        api.focusSelect(id, true);
        say('Startet med ' + fmtDur(min) + ' allerede telt');
      },
      // ---- Sjekklister ----
      saveChecklist(taskId, name) {
        const t = task(taskId); if (!t || !(t.subs || []).length) { say('Legg til deloppgaver først'); return; }
        const cl = { id: uid(), name: (name || t.title).trim(), items: t.subs.map(x => x.t) };
        set(s => Object.assign({}, s, { checklists: (s.checklists || []).filter(c => c.name !== cl.name).concat([cl]) }));
        say('Sjekkliste lagret: ' + cl.name); haptic('success');
      },
      applyChecklist(taskId, clId) {
        const cl = (stateRef.current.checklists || []).find(c => c.id === clId); if (!cl) return;
        patch(taskId, t => ({ subs: (t.subs || []).concat(cl.items.map(x => ({ id: uid(), t: x, done: false }))) }));
        haptic('light');
      },
      deleteChecklist(id) { snap(); haptic('medium'); say('Sjekkliste slettet', true); set(s => Object.assign({}, s, { checklists: (s.checklists || []).filter(c => c.id !== id) })); },
      // ---- Venter på / Kanskje en dag ----
      setWaiting(id, who) {
        patch(id, t => ({ waiting: who === false ? null : { who: who || (t.waiting && t.waiting.who) || '', since: (t.waiting && t.waiting.since) || Date.now() } }));
        haptic('select');
      },
      setSomeday(id, on) {
        snap();
        patch(id, on ? { someday: true, date: null, at: null } : { someday: false });
        say(on ? 'Flyttet til «Kanskje en dag»' : 'Tilbake i innboksen', true); haptic('select');
      },
      // ---- Synk og booking ----
      // Fletting fra skyen skal ikke stemples som nye endringer – derfor rett på setState
      cloudApply(merged, marker) {
        // Angre skal ikke ta bort det som nettopp kom fra de andre enhetene
        apply(cur => (cur ? Object.assign({}, merged, { focus: cur.focus, timer: cur.timer, settings: Object.assign({}, merged.settings, localOnly(cur.settings)), updatedAt: marker }) : cur));
      },
      importBookings(list) {
        if (!list.length) return;
        set(s => Object.assign({}, s, { tasks: s.tasks.concat(list.map(b => makeTask({}, Object.assign({}, b, { imp: true })))) }));
        say(list.length === 1 ? 'Ny booking: ' + list[0].title.replace('Møte: ', '') : list.length + ' nye bookinger lagt inn'); haptic('success');
      },
      addInboxItems(items) {
        const add = items.map(i => {
          const p = parseTask(i.title, todayKey());
          return makeTask(p, { title: p.title || i.title, date: null, notes: i.notes || '', src: i.source || 'e-post' });
        });
        set(s => Object.assign({}, s, { tasks: s.tasks.concat(add) }));
        say(add.length === 1 ? 'Fra ' + (items[0].source || 'e-post') + ': ' + add[0].title : add.length + ' nye i innboksen');
      },
      ossFlips(list) {
        set(s => Object.assign({}, s, { tasks: s.tasks.map(t => { const f = list.find(x => x.id === t.id); return f ? Object.assign({}, t, { done: f.done, doneAt: f.done ? Date.now() : null }) : t; }) }));
      },
      setOss(id, on) {
        patch(id, { oss: !!on });
        say(on ? 'Delt i Oss 💞' : 'Ikke delt lenger'); haptic('select');
      },
      /** Flere oppgaver på én gang («Tøm hodet»). fallback: 'inbox' | dato | 'spread' for dem uten egen dag. */
      addMany(items, fallback) {
        if (!items.length) return;
        snap();
        const now = Date.now(), tpl = [], add = [];
        items.forEach((p, i) => {
          if (p.repeat) tpl.push(makeTask(p, { repeat: p.repeat, start: todayKey(), date: null, order: now + i }));
          else add.push(makeTask(p, { date: p.inbox ? null : p.date !== undefined ? p.date : fallback === 'inbox' || fallback === 'spread' ? null : fallback, order: now + i }));
        });
        set(s => ensureRepeats(Object.assign({}, s, { tasks: s.tasks.concat(add, tpl) })));
        if (fallback === 'spread') { const ids = add.filter(t => !t.date).map(t => t.id); if (ids.length) set(s => spreadTasks(s, ids, todayKey(), 7, opts()).state); }
        haptic('success'); say(items.length + ' lagt inn', true);
      },
      // ---- Prosjekter ----
      renameProject(from, to) {
        const n = (to || '').trim().replace(/^#/, ''); if (!n || n === from) return false;
        snap();
        set(s => { const P = Object.assign({}, s.projects); P[n] = Object.assign({}, P[from] || {}, P[n] || {}); delete P[from]; return Object.assign({}, s, { projects: P, tasks: s.tasks.map(t => (t.project === from ? Object.assign({}, t, { project: n }) : t)) }); });
        say('Heter nå ' + n, true); return n;
      },
      /** Nytt prosjekt med det du fyller ut. Finnes navnet, åpnes det som ligger der. */
      newProject(name, meta) {
        const n = projName(stateRef.current, (name || '').trim().replace(/^#/, '')); if (!n) return null;
        if ((stateRef.current.projects || {})[n] || stateRef.current.tasks.some(t => t.project === n)) { say(n + ' finnes fra før'); return n; }
        snap(); api.setProject(n, Object.assign({ created: todayKey(), status: 'aktiv' }, meta)); haptic('success'); say('Nytt prosjekt: ' + n, true); return n;
      },
      duplicateProject(name) { const r = duplicateProject(stateRef.current, name); snap(); set(() => r.state); haptic('success'); say('Laget ' + r.name, true); return r.name; },
      /** keep: oppgavene blir liggende uten prosjekt. */
      deleteProject(name, keep) {
        snap(); if (!keep) api._release(stateRef.current.tasks.filter(t => t.project === name).map(t => t.id));
        set(s => { const P = Object.assign({}, s.projects); delete P[name]; return Object.assign({}, s, { projects: P, tasks: keep ? s.tasks.map(t => (t.project === name ? Object.assign({}, t, { project: '', stage: null }) : t)) : s.tasks.filter(t => t.project !== name) }); });
        haptic('medium'); say('Slettet ' + name, true);
      },
      // Etapper: [{ id, name, due, done }] på prosjektet, og `stage` på oppgaven
      addStage(name, title, due) { const n = (title || '').trim(); if (!n) return null; const id = uid(); snap(); api.setProject(name, { stages: (((stateRef.current.projects || {})[name] || {}).stages || []).concat([{ id, name: n, due: due || null, done: false }]) }); haptic('light'); return id; },
      addStages(name, list) { snap(); api.setProject(name, { stages: (((stateRef.current.projects || {})[name] || {}).stages || []).concat(list.map((n, i) => ({ id: uid() + i, name: n, due: null, done: false }))) }); haptic('success'); say(list.length + ' etapper lagt inn', true); },
      patchStage(name, id, p) { snap(); api.setProject(name, { stages: (((stateRef.current.projects || {})[name] || {}).stages || []).map(s => (s.id === id ? Object.assign({}, s, p) : s)) }); },
      moveStage(name, id, d) { const l = (((stateRef.current.projects || {})[name] || {}).stages || []).slice(), i = l.findIndex(s => s.id === id), j = i + d; if (i < 0 || j < 0 || j >= l.length) return; snap(); const x = l[i]; l[i] = l[j]; l[j] = x; api.setProject(name, { stages: l }); haptic('select'); },
      deleteStage(name, id) { snap(); const s0 = (((stateRef.current.projects || {})[name] || {}).stages || []); api.setProject(name, { stages: s0.filter(s => s.id !== id) }); mapTasks(t => (t.project === name && t.stage === id ? Object.assign({}, t, { stage: null }) : t)); say('Etappen er fjernet, oppgavene er beholdt', true); },
      logProject(name, text) { const x = (text || '').trim(); if (!x) return; snap(); api.setProject(name, { log: [{ id: uid(), date: todayKey(), at: Date.now(), text: x }].concat(((stateRef.current.projects || {})[name] || {}).log || []).slice(0, 200) }); haptic('light'); },
      deleteLog(name, id) { snap(); api.setProject(name, { log: (((stateRef.current.projects || {})[name] || {}).log || []).filter(l => l.id !== id) }); say('Notatet er slettet', true); },
      billProject(name) { snap(); api.setProject(name, { billedTo: todayKey() }); haptic('success'); say('Fakturert til og med i dag', true); },
      planProject(name) {
        const r = planRest(stateRef.current, name, opts());
        if (!r.moved) { say(r.left ? 'Fant ikke ledig tid før fristen' : 'Alt har en dag allerede'); return; }
        snap(); set(() => r.state); haptic('success'); say(r.moved + ' lagt ut' + (r.first === r.last ? ' ' + dayLbl(r.first) : ', ferdig ' + dayLbl(r.last)) + (r.left ? ' · ' + r.left + ' fikk ikke plass' : ''), true);
      },
      setProjectStatus(name, status) { snap(); api.setProject(name, { status }); say(name + ({ aktiv: ' er aktivt', pause: ' er på pause', ide: ' er en idé', ferdig: ' er ferdig' }[status] || ''), true); haptic('select'); },
      // ---- Folk og oppfølging ----
      savePerson(id, p) {
        if (!id) { const n = Object.assign({ id: uid(), name: '', kind: 'kunde', phone: '', email: '', why: '', project: '', every: 14, next: null, last: null, notes: '', log: [], created: todayKey() }, p); set(s => Object.assign({}, s, { people: (s.people || []).concat([n]) })); return n.id; }
        set(s => Object.assign({}, s, { people: (s.people || []).map(x => (x.id === id ? Object.assign({}, x, p) : x)) })); return id;
      },
      deletePerson(id) { snap(); set(s => Object.assign({}, s, { people: (s.people || []).filter(x => x.id !== id) })); say('Fjernet', true); haptic('medium'); },
      /** Snakket med noen: noter det, og bestem når du tar kontakt igjen (dager, eller null for ingen). */
      logContact(id, kind, text, days) {
        snap();
        const t = todayKey();
        set(s => Object.assign({}, s, { people: (s.people || []).map(x => (x.id === id ? Object.assign({}, x, { last: t, next: days ? addDays(t, days) : null, every: days === null ? null : x.every, log: [{ id: uid(), date: t, kind, text: (text || '').trim() }].concat(x.log || []).slice(0, 60) }) : x)) }));
        haptic('success'); say(days ? 'Notert. Neste gang ' + dateLabel(addDays(t, days)) : 'Notert', true);
      },
      addShared(text) {
        const title = (text || '').trim().replace(/\s+/g, ' ').slice(0, 300);
        if (!title) return;
        const url = (title.match(/https?:\/\/\S+/) || [])[0];
        const clean = url ? title.replace(url, '').trim() || url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] : title;
        const t = makeTask(parseTask(clean, todayKey()), { title: parseTask(clean, todayKey()).title || clean, date: null });
        if (url) t.notes = url;
        set(s => Object.assign({}, s, { tasks: s.tasks.concat([t]) }));
        say('Lagt i innboksen: ' + t.title); haptic('success');
        return t.id;
      },
      // ---- Sikkerhetskopi ----
      restore(data) {
        const c = stateRef.current; copyBefore(c);
        snap(); cancelFocusNotice();
        // En økt som gikk da kopien ble tatt skal ikke fortsette (og føres som arbeid i dag)
        const d = Object.assign({}, data, { timer: null, focus: Object.assign({}, data.focus || {}, { running: false, done: null }) }); delete d.app; delete d.exported; delete d.phoneCal;
        // Valget om å dele kalenderen gjelder nå, ikke den dagen kopien ble tatt. «Hva er nytt» skal ikke dukke opp på nytt.
        d.settings = Object.assign({}, d.settings, { calPC: c.settings.calPC || 'off' }, c.settings.lastBuild ? { lastBuild: c.settings.lastBuild } : {});
        set(s => ensureRepeats(Object.assign(migrate(d), s.phoneCal ? { phoneCal: s.phoneCal } : {})));
        say('Sikkerhetskopi lastet inn', true); haptic('success');
      },
      // ---- Telefonkalenderen på PC ----
      setCalShare(mode) { set(s => setCalShare(s, mode)); haptic('select'); },
      /** Kalles når telefonens avtaler er lest. Endrer bare noe når valget er på og avtalene er nye. */
      sharePhoneCal(events) { set(s => withPhoneCal(s, events)); },
      _milestoneDay() {
        setTimeout(() => {
          const P = planDay(stateRef.current, todayKey(), opts());
          if (P.placed.length >= 3 && P.doneN === P.placed.length) say('Alt i dag er gjort 🎉');
        }, 80);
      },
      updateHabit(id, p) {
        const y = addDays(todayKey(), -1);
        // Nytt mål gjelder fra i dag; dagene før beholder målet de hadde
        const keep = h => (p.target != null && p.target !== h.target && !(h.tgs || []).some(x => x.until === y) ? { tgs: (h.tgs || []).concat([{ until: y, v: h.target || 1 }]) } : {});
        set(s => Object.assign({}, s, { habits: s.habits.map(h => (h.id === id ? Object.assign({}, h, keep(h), p) : h)) }));
      },
      deleteHabit(id) { snap(); const h = stateRef.current.habits.find(x => x.id === id); set(s => Object.assign({}, s, { habits: s.habits.filter(x => x.id !== id) })); say('Slettet vane: ' + (h ? h.name : ''), true); },
      setProject(name, p) { set(s => Object.assign({}, s, { projects: Object.assign({}, s.projects, { [name]: Object.assign({}, (s.projects || {})[name] || {}, p) }) })); },
      distribute() {
        const r = distributeInbox(stateRef.current, 7, opts());
        if (!r.moved) { say('Fant ikke ledig plass de neste dagene'); return; }
        snap(); set(() => r.state); haptic('success'); say(spreadSay(r), true);
      },
      /** Flytter flere oppgaver på én gang (uten varsel per oppgave). */
      moveMany(ids, date, label, first) {
        if (!ids.length) return;
        snap();
        const now = Date.now();
        // first: legges øverst på dagen (før alt annet), i samme rekkefølge som de ble valgt
        mapTasks(t => (ids.indexOf(t.id) >= 0 ? Object.assign({}, t, { date, at: keepAt(t, date), someday: false }, t.date && t.date < todayKey() ? { hist: (t.hist || []).concat([t.date]).slice(-30) } : {}, { order: first ? -1e9 + now / 1e4 + ids.indexOf(t.id) : now + ids.indexOf(t.id) }) : t));
        haptic('success'); if (date == null) api.hush('suggest');
        say(ids.length + (ids.length === 1 ? ' oppgave' : ' oppgaver') + ' flyttet til ' + (label || dayLbl(date)), true);
      },
      /**
       * Nullstill dager. mode:
       *  'fresh' – start på nytt: fjern avkrysning og brukt tid, oppgavene blir
       *  'time'  – bare brukt tid og tidslogg
       *  'inbox' – flytt oppgavene til innboksen
       *  'clear' – slett oppgavene
       */
      resetDays(keys, mode) {
        const K = {}; keys.forEach(k => { K[k] = true; });
        const hit = t => t.date && K[t.date] && !t.repeat && !(mode === 'inbox' && t.done);
        const ids = stateRef.current.tasks.filter(hit).map(t => t.id);
        if (!ids.length) { say('Ingen oppgaver på de dagene'); return 0; }
        snap();
        const I = {}; ids.forEach(id => { I[id] = true; });
        set(s => {
          const n = Object.assign({}, s);
          if (mode === 'clear') n.tasks = withSkips(s.tasks, ids).filter(t => !I[t.id]);
          else n.tasks = s.tasks.map(t => {
            if (!I[t.id]) return t;
            if (mode === 'inbox') return Object.assign({}, t, { date: null, at: null });
            if (mode === 'time') return Object.assign({}, t, { actual: 0 });
            return Object.assign({}, t, { done: false, doneAt: null, actual: 0 });
          });
          if (mode !== 'inbox') n.focusLog = (s.focusLog || []).filter(f => !(I[f.taskId] && K[f.date]));
          if (s.focus && I[s.focus.taskId] && mode !== 'inbox') n.focus = fReset(s.focus);
          return n;
        });
        haptic('medium');
        const word = { fresh: 'startet på nytt', time: 'tiden nullstilt', inbox: 'flyttet til innboksen', clear: 'slettet' }[mode];
        say(ids.length + ' oppgaver ' + word + ' på ' + keys.length + (keys.length === 1 ? ' dag' : ' dager'), true);
        return ids.length;
      },
      doneMany(ids) {
        if (!ids.length) return;
        snap(); api._release(ids);
        mapTasks(t => (ids.indexOf(t.id) >= 0 ? Object.assign({}, t, { done: true, doneAt: Date.now() }) : t));
        haptic('success'); say(ids.length + ' markert som gjort', true);
      },
      deleteMany(ids) {
        if (!ids.length) return;
        snap(); api._release(ids);
        set(s => Object.assign({}, s, { tasks: withSkips(s.tasks, ids).filter(t => ids.indexOf(t.id) < 0) }));
        haptic('medium'); say(ids.length + ' slettet', true);
      },
      /** Ny dag: ugjorte oppgaver fra tidligere dager flyttes til i dag og legges øverst (første prioritet). */
      autoCarry() {
        const s0 = stateRef.current, today = todayKey();
        if (!s0 || s0.settings.lastCarry === today) return;
        // Natta hører til dagen før: jobber du forbi midnatt, flyttes ingenting før kl. 04
        if (new Date().getHours() < 4) return;
        const busy = s0.focus && s0.focus.running ? s0.focus.taskId : s0.timer ? s0.timer.taskId : null;
        const all = s0.tasks.filter(t => t.date && t.date < today && !t.done && !t.missed && !t.repeat && !t.someday && t.id !== busy);
        // Har rutinen en ny runde i dag? Da er gårsdagens bare glippet – ikke to like oppgaver på lista.
        const again = t => t.tplId && s0.tasks.some(x => x.tplId === t.tplId && x.id !== t.id && x.date === today);
        const miss = all.filter(again).map(t => t.id);
        // Avtaler med fast tid er enten holdt eller ikke – de blir aldri arbeid på en ny dag av seg selv
        const ids = all.filter(t => !again(t) && t.at == null).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.order || 0) - (b.order || 0))).map(t => t.id);
        if (s0.focus && s0.focus.taskId && !s0.focus.running) { const f = fSelect(s0.focus, null, Date.now()); api._focusApply({ focus: f.focus, logSec: 0 }); }
        const base = -1e9 + Date.now() / 1e4, mode = carryMode(s0.settings);
        const move = t => (mode === 'today' ? { carriedFrom: t.date, date: today, at: null, order: base + ids.indexOf(t.id), moves: (t.moves || 0) + 1 } : { date: null, at: null, order: Date.now() + ids.indexOf(t.id), moves: (t.moves || 0) + 1 });
        const go = mode === 'today' || mode === 'inbox';
        set(s => Object.assign({}, s, {
          settings: Object.assign({}, s.settings, { lastCarry: today }),
          // «Spør meg»: ingenting flyttes. Dagen starter blank, og du velger selv i arket som åpnes.
          carryNote: (ids.length || all.some(t => t.at != null)) && mode !== 'leave' ? { date: today, ids, mode: ids.length ? mode : 'ask' } : null,
          tasks: (go && ids.length) || miss.length ? s.tasks.map(t => (miss.indexOf(t.id) >= 0 ? Object.assign({}, t, { missed: true })
            : go && ids.indexOf(t.id) >= 0 ? Object.assign({}, t, { hist: (t.hist || []).concat([t.date]).slice(-30) }, move(t)) : t)) : s.tasks
        }));
      },
      /** Rydd et helt område med ett trykk (kan angres). how: 'inbox' | 'delete' */
      clearScope(scope, how) {
        const list = scopeTasks(stateRef.current, scope), n = list.length;
        if (!n) { say('Ingenting å rydde'); return 0; }
        snap();
        const ids = list.map(t => t.id); api._release(ids);
        const I = {}; ids.forEach(id => { I[id] = true; });
        const now = Date.now(), today = todayKey();
        set(s => {
          // Slettes alt, slettes også malene for gjentakelser. Ellers hopper de bare over dagene det gjelder.
          const tasks = scope === 'all' ? s.tasks : withSkips(s.tasks, how === 'inbox' ? ids.filter(id => (s.tasks.find(t => t.id === id) || {}).tplId) : ids);
          if (how === 'delete') return Object.assign({}, s, { tasks: tasks.filter(t => !I[t.id]), carryNote: null });
          // En runde av en rutine hører ikke hjemme i innboksen – den hoppes over
          return Object.assign({}, s, { carryNote: null, tasks: tasks.filter(t => !(I[t.id] && t.tplId)).map((t, i) => (I[t.id] && !t.repeat && t.date ? Object.assign({}, t, { date: null, at: null, order: now + i, moves: (t.moves || 0) + 1 }, t.date < today ? { hist: (t.hist || []).concat([t.date]).slice(-30) } : {}) : t)) });
        });
        haptic('medium');
        if (how === 'inbox') api.hush('suggest');
        say(n + (n === 1 ? ' oppgave ' : ' oppgaver ') + (how === 'delete' ? 'slettet' : 'lagt i innboksen'), true);
        return n;
      },
      /** Ta fri: dagene fra og med `from` til og med `to` pauses. Det som var planlagt, venter til dagen etter. Avtaler med fast tid blir liggende. */
      pauseDays(from, to) {
        const r = pausePlan(stateRef.current, from, to), keys = r.keys, next = r.next;
        snap(); api._release(r.ids);
        set(s => pausePlan(s, from, to).state);
        haptic('success');
        say(keys.length === 1 ? 'Fri ' + dayLbl(from) + '. Planen venter til ' + dayLbl(next) : 'Pause i ' + keys.length + ' dager. Planen venter til ' + dayLbl(next), true);
      },
      /** Start likevel: dagen er ikke fri lenger, og det som ble skjøvet på kommer tilbake. */
      unpause(key) {
        snap();
        set(s => unpausePlan(s, key));
        haptic('success'); say('Dagen er i gang igjen', true);
      },
      askedCarry() { set(s => Object.assign({}, s, { carryNote: Object.assign({}, s.carryNote, { asked: true }) })); },
      /** «Ikke nå»: skjuler et varsel resten av dagen, uten å slå av funksjonen. */
      hush(k) { set(s => { const t = todayKey(), h = (s.settings.hush || {}); return Object.assign({}, s, { settings: Object.assign({}, s.settings, { hush: { date: t, keys: (h.date === t ? h.keys : []).concat([k]) } }) }); }); },
      clearCarryNote() { set(s => Object.assign({}, s, { carryNote: null })); },
      /** Fordeler oppgaver utover dagene fra `fromKey` der det er ledig tid. Det som ikke får plass havner i innboksen. */
      spread(ids, fromKey) {
        if (!ids.length) return;
        const r = spreadTasks(stateRef.current, ids, fromKey, 7, opts());
        snap(); set(() => r.state); haptic('success');
        say(spreadSay(r), true);
      },
      /** Stille flytting (brukes i gjennomgangene, der hvert kort allerede gir tilbakemelding). */
      place(id, date, more) { snap(); patch(id, x => Object.assign({ date, at: keepAt(x, date), order: Date.now(), moves: (x.moves || 0) + (x.date && (date == null || date > x.date) ? 1 : 0), someday: false }, more)); },
      moveOpen(fromKey, toKey) {
        // Avtaler senere i kveld er ikke «ikke rukket» – de blir liggende
        const min = new Date().getHours() * 60 + new Date().getMinutes(), stay = t => t.at != null && fromKey === todayKey() && t.at + t.min > min;
        const n = stateRef.current.tasks.filter(t => t.date === fromKey && !t.done && !t.repeat && !stay(t)).length;
        if (!n) return;
        snap();
        mapTasks(t => (t.date === fromKey && !t.done && !t.repeat && !stay(t) ? Object.assign({}, t, { date: toKey, at: keepAt(t, toKey), order: Date.now() + (t.order || 0) / 1e6 }) : t));
        haptic('success'); say(n + ' oppgaver flyttet til ' + dayLbl(toKey), true);
      },
      finishOnboarding() { set(s => Object.assign({}, s, { onboarded: true })); },
      showOnboarding() { set(s => Object.assign({}, s, { onboarded: false })); },
      resetDemo() { copyBefore(stateRef.current); snap(); set(() => seedState()); say('Demodata lastet', true); },
      clearAll() { copyBefore(stateRef.current); snap(); cancelFocusNotice(); set(s => { const e = emptyState(); return Object.assign(e, { settings: Object.assign(e.settings, localOnly(s.settings)), deleted: s.deleted, kUpd: s.kUpd }, s.phoneCal ? { phoneCal: { at: Date.now(), items: [] } } : {}); }); say('Alt er tømt', true); },
      task
    };
    return api;
  }, [events, set, say, apply]);

  const value = useMemo(() => ({ state, set, A, toast, say, events, setEvents }), [state, A, toast, events]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() { return useContext(Ctx); }
