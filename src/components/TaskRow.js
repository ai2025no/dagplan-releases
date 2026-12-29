import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { C } from '../theme';
import Icon from './Icon';
import { Press, Sheen, Txt } from './ui';
import { clock, fmtDur, pad, todayKey } from '../logic/dates';
import { repeatLabel } from '../logic/parse';
import { haptic } from '../native/haptics';
import { IMG, GLASS_IC, actImage } from '../assets';
import { fmtClock as mmss, progressOf } from '../logic/focus';
import { T, openFrom, still, waveStep } from '../native/motion';

const TH = 96, LONG = 340, DOUBLE = 270;

/**
 * Én oppgave. Gester:
 * trykk = vis mer · dobbelttrykk = åpne detaljer · hold + dra = flytt i dagen · hold + slipp = hurtigmeny
 * sveip høyre = gjort · sveip venstre = i morgen
 */
function useTick(on) {
  const [, setT] = useState(0);
  useEffect(() => { if (!on) return; const id = setInterval(() => setT(x => x + 1), 1000); return () => clearInterval(id); }, [on]);
}

export default function TaskRow({ row, density = 'compact', expanded, cb, dragging, dragY, onLayout, calm, timerOn, swipeLLabel, focus, repeat, pc, remind, nowMin, rail }) {
  syncS();
  const running = !!focus && focus.running && focus.taskId === row.id;
  useTick(running);
  const progress = focus ? progressOf(focus, row.id, Date.now()) : null;
  const tx = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const card = useRef(null);
  const lag = useRef(new Animated.Value(0)).current, lastY = useRef(null);
  const openIt = () => openFrom(card, () => cbRef.current.onOpen(rowRef.current.id));
  // Selve flyttingen gjør LayoutAnimation. Her holdes raden litt igjen, mer jo lenger ned, så de kommer etter hverandre.
  // Starter og slutter på 0, så den kan aldri blinke eller bli stående feil.
  const moved = e => {
    const { y, height } = e.nativeEvent.layout, d = lastY.current == null ? 0 : y - lastY.current;
    lastY.current = y;
    if (onLayout) onLayout(row.id, y, height);
    if (calm || Math.abs(d) < 4) return;
    const n = waveStep(); if (!n) return;
    const to = (toValue, duration, easing) => Animated.timing(lag, { toValue, duration, easing, useNativeDriver: true });
    Animated.sequence([to(-Math.sign(d) * Math.min(16, Math.abs(d) * 0.05 * n), 90, Easing.out(Easing.quad)), to(0, T.list, Easing.inOut(Easing.quad))]).start();
  };
  const cbRef = useRef(cb); cbRef.current = cb;
  const rowRef = useRef(row); rowRef.current = row;
  const g = useRef({ timer: null, active: false, moved: false, dragging: false, child: false, x0: 0, y0: 0, lastTap: 0, tapT: null, armed: false });
  const prevDone = useRef(row.done), W = useRef(0);

  useEffect(() => {
    if (row.done && !prevDone.current && !still()) {
      burst.setValue(0);
      Animated.parallel([
        Animated.sequence([Animated.spring(pop, { toValue: 1.25, useNativeDriver: true, speed: 40, bounciness: 12 }), Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 6 })]),
        Animated.timing(burst, { toValue: 1, duration: T.pop, useNativeDriver: true })
      ]).start();
    }
    prevDone.current = row.done;
  }, [row.done]);

  useEffect(() => {
    if (still()) { lift.setValue(dragging ? 1 : 0); return; }
    Animated.spring(lift, { toValue: dragging ? 1 : 0, useNativeDriver: true, damping: 16, stiffness: 240 }).start();
  }, [dragging]);

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (e, s) => (g.current.active === true && (Math.abs(s.dy) > 5 || Math.abs(s.dx) > 5)) || (!g.current.active && Math.abs(s.dx) > 12 && Math.abs(s.dx) > Math.abs(s.dy) * 1.6),
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: () => { g.current.mode = g.current.active === true ? 'drag' : 'swipe'; clearTimeout(g.current.timer); },
    onPanResponderMove: (e, s) => {
      if (g.current.mode === 'drag') { g.current.dragging = true; cbRef.current.drag.move(s.dy, s.moveX, s.moveY); return; }
      const a = Math.abs(s.dx), v = Math.sign(s.dx) * (a < 110 ? a : 110 + (a - 110) * 0.3);
      tx.setValue(v);
      const on = Math.abs(v) > TH;
      if (on !== g.current.armed) { g.current.armed = on; if (on) haptic('select'); }
    },
    onPanResponderRelease: (e, s) => {
      const st = g.current;
      if (st.mode === 'drag') { st.active = false; if (st.dragging) cbRef.current.drag.end(); st.dragging = false; st.mode = null; st.skipEnd = true; return; }
      st.armed = false; st.mode = null; st.skipEnd = true;
      if (s.dx > TH) { Animated.spring(tx, { toValue: 0, useNativeDriver: true, damping: 18, stiffness: 200 }).start(); cbRef.current.onSwipeR(rowRef.current.id); }
      else if (s.dx < -TH) Animated.timing(tx, { toValue: -Math.max(460, W.current + 40), duration: still() ? 0 : T.out, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => { cbRef.current.onSwipeL(rowRef.current.id); setTimeout(() => tx.setValue(0), T.list + 60); }); // vent til raden er tonet bort, ellers glimter den til på plassen sin
      else Animated.spring(tx, { toValue: 0, useNativeDriver: true, damping: 18, stiffness: 200 }).start();
    },
    onPanResponderTerminate: () => {
      const st = g.current;
      if (st.mode === 'drag' && st.dragging) cbRef.current.drag.end();
      st.active = false; st.dragging = false; st.mode = null; st.armed = false;
      Animated.spring(tx, { toValue: 0, useNativeDriver: true }).start();
    }
  }), []);

  const touch = {
    onTouchStart: e => {
      const st = g.current, n = e.nativeEvent;
      st.x0 = n.pageX; st.y0 = n.pageY; st.moved = false; st.active = false; st.dragging = false; st.skipEnd = false;
      clearTimeout(st.timer);
      st.timer = setTimeout(() => {
        if (st.moved || st.child) return;
        if (rowRef.current.pinned) { st.active = 'menu'; haptic('medium'); return; }
        st.active = true; haptic('medium'); cbRef.current.drag.arm(rowRef.current.id);
      }, LONG);
    },
    onTouchMove: e => {
      const st = g.current, n = e.nativeEvent;
      if (!st.moved && (Math.abs(n.pageX - st.x0) > 8 || Math.abs(n.pageY - st.y0) > 8)) { st.moved = true; if (st.active !== true) clearTimeout(st.timer); }
    },
    onTouchEnd: () => {
      const st = g.current; clearTimeout(st.timer);
      const child = st.child; st.child = false;
      if (st.skipEnd) { st.skipEnd = false; st.active = false; return; }
      if (st.active === true && !st.dragging) { st.active = false; cbRef.current.drag.cancel(); cbRef.current.onMenu(rowRef.current.id); return; }
      if (st.active === 'menu') { st.active = false; cbRef.current.onMenu(rowRef.current.id); return; }
      st.active = false;
      if (st.moved || child) return;
      const now = Date.now();
      if (now - st.lastTap < DOUBLE) { clearTimeout(st.tapT); st.lastTap = 0; haptic('light'); openRef.current(); }
      else { st.lastTap = now; st.tapT = setTimeout(() => cbRef.current.onExpand(rowRef.current.id), DOUBLE); }
    },
    onTouchCancel: () => { const st = g.current; clearTimeout(st.timer); st.child = false; if (st.active === true && !st.dragging) cbRef.current.drag.cancel(); st.active = false; }
  };
  const openRef = useRef(openIt); openRef.current = openIt;
  const childIn = () => { g.current.child = true; clearTimeout(g.current.timer); };

  const compact = density === 'compact';
  const detail = density === 'detail';
  const subs = row.subs || [];
  const subsDone = subs.filter(x => x.done).length;
  const minH = detail ? Math.round(Math.max(64, Math.min(150, 36 + row.min * 0.85))) : compact ? (C.glass ? (row.done ? 42 : 52) : 50) : 60;
  const revealR = tx.interpolate({ inputRange: [0, 40, TH], outputRange: [0, 0.6, 1], extrapolate: 'clamp' });
  const revealL = tx.interpolate({ inputRange: [-TH, -40, 0], outputRange: [1, 0.6, 0], extrapolate: 'clamp' });
  const scale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] });
  const wrapStyle = dragging ? { zIndex: 20, elevation: 20, transform: [{ translateY: dragY }, { scale }] } : { transform: [{ translateY: lag }, { scale }] };
  const late = !row.done && row.overdue;
  const isNow = nowMin != null && !row.done && row.s <= nowMin && nowMin < row.e;
  const leftMin = isNow ? row.e - nowMin : 0;
  const flags = [];
  if (row.overdue) flags.push(['Glemt?', C.imp]);
  if (row.crosses && !row.done) flags.push(['Fortsetter i morgen til ' + clock(row.e), C.accentText]);
  if (row.due && !row.done) { const n = Math.round((new Date(row.due + 'T12:00:00') - new Date(todayKey() + 'T12:00:00')) / 86400000); flags.push([n < 0 ? 'Frist passert' : n === 0 ? 'Frist i dag' : n === 1 ? 'Frist i morgen' : 'Frist om ' + n + ' d', n <= 1 ? C.imp : C.amber]); }
  if (row.waiting && !row.done) flags.push(['Venter' + (row.waiting.who ? ' på ' + row.waiting.who : ''), C.info]);
  if (row.moves >= 3 && !row.done) flags.push(['Utsatt ' + row.moves + '×', C.amber]);
  if (row.after && !row.done) flags.push(['Etter annen oppgave', C.muted]);
  if ((row.files || []).length) flags.push(['📎 ' + row.files.length, C.muted]);
  const pct = progress ? 1 - progress.remain / Math.max(1, progress.len * 60) : 0;
  const tag = row.project ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9, backgroundColor: pc ? pc.soft : C.accentSoft }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: pc ? pc.c : C.accent }} />
      <Txt w="s" style={{ fontSize: 11.5, color: C.text }}>{row.project}</Txt>
    </View>
  ) : null;

  const act = C.glass && !row.done ? actImage(row.title) : null;
  const Check = (
    <Pressable onPressIn={childIn} onPress={() => cbRef.current.onToggle(row.id)} hitSlop={10} accessibilityRole="checkbox" accessibilityState={{ checked: row.done }} accessibilityLabel={(row.done ? 'Merk som ikke gjort: ' : 'Merk som gjort: ') + row.title}>
      <Animated.View style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pop }] }}>
        {row.done ? <Image source={C.glass ? GLASS_IC.check : IMG.check[2]} style={{ width: C.glass ? 28 : 30, height: C.glass ? 28 : 30, opacity: C.glass ? 0.8 : 1 }} /> : C.glass && act ? (
          <Image source={act} style={{ width: 31, height: 31 }} />
        ) : C.glass ? (
          <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: row.imp ? C.imp : C.dark ? 'rgba(255,255,255,0.35)' : 'rgba(120,110,210,0.38)', backgroundColor: C.dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.75)' }} />
        ) : (
          <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: row.imp ? C.imp : pc ? pc.c : C.checkOff, backgroundColor: isNow ? 'rgba(255,255,255,0.9)' : 'transparent' }} />
        )}
        <Animated.Image pointerEvents="none" source={IMG.check[3]} style={{ position: 'absolute', left: -15, top: -15, width: 58, height: 58, opacity: burst.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }), transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.25] }) }] }} />
      </Animated.View>
    </Pressable>
  );

  const Right = progress ? (
    <Pressable onPressIn={childIn} onPress={() => cbRef.current.onFocus(row.id)} hitSlop={6} accessibilityLabel={progress.running ? 'Pause fokus' : 'Fortsett fokus'}
      style={[s.live, { backgroundColor: progress.running ? C.accent : C.accentSoft }]}>
      <Icon name={progress.running ? 'pause' : 'play'} size={10} color={progress.running ? '#FFFFFF' : C.accentText} fill />
      <Txt w="b" style={{ fontSize: 12, color: progress.running ? '#FFFFFF' : C.accentText, fontVariant: ['tabular-nums'] }}>{mmss(progress.remain)}</Txt>
    </Pressable>
  ) : (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      {row.imp && !row.done ? <Icon name="flag" size={13} color={C.imp} stroke={2.4} /> : null}
      {compact && row.pinned && !row.done ? <Icon name="lock" size={12} color={C.muted} stroke={2.2} /> : null}
      {remind ? <Icon name="bell" size={12} color={C.muted} stroke={2.2} /> : null}
      {timerOn ? <View style={[s.dot, { backgroundColor: C.imp }]} /> : null}
      {compact && flags.length && !(C.glass && late) ? <View style={[s.dot, { backgroundColor: flags[0][1] }]} /> : null}
      {C.glass && compact && pc ? <View style={[s.dot, { width: 7, height: 7, borderRadius: 4, backgroundColor: pc.c }]} /> : null}
      {compact ? <Txt w={C.glass ? 'm' : 's'} style={[s.meta, C.glass && s.time, late && { color: C.imp }]}>{clock(row.s)}</Txt> : null}
      <View style={[s.dur, C.glass && !compact && { paddingTop: 5 }]}><Txt w="b" style={{ fontSize: C.glass ? 13 : 11.5, fontVariant: ['tabular-nums'], color: C.glass && row.done ? C.muted : C.text }}>{fmtDur(!row.done && row.len ? row.len : row.min)}</Txt></View>
    </View>
  );

  return (
    <Animated.View onLayout={moved} style={[{ flexDirection: 'row', gap: 10, marginBottom: compact ? 7 : 9 }, wrapStyle]}>
      {!compact ? (
        <View style={{ width: 42, paddingTop: 15, paddingRight: C.glass ? 4 : 0, alignItems: 'flex-end', gap: 6 }}>
          <Txt w={isNow ? 'x' : 's'} style={{ fontSize: 12, color: late ? C.imp : isNow ? C.accent : C.muted, fontVariant: ['tabular-nums'] }}>{clock(row.s)}</Txt>
          {row.pinned ? <Icon name="lock" size={12} color={C.muted} stroke={2.2} /> : null}
          {rail ? <View style={{ position: 'absolute', right: -9, top: 18, width: 9, height: 9, borderRadius: 5, backgroundColor: row.done ? C.checkOff : isNow ? C.accent : pc ? pc.c : '#FFFFFF', borderWidth: 2, borderColor: isNow ? '#FFFFFF' : row.done ? C.checkOff : pc ? pc.c : C.checkOff }} /> : null}
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.reveal, { backgroundColor: C.accent, opacity: revealR, alignItems: 'flex-start', paddingLeft: 18 }]}><Sheen r={20} />
          <View style={s.revealIn}><Icon name="check" size={17} color="#FFFFFF" stroke={3} /><Txt w="x" style={s.revealTxt}>{row.done ? 'Angre' : 'Gjort'}</Txt></View>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.reveal, { backgroundColor: C.alt, opacity: revealL, alignItems: 'flex-end', paddingRight: 18 }]}>
          <View style={s.revealIn}><Txt w="x" style={s.revealTxt}>{swipeLLabel}</Txt><Icon name="move" size={17} color="#FFFFFF" stroke={2.6} /></View>
        </Animated.View>
        <Animated.View ref={card} collapsable={false} onLayout={e => { W.current = e.nativeEvent.layout.width; }} {...pan.panHandlers} {...touch} style={[s.card, { minHeight: minH, transform: [{ translateX: tx }] }, compact && s.cardCompact, row.done && (C.glass ? s.cardDone : { opacity: 0.55 }), dragging && s.lift, expanded && s.cardOpen, isNow && s.cardNow, progress && progress.running && { borderColor: C.accent }]}>
          <View style={{ flexDirection: 'row', alignItems: compact ? 'center' : 'flex-start', gap: 11 }}>
            {Check}
            <View accessible={!expanded} accessibilityRole={expanded ? undefined : "button"} accessibilityLabel={row.title + (row.done ? ', gjort' : ', ' + clock(row.s)) + ', ' + fmtDur(row.min) + (row.imp ? ', viktig' : '')}
              accessibilityActions={[{ name: 'activate', label: 'Åpne' }, { name: 'move', label: swipeLLabel || 'Flytt' }, { name: 'focus', label: 'Start fokus' }, { name: 'menu', label: 'Flere valg' }]}
              onAccessibilityAction={e => { const c = cbRef.current, id = rowRef.current.id, k = e.nativeEvent.actionName; if (k === 'move') c.onSwipeL(id); else if (k === 'focus') c.onFocus(id); else if (k === 'menu') c.onMenu(id); else c.onOpen(id); }}
              style={{ flex: 1, gap: 4, paddingTop: compact ? 0 : 4, minWidth: 0 }}>
              {isNow && !compact ? <Txt w="x" style={{ fontSize: 10.5, letterSpacing: 1.2, color: C.accent }}>PÅGÅR NÅ · {fmtDur(leftMin)} IGJEN</Txt> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <Txt w="b" numberOfLines={expanded ? 3 : compact ? 1 : 2} style={{ flex: 1, fontSize: 15, lineHeight: 20, color: row.done ? C.muted : C.text, textDecorationLine: row.done ? 'line-through' : 'none' }}>{row.title}</Txt>
              </View>
              {!compact ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                  <Txt style={s.meta}>{clock(row.s)}–{clock(row.e)}</Txt>
                  {tag}
                  {subs.length ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><Icon name="list" size={12} color={C.muted} /><Txt w="s" style={s.meta}>{subsDone}/{subs.length}</Txt></View> : null}
                  {flags.map(([l, c]) => <Txt key={l} w="b" style={[s.meta, { color: c }]}>{l}</Txt>)}
                </View>
              ) : null}
              {detail && row.notes && !expanded ? <Txt numberOfLines={1} style={[s.meta, { marginTop: 2 }]}>{row.notes}</Txt> : null}
            </View>
            {Right}
          </View>

          {expanded ? (
            <View style={{ marginTop: 12, gap: 10, paddingLeft: 39 }}>
              {compact ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                  <Txt style={s.meta}>{clock(row.s)}–{clock(row.e)} · {!row.done && row.len && row.len < row.min ? fmtDur(row.len) + ' igjen av ' + fmtDur(row.min) : fmtDur(row.min)}</Txt>
                  {tag}
                  {row.pinned ? <View style={s.tag}><Txt w="s" style={{ fontSize: 11.5 }}>Fast tid</Txt></View> : null}
                  {flags.map(([l, c]) => <Txt key={l} w="b" style={[s.meta, { color: c }]}>{l}</Txt>)}
                </View>
              ) : null}
              {repeat ? <Txt style={s.meta}>Gjentas {repeatLabel(repeat)}</Txt> : null}
              {remind ? <Txt style={s.meta}>{remind.alarm ? 'Alarm' : 'Påminnelse'} {remind.min ? remind.min + ' min før' : 'ved start'}</Txt> : null}
              {row.actual ? <Txt style={s.meta}>Logget {fmtDur(row.actual)} av {fmtDur(row.min)}</Txt> : null}
              {row.notes ? <Txt style={{ fontSize: 13, lineHeight: 19, color: C.muted }}>{row.notes}</Txt> : null}
              {subs.map(sb => (
                <Pressable key={sb.id} onPressIn={childIn} onPress={() => cbRef.current.onSub(row.id, sb.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessibilityRole="checkbox" accessibilityState={{ checked: sb.done }}>
                  <View style={{ width: 18, height: 18, borderRadius: 6, borderWidth: 2, borderColor: sb.done ? C.accent : C.checkOff, backgroundColor: sb.done ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{sb.done ? <Icon name="check" size={10} color="#FFFFFF" stroke={3.4} /> : null}</View>
                  <Txt w="s" style={{ flex: 1, fontSize: 13.5, color: sb.done ? C.muted : C.text, textDecorationLine: sb.done ? 'line-through' : 'none' }}>{sb.t}</Txt>
                </Pressable>
              ))}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {!row.done ? <Mini icon={progress && progress.running ? 'pause' : 'play'} fill label={progress && progress.running ? 'Pause' : progress ? 'Fortsett' : 'Start fokus'} ink onIn={childIn} onPress={() => cbRef.current.onFocus(row.id)} /> : null}
                <Mini icon="check" label={row.done ? 'Angre' : 'Ferdig'} onIn={childIn} onPress={() => cbRef.current.onToggle(row.id)} />
                <Mini icon="timer" label={row.done ? 'Brukt tid' : 'Ferdig med tid'} onIn={childIn} onPress={() => cbRef.current.onLogTime(row.id)} />
                <Mini icon="move" label={swipeLLabel} onIn={childIn} onPress={() => cbRef.current.onSwipeL(row.id)} />
                <Mini icon="note" label="Detaljer" onIn={childIn} onPress={openIt} />
              </View>
            </View>
          ) : null}
          {progress || isNow ? (
            <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: C.glass ? 4 : 5, height: 3, borderRadius: 2, backgroundColor: C.accentSoft, overflow: 'hidden' }}>
              <View style={{ width: Math.round((progress ? pct : (nowMin - row.s) / Math.max(1, row.e - row.s)) * 100) + '%', height: 3, borderRadius: C.glass ? 2 : 0, overflow: 'hidden', backgroundColor: C.accent }}><Sheen r={2} /></View>
            </View>
          ) : null}
        </Animated.View>
      </View>
    </Animated.View>
  );
}

