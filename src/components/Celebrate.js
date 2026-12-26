import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';
import { IMG } from '../assets';
import { C } from '../theme';
import { still } from '../native/motion';

let listener = null;
/** Spill av en feiring: 'sparkle' (planlegg dagen) eller 'confetti' (alt er gjort). */
export function celebrate(kind) { if (listener) listener(kind); }

export default function Celebrate() {
  const [fx, setFx] = useState(null);
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    listener = kind => {
      const calm = still();
      if (calm && kind !== 'confetti') return; // «Fjern animasjoner»: bare merket for ferdig dag, stille
      setFx({ kind, calm, glass: C.glass, id: Date.now() });
      a.setValue(0);
      Animated.timing(a, { toValue: 1, duration: kind !== 'confetti' ? 900 : C.glass ? 2400 : 1800, easing: C.glass && kind === 'confetti' ? Easing.linear : Easing.out(Easing.cubic), useNativeDriver: true }).start(() => setFx(null));
    };
    return () => { listener = null; };
  }, []);
  if (!fx) return null;
  const { width: W, height: H } = Dimensions.get('window');
  if (fx.kind === 'sparkle') {
    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Animated.Image source={IMG.sparkles} style={{
          width: 220, height: 220,
          opacity: a.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ scale: a.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.4, 1.1, 1.3] }) }, { rotate: a.interpolate({ inputRange: [0, 1], outputRange: ['-20deg', '25deg'] }) }]
        }} />
      </View>
    );
  }
  if (fx.glass) return <DayDone a={a} W={W} H={H} calm={fx.calm} />;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {[0, 1].map(i => (
        <Animated.Image key={i} source={i ? IMG.confetti2 : IMG.confetti} style={{
          position: 'absolute', left: i ? W * 0.05 : -W * 0.2, width: W * 1.1, height: W * 1.1,
          top: -W * 0.3,
          opacity: a.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [i ? -60 : -120, H * 0.6] }) }, { rotate: a.interpolate({ inputRange: [0, 1], outputRange: ['0deg', i ? '18deg' : '-14deg'] }) }, { scale: i ? 0.8 : 1 }]
        }} />
      ))}
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Animated.Image source={IMG.badge.dayDone} resizeMode="contain" style={{ width: 150, height: 150,
          opacity: a.interpolate({ inputRange: [0, 0.12, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ scale: a.interpolate({ inputRange: [0, 0.2, 0.3, 1], outputRange: [0.3, 1.15, 1, 1.05] }) }] }} />
      </View>
    </View>
  );
}

/**
 * Alt er gjort, i Glass: et mykt lys tennes, merket lander, to lysringer går ut og perler i palettens farger
 * stiger og daler. Ingen papirkonfetti over hele skjermen – øyeblikket skal kjennes som et lite smykke.
 */
const BEADS = Array.from({ length: 22 }, (_, i) => {
  const g = i * 2.39996, r = 0.62 + ((i * 7) % 10) / 16; // gyllen vinkel: jevnt spredt uten mønster
  return { x: Math.cos(g) * r, y: Math.sin(g) * r, s: 6 + ((i * 5) % 4) * 3, c: ['#F4B496', '#E3A6C8', '#B49BEA', '#8DB2EE'][i % 4], t: ((i * 3) % 7) / 60 };
});
function DayDone({ a, W, H, calm }) {
  const R = Math.min(230, Math.min(W, H) * 0.36), fade = a.interpolate({ inputRange: [0, 0.08, 0.78, 1], outputRange: [0, 1, 1, 0] });
  const pop = calm ? 1 : a.interpolate({ inputRange: [0, 0.1, 0.17, 0.24, 1], outputRange: [0.5, 1.12, 0.97, 1, 1.03] });
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.dark ? 'rgba(10,10,28,0.55)' : 'rgba(246,244,254,0.76)', opacity: fade }]} />
      {calm ? null : <>
        <Animated.Image source={IMG.ring} style={{ position: 'absolute', width: R * 2.5, height: R * 2.5, opacity: a.interpolate({ inputRange: [0, 0.14, 0.7, 1], outputRange: [0, 0.8, 0.4, 0] }), transform: [{ scale: a.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1, 1.12] }) }] }} />
        {[0, 1].map(i => (
          <Animated.View key={i} style={{ position: 'absolute', width: 150, height: 150, borderRadius: 75, borderWidth: 2, borderColor: i ? '#B49BEA' : '#F4B496',
            opacity: a.interpolate({ inputRange: [0, 0.08 + i * 0.07, 0.12 + i * 0.07, 0.5 + i * 0.1, 1], outputRange: [0, 0, 0.7, 0, 0] }), transform: [{ scale: a.interpolate({ inputRange: [0, 0.08 + i * 0.07, 0.5 + i * 0.1, 1], outputRange: [0.7, 0.7, 2.5, 2.5] }) }] }} />
        ))}
        {BEADS.map((b, i) => {
          const s0 = 0.06 + b.t, at = [0, s0, s0 + 0.26, 1];
          return (
            <Animated.View key={i} style={{ position: 'absolute', width: b.s, height: b.s, borderRadius: b.s / 2, backgroundColor: b.c, borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)',
              opacity: a.interpolate({ inputRange: [0, s0, s0 + 0.05, 0.72, 0.96, 1], outputRange: [0, 0, 1, 0.9, 0, 0] }),
              transform: [{ translateX: a.interpolate({ inputRange: at, outputRange: [0, 0, b.x * R, b.x * R * 1.12] }) }, { translateY: a.interpolate({ inputRange: at, outputRange: [0, 0, b.y * R - 14, b.y * R + 74] }) }] }} />
          );
        })}
      </>}
      <Animated.Image source={IMG.badge.dayDone} resizeMode="contain" style={{ width: 168, height: 168, opacity: fade, transform: [{ scale: pop }] }} />
    </View>
  );
}
