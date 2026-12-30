import { GlassFill, glassAt } from '../components/Charts';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, PanResponder, Pressable, ScrollView, TextInput, View, useWindowDimensions, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BREAK, C, F, TAB_H, projHue } from '../theme';
import CalmFocus from '../components/CalmFocus';
import FocusRing from '../components/FocusRing';
import FullFocus from '../components/FullFocus';
import { celebrate } from '../components/Celebrate';
import Icon from '../components/Icon';
import { Btn, Chip, Columns, FadeIn, Glass, IconBtn, Label, Press, Ring, Segmented, st, Switch, Txt, Sheen, Tile } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { planDay } from '../logic/plan';
import { addDays, clock, fmtDur, todayKey } from '../logic/dates';
import { fmtClock, liveRemain, progressOf, taskLen } from '../logic/focus';
import { testFocusAlarm } from '../native/notify';
import { SOUNDS, previewSound, setVolume, stopSound } from '../native/sound';
import { haptic } from '../native/haptics';
import { GLASS_IC, IMG } from '../assets';
import { guardSwipe, useStill } from '../native/motion';

// Regn, hav og støy får egne ikoner i Glass («Hav» sto med en måne)
const SOUND_IC = { off: 'mute', rain: 'rain', sea: 'wave', white: 'noise' };
const ALARM_TXT = { alarm: 'Ringer som alarm', sound: 'Varsel med lyd', vibrate: 'Bare vibrasjon', silent: 'Stille varsel' };
const ALARM_COL = { alarm: '#E0604B', sound: '#CF8217', vibrate: '#8A50D6', silent: '#66708A' };

const PLAIN = { backgroundColor: 'transparent', borderColor: 'transparent', boxShadow: undefined };

