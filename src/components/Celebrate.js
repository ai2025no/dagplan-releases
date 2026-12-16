import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';
import { IMG } from '../assets';

let listener = null;
/** Spill av en feiring: 'sparkle' (planlegg dagen) eller 'confetti' (alt er gjort). */
export function celebrate(kind) { if (listener) listener(kind); }

export default function Celebrate() {
  const [fx, setFx] = useState(null);
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    listener = kind => {
      setFx({ kind, id: Date.now() });
      a.setValue(0);
      Animated.timing(a, { toValue: 1, duration: kind === 'confetti' ? 1800 : 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => setFx(null));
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
