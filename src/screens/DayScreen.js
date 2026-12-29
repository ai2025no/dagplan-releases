import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Image, LayoutAnimation, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, TAB_H, projHue } from '../theme';
import Icon from '../components/Icon';
import TaskRow from '../components/TaskRow';
import Composer from '../components/Composer';
import Fly from '../components/Fly';
import { celebrate } from '../components/Celebrate';
import { Btn, Chip, FadeIn, Glass, IconBtn, Label, Press, Ring, Txt, st, Tile, Sheen } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { buildRows, planDay, visibleOrder, nextFreeDay, tooMuch, looksPrivate, wrapAt, wrapOn } from '../logic/plan';
import { backlog, reviewWeek } from '../logic/week';
import { projectBias } from '../logic/learn';
import { byNeed } from '../logic/model';
import { followUps } from '../logic/pulse';
import { Initial } from '../components/FollowUp';
import { addDays, clock, dateLabel, dayTitle, fmtDur, fromKey, LET, monIdx, todayKey, holiday, weekStart } from '../logic/dates';
import { haptic } from '../native/haptics';
import { useKeyboard } from '../native/keyboard';
import { IMG, actImage } from '../assets';
import { ossToggle, useCloudStatus } from '../native/useCloud';
import InboxList from '../components/InboxList';
import { HabitStrip, NowCard } from '../components/SidePanel';
import DayRing from '../components/DayRing';
import { LAY as EASE, T, armWave, guardSwipe, still } from '../native/motion';

// Illustrasjonene er laget for 150 px. I den smale varselpillen brukes ikonet i stedet.
const SMALL = { morning: 'sun', week: 'flame', done: 'check', plan: 'moon', review: 'flag' };

