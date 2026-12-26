import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';
import Icon from './Icon';
import { GLASS_IC } from '../assets';
import { Ring, Txt } from './ui';
import { useStore } from '../store';
import { fmtClock, liveRemain } from '../logic/focus';
import { BREAK } from '../theme';
import { TABS, useNav } from '../nav';
import { haptic } from '../native/haptics';
import { still } from '../native/motion';

const DEF = { day: ['Dag', 'sun'], week: ['Uke', 'week'], focus: ['Fokus', 'focus'], habits: ['Vaner', 'habit'], stats: ['Innsikt', 'chart'] };

// 3D-ikonene i glass. Valgt ikon løftes litt; de andre dempes så blikket finner fanen.
const GIC = { day: 'sun', week: 'cal', focus: 'focus', habits: 'leaf', stats: 'chart' };
function GlassTab({ t, on, label }) {
  const a = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { if (still()) { a.setValue(on ? 1 : 0); return; } Animated.spring(a, { toValue: on ? 1 : 0, useNativeDriver: true, damping: 11, stiffness: 210, mass: 0.7 }).start(); }, [on]);
  return (
    <>
      <Animated.View style={{ opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1], extrapolate: 'clamp' }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.05] }) }] }}>
        <Image source={GLASS_IC[GIC[t]]} style={{ width: 28, height: 28 }} resizeMode="contain" />
      </Animated.View>
      <Txt w={on ? 'x' : 'b'} style={{ fontSize: 11, color: on ? C.accentText : C.muted, marginTop: 3 }}>{label}</Txt>
    </>
  );
}

/** Fokus-fanen viser en ring og live nedtelling mens en økt pågår (hold for pause/start). */
function FocusTab({ on }) {
  const { state } = useStore();
  const f = state.focus;
  const [, setT] = useState(0);
  useEffect(() => { if (!f.running) return; const id = setInterval(() => setT(x => x + 1), 1000); return () => clearInterval(id); }, [f.running]);
  const r = liveRemain(f, Date.now());
  const active = f.running || (f.taskId && r < f.len * 60);
  if (!active) {
    if (C.glass) return <GlassTab t="focus" on={on} label="Fokus" />;
    return (
      <>
        <Icon name="focus" size={20} color={on ? C.text : C.muted} stroke={on ? 2.2 : 1.9} />
        <Txt w="b" style={{ fontSize: 10, color: on ? C.text : C.muted, marginTop: 3 }}>Fokus</Txt>
      </>
    );
  }
  const col = f.mode === 'break' ? BREAK : C.accent;
  return (
    <>
      <Ring size={C.glass ? 27 : 24} stroke={3} pct={1 - r / Math.max(1, f.len * 60)} color={col}>
        <Icon name={f.running ? 'pause' : 'play'} size={9} color={col} fill />
      </Ring>
      <Txt w="x" style={{ fontSize: C.glass ? 11 : 10.5, color: C.glass ? C.accentText : col, marginTop: C.glass ? 4 : 2, fontVariant: ['tabular-nums'] }}>{fmtClock(r)}</Txt>
    </>
  );
}

export default function TabBar() {
  syncS();
  const nav = useNav();
  const { A } = useStore();
  const insets = useSafeAreaInsets();
  const { width: winW } = useWindowDimensions();
  const [w, setW] = useState(0);
  const idx = TABS.indexOf(nav.tab);
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (still()) { x.setValue(idx); return; } Animated.spring(x, { toValue: idx, useNativeDriver: true, damping: 15, stiffness: 170, mass: 0.8 }).start(); }, [idx]);
  const tw = w / TABS.length;
  return (
    <View style={[s.wrap, { bottom: Math.max(insets.bottom, 10) + 6, left: Math.max(16, (winW - 600) / 2), right: Math.max(16, (winW - 600) / 2) }]} pointerEvents="box-none">
      <View style={s.bar} onLayout={e => setW(e.nativeEvent.layout.width - 12)}>
        {w > 0 ? <Animated.View style={[s.pill, { width: tw, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, tw] }) }] }]} /> : null}
        {TABS.map((t, i) => {
          const on = i === idx;
          return (
            <Pressable key={t} style={s.tab} onPress={() => { if (!on) { haptic('select'); nav.setTab(t); } }}
              onLongPress={t === 'focus' ? () => { haptic('medium'); A.focusToggle(); } : undefined}
              accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={DEF[t][0]}>
              {t === 'focus' ? <FocusTab on={on} /> : C.glass ? <GlassTab t={t} on={on} label={DEF[t][0]} /> : (
                <>
                  <Icon name={DEF[t][1]} size={20} color={on ? C.text : C.muted} stroke={on ? 2.2 : 1.9} />
                  <Txt w="b" style={{ fontSize: 10, color: on ? C.text : C.muted, marginTop: 3 }}>{DEF[t][0]}</Txt>
                </>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// Stiler bygges på nytt når temaet endres (lys/mørk)
const s = {};
function syncS() { const G = C.glass; if (s.__bg !== C.bg + G) { Object.assign(s, StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16 },
  bar: { flexDirection: 'row', padding: 6, borderRadius: 32, backgroundColor: C.bar, borderWidth: 1, borderColor: C.cardBorder, ...(G ? { boxShadow: C.shadowUp } : null) },
  pill: { position: 'absolute', top: 6, left: 6, bottom: 6, borderRadius: 26, ...(G ? { backgroundColor: C.dark ? 'rgba(170,164,250,0.20)' : 'rgba(150,140,236,0.15)', borderWidth: 1, borderColor: C.dark ? 'rgba(220,216,255,0.18)' : 'rgba(255,255,255,0.9)' } : { backgroundColor: C.solid, shadowColor: '#303460', shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 }) },
  tab: { flex: 1, height: 54, alignItems: 'center', justifyContent: 'center' }
})); s.__bg = C.bg + G; } }
syncS();

