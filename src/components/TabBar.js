import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';
import Icon from './Icon';
import { Ring, Txt } from './ui';
import { useStore } from '../store';
import { fmtClock, liveRemain } from '../logic/focus';
import { BREAK } from '../theme';
import { TABS, useNav } from '../nav';
import { haptic } from '../native/haptics';

const DEF = { day: ['Dag', 'sun'], week: ['Uke', 'week'], focus: ['Fokus', 'focus'], habits: ['Vaner', 'habit'], stats: ['Innsikt', 'chart'] };

/** Fokus-fanen viser en ring og live nedtelling mens en økt pågår (hold for pause/start). */
function FocusTab({ on }) {
  const { state } = useStore();
  const f = state.focus;
  const [, setT] = useState(0);
  useEffect(() => { if (!f.running) return; const id = setInterval(() => setT(x => x + 1), 1000); return () => clearInterval(id); }, [f.running]);
  const r = liveRemain(f, Date.now());
  const active = f.running || (f.taskId && r < f.len * 60);
  if (!active) {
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
      <Ring size={24} stroke={3} pct={1 - r / Math.max(1, f.len * 60)} color={col}>
        <Icon name={f.running ? 'pause' : 'play'} size={9} color={col} fill />
      </Ring>
      <Txt w="x" style={{ fontSize: 10.5, color: col, marginTop: 2, fontVariant: ['tabular-nums'] }}>{fmtClock(r)}</Txt>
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
  useEffect(() => { Animated.spring(x, { toValue: idx, useNativeDriver: true, damping: 15, stiffness: 170, mass: 0.8 }).start(); }, [idx]);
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
              {t === 'focus' ? <FocusTab on={on} /> : (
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
function syncS() { if (s.__bg !== C.bg) { Object.assign(s, StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16 },
  bar: { flexDirection: 'row', padding: 6, borderRadius: 32, backgroundColor: C.bar, borderWidth: 1, borderColor: C.cardBorder },
  pill: { position: 'absolute', top: 6, left: 6, bottom: 6, borderRadius: 26, backgroundColor: C.solid, shadowColor: '#303460', shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  tab: { flex: 1, height: 54, alignItems: 'center', justifyContent: 'center' }
})); s.__bg = C.bg; } }
syncS();

