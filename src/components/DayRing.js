import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { C } from '../theme';
import { GLASS_IC } from '../assets';
import { still } from '../native/motion';
import { GlassRing } from './Charts';
import { Txt } from './ui';

/**
 * Dagens ring på Dag. Når siste oppgave krysses av fylles ringen, sender ut én lysring og blir til en hake.
 * Konfettien (Celebrate) kommer først etterpå, så øyeblikket har en begynnelse og en slutt.
 */
export default function DayRing({ done, total, size = 40 }) {
  const all = total > 0 && done === total;
  const prev = useRef(all);
  const flash = useRef(new Animated.Value(0)).current;
  const mark = useRef(new Animated.Value(all ? 1 : 0)).current;
  useEffect(() => {
    if (all === prev.current) return;
    prev.current = all;
    if (!all || still()) { flash.setValue(0); mark.setValue(all ? 1 : 0); return; }
    flash.setValue(0); mark.setValue(0);
    Animated.sequence([
      Animated.delay(560), // ringen fylles ferdig først
      Animated.parallel([
        Animated.timing(flash, { toValue: 1, duration: 620, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.spring(mark, { toValue: 1, damping: 11, stiffness: 190, mass: 0.8, useNativeDriver: true })
      ])
    ]).start();
  }, [all]);
  const n = mark.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 0], extrapolate: 'clamp' });
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: size / 2, borderWidth: 2, borderColor: C.dark ? '#C3B2F5' : '#A08DEA', opacity: flash.interpolate({ inputRange: [0, 0.08, 1], outputRange: [0, 0.9, 0] }), transform: [{ scale: flash.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.9] }) }] }]} />
      <GlassRing value={total ? done / total : 0} size={size} stroke={4.5} ms={560}>
        <Animated.View style={{ opacity: n }}><Txt w="x" style={{ fontSize: 13, fontVariant: ['tabular-nums'] }}>{done}</Txt></Animated.View>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', opacity: mark.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: mark.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
          <Image source={GLASS_IC.check} style={{ width: size - 9, height: size - 9 }} />
        </Animated.View>
      </GlassRing>
    </View>
  );
}