/** Dagbytte: radene kommer inn fra siden du blar mot. Ingen bevegelse når fanen åpnes, for da glir hele siden. */
function DayIn({ dir, children, onLayout }) {
  const from = useRef(still() ? 0 : dir * 28).current;
  const a = useRef(new Animated.Value(from ? 0 : 1)).current;
  useEffect(() => { if (from) Animated.timing(a, { toValue: 1, duration: T.list, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  return <Animated.View onLayout={onLayout} style={{ opacity: a, transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }}>{children}</Animated.View>;
}

/** Hva som skjer når du slipper her. */
const zoneText = (z, key, today) => (!z ? '' : z === 'pick' ? 'Slipp for å velge dato' : z === 'del' ? 'Slipp for å slette' : z === 'inbox' ? 'Til innboksen' : 'Til ' + dateLabel(z.slice(0, 2) === 'd:' ? z.slice(2) : z === 'next' ? addDays(key, 1) : addDays(key, -1)));

export default function DayScreen() {
  const { state, A, events, say } = useStore();
  const nav = useNav();
  const cloud = useCloudStatus();
  const { width: winW } = useWindowDimensions();
  const wide = winW >= 760;
  const insets = useSafeAreaInsets();
  const key = nav.date;
  const S = state.settings;
  const density = S.density || 'compact';
  const today = todayKey(), tomorrow = addDays(today, 1);
  const P = useMemo(() => planDay(state, key, { events }), [state, key, events, nav.tick]);
  const rows = useMemo(() => {
    let r = buildRows(P);
    if (S.hideDone) r = r.filter(x => !(x.kind === 'task' && x.done));
    if (S.tasksOnly) r = r.filter(x => x.kind === 'task' || x.kind === 'now' || x.kind === 'carry' || x.kind === 'midnight');
    return r;
  }, [P, S.hideDone, S.tasksOnly]);
  // Endres planen (ikke bare at en rad brettes ut), flytter radene seg litt etter hverandre
  useLayoutEffect(() => { armWave(); }, [P]);
  const dayWas = useRef(key);
  useEffect(() => { dayWas.current = key; }, [key]);
  const [open, setOpen] = useState(null);
  const [showBanners, setShowBanners] = useState(false);
  const clean = !!state.settings.cleanDay;
  const lastTitleTap = useRef(0);
  const titleTap = () => {
    const t = Date.now();
    if (t - lastTitleTap.current < 320) {
      lastTitleTap.current = 0; haptic('medium');
      LayoutAnimation.configureNext(EASE);
      A.setSetting('cleanDay', !clean);
      if (!clean && !state.settings.cleanHint) { A.setSetting('cleanHint', true); say('Ren visning. Trykk «Vis alt» for å få alt tilbake'); }
    } else { lastTitleTap.current = t; setTimeout(() => { if (lastTitleTap.current === t && !clean) nav.open('goto'); }, 330); }
  };
  const inboxN = state.tasks.filter(t => !t.date && !t.done && !t.repeat && !t.someday && !t.waiting).length;
  const tpl = r => (r.tplId ? state.tasks.find(t => t.id === r.tplId) : null);
  const remindOf = r => { const src = r.remind != null ? r : tpl(r); return src && src.remind != null ? { min: src.remind, alarm: !!src.alarm } : null; };

  // ---- hold og dra ----
  const dragY = useRef(new Animated.Value(0)).current;
  const layouts = useRef({});
  const dragRef = useRef(null);
  const scrollY = useRef(0);
  const zoneTop = useRef(99999);
  const zoneRef = useRef(null);
  const [drag, setDrag] = useState(null);
  // Datoraden er også et sted å slippe: hvor hver dag ligger, og hvor langt raden er rullet
  const stripRef = useRef(null), stripL = useRef({}), stripX = useRef(0), stripBox = useRef({ x: 0, y: 0, w: 0, h: 0, cw: 0 });
  const ghost = useRef(new Animated.ValueXY({ x: 0, y: -300 })).current;
  const stRef = useRef(state); stRef.current = state;

  const dragApi = {
    arm(id) {
      const L = layouts.current[id] || { y: 0, h: 60 };
      const wasSmart = !!P.D.smart;
      A.materialize(key);
      measureList();
      if (stripRef.current && stripRef.current.measureInWindow) stripRef.current.measureInWindow((x, y, w, h) => { Object.assign(stripBox.current, { x, y, w, h }); });
      ghost.setValue({ x: 0, y: -300 });
      dragRef.current = { id, startY: L.y, natY: L.y, h: L.h, scroll0: scrollY.current, dy: 0, zone: null, moved: false, wasSmart };
      dragY.setValue(0);
      zoneTop.current = 99999;
      setOpen(null);
      setDrag({ id, zone: null });
    },
    move(dy, px, py) {
      const d = dragRef.current; if (!d) return;
      d.dy = dy; d.moved = true;
      const sc = scrollY.current - d.scroll0;
      dragY.setValue(dy + sc - (d.natY - d.startY));
      d.px = px; d.py = py;
      startAuto();
      const W = Dimensions.get('window').width;
      const W0 = (stripBox.current.x || 0) + (stripBox.current.w || 400); ghost.setValue({ x: Math.max(116, Math.min(W0 - 116, px)), y: py });
      const B = stripBox.current, onStrip = B.h > 0 && py > B.y - 6 && py < B.y + B.h + 4;
      const over = onStrip ? Object.keys(stripL.current).find(k => { const L = stripL.current[k], x = px - B.x + stripX.current; return x >= L.x - 4 && x <= L.x + L.w + 4; }) : null;
      const zone = over && over !== key ? (over === 'pick' ? 'pick' : 'd:' + over) : onStrip ? null : py > zoneTop.current ? ['prev', 'next', 'inbox', 'del'][Math.max(0, Math.min(3, Math.floor((px / W) * 4)))] : null;
      if (zone !== d.zone) { d.zone = zone; setDrag({ id: d.id, zone }); if (zone) haptic('select'); }
      if (zone || onStrip) return;
      const center = d.startY + dy + sc + d.h / 2;
      const ids = visibleOrder(stRef.current, key, { events });
      const others = ids.filter(x => x !== d.id && layouts.current[x]);
      let idx = 0;
      others.forEach(x => { const L = layouts.current[x]; if (L.y + L.h / 2 < center) idx++; });
      const n = others.slice(0, idx).concat([d.id], others.slice(idx));
      if (n.join() !== ids.join() && n.join() !== d.last) { d.last = n.join(); A.reorder(key, n); haptic('select'); }
    },
    end() {
      stopAuto();
      const d = dragRef.current; dragRef.current = null;
      setDrag(null);
      Animated.spring(dragY, { toValue: 0, useNativeDriver: true, damping: 18, stiffness: 220 }).start();
      if (!d) return;
      if (d.zone && d.zone.slice(0, 2) === 'd:') { LayoutAnimation.configureNext(EASE); A.moveTask(d.id, d.zone.slice(2)); haptic('success'); }
      else if (d.zone === 'pick') nav.open('moveto', d.id);
      else if (d.zone === 'del') A.deleteTask(d.id);
      else if (d.zone === 'inbox') A.moveTask(d.id, null);
      else if (d.zone === 'next') A.moveTask(d.id, key === today ? tomorrow : addDays(key, 1));
      else if (d.zone === 'prev') A.moveTask(d.id, addDays(key, -1));
      else if (d.moved) setTimeout(() => { const P2 = planDay(stRef.current, key, { events }); say('Ny rekkefølge · ferdig ' + clock(P2.end), true); haptic('light'); }, 30);
    },
    cancel() {
      stopAuto();
      const d = dragRef.current; dragRef.current = null;
      setDrag(null); dragY.setValue(0);
      if (d && d.wasSmart) A.setDay(key, { smart: true });
    }
  };
  // Auto-rulling: når du drar en oppgave mot toppen eller bunnen av lista, ruller den av seg selv
  const listRef = useRef(null);
  const listBox = useRef({ top: 0, bottom: 0, viewH: 0, contentH: 0 });
  const autoT = useRef(null);
  const apiRef = useRef(null); apiRef.current = dragApi;
  const measureList = () => { if (listRef.current && listRef.current.measureInWindow) listRef.current.measureInWindow((x, y, w, h) => { listBox.current.top = y; listBox.current.bottom = y + h; listBox.current.viewH = h; }); };
  function startAuto() {
    if (autoT.current) return;
    autoT.current = setInterval(() => {
      const d = dragRef.current; if (!d || d.py == null) return;
      // Hold ved kanten av datoraden, så ruller den videre til senere dager
      const R = stripBox.current;
      if (R.h > 0 && d.py > R.y - 6 && d.py < R.y + R.h + 4) {
        const v = d.px > R.x + R.w - 44 ? 7 : d.px < R.x + 44 ? -7 : 0, nx = Math.max(0, Math.min(Math.max(0, R.cw - R.w), stripX.current + v));
        if (v && nx !== stripX.current && stripRef.current) { stripX.current = nx; stripRef.current.scrollTo({ x: nx, animated: false }); apiRef.current.move(d.dy, d.px, d.py); }
        return;
      }
      if (d.zone) return;
      const B = listBox.current, EDGE = 110;
      const bottom = Math.min(B.bottom, zoneTop.current - 6);
      let v = 0;
      if (d.py < B.top + EDGE) v = -Math.ceil(22 * Math.min(1, (B.top + EDGE - d.py) / EDGE));
      else if (d.py > bottom - EDGE) v = Math.ceil(22 * Math.min(1, (d.py - (bottom - EDGE)) / EDGE));
      if (!v) return;
      const max = Math.max(0, B.contentH - B.viewH);
      const ny = Math.max(0, Math.min(max, scrollY.current + v));
      if (ny === scrollY.current) return;
      scrollY.current = ny;
      if (listRef.current) listRef.current.scrollTo({ y: ny, animated: false });
      apiRef.current.move(d.dy, d.px, d.py);
    }, 16);
  }
  // Åpnes dagen på nytt (ny dag, eller etter en stund): rull til «nå»
  const nowY = useRef(0);
  useEffect(() => { const tm = setTimeout(() => { if (listRef.current) listRef.current.scrollTo({ y: Math.max(0, nowY.current - 150), animated: false }); }, 250); return () => clearTimeout(tm); }, [nav.freshN, key]);
  function stopAuto() { if (autoT.current) { clearInterval(autoT.current); autoT.current = null; } }
  useEffect(() => stopAuto, []);

  // Ny oppgave flyr fra skrivefeltet til plassen sin (eller opp mot datoene når den hører til en annen dag)
  const [fly, setFly] = useState(null), inY = useRef(0);
  const rootRef = useRef(null), origin = useRef({ x: 0, y: 0 });
  const flyTo = (id, from) => {
    if (still() || !rootRef.current || !rootRef.current.measureInWindow) return;
    measureList();
    rootRef.current.measureInWindow((ox, oy, ow) => { origin.current = { x: ox || 0, y: oy || 0 };
      setTimeout(() => {
        const t = stRef.current.tasks.find(x => x.id === id); if (!t) return;
        const L0 = t.date === key ? layouts.current[id] : null, B = listBox.current, L = L0 && { y: L0.y + inY.current, h: L0.h };
        if (!L) { setFly({ id, title: t.title, from, away: true, to: t.date ? { x: from.x, y: B.top - 90, w: from.w, h: 40 } : { x: ox + (ow || from.w) - 220, y: insets.top + 10, w: 200, h: 40 } }); return; }
        let sy = scrollY.current; const y = B.top + L.y - sy;
        if (y < B.top || y + L.h > B.bottom - 10) { sy = Math.max(0, Math.min(Math.max(0, B.contentH - B.viewH), L.y - B.viewH / 2)); if (listRef.current) listRef.current.scrollTo({ y: sy, animated: true }); }
        setFly({ id, title: t.title, from, to: { x: from.x, y: B.top + L.y - sy, w: from.w, h: L.h } });
      }, 90);
    });
  };
  const onRowLayout = (id, y, h) => {
    layouts.current[id] = { y, h };
    const d = dragRef.current;
    if (d && d.id === id && d.natY !== y) { d.natY = y; dragY.setValue(d.dy + (scrollY.current - d.scroll0) - (y - d.startY)); }
  };

  const anim = fn => { LayoutAnimation.configureNext(EASE); fn(); };
  const toggle = id => {
    const t = state.tasks.find(x => x.id === id);
    // «Spør om brukt tid»: vis justering i stedet for å krysse av rett
    if (t && !t.done && S.askTime) { nav.open('logTime', id); return; }
    anim(() => A.toggleDone(id));
    if (t && !t.done) {
      const left = P.placed.filter(x => !x.done && x.id !== id).length;
      if (left === 0 && P.placed.length > 1) setTimeout(() => celebrate('confetti'), C.glass && !still() ? 1050 : 250); // ringen fylles først
    }
  };
  const swipeL = key === tomorrow ? 'I dag' : 'I morgen';
  const cb = {
    onToggle: toggle,
    onFocus: id => (S.focusOpen ? nav.focusOn(id) : A.focusTask(id)),
    onOpen: id => nav.open('task', id),
    onExpand: id => anim(() => setOpen(o => (o === id ? null : id))),
    onMenu: id => nav.open('quick', id),
    onSub: (id, sid) => A.toggleSub(id, sid),
    onSwipeR: toggle,
    onLogTime: id => nav.open('logTime', id),
    onSwipeL: id => anim(() => A.moveTask(id, key === tomorrow ? today : key === today ? tomorrow : addDays(key, 1))),
    drag: dragApi
  };

  const over = P.free < 0;
  // Ligger dagen utenfor de nærmeste, viser stripa uka den ligger i
  const near = key >= addDays(today, -1) && key <= addDays(today, 13);
  const strip = []; for (let i = -1; i < (near ? 14 : 6); i++) strip.push(near ? addDays(today, i) : addDays(weekStart(key), i + 1));
  // Valgt dag skal synes i raden
  useEffect(() => { const L = stripL.current[key], W = stripBox.current.w; if (L && W && stripRef.current && (L.x < stripX.current || L.x + L.w > stripX.current + W - 30)) stripRef.current.scrollTo({ x: Math.max(0, L.x - W / 2), animated: true }); }, [key]);
  const dayHasTasks = k => state.tasks.some(t => t.date === k && !t.repeat);
  const smart = P.D.smart;
  const plan = () => {
    if (!smart && !P.placed.some(t => !t.done)) { say('Legg inn noen oppgaver først'); haptic('light'); return; }
    anim(() => A.setDay(key, { smart: !smart }));
    haptic('medium');
    if (!smart) { celebrate('sparkle'); say('Lagt opp med det viktigste først. Trykk staven igjen for din egen rekkefølge'); } else say('Tilbake til din rekkefølge');
  };

  // ---- bannere (samles i én smal pille, unntatt i Detaljert) ----
  const banners = [];
  const late = P.isToday ? backlog(state, today, 365) : [];
  const dowT = new Date().getDay();
  if (P.off) {
    banners.push({ k: 'off', icon: 'sun', tone: C.accent, title: key === today ? 'Fri i dag' : 'Fri denne dagen', body: 'Vanerekkene er trygge, og planen venter. Avtaler med fast tid ligger her fortsatt.', btns: [['Start dagen likevel', () => anim(() => A.unpause(key)), 'ink']] });
  }
  // Det som ikke ble gjort tidligere: ett sted, og du velger. Dagen din er blank til du har valgt.
  const cn = state.carryNote;
  if (late.length) {
    banners.push({ k: 'late', icon: 'rotate', tone: C.amber || '#CF8217', title: late.length + (late.length === 1 ? ' ugjort' : ' ugjorte') + ' fra tidligere', body: late.slice(0, 2).map(t => t.title).join(', ') + (late.length > 2 ? ' m.fl.' : '') + '.',
      btns: [['Velg', () => nav.open('newday'), 'ink'], ['Ta i dag', () => anim(() => A.moveMany(late.map(t => t.id), today, 'i dag', true)), 'ghost'], ['Til innboksen', () => anim(() => A.clearScope('late', 'inbox')), 'ghost'], ['Slett alle', () => anim(() => A.clearScope('late', 'delete')), 'ghost']] });
  } else if (P.isToday && cn && cn.date === today && cn.mode === 'today') {
    const ct = state.tasks.filter(t => cn.ids.indexOf(t.id) >= 0 && !t.done && t.date === today);
    if (ct.length) banners.push({ k: 'carried', icon: 'rotate', tone: C.amber || '#CF8217', title: ct.length + ' fra tidligere ligger øverst', body: ct.slice(0, 3).map(t => t.title).join(', ') + (ct.length > 3 ? ' m.fl.' : '') + '.',
      btns: [['Velg', () => nav.open('pick', 'carried'), 'ink'], ['Greit', () => anim(() => A.clearCarryNote()), 'ghost'], ['Slett dem', () => anim(() => { A.deleteMany(ct.map(t => t.id)); A.clearCarryNote(); }), 'ghost']] });
  } else if (P.isToday && !P.off && S.morning !== false && S.morningDone !== today && P.now < 720 && P.placed.some(t => !t.done)) {
    banners.push({ k: 'morning', img: IMG.ill.planned, title: 'God morgen', body: P.placed.filter(t => !t.done).length + ' oppgaver i dag. Vil du gå gjennom dem på ett minutt?',
      btns: [['Gå gjennom', () => nav.open('morning'), 'ink'], ['Ta fri i dag', () => anim(() => A.pauseDays(today, today)), 'ghost'], ['Ikke i dag', () => anim(() => A.setSetting('morningDone', today)), 'ghost']] });
  }
  if (P.isToday && S.weekReview !== false && S.weekReviewDone !== reviewWeek(today) && state.tasks.some(t => t.done && t.date && t.date >= reviewWeek(today) && t.date <= addDays(reviewWeek(today), 6)) && ((dowT === 0 && P.now >= (S.weekReviewAt || 1080)) || (dowT === 1 && P.now < 720))) {
    banners.push({ k: 'week', img: IMG.ill.streak, title: 'Tid for ukesgjennomgang', body: 'Se hva du fikk gjort, fokustid og vaner – og flytt resten videre.',
      btns: [['Se uka', () => nav.open('weekReview'), 'ink'], ['Hopp over', () => anim(() => A.setSetting('weekReviewDone', reviewWeek(today))), 'ghost']] });
  }
  if (P.isToday && S.forgot && P.overdue.length) {
    const t = P.overdue[0];
    banners.push({ k: 'over', icon: 'alert', tone: C.imp, title: 'Glemt? ' + t.title, body: 'Skulle vært ferdig ' + clock(t.e) + '. Den hadde fast tid. Kryss av, ta den nå, eller flytt den.',
      btns: [['Gjort', () => toggle(t.id), 'ink'], ['I morgen', () => A.moveTask(t.id, tomorrow), 'ghost'], ['Ta den nå', () => anim(() => A.patch(t.id, { at: null, order: -1e9 })), 'ghost']] });
  }
  // «Glemt å starte?» – en oppgave burde ha startet for minst 10 min siden, men ingenting teller
  if (P.isToday && !state.timer && !state.focus.running) {
    const cur = P.placed.find(t => !t.done && t.s <= P.now - 10 && P.now < t.e && !(state.focus.saved || {})[t.id] && !t.actual);
    if (cur) {
      const ago = Math.min(cur.min, Math.round((P.now - cur.s) / 5) * 5);
      banners.push({ k: 'late-start', icon: 'play', tone: C.accent, title: 'Glemt å starte ' + cur.title + '?', body: 'Den skulle startet ' + clock(cur.s) + '. Start nå med ' + fmtDur(ago) + ' allerede telt, eller juster tiden.',
        btns: [['Start med ' + fmtDur(ago) + ' telt', () => A.startLate(cur.id, ago), 'ink'], ['Start fra null', () => A.focusTask(cur.id), 'ghost'], ['Ferdig – juster tid', () => nav.open('logTime', cur.id), 'ghost']] });
    }
  }
  // Realitetssjekk: hvor lang tid ting faktisk pleier å ta, sammenlignet med planen
  if (S.realityCheck !== false && key >= today && P.placed.some(t => !t.done)) {
    const rb = projectBias(state, null) || allBias(state);
    const left = P.left;
    if (rb && rb.ratio >= 1.15 && left * (rb.ratio - 1) > P.free && P.free >= 0) {
      const extra = Math.round((left * (rb.ratio - 1)) / 5) * 5;
      banners.push({ k: 'reality', icon: 'spark', tone: C.plum, title: 'Planen er nok ~' + fmtDur(extra) + ' for optimistisk', body: 'Oppgavene dine tar i snitt ' + Math.round((rb.ratio - 1) * 100) + ' % lenger enn anslått. Flytt noe nå, så slipper du stress i ettermiddag.',
        btns: [['Se i morgen', () => nav.setDate(tomorrow), 'ghost'], ['Skjul i dag', () => anim(() => A.hush('reality')), 'ghost']] });
    }
  }
  // Privatliv midt i arbeidsdagen? Spør én gang om det skal ligge etter jobb.
  if (P.isToday && !P.rest && !S.zones && !S.zonesAsked && P.placed.filter(t => !t.done && t.at == null && looksPrivate(t)).length >= 2) {
    const n = P.placed.filter(t => !t.done && t.at == null && looksPrivate(t)).map(t => t.title);
    banners.push({ k: 'zones', icon: 'heart', tone: C.accent, title: 'Skal private ting ligge etter jobb?', body: n.slice(0, 2).join(' og ') + ' ligger midt i arbeidsdagen. Jeg kan legge sånt fra kl. ' + clock(S.privFrom || 1020) + '.',
      btns: [['Ja, etter jobb', () => anim(() => { A.setSetting('zones', true); A.setSetting('zonesAsked', true); }), 'ink'], ['Skjul for godt', () => anim(() => A.setSetting('zonesAsked', true)), 'ghost']] });
  }
  if (state.timer) {
    const tt = state.tasks.find(x => x.id === state.timer.taskId);
    if (tt) banners.push({ k: 'timer', icon: 'timer', tone: C.imp, title: 'Tar tid: ' + tt.title, body: fmtDur((Date.now() - state.timer.start) / 60000) + ' så langt.', btns: [['Stopp', () => A.stopTimer(), 'ink'], ['Ferdig', () => toggle(tt.id), 'ghost']] });
  }
  if (P.placed.length && P.doneN === P.placed.length) {
    banners.push({ k: 'done', img: IMG.ill.allDone, title: 'Alt er gjort', body: P.placed.length + ' oppgaver og ' + fmtDur(P.total) + ' arbeid. Godt jobba.',
      btns: P.isToday ? [['Se i morgen', () => nav.setDate(tomorrow), 'ink'], ['Rund av dagen', () => nav.open('review'), 'ghost']] : [] });
  }
  if (key === tomorrow && !smart && P.placed.length) {
    banners.push({ k: 'plan', img: IMG.ill.evening, title: 'Morgendagen er ikke satt opp', body: P.placed.length + ' oppgaver, ' + fmtDur(P.total) + '. Velg det viktigste, eller la meg legge dem opp.',
      btns: [['Gå gjennom', () => nav.open('evening'), 'ink'], ['Planlegg nå', plan, 'ghost']] });
  }
  if (P.over.length) {
    const all = P.closed || P.free >= 0 ? P.over : tooMuch(P), ov = all.length ? all : P.over, ids = ov.map(t => t.id), nx = key === today ? 'i morgen' : 'neste dag';
    const newEnd = Math.ceil(P.end / 15) * 15;
    const names = ov.slice(0, 2).map(t => t.title).join(' og ') + (ov.length > 2 ? ' m.fl.' : '');
    const move = [['Velg hvilke', () => nav.open('pick', 'over:' + key), 'ink'], ['Flytt ' + ov.length + ' til ' + nx, () => anim(() => A.moveMany(ids, addDays(key, 1), nx)), 'ghost'], ['Til innboksen', () => anim(() => A.moveMany(ids, null)), 'ghost']];
    if (P.closed) banners.push({ k: 'full', icon: 'moon', tone: C.accent, title: 'Arbeidsdagen er over', body: names + ' er' + ' ikke gjort. Ta det i kveld, eller flytt det videre.', btns: move });
    else banners.push({ k: 'full', icon: 'alert', tone: C.imp, title: P.free < 0 ? fmtDur(-P.free) + ' mer enn du rekker i dag'.replace('i dag', key === today ? 'i dag' : dayTitle(key).toLowerCase()) : names + ' havner etter ' + clock(P.D.e), body: P.free < 0 ? 'Flytter du ' + names + ', går det opp.' : 'Det er ledig tid, men ikke sammenhengende nok.',
      btns: move.concat(newEnd <= 1440 ? [['Jobb til ' + clock(newEnd), () => anim(() => A.setDay(key, { e: newEnd })), 'ghost']] : []) });
  }
  if (P.isToday && wrapOn(S) && P.now >= Math.min(wrapAt(S), P.D.e) - 30 && P.placed.some(t => !t.done) && !banners.some(b => b.k === 'done')) {
    for (let i = banners.length - 1; i >= 0; i--) if (banners[i].k === 'full') banners.splice(i, 1);
    banners.push({ k: 'review', img: IMG.ill.review, title: 'Klar for å runde av?', body: 'Se hva du rakk, flytt resten og velg det viktigste for i morgen.', btns: [['Rund av dagen', () => nav.open('review'), 'ink']] });
  }
  // «Ikke nå» skjuler et varsel for i dag
  const ri = banners.findIndex(b => b.k === 'review'); if (ri > 0) banners.unshift(banners.splice(ri, 1)[0]);
  const hush = S.hush && S.hush.date === today ? S.hush.keys : [];
  const shown = banners.filter(b => hush.indexOf(b.k) < 0).map(b => (['off', 'timer', 'done'].indexOf(b.k) >= 0 || b.btns.some(x => /^(Ikke|Skjul|Hopp|Greit)/.test(x[0])) ? b : Object.assign({}, b, { btns: b.btns.concat([['Ikke nå', () => anim(() => A.hush(b.k)), 'ghost']]) })));
  // Ett kort om gangen. Trykk på pila for å se alle.
  const bannerList = clean ? [] : showBanners ? shown : density === 'detail' ? shown.slice(0, 1) : [];
  // Ledig tid i dag eller senere? Foreslå oppgaver fra innboksen som får plass (viktige først).
  const ossToday = (cloud.oss || []).filter(i => i.date === key && i.created_by !== cloud.me).sort((a, b) => (a.at == null ? 9999 : a.at) - (b.at == null ? 9999 : b.at));
  const suggest = !S.noSuggest && !P.off && !P.rest && !wide && hush.indexOf('suggest') < 0 && key >= today && P.free >= 15
    ? state.tasks.filter(t => !t.date && !t.repeat && !t.done && !t.someday && !t.waiting && t.min <= P.free).sort(byNeed).slice(0, 3)
    : [];
  const fl = followUps(state).filter(x => x.type === 'person' && x.late != null && x.late >= 0), followN = fl.length ? fl : null;
  const kb = useKeyboard(), bottomPad = kb ? kb + 6 : Math.max(insets.bottom, 10) + TAB_H + 16;
  const slim = density === 'compact';

  const main = (
    <View ref={rootRef} collapsable={false} style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: bottomPad }}>
      <View style={{ paddingHorizontal: 20, gap: C.glass ? 11 : 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <Press scale={0.99} onPress={titleTap} accessibilityRole="header" accessibilityLabel={dayTitle(key) + ', ' + dateLabel(key)} accessibilityHint="Trykk for kalender og søk, dobbelttrykk for ren visning" style={{ flex: 1 }}>
            <FadeIn key={key} from={8}>
              <Label numberOfLines={C.glass ? 1 : undefined} style={C.glass && !clean ? { marginRight: -220 } : null}>{dateLabel(key)}{holiday(key) ? ' · ' + holiday(key) : ''}</Label>
              <Txt w="x" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontSize: clean ? 36 : C.glass ? 34 : 30, letterSpacing: C.glass ? -1.2 : -1, marginTop: 3 }}>{dayTitle(key)}</Txt>
              {clean ? <Txt style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>{P.placed.length ? (P.placed.length - P.doneN) + ' igjen · ferdig ' + clock(P.end) + (over && !P.rest ? ' · ' + fmtDur(-P.free) + ' mer enn du rekker' : '') : 'Ingenting planlagt'}</Txt> : null}
            </FadeIn>
          </Press>
          {clean ? <Chip icon="list" label="Vis alt" onPress={() => anim(() => A.setSetting('cleanDay', false))} /> : <View style={{ flexDirection: 'row', gap: C.glass ? 4 : 8, marginBottom: 2, marginRight: C.glass ? -2 : 0 }}>
            {C.glass ? (
              <>
                {wide ? <IconBtn name="search" label="Søk" onPress={() => nav.open('search')} /> : <View>
                  <IconBtn name="inbox" label={'Innboks, ' + inboxN + ' oppgaver'} onPress={() => { haptic('light'); nav.open('inbox'); }} />
                  {inboxN ? <View pointerEvents="none" style={[st.ink, { position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' }]}><Txt w="x" style={{ fontSize: 11, color: '#FFFFFF' }}>{inboxN > 99 ? '99+' : inboxN}</Txt></View> : null}
                </View>}
                <View style={{ borderRadius: 17, margin: -2, borderWidth: 2, borderColor: smart ? C.accent : 'transparent' }}><IconBtn name="wand" label={smart ? 'Slå av smart-plan' : 'Planlegg dagen'} onPress={plan} /></View>
              </>
            ) : <>
            <Press onPress={() => { haptic('light'); nav.open('inbox'); }} accessibilityLabel={'Innboks, ' + inboxN + ' oppgaver'} style={[st.chipBg, { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }]}>
              <Icon name="inbox" size={19} color={C.text} stroke={2} />
              {inboxN ? <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 5, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}><Txt w="x" style={{ fontSize: 10.5, color: '#FFFFFF' }}>{inboxN > 99 ? '99+' : inboxN}</Txt></View> : null}
            </Press>
            <Press onPress={plan} accessibilityLabel={smart ? 'Slå av smart-plan' : 'Planlegg dagen'} style={[{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, smart ? { backgroundColor: C.accent, shadowColor: C.accent, shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 } : st.chipBg]}>
              <Icon name="wand" size={19} color={smart ? '#FFFFFF' : C.accent} stroke={2.2} />
            </Press>
            </>}
            <IconBtn name="list" label="Visning" onPress={() => nav.open('view')} />
            <IconBtn name="settings" label="Innstillinger" onPress={() => nav.open('settings')} />
          </View>}
        </View>
        {clean ? null : <ScrollView ref={stripRef} {...guardSwipe} horizontal showsHorizontalScrollIndicator={false} scrollEventThrottle={16} onScroll={e => { stripX.current = e.nativeEvent.contentOffset.x; }}
          onLayout={e => { stripBox.current.w = e.nativeEvent.layout.width; }} onContentSizeChange={w => { stripBox.current.cw = w; }} style={C.glass ? { marginHorizontal: -20, marginVertical: -12 } : null} contentContainerStyle={C.glass ? { gap: 7, flexGrow: 1, paddingHorizontal: 20, paddingVertical: 12 } : { gap: 6 }}>
          {!near ? <Press onPress={() => { haptic('select'); nav.setDate(today); }} accessibilityLabel="Tilbake til i dag" style={[st.chipBg, { height: C.glass ? 56 : 50, paddingHorizontal: 12, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }]}><Icon name="chevL" size={14} color={C.accent} /><Txt w="b" style={{ fontSize: 11.5, color: C.accentText }}>I dag</Txt></Press> : null}
          {strip.map(k => {
            const over = !!drag && drag.zone === 'd:' + k, on = k === key || over, d = fromKey(k);
            return (
              <Press key={k} onLayout={e => { stripL.current[k] = { x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width }; }} onPress={() => { haptic('select'); setOpen(null); nav.setDate(k); }} onLongPress={() => { haptic('medium'); nav.open('clean', k); }} delayLongPress={350} accessibilityLabel={dateLabel(k)}
                style={[{ width: 42, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center', gap: 1 }, C.glass && { width: undefined, minWidth: 44, flexGrow: 1, height: undefined, minHeight: 58, paddingVertical: 4, borderRadius: 19, gap: 2 }, on ? st.ink : drag ? { backgroundColor: C.chip, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.gap } : C.glass ? null : st.chipBg, over && { transform: [{ scale: 1.14 }] }, drag && k === key && { opacity: 0.45 }]}>
                {on ? <Sheen r={C.glass ? 18 : 15} /> : null}
                <Txt w="b" numberOfLines={C.glass ? 1 : undefined} maxFontSizeMultiplier={C.glass ? 1.08 : undefined} style={{ fontSize: C.glass ? 11 : 10, letterSpacing: C.glass ? 0.3 : 0, color: on ? (C.glass ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.75)') : C.glass && k === today ? C.accentText : C.muted }}>{k === today ? 'I DAG' : LET[monIdx(k)]}</Txt>
                <Txt w="x" style={{ fontSize: C.glass ? 17 : 16, color: on ? '#FFFFFF' : C.glass && k < today ? C.muted : C.text, fontVariant: C.glass ? ['tabular-nums'] : undefined }}>{d.getDate()}</Txt>
                <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: dayHasTasks(k) ? (on ? '#FFFFFF' : C.accent) : 'transparent' }} />
              </Press>
            );
          })}
          <Press onLayout={e => { stripL.current.pick = { x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width }; }} onPress={() => { haptic('light'); nav.open('goto'); }} accessibilityLabel="Velg en annen dag" style={[st.chipBg, drag && drag.zone === 'pick' && { transform: [{ scale: 1.14 }], borderColor: C.accent, borderWidth: 2 }, { width: 44, height: C.glass ? 56 : 50, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }]}><Icon name="cal" size={18} color={C.muted} /></Press>
        </ScrollView>}
        {P.allDay.length && !clean ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name="cal" size={13} color={C.accent} /><Txt w="b" numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>{P.allDay.map(x => x.title).join(' · ')}</Txt></View> : null}
        {P.placed.length && !clean ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {C.glass ? <DayRing key={key} done={P.doneN} total={P.placed.length} size={wide ? 40 : 36} /> : <Ring size={34} stroke={4} pct={P.placed.length ? P.doneN / P.placed.length : 0} color={P.doneN === P.placed.length ? C.good : C.accent}>
              <Txt w="x" style={{ fontSize: 10.5 }}>{P.doneN}</Txt>
            </Ring>}
            <View style={{ flex: 1 }}>
              <Txt w="b" style={{ fontSize: C.glass ? 15 : 13.5 }}>{P.doneN === P.placed.length ? 'Alt er gjort' : (P.placed.length - P.doneN) + ' igjen av ' + P.placed.length}</Txt>
              <Txt numberOfLines={C.glass ? 2 : undefined} style={{ fontSize: C.glass && wide ? 13 : 12, color: C.muted, fontVariant: ['tabular-nums'] }}>{fmtDur(P.left)} igjen · ferdig {clock(P.end)}{P.end > 1440 ? ' i morgen' : ''}</Txt>
            </View>
            {shown.some(b => b.k === 'review') ? <Btn label="Rund av dagen" icon="moonStar" onPress={() => nav.open('review')} style={{ height: 36, paddingHorizontal: 14 }} /> :
            <View style={[{ paddingHorizontal: 10, height: 28, borderRadius: 14, justifyContent: 'center', backgroundColor: over && !P.rest ? C.warnBg : C.okBg }, C.glass && { height: 32, borderRadius: 16, paddingHorizontal: wide ? 13 : 11, backgroundColor: C.cardStrong, borderWidth: 1, borderColor: over && !P.rest ? (C.dark ? 'rgba(248,184,200,0.34)' : 'rgba(168,60,99,0.24)') : C.cardBorder }]}>
              <Txt w="b" style={{ fontSize: C.glass && wide ? 13 : C.glass ? 12.5 : 12, fontVariant: C.glass ? ['tabular-nums'] : undefined, color: over && !P.rest ? C.imp : C.glass ? C.okText : '#1C684C' }}>{P.off ? 'Fri' : P.rest ? (holiday(key) ? 'Rød dag' : 'Helg') : over ? fmtDur(-P.free) + ' for mye' : fmtDur(P.free) + ' ledig'}</Txt>
            </View>}
          </View>
        ) : null}
      </View>

      {density === 'detail' && !clean ? (
        <ScrollView {...guardSwipe} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 10 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
          <Chip icon="cal" label={S.cal ? (events.filter(e => e.date === key).length + ' avtaler') : 'Kalender av'} onPress={() => nav.open('settings', 'plan')} />
          {P.isToday ? <Chip icon="flag" label="Rund av dagen" onPress={() => nav.open('review')} /> : null}
          {key === tomorrow ? <Chip icon="moonStar" label="Gå gjennom" onPress={() => nav.open('evening')} /> : null}
          <Chip icon="inbox" label="Innboks" onPress={() => nav.open('inbox')} />
        </ScrollView>
      ) : null}

      <ScrollView ref={listRef} onLayout={measureList} onContentSizeChange={(w, h) => { listBox.current.contentH = h; }} style={[{ flex: 1, marginTop: 8 }, C.glass && { marginTop: 6, marginHorizontal: 8, borderRadius: 24 }]} contentContainerStyle={{ paddingHorizontal: C.glass ? 8 : 16, paddingTop: 8, paddingBottom: 20 }}
        scrollEnabled={!drag} onScroll={e => { scrollY.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={16} keyboardShouldPersistTaps="handled">
        {shown.length > (density === 'detail' ? 1 : 0) && !clean ? (
          <Press scale={0.98} onPress={() => anim(() => setShowBanners(v => !v))} accessibilityLabel={shown[0].title + (shown.length > 1 ? ' og ' + (shown.length - 1) + ' til' : '') + '. Trykk for å vise'}
            style={[st.chipBg, { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18, marginBottom: 10 }, C.glass && { gap: 11, minHeight: 44, borderRadius: 20, marginBottom: 12 }]}>
            {(b => C.glass && b.img && SMALL[b.k] ? <Tile icon={SMALL[b.k]} size={26} color={C.accent} /> : b.img ? <Image source={b.img} style={{ width: 26, height: 26 }} /> : <Tile icon={b.icon} color={b.tone} size={C.glass ? 26 : 22} />)(density === 'detail' && !showBanners ? shown[1] : shown[0])}
            <Txt w="b" numberOfLines={1} style={{ flex: 1, fontSize: C.glass && wide ? 13.5 : 13 }}>{density === 'detail' && !showBanners ? 'Også: ' + shown[1].title : shown[0].title}</Txt>
            {shown.length > (density === 'detail' && !showBanners ? 2 : 1) ? <Txt w="b" style={{ fontSize: 12, color: C.muted }}>+{shown.length - (density === 'detail' && !showBanners ? 2 : 1)}</Txt> : null}
            <Icon name={showBanners ? 'up' : 'down'} size={15} color={C.muted} />
          </Press>
        ) : null}
        {bannerList.map((b, i) => (
          <FadeIn key={b.k} delay={i * 40}>
            <Glass style={{ padding: 14, flexDirection: 'row', gap: 12, marginBottom: 10 }}>
              {b.img ? <Image source={b.img} style={C.glass ? { width: 46, height: 46, marginLeft: -4, marginRight: -4 } : { width: 48, height: 48 }} /> : <Tile icon={b.icon} color={b.tone} size={34} />}
              <View style={{ flex: 1 }}>
                <Txt w="b" style={{ fontSize: C.glass ? 15 : 14 }}>{b.title}</Txt>
                <Txt style={{ fontSize: 12.5, lineHeight: 18, color: C.muted, marginTop: 3 }}>{b.body}</Txt>
                {b.btns.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>{b.btns.map(([l, fn, kind]) => <Btn key={l} label={l} onPress={fn} kind={kind} style={{ height: 34 }} />)}</View> : null}
              </View>
            </Glass>
          </FadeIn>
        ))}

        {!P.placed.length ? (
          <FadeIn><View style={{ alignItems: 'center', gap: 6, marginTop: C.glass ? 6 : 18, marginBottom: C.glass ? 22 : 0, paddingHorizontal: 20 }}>
            <Image source={IMG.ill.emptyDay} style={{ width: C.glass ? 168 : 190, height: C.glass ? 168 : 190 }} resizeMode="contain" />
            <Txt w="x" style={{ fontSize: 18 }}>Ingen oppgaver ennå</Txt>
            <Txt style={{ fontSize: 13, lineHeight: 19, color: C.muted, textAlign: 'center', maxWidth: 270 }}>Skriv nederst, f.eks. «Tilbud 2 t», «Ring Per kl{C.glass ? '\u00A0' : ' '}14» eller «Trening 45 min hverdager».</Txt>
            {C.glass ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 10 }}>
              <Chip icon="spark" label="Tøm hodet" onPress={() => { haptic('light'); nav.open('dump'); }} />
              {inboxN ? <Chip icon="inbox" label={'Hent fra innboksen · ' + inboxN} onPress={() => { haptic('light'); nav.open('inbox'); }} /> : null}
            </View> : null}
          </View></FadeIn>
        ) : null}

        <DayIn key={key} onLayout={e => { inY.current = e.nativeEvent.layout.y; }} dir={key > dayWas.current ? 1 : key < dayWas.current ? -1 : 0}>
        {!slim && P.placed.length ? <View pointerEvents="none" style={{ position: 'absolute', left: 46, top: 6, bottom: 14, width: 1.5, borderRadius: 1, backgroundColor: C.faint }} /> : null}
        {rows.map(r => {
          if (r.kind === 'task') {
            return <TaskRow key={r.key} row={r} density={density} expanded={open === r.id} cb={cb} dragging={!!drag && drag.id === r.id} dragY={dragY} calm={!!drag} onLayout={onRowLayout}
              timerOn={!!state.timer && state.timer.taskId === r.id} swipeLLabel={swipeL} focus={state.focus}
              repeat={tpl(r) ? tpl(r).repeat : null} pc={r.project ? projHue(state, r.project) : null}
              remind={remindOf(r)} nowMin={P.isToday ? P.now : null} rail={!slim} />;
          }
          if (r.kind === 'now') {
            return (
              <View key="now" onLayout={e => { nowY.current = e.nativeEvent.layout.y; }} style={{ flexDirection: 'row', alignItems: 'center', gap: slim ? 8 : 6, marginBottom: 8 }}>
                <View style={{ width: C.glass ? undefined : slim ? 44 : 42, minWidth: C.glass ? (slim ? 48 : 42) : undefined, paddingHorizontal: C.glass ? 5 : 0, height: C.glass ? 22 : 20, borderRadius: 11, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}><Sheen r={10} />
                  <Txt w="x" style={{ fontSize: C.glass && slim ? 12 : C.glass ? 11 : 10.5, color: '#FFFFFF', fontVariant: ['tabular-nums'] }}>{r.time}</Txt>
                </View>
                <View style={{ flex: 1, height: C.glass ? 1.5 : 2, borderRadius: 1, backgroundColor: C.accent, opacity: C.glass ? 0.4 : 0.85, overflow: 'hidden' }}><Sheen r={1} /></View>
              </View>
            );
          }
          if (r.kind === 'zone') {
            return <View key="zone" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, marginBottom: 10, paddingHorizontal: 4 }}><Txt w="x" style={{ fontSize: 13.5 }}>Etter jobb</Txt><Txt style={{ fontSize: 12.5, color: C.muted }}>{r.n ? r.n + ' igjen · ' + fmtDur(r.min) : 'alt gjort'}</Txt><View style={{ flex: 1, height: 1, backgroundColor: C.gap }} /></View>;
          }
          if (r.kind === 'gap') {
            if (slim && !r.cand) return null;
            if (P.isToday && r.e != null && r.e <= P.now) return null;
            return (
              <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                {!slim ? <Txt style={{ width: 42, paddingRight: C.glass ? 4 : 0, textAlign: 'right', fontSize: 11.5, color: C.muted }}>{r.time}</Txt> : null}
                <View style={{ flex: 1, minHeight: C.glass ? 36 : 30, borderRadius: C.glass ? 18 : 12, borderWidth: 1, borderStyle: 'dashed', borderColor: C.gap, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: C.glass ? 14 : 12, paddingRight: C.glass ? 5 : 4 }}>
                  <Txt style={{ fontSize: C.glass ? 13 : 12, color: C.muted, fontVariant: C.glass ? ['tabular-nums'] : undefined }}>{slim ? r.time + ' · ' : ''}{r.label}</Txt>
                  {r.cand && !drag ? (
                    <Press onPress={() => anim(() => A.fillGap(key, r.e, r.cand))} accessibilityLabel={'Fyll hullet med ' + r.candTitle} style={[st.chipBg, { height: C.glass ? 28 : 24, paddingHorizontal: C.glass ? 12 : 10, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
                      <Icon name="plus" size={11} color={C.text} stroke={3} /><Txt w="x" style={{ fontSize: C.glass ? 12.5 : 11.5 }}>Fyll</Txt>
                    </Press>
                  ) : null}
                </View>
              </View>
            );
          }
          if (r.kind === 'midnight') {
            const crossing = P.crossing[0];
            return (
              <View key="midnight" style={{ marginVertical: 6, marginBottom: 12, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ flex: 1, height: 1, backgroundColor: C.gap }} />
                  <View style={[st.chipBg, { flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: 12, borderRadius: 14 }]}>
                    <Icon name="moonStar" size={13} color={C.accent} stroke={2.2} />
                    <Txt w="b" style={{ fontSize: 12 }}>Midnatt · {dayTitle(addDays(key, 1)).toLowerCase()}</Txt>
                  </View>
                  <View style={{ flex: 1, height: 1, backgroundColor: C.gap }} />
                </View>
                <Txt style={{ fontSize: 12, color: C.muted, textAlign: 'center', lineHeight: 17 }}>
                  {crossing ? crossing.title + ' fortsetter ' + (key === today ? 'i morgen' : 'neste dag') + ' til ' + clock(crossing.e) + ' og vises der også.' : ''}
                  {r.late ? (crossing ? ' ' : '') + r.late + ' ' + (r.late === 1 ? 'oppgave starter' : 'oppgaver starter') + ' etter midnatt.' : ''}
                </Txt>
                {r.late ? (
                  <Btn label={'Flytt ' + r.late + ' til ' + (key === today ? 'i morgen' : 'neste dag')} kind="soft" icon="move" style={{ alignSelf: 'center', height: 34 }}
                    onPress={() => anim(() => A.moveMany(P.late.map(t => t.id), addDays(key, 1), key === today ? 'i morgen' : 'neste dag'))} />
                ) : null}
              </View>
            );
          }
          if (r.kind === 'carry') {
            const pcc = r.project ? projHue(state, r.project) : null;
            return (
              <View key={r.key} style={{ flexDirection: 'row', gap: 10, marginBottom: 8 }}>
                {!slim ? <Txt w="s" style={{ width: 42, paddingRight: C.glass ? 4 : 0, paddingTop: 14, textAlign: 'right', fontSize: 12, color: C.muted }}>{r.time}</Txt> : null}
                <Press grow scale={0.98} onPress={() => nav.open('task', r.id)} style={[st.glass, { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, borderRadius: 18, borderStyle: 'dashed', borderColor: pcc ? pcc.c : C.eventBorder, backgroundColor: C.card }]}>
                  <Press onPress={() => { A.toggleDone(r.id); }} hitSlop={10} accessibilityLabel={'Merk som gjort: ' + r.title}>
                    <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: pcc ? pcc.c : C.checkOff }} />
                  </Press>
                  <View style={{ flex: 1 }}>
                    <Txt w="x" style={{ fontSize: 10.5, letterSpacing: 1.1, color: C.muted }}>↪ FORTSETTER FRA {key === addDays(today, 1) ? 'I DAG' : 'I GÅR'}</Txt>
                    <Txt w="b" numberOfLines={1} style={{ fontSize: 15, marginTop: 2 }}>{r.title}</Txt>
                    <Txt style={{ fontSize: 12, color: C.muted, marginTop: 1, fontVariant: ['tabular-nums'] }}>{clock(r.s)}–{clock(r.e)} · {fmtDur(r.e - r.s)} av {fmtDur(r.total)}</Txt>
                  </View>
                </Press>
              </View>
            );
          }
          if (r.kind === 'block') {
            const bc = r.project === '!' ? C.imp : r.project ? projHue(state, r.project).c : C.muted;
            return (
              <View key={r.key} style={{ flexDirection: 'row', gap: 10, marginBottom: 6 }}>
                {!slim ? <Txt w="s" style={{ width: 42, paddingRight: C.glass ? 4 : 0, paddingTop: 7, textAlign: 'right', fontSize: 12, color: C.muted }}>{r.time}</Txt> : null}
                <Press onPress={() => nav.open('blocks')} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 12, borderLeftWidth: 3, borderLeftColor: bc, backgroundColor: C.ghost }}>
                  <Txt w="x" style={{ fontSize: 11, letterSpacing: 1, color: bc }}>{r.title.toUpperCase()}</Txt>
                  <Txt style={{ flex: 1, fontSize: 11.5, color: C.muted }}>{r.project === '!' ? 'viktige oppgaver' : r.project ? '#' + r.project : 'holdes ledig'}</Txt>
                  <Txt style={{ fontSize: 11.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{clock(r.s)}–{clock(r.e)}</Txt>
                </Press>
              </View>
            );
          }
          const icon = r.kind === 'lunch' ? 'lunch' : r.kind === 'habit' ? 'habit' : r.kind === 'break' ? 'coffee' : 'cal';
          const habit = r.kind === 'habit';
          const tint = r.kind === 'lunch' ? C.amber : r.kind === 'habit' ? C.good : r.kind === 'break' ? C.plum : C.accent;
          return (
            <View key={r.key} style={{ flexDirection: 'row', gap: 10, marginBottom: 8 }}>
              {!slim ? <Txt w="s" style={{ width: 42, paddingRight: C.glass ? 4 : 0, paddingTop: 9, textAlign: 'right', fontSize: 12, color: C.muted }}>{r.time}</Txt> : null}
              <Press onPress={habit && r.slot ? () => A.habitSlot(r.id, key, r.slot, !r.done) : habit ? () => { const h = state.habits.find(x => x.id === r.id); if (h) { A.habitSet(h.id, key, r.done ? 0 : h.target); haptic(r.done ? 'light' : 'success'); } } : undefined}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: C.glass ? 11 : 10, paddingVertical: C.glass ? 4 : 7, paddingHorizontal: C.glass ? 12 : 10, borderRadius: C.glass ? 18 : 15, minHeight: C.glass ? (habit ? 46 : 36) : undefined, backgroundColor: C.glass && (r.kind === 'break' || r.kind === 'lunch') ? 'transparent' : C.glassLo, borderWidth: 1, borderColor: C.glass && (r.kind === 'break' || r.kind === 'lunch') ? 'transparent' : C.cardBorder }}>
                <View style={{ opacity: habit && r.done ? 0.55 : C.glass && !habit ? 0.8 : 1 }}><Tile icon={habit && r.done ? 'check' : icon} src={habit && r.done ? null : actImage(r.title)} color={tint} size={C.glass && !habit ? 25 : 28} /></View>
                <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: C.glass ? 14 : 13.5, marginLeft: C.glass && !habit ? 3 : 0, color: habit && r.done ? C.muted : C.glass && !habit ? C.muted : C.text, textDecorationLine: habit && r.done ? 'line-through' : 'none' }}>{r.title}</Txt>
                {r.of ? <Txt style={{ fontSize: 12, color: C.muted }}>{r.n} av {r.of}</Txt> : null}
                <Txt style={{ fontSize: C.glass ? 13 : 11.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{clock(r.s)}–{clock(r.e)}</Txt>
              </Press>
            </View>
          );
        })}
        </DayIn>
        {ossToday.length && !drag ? (
          <FadeIn>
            <View style={[st.glass, { marginTop: 6, padding: 12, borderRadius: 20, gap: 4, borderWidth: 1, borderColor: C.glass ? 'rgba(227,160,194,0.5)' : 'rgba(232,96,142,0.25)' }]}>
              <Press onPress={() => nav.open('lists', 'oss')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                <Icon name="heart" size={14} color={C.rosa} stroke={2.4} />
                <Txt w="b" style={{ fontSize: 12.5, flex: 1 }}>Oss {key === today ? 'i dag' : dayTitle(key).toLowerCase()}</Txt>
                <Txt style={{ fontSize: 11.5, color: C.muted }}>{ossToday.filter(i => i.done).length}/{ossToday.length}</Txt>
              </Press>
              {ossToday.map(i => (
                <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 38 }}>
                  <Press onPress={() => { haptic('select'); ossToggle(i); }} hitSlop={8} accessibilityLabel={(i.done ? 'Angre ' : 'Fullfør ') + i.title}
                    style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: i.done ? C.rosa : C.checkOff, backgroundColor: i.done ? C.rosa : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                    {i.done ? <Icon name="check" size={13} color="#fff" stroke={3} /> : null}
                  </Press>
                  <View style={{ flex: 1 }}>
                    <Txt w="s" numberOfLines={1} style={{ fontSize: 13.5, color: i.done ? C.muted : C.text, textDecorationLine: i.done ? 'line-through' : 'none' }}>{i.title}</Txt>
                    <Txt style={{ fontSize: 11.5, color: C.muted }}>{[i.at != null ? clock(i.at) : null, i.min ? fmtDur(i.min) : null, i.by_name].filter(Boolean).join(' · ')}</Txt>
                  </View>
                </View>
              ))}
            </View>
          </FadeIn>
        ) : null}
        {suggest.length && !drag ? (
          <FadeIn>
            <View style={[st.glass, { marginTop: 6, padding: 12, borderRadius: 20, gap: 8, backgroundColor: C.glassLo }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Txt w="b" style={{ fontSize: 12.5 }}>{fmtDur(P.free)} ledig – hent fra innboksen?</Txt>
                <Press onPress={() => anim(() => A.hush('suggest'))} hitSlop={8} accessibilityLabel="Skjul forslag"><Icon name="x" size={13} color={C.muted} stroke={2.4} /></Press>
              </View>
              {suggest.map(t => (
                <Press key={t.id} scale={0.98} onPress={() => { anim(() => A.place(t.id, key)); haptic('light'); say('Lagt til ' + dayTitle(key).toLowerCase() + ': ' + t.title); }} accessibilityLabel={'Legg til ' + t.title}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 }}>
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={13} color={C.accentText} stroke={2.6} /></View>
                  <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 13.5 }}>{t.title}</Txt>
                  {t.project ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: projHue(state, t.project).c }} /> : null}
                  <Txt style={{ fontSize: 12, color: C.muted, fontVariant: ['tabular-nums'] }}>{fmtDur(t.min)}</Txt>
                </Press>
              ))}
            </View>
          </FadeIn>
        ) : null}
        {P.placed.length && !S.hintsSeen ? (
          <View style={[st.chipBg, { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, paddingLeft: 12, paddingRight: 4, height: 32, borderRadius: 16 }, C.glass && { height: undefined, minHeight: 32, paddingVertical: 4, maxWidth: '100%' }]}>
            <Icon name="spark" size={12} color={C.accent} stroke={2.4} />
            <Txt style={{ flexShrink: 1, fontSize: 11.5, color: C.muted }}>Sveip høyre: gjort · venstre: i morgen · hold og dra: flytt, også opp til en dato</Txt>
            <Press onPress={() => A.setSetting('hintsSeen', true)} hitSlop={8} accessibilityLabel="Skjul tips" style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={12} color={C.muted} stroke={2.4} /></Press>
          </View>
        ) : null}
      </ScrollView>

      {drag ? (
        <View ref={zoneRef} onLayout={() => { if (zoneRef.current && zoneRef.current.measureInWindow) zoneRef.current.measureInWindow((x, y) => { zoneTop.current = y; }); }}
          style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 8 }}>
          {[['prev', key === today ? 'I går' : 'Forrige dag', 'chevL'], ['next', key === today ? 'I morgen' : 'Neste dag', 'chevR'], ['inbox', 'Innboks', 'inbox'], ['del', 'Slett', 'trash']].map(([z, l, ic]) => {
            const on = drag.zone === z;
            return (
              <View key={z} style={[{ flex: 1, height: 92, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.gap, backgroundColor: C.chip },
                on && { backgroundColor: z === 'del' ? C.imp : C.ink, borderColor: 'transparent', transform: [{ scale: 1.06 }] }]}>
                <Icon name={ic} size={20} color={on ? '#FFFFFF' : C.text} />
                <Txt w="b" style={{ fontSize: 12.5, color: on ? '#FFFFFF' : C.text }}>{l}</Txt>
              </View>
            );
          })}
        </View>
      ) : clean ? null : (
        <Composer dateKey={key} focusTick={nav.compose} placeholder="Ny oppgave … f.eks. Tilbud 2 t"
          events={events}
          onSubmit={(txt, over, from) => { LayoutAnimation.configureNext(EASE); const id = A.addFromText(txt, { date: key, over }); if (id && from) flyTo(id, from); }}
          onMic={() => say('Trykk mikrofonen på tastaturet og si f.eks. «Ring Per i morgen klokka 14, et kvarter»')} />
      )}
      {drag ? (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, zIndex: 30, opacity: drag.zone ? 1 : 0, transform: [{ translateX: Animated.add(ghost.x, -110) }, { translateY: Animated.add(ghost.y, drag.zone && (drag.zone === 'pick' || drag.zone[1] === ':') ? 34 : -84) }] }}>
          <View style={[st.glass, { width: 220, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.sheet }]}>
            <Txt w="b" numberOfLines={1} style={{ fontSize: 14 }}>{(state.tasks.find(t => t.id === drag.id) || {}).title}</Txt>
            <Txt numberOfLines={1} style={{ fontSize: 12, color: C.accentText }}>{zoneText(drag.zone, key, today)}</Txt>
          </View>
        </Animated.View>
      ) : null}
      <Fly fly={fly} origin={origin.current} onDone={() => setFly(null)} />
    </View>
  );
  // Samme tre brettet og utbrettet, ellers forsvinner det du holder på å skrive når du bretter
  if (!wide) return <View style={{ flex: 1, flexDirection: 'row', gap: 4 }}><View style={{ flex: 1 }}>{main}</View></View>;
  // Brettet ut (Fold) / nettbrett: dagen til venstre, innboks og Oss i et sidepanel til høyre
  const inboxTasks = state.tasks.filter(t => !t.date && !t.done && !t.repeat && !t.someday && !t.waiting).sort((a, b) => (b.imp ? 1 : 0) - (a.imp ? 1 : 0));
  return (
    <View style={{ flex: 1, flexDirection: 'row', gap: 4 }}>
      <View style={{ flex: 1 }}>{main}</View>
      <View style={{ width: Math.min(400, winW * (C.glass ? 0.4 : 0.38)), paddingTop: insets.top + (C.glass ? 10 : 8), paddingBottom: bottomPad, paddingRight: C.glass ? 4 : 16 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: C.glass ? 14 : 10, paddingBottom: C.glass ? 44 : 20, paddingRight: C.glass ? 16 : 0, paddingLeft: C.glass ? 8 : 0, paddingTop: C.glass ? 6 : 0 }}>
          {C.glass && P.isToday ? <NowCard P={P} state={state} A={A} nav={nav} /> : null}
          {followN && P.isToday ? <Press scale={0.98} onPress={() => nav.open('person', followN[0].id)} style={[st.glass, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 22 }]}><Initial name={followN[0].name} size={36} /><View style={{ flex: 1 }}><Txt w="b" style={{ fontSize: 14 }}>Følg opp {followN[0].name}</Txt><Txt style={{ fontSize: 12.5, color: C.muted }}>{followN.length > 1 ? 'og ' + (followN.length - 1) + ' til' : 'på tide å ta kontakt'}</Txt></View><Icon name="chevR" size={14} color={C.muted} /></Press> : null}
          {C.glass && P.isToday ? <HabitStrip state={state} A={A} nav={nav} /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
            <Txt w="x" style={{ flex: 1, fontSize: 22, letterSpacing: -0.6, marginLeft: C.glass ? 4 : 0 }}>Innboks</Txt>
            {inboxTasks.length > 1 ? <Chip small icon="spark" label="Finn dager" onPress={() => { LayoutAnimation.configureNext(EASE); A.spread(inboxTasks.filter(t => !t.waiting).map(t => t.id), addDays(today, 1)); }} /> : null}
          </View>
          <InboxList state={state} A={A} nav={nav} tasks={inboxTasks} nextFree={t => nextFreeDay(state, t, { events })} />
        </ScrollView>
      </View>
    </View>
  );
}

/** Snitt over alle oppgaver med logget tid: hvor mye lenger enn anslått de tar. */
function allBias(state) {
  const ts = (state.tasks || []).filter(t => t.done && !t.repeat && t.actual >= 3 && t.min > 0).slice(-40);
  if (ts.length < 5) return null;
  return { ratio: ts.reduce((a, t) => a + t.actual, 0) / Math.max(1, ts.reduce((a, t) => a + t.min, 0)), n: ts.length };
}