export default function FocusScreen() {
  const { state, A, events, say } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  const quiet = useStill();
  const wide = C.glass && winW >= 760; // brettet ut: ring til venstre, alt annet til høyre
  const SIZE = wide ? Math.min(400, Math.max(280, winH - 640), (Math.min(winW, 1180) - 52) * 0.52 - 20) : Math.max(240, Math.min(winW - 80, 380)); // større ring på brettet ut Fold
  const f = state.focus;
  const S = state.settings;
  const [now, setNow] = useState(Date.now());
  const [alarmOpen, setAlarmOpen] = useState(false);
  const breath = useRef(new Animated.Value(1)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const swipeX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!f.running) return;
    const iv = setInterval(() => { setNow(Date.now()); A.focusCheck(); }, 500);
    return () => clearInterval(iv);
  }, [f.running]);
  useEffect(() => { setNow(Date.now()); }, [f.taskId, f.remain, f.mode]);

  useEffect(() => {
    if (nav.focusId) { A.focusSelect(nav.focusId, true); nav.setFocusId(null); }
  }, [nav.focusId]);

  const P = useMemo(() => planDay(state, todayKey(), { events }), [state.tasks, state.days, state.settings, state.habits, state.timer, f.running, f.taskId, f.len, events, nav.tick]);
  const open = P.placed.filter(t => !t.done);
  const task = state.tasks.find(t => t.id === f.taskId) || null;
  useEffect(() => { if (!f.taskId && !nav.focusId && open[0] && f.mode === 'focus') A.focusSelect(open[0].id, false); }, [f.taskId, open.length]);

  const idx = task ? open.findIndex(t => t.id === task.id) : -1;
  const nextTask = open.find((t, i) => i > idx && t.id !== (task && task.id)) || open.find(t => t.id !== (task && task.id)) || null;
  const go = dir => {
    if (!open.length) return;
    const j = idx < 0 ? 0 : (idx + dir + open.length) % open.length;
    if (open[j] && (!task || open[j].id !== task.id)) { haptic('select'); A.focusSelect(open[j].id, false); }
  };
  const goRef = useRef(go); goRef.current = go;
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (e, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderMove: (e, g) => swipeX.setValue(g.dx * 0.5),
    onPanResponderRelease: (e, g) => {
      if (Math.abs(g.dx) > 60) {
        const dir = g.dx < 0 ? 1 : -1;
        Animated.timing(swipeX, { toValue: -dir * 160, duration: 120, useNativeDriver: true }).start(() => {
          goRef.current(dir); swipeX.setValue(dir * 160);
          Animated.spring(swipeX, { toValue: 0, useNativeDriver: true, damping: 18, stiffness: 220 }).start();
        });
      } else Animated.spring(swipeX, { toValue: 0, useNativeDriver: true, damping: 18, stiffness: 220 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(swipeX, { toValue: 0, useNativeDriver: true, damping: 18, stiffness: 220 }).start()
  }), []);

  const remain = liveRemain(f, now);
  const total = Math.max(1, f.len * 60);
  const pct = 1 - remain / total;
  const isBreak = f.mode === 'break';
  const started = remain < total;
  const col = isBreak ? BREAK : task && task.project ? projHue(state, task.project).c : C.accent;

  useEffect(() => {
    if (f.running && remain <= 60 && !quiet) {
      const a = Animated.loop(Animated.sequence([
        Animated.timing(breath, { toValue: 0.45, duration: 800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breath, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ]));
      a.start(); return () => { a.stop(); breath.setValue(1); };
    }
  }, [f.running, remain <= 60, quiet]);
  useEffect(() => {
    if (quiet) { ring.setValue(f.running || isBreak ? 0.4 : 0); return; }
    if (!isBreak && !f.running) return;
    const a = Animated.loop(Animated.sequence([
      Animated.timing(ring, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(ring, { toValue: 0, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
    ]));
    a.start(); return () => { a.stop(); ring.setValue(0); };
  }, [isBreak, f.running, quiet]);

  const focusToday = (state.focusLog || []).filter(x => x.date === todayKey());
  const todayMin = focusToday.reduce((a, x) => a + x.min, 0);
  const bySess = {};
  focusToday.forEach(x => {
    const tk = state.tasks.find(t => t.id === x.taskId);
    const k = x.taskId || 'x';
    if (!bySess[k]) bySess[k] = { k, title: tk ? tk.title : 'Fokus', min: 0, c: tk && tk.project ? projHue(state, tk.project).c : C.accent };
    bySess[k].min += x.min;
  });
  const todaySessions = Object.keys(bySess).map(k => bySess[k]).filter(x => x.min > 0).sort((a, b) => b.min - a.min);
  const paused = Object.keys(f.saved || {}).map(id => state.tasks.find(t => t.id === id)).filter(t => t && !t.done && (!task || t.id !== task.id));
  const queue = open.filter(t => (!task || t.id !== task.id) && !(f.saved || {})[t.id]).slice(0, 5);
  const fullLen = task ? taskLen(task) : null;
  const lens = isBreak ? [5, 10, 15] : [15, 25, 45, 60];
  const alarm = S.focusAlarm || 'alarm';
  const [calm, setCalm] = useState(false);
  const [full, setFull] = useState(false);
  const [dragSec, setDragSec] = useState(null);
  const lastTap = useRef(0);
  // Midt i ringen: alltid pause / start. Tomt område: dobbelttrykk for fullskjerm.
  const ringTap = () => { haptic('medium'); A.focusToggle(); };
  const bgTap = () => { const t = Date.now(); if (t - lastTap.current < 340) { lastTap.current = 0; haptic('light'); setFull(true); } else lastTap.current = t; };
  const [note, setNote] = useState('');
  const saveNote = () => { if (!note.trim()) return; A.addFromText(note.trim(), { inbox: true }); setNote(''); haptic('success'); };
  const openDnd = () => {
    haptic('select');
    if (Platform.OS === 'ios') { say('Åpne Kontrollsenter og trykk på Fokus'); return; }
    try { require('expo-intent-launcher').startActivityAsync('android.settings.ZEN_MODE_SETTINGS').catch(() => say('Åpne «Ikke forstyrr» fra hurtiginnstillingene')); } catch (e) { say('Åpne «Ikke forstyrr» fra hurtiginnstillingene'); }
  };
  const goal = S.focusGoal || 240;
  useEffect(() => {
    if (todayMin >= goal && S.goalDone !== todayKey() && todayMin > 0) { A.setSetting('goalDone', todayKey()); celebrate('confetti'); say('Dagsmålet for fokus er nådd – ' + fmtDur(todayMin) + ' 🎯'); }
  }, [todayMin >= goal]);
  const goalStreak = useMemo(() => {
    const per = {};
    (state.focusLog || []).forEach(x => { per[x.date] = (per[x.date] || 0) + x.min; });
    let k = todayKey(), n = 0;
    if ((per[k] || 0) < goal) k = addDays(k, -1);
    for (let i = 0; i < 365 && (per[k] || 0) >= goal; i++) { n++; k = addDays(k, -1); }
    return n;
  }, [state.focusLog, goal]);
  const sound = S.focusSound || 'off';
  const vol = S.focusVolume != null ? S.focusVolume : 0.6;
  const bottomPad = Math.max(insets.bottom, 10) + TAB_H + 24;
  const big = remain >= 3600;

  return (
    <ScrollView scrollEnabled={dragSec == null} style={{ flex: 1 }} contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: bottomPad, paddingHorizontal: 18 }}>
      {/* Dobbelttrykk hvor som helst utenfor knapper og ring → fullskjerm */}
      <Pressable onPress={bgTap} style={{ alignItems: 'center', gap: 14 }}>
      <View style={{ alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 4 }}>
        <View>
          <Label>{isBreak ? 'Pause' : f.running ? 'Pågår' : 'Fokusøkt'}</Label>
          <Txt w="x" style={{ fontSize: C.glass ? 34 : 32, letterSpacing: C.glass ? -1.2 : -1.1, marginTop: C.glass ? 3 : 4 }}>Fokus</Txt>
        </View>
        <Press onPress={() => nav.open('timelog', todayKey())} accessibilityLabel="Dagens fokusmål og tidslogg" style={[st.chipBg, { flexDirection: 'row', alignItems: 'center', gap: 8, height: C.glass ? 44 : 40, paddingLeft: C.glass ? 7 : 6, paddingRight: C.glass ? 15 : 12, borderRadius: 22, marginBottom: 2 }]}>
          <Ring size={28} stroke={3.5} pct={Math.min(1, todayMin / goal)} color={todayMin >= goal ? C.good : C.accent}>
            {todayMin >= goal ? <Icon name="check" size={11} color={C.good} stroke={3} /> : null}
          </Ring>
          <View>
            <Txt w="b" style={{ fontSize: 12.5 }}>{fmtDur(todayMin)} av {fmtDur(goal)}</Txt>
            <Txt style={{ fontSize: C.glass ? 11.5 : 10.5, color: C.muted }}>{goalStreak >= 2 ? '🔥 ' + goalStreak + ' dager på rad' : 'dagsmål · tidslogg'}</Txt>
          </View>
        </Press>
      </View>

      <Columns wide={wide} left={[0, 1, 2, 3, 4]} ratio={1.1}>
      {/* Oppgavevelger: sveip eller bruk pilene for å bla mellom dagens oppgaver */}
      <Animated.View {...swipe.panHandlers} style={{ alignSelf: 'stretch', transform: [{ translateX: swipeX }] }}>
        <View style={[st.glass, { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6, borderRadius: 24 }]}>
          <Press onPress={() => go(-1)} hitSlop={8} accessibilityLabel="Forrige oppgave" style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}><Icon name="chevL" size={20} color={open.length > 1 ? C.text : C.checkOff} /></Press>
          <Press grow scale={0.98} onPress={() => (task ? nav.open('task', task.id) : nav.setTab('day'))} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
            <Txt style={{ fontSize: 12, color: C.muted }}>{isBreak ? 'Strekk på deg og drikk vann' : task ? (idx >= 0 ? 'Oppgave ' + (idx + 1) + ' av ' + open.length + (task.s != null ? '' : '') : 'Valgt oppgave') : 'Ingen oppgave valgt'}</Txt>
            <Txt w="x" numberOfLines={2} style={{ fontSize: C.glass ? 21 : 19, textAlign: 'center', letterSpacing: C.glass ? -0.5 : -0.3 }}>{isBreak ? 'Pause' : task ? task.title : 'Legg inn en oppgave først'}</Txt>
            {!isBreak && task ? (
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                {task.project ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9, backgroundColor: projHue(state, task.project).soft }}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: projHue(state, task.project).c }} /><Txt w="s" style={{ fontSize: 11.5 }}>{task.project}</Txt></View> : null}
                <Txt style={{ fontSize: 12, color: C.muted }}>{fmtDur(task.min)}{task.actual ? ' · ' + fmtDur(task.actual) + ' logget' : ''}</Txt>
              </View>
            ) : null}
          </Press>
          <Press onPress={() => go(1)} hitSlop={8} accessibilityLabel="Neste oppgave" style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}><Icon name="chevR" size={20} color={open.length > 1 ? C.text : C.checkOff} /></Press>
        </View>
        {open.length > 1 && open.length <= 12 ? (
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 8 }}>
            {open.map((t, i) => <View key={t.id} style={{ width: i === idx ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === idx ? (C.glass ? C.accent : col) : (f.saved || {})[t.id] ? C.accentSoft : C.faint }} />)}
          </View>
        ) : null}
      </Animated.View>

      <View style={{ width: SIZE + (wide ? 20 : 40), height: SIZE + 20, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
        {isBreak ? (
          <Animated.Image source={IMG.ring} style={{ position: 'absolute', width: SIZE + 30, height: SIZE + 30, opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1.04] }) }] }} />
        ) : C.glass ? (
          <Animated.Image source={IMG.ring} style={{ position: 'absolute', width: SIZE + 90, height: SIZE + 90, opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [f.running ? 0.35 : 0, 0.85] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.05] }) }] }} />
        ) : (
          <Animated.View style={{ position: 'absolute', width: SIZE + 30, height: SIZE + 30, borderRadius: (SIZE + 30) / 2, backgroundColor: col, opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.06, 0.16] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.03] }) }] }} />
        )}
        <Animated.View style={{ opacity: breath }}>
          <FocusRing size={SIZE} stroke={C.glass ? 20 : 12} pct={dragSec != null ? dragSec / total : pct} color={col} total={total}
            onDrag={setDragSec} onDragEnd={isBreak ? null : sec => { setDragSec(null); A.focusSetElapsed(sec); }}>
            <Press onPress={ringTap} scale={0.98} accessibilityLabel={f.running ? 'Pause' : 'Start'} style={{ alignItems: 'center', justifyContent: 'center', width: SIZE - 20, height: SIZE - 20, borderRadius: SIZE }}>
              {!C.glass && !f.running && !started && !isBreak && dragSec == null ? <Image source={IMG.ill.focus} style={{ width: 46, height: 46, marginBottom: 2 }} /> : null}
              <Txt w="x" style={{ fontSize: C.glass ? SIZE * (big ? 0.165 : 0.215) : big ? 46 : 58, letterSpacing: big ? -1.6 : C.glass ? -3.4 : -2.4, ...(C.glass ? { fontFamily: F.s } : null), fontVariant: ['tabular-nums'] }}>{fmtClock(dragSec != null ? total - dragSec : remain)}</Txt>
              <Txt style={{ fontSize: C.glass ? 13.5 : 13, color: dragSec != null ? (C.glass ? C.accentText : col) : C.muted, marginTop: 2, fontVariant: C.glass ? ['tabular-nums'] : undefined }}>{dragSec != null ? 'brukt ' + fmtClock(dragSec) + ' – slipp for å lagre' : f.running ? 'av ' + fmtDur(f.len) + ' · ferdig ' + clock(new Date(now + remain * 1000).getHours() * 60 + new Date(now + remain * 1000).getMinutes()) : started ? 'pauset · trykk for å fortsette' : 'trykk for å starte'}</Txt>
            </Press>
          </FocusRing>
        </Animated.View>
      </View>

      <ScrollView {...guardSwipe} horizontal showsHorizontalScrollIndicator={false} style={{ alignSelf: 'stretch', flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 2, paddingVertical: C.glass ? 8 : 0, alignItems: 'center', flexGrow: 1, justifyContent: 'center' }}>
        <Press onPress={() => A.focusSetLen(f.len - 5)} accessibilityLabel="5 minutter kortere" style={[!C.glass && st.chipBg, { width: 34, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }]}><Txt w="b">−</Txt></Press>
        {!isBreak && fullLen ? <Chip small label={'Hele · ' + fmtDur(fullLen)} style={C.glass && f.len !== fullLen ? PLAIN : null} active={f.len === fullLen} onPress={() => A.focusSetLen(fullLen)} /> : null}
        {lens.filter(m => m !== fullLen).map(m => <Chip key={m} small label={m + (C.glass ? ' m' : 'm')} style={C.glass && f.len !== m ? PLAIN : null} active={f.len === m} onPress={() => A.focusSetLen(m)} />)}
        {!lens.includes(f.len) && f.len !== fullLen ? <Chip small label={fmtDur(f.len)} active onPress={() => {}} /> : null}
        <Press onPress={() => A.focusSetLen(f.len + 5)} accessibilityLabel="5 minutter lengre" style={[!C.glass && st.chipBg, { width: 34, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }]}><Txt w="b">+</Txt></Press>
      </ScrollView>

      <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: C.glass ? 26 : 22 }}>
        {C.glass ? <SideBtn icon="rotate" label="Start på nytt" onPress={A.focusReset} /> : <IconBtn name="rotate" size={54} label="Start på nytt" onPress={A.focusReset} />}
        <Press onPress={A.focusToggle} accessibilityLabel={f.running ? 'Pause' : started ? 'Fortsett' : 'Start'} style={{ width: 86, height: 86, borderRadius: 43, alignItems: 'center', justifyContent: 'center', ...(C.glass ? st.pearl : { backgroundColor: isBreak ? BREAK : C.ink, shadowColor: col, shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 10 }) }}>
          <Sheen pearl r={43} />
          <Icon name={f.running ? 'pause' : 'play'} size={C.glass ? 30 : 30} color={C.glass ? '#4448A8' : '#FFFFFF'} fill />
        </Press>
        {C.glass ? <SideBtn icon="chevR" label="Neste oppgave" onPress={() => go(1)} /> : <IconBtn name="chevR" size={54} label="Neste oppgave" onPress={() => go(1)} />}
      </View>

      {!isBreak && task ? (
          <Press scale={0.98} onPress={() => A.focusCompleteTask(nextTask ? nextTask.id : null, S.focusAutoNext !== false && (f.running || started))}
            accessibilityLabel="Oppgaven er ferdig, gå til neste"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: C.glass ? 11 : 14, borderRadius: C.glass ? 26 : 22, alignSelf: 'stretch', ...(C.glass ? st.pearl : { backgroundColor: col }) }}>
            <Sheen pearl r={25} />
            {C.glass ? <Tile icon="check" size={40} color={col} /> : <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.glassLo, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={17} color="#FFFFFF" stroke={3} /></View>}
            <View style={{ flex: 1 }}>
              <Txt w="x" style={{ fontSize: 15, color: C.glass ? '#2B2C6B' : '#FFFFFF' }}>Ferdig med oppgaven</Txt>
              <Txt numberOfLines={1} style={{ fontSize: 12, color: C.glass ? '#3A3C78' : 'rgba(255,255,255,0.85)', marginTop: 1 }}>{nextTask ? (S.focusAutoNext !== false && (f.running || started) ? 'Starter neste: ' : 'Neste: ') + nextTask.title : 'Det var den siste i dag'}</Txt>
            </View>
            <Icon name="chevR" size={18} color={C.glass ? '#4448A8' : '#FFFFFF'} />
          </Press>
      ) : null}
      {!isBreak && task ? (
        <View style={{ alignSelf: 'stretch', gap: C.glass ? 14 : 8, marginTop: C.glass ? 0 : -6 }}>
          {C.glass ? (
            <View style={[st.glass, { flexDirection: 'row', flexWrap: 'wrap', padding: 8, rowGap: 2 }]}>
              {[['timer', 'Juster tid', () => nav.open('logTime', task.id)], ['flag', 'Avslutt økt', () => A.focusFinish(false)], ['note', 'Detaljer', () => nav.open('task', task.id)],
                ['spark', 'Fullskjerm', () => { haptic('select'); setFull(true); }], ['moon', 'Rolig', () => { haptic('select'); setCalm(true); }], ['bell', 'Ikke forstyrr', openDnd]].map(([ic, l, fn]) => (
                <Press key={l} onPress={fn} accessibilityRole="button" accessibilityLabel={l} style={{ width: '33.33%', height: 76, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 7 }}>
                  <Tile icon={ic} color={C.accent} size={32} />
                  <Txt w="b" numberOfLines={1} style={{ fontSize: 12.5 }}>{l}</Txt>
                </Press>
              ))}
            </View>
          ) : <>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label="Juster tid" kind="soft" icon="timer" onPress={() => nav.open('logTime', task.id)} style={{ flex: 1 }} />
            <Btn label="Avslutt økt" kind="soft" icon="flag" onPress={() => A.focusFinish(false)} style={{ flex: 1 }} />
            <Btn label="Detaljer" kind="soft" icon="note" onPress={() => nav.open('task', task.id)} style={{ flex: 1 }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label="Fullskjerm" kind="soft" icon="spark" onPress={() => { haptic('select'); setFull(true); }} style={{ flex: 1 }} />
            <Btn label="Rolig" kind="soft" icon="moon" onPress={() => { haptic('select'); setCalm(true); }} style={{ flex: 1 }} />
            <Btn label="Ikke forstyrr" kind="soft" icon="bell" onPress={openDnd} style={{ flex: 1 }} />
          </View>
          </>}
          <View style={[st.chipBg, { flexDirection: 'row', alignItems: 'center', height: C.glass ? 50 : 46, borderRadius: 25, paddingLeft: C.glass ? 18 : 14, paddingRight: C.glass ? 7 : 5 }]}>
            <Icon name="note" size={15} color={C.muted} />
            <TextInput value={note} onChangeText={setNote} placeholder="Kom på noe? Skriv det ned, fortsett å jobbe" placeholderTextColor={C.placeholder}
              onSubmitEditing={saveNote} returnKeyType="done" style={{ flex: 1, marginLeft: 8, fontFamily: F.m, fontSize: 14, color: C.text, paddingVertical: 0 }} />
            {note ? <Press onPress={saveNote} accessibilityLabel="Lagre i innboksen" style={[st.ink, { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }]}><Sheen r={18} /><Icon name="inbox" size={15} color="#FFFFFF" /></Press> : null}
          </View>
        </View>
      ) : null}

      <Glass style={{ alignSelf: 'stretch', padding: C.glass ? 16 : 14, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {C.glass ? <Tile icon="mute" src={GLASS_IC[SOUND_IC[sound] || 'mute']} color={C.info} size={34} /> : <View style={{ width: 32, height: 32, borderRadius: 11, backgroundColor: C.info, alignItems: 'center', justifyContent: 'center' }}><Icon name="drop" size={15} color="#FFFFFF" stroke={2.2} /></View>}
          <View style={{ flex: 1 }}>
            <Txt w="b" style={{ fontSize: C.glass ? 15 : 14 }}>Lyd under fokus</Txt>
            <Txt style={{ fontSize: 12, color: C.muted, marginTop: 1 }}>{sound === 'off' ? 'Stille' : 'Spilles mens økten går · stopper ved pause'}</Txt>
          </View>
        </View>
        <View style={C.glass ? { flexDirection: 'row', borderRadius: 19, backgroundColor: C.ghost } : { flexDirection: 'row', gap: 6 }}>
          {SOUNDS.map(x => {
            const on = sound === x.key;
            return (
              <Press key={x.key} onPress={() => { A.setSetting('focusSound', x.key); haptic('select'); if (x.key === 'off') stopSound(); else if (!f.running) previewSound(x.key, vol); }}
                accessibilityLabel={'Lyd: ' + x.name} accessibilityState={{ selected: on }}
                style={[{ flex: 1, height: C.glass ? 38 : 62, borderRadius: C.glass ? 19 : 18, alignItems: 'center', justifyContent: 'center', gap: 5 }, on ? (C.glass ? st.ink : { backgroundColor: x.key === 'off' ? C.ink : C.info }) : C.glass ? null : st.chipBg]}>
                {on ? <Sheen r={18} /> : null}
                {C.glass ? null : <Icon name={x.icon} size={17} color={on ? '#FFFFFF' : C.text} stroke={2.1} />}
                <Txt w="b" style={{ fontSize: C.glass ? 13 : 11.5, color: on ? '#FFFFFF' : C.text }}>{x.name}</Txt>
              </Press>
            );
          })}
        </View>
        {sound !== 'off' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Txt w="b" style={{ fontSize: 12, color: C.muted }}>Volum</Txt>
            <View style={{ flex: 1, flexDirection: 'row', gap: 4, alignItems: 'flex-end', height: 24 }}>
              {[0.2, 0.35, 0.5, 0.65, 0.8, 1].map((v, i) => (
                <Press key={v} onPress={() => { A.setSetting('focusVolume', v); setVolume(v); haptic('select'); }} accessibilityLabel={'Volum ' + Math.round(v * 100) + ' prosent'} hitSlop={6}
                  style={{ flex: 1, height: 8 + i * 3, borderRadius: 4, backgroundColor: vol >= v - 0.01 ? (C.glass ? glassAt(i / 6) : C.info) : C.faint }} />
              ))}
            </View>
            <Txt w="b" style={{ width: 38, textAlign: 'right', fontSize: 12, color: C.muted }}>{Math.round(vol * 100)}%</Txt>
          </View>
        ) : null}
      </Glass>

      <Glass style={{ alignSelf: 'stretch', padding: C.glass ? 16 : 14, gap: 10 }}>
        <Press onPress={() => setAlarmOpen(v => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessibilityLabel="Alarm">
          {C.glass ? <Tile icon="bell" color={ALARM_COL[alarm]} size={34} /> : <View style={{ width: 32, height: 32, borderRadius: 11, backgroundColor: ALARM_COL[alarm], alignItems: 'center', justifyContent: 'center' }}><Icon name="bell" size={16} color="#FFFFFF" stroke={2.2} /></View>}
          <View style={{ flex: 1 }}>
            <Txt w="b" style={{ fontSize: C.glass ? 15 : 14 }}>Alarm og flyt</Txt>
            <Txt style={{ fontSize: 12, color: C.muted, marginTop: 1 }} numberOfLines={1}>{ALARM_TXT[alarm]}{S.focusFive ? ' · 5 min igjen' : ''}{S.focusAutoNext !== false ? ' · auto neste' : ''}</Txt>
          </View>
          <Icon name={alarmOpen ? 'up' : 'down'} size={16} color={C.muted} />
        </Press>
        {alarmOpen ? (
          <View style={{ gap: 10 }}>
            <Segmented small value={alarm} onChange={v => A.setSetting('focusAlarm', v)} options={[['alarm', 'Alarm'], ['sound', 'Lyd'], ['vibrate', 'Vibrer'], ['silent', 'Stille']]} />
            {[['focusFive', 'Varsel 5 min før slutt'], ['focusHalf', 'Signal halvveis'], ['focusAutoNext', 'Start neste oppgave automatisk'], ['focusOpen', 'Hopp hit når jeg starter fra en oppgave']].map(([k, l]) => (
              <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Txt w="s" style={{ flex: 1, fontSize: 13.5 }}>{l}</Txt>
                <Switch label={l} value={k === 'focusAutoNext' ? S[k] !== false : !!S[k]} onChange={v => A.setSetting(k, v)} />
              </View>
            ))}
            <Btn label="Test alarmen (3 sek)" kind="soft" icon="bell" onPress={() => testFocusAlarm(alarm)} style={{ alignSelf: 'flex-start' }} />
            <Txt style={{ fontSize: 11.5, color: C.muted, lineHeight: 16 }}>«Alarm» ringer via alarmvolumet, også når telefonen står på lydløs. Timeren går selv om appen er lukket.</Txt>
          </View>
        ) : null}
      </Glass>

      {paused.length ? (
        <Glass style={{ alignSelf: 'stretch', padding: C.glass ? 16 : 14, gap: 2 }}>
          <Label style={{ marginBottom: 6 }}>Pauset – fortsett der du slapp</Label>
          {paused.map(t => {
            const pr = progressOf(f, t.id, now);
            const pc = t.project ? projHue(state, t.project).c : C.accent;
            return (
              <Press key={t.id} scale={0.98} onPress={() => A.focusSelect(t.id, false)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: C.glass ? 42 : 46 }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: pc, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>{C.glass && pc[0] === '#' ? <GlassFill c={pc} /> : null}<Icon name="pause" size={11} color="#FFFFFF" fill /></View>
                <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>{t.title}</Txt>
                <Txt w="b" style={{ fontSize: 12, color: C.text, fontVariant: ['tabular-nums'] }}>{pr ? fmtClock(pr.remain) + ' igjen' : ''}</Txt>
              </Press>
            );
          })}
        </Glass>
      ) : null}

      <Glass style={{ alignSelf: 'stretch', padding: C.glass ? 16 : 14, gap: 2 }}>
        <Label style={{ marginBottom: 6 }}>Neste opp</Label>
        {queue.map(t => (
          <Press key={t.id} scale={0.98} onPress={() => A.focusSelect(t.id, false)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: C.glass ? 42 : 46 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.imp ? C.imp : t.project ? projHue(state, t.project).c : C.accent }} />
            <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>{t.title}</Txt>
            <Txt style={{ fontSize: 12, color: C.muted, fontVariant: ['tabular-nums'] }}>{clock(t.s)} · {fmtDur(t.min)}</Txt>
          </Press>
        ))}
        {!queue.length ? <Txt style={{ fontSize: 13, color: C.muted }}>{open.length ? 'Ingen flere i køen.' : 'Ingen åpne oppgaver i dag.'}</Txt> : null}
      </Glass>

      {todaySessions.length ? (
        <FadeIn style={{ alignSelf: 'stretch' }}>
          <Glass style={{ padding: C.glass ? 16 : 14, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Label>Dagens fokus</Label>
              <Txt w="b" style={{ fontSize: 12, color: C.muted }}>{fmtDur(todayMin)} · {focusToday.length} {focusToday.length === 1 ? 'økt' : 'økter'}</Txt>
            </View>
            <View style={{ flexDirection: 'row', height: C.glass ? 14 : 10, borderRadius: C.glass ? 7 : 5, overflow: 'hidden', backgroundColor: C.faint }}>
              {todaySessions.map(x => <View key={x.k} style={{ flex: x.min, backgroundColor: x.c, marginRight: 2 }}>{C.glass ? <GlassFill vertical c={x.c} /> : null}</View>)}
            </View>
            {todaySessions.slice(0, 4).map(x => (
              <View key={x.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: x.c }} />
                <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>{x.title}</Txt>
                <Txt style={{ fontSize: 12, color: C.muted, fontVariant: ['tabular-nums'] }}>{fmtDur(x.min)}</Txt>
              </View>
            ))}
          </Glass>
        </FadeIn>
      ) : null}
      </Columns>
      <FullFocus visible={full} focus={f} title={isBreak ? 'Pause' : task ? task.title : 'Fokus'} color={col} onClose={() => setFull(false)} onToggle={A.focusToggle} onSetElapsed={sec => A.focusSetElapsed(sec)} />
      <CalmFocus visible={calm} focus={f} title={isBreak ? 'Pause' : task ? task.title : ''} onClose={() => setCalm(false)} onToggle={() => { A.focusToggle(); }} />
      <Txt style={{ fontSize: 12, color: C.muted, textAlign: 'center', maxWidth: 320 }}>Trykk midt i ringen: pause/start · dra i knotten: juster brukt tid · dobbelttrykk på tomt område: fullskjerm</Txt>
      </Pressable>
    </ScrollView>
  );
}

/** Stille sideknapp i Fokus: samme strek og flate på begge sider av startknappen. */
function SideBtn({ icon, label, onPress }) {
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[st.chipBg, { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }]}>
      <Icon name={icon} size={20} color={C.accentText} stroke={2} />
    </Press>
  );
}