function Mini({ icon, label, onPress, onIn, ink, fill }) {
  return (
    <Press onPressIn={onIn} onPress={onPress} accessibilityLabel={label} style={{ height: 32, paddingHorizontal: 12, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 6, overflow: 'hidden', backgroundColor: ink ? C.ink : C.ghost }}>{ink ? <Sheen r={16} /> : null}
      <Icon name={icon} size={13} color={ink ? '#FFFFFF' : C.text} stroke={2.2} fill={fill} />
      <Txt w="b" style={{ fontSize: 12, color: ink ? '#FFFFFF' : C.text }}>{label}</Txt>
    </Press>
  );
}

// Stiler bygges på nytt når temaet endres (lys/mørk)
const s = {};
function syncS() { const G = C.glass; if (s.__bg !== C.bg + G) { Object.assign(s, StyleSheet.create({
  card: { padding: 12, borderRadius: 20, backgroundColor: C.cardStrong, borderWidth: 1, borderColor: C.cardBorder, ...(G ? { boxShadow: C.shadowRow } : null) },
  cardCompact: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 18 },
  cardOpen: { backgroundColor: C.cardStrong, ...(G ? { borderColor: C.cardBorder, boxShadow: C.shadow, opacity: 1 } : null) },
  // Gjort: legger fra seg kortet og trer tilbake, så det som gjenstår får flatene
  cardDone: { paddingVertical: 6, backgroundColor: 'transparent', borderColor: 'transparent', boxShadow: undefined },
  time: { fontSize: 13, minWidth: 38, textAlign: 'right' },
  cardNow: G ? { backgroundColor: C.dark ? 'rgba(166,160,244,0.24)' : 'rgba(255,255,255,0.94)', borderColor: C.dark ? 'rgba(198,190,255,0.42)' : 'rgba(150,136,232,0.45)', boxShadow: C.shadow } : { backgroundColor: C.cardStrong, shadowColor: '#2B3060', shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
  lift: G ? { backgroundColor: C.dark ? C.solid : '#FFFFFF', boxShadow: C.shadowUp } : { backgroundColor: C.solid, shadowColor: '#0F1119', shadowOpacity: 0.28, shadowRadius: 22, shadowOffset: { width: 0, height: 14 }, elevation: 14 },
  meta: { fontSize: 12, color: C.muted, fontVariant: ['tabular-nums'] },
  tag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9, backgroundColor: C.ghost },
  dur: G ? { minWidth: 46, alignItems: 'flex-end' } : { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 9, backgroundColor: C.cardStrong },
  live: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, height: 26, borderRadius: 13 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  reveal: { borderRadius: 20, justifyContent: 'center' },
  revealIn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  revealTxt: { color: '#FFFFFF', fontSize: 13 }
})); s.__bg = C.bg + G; } }
syncS();

