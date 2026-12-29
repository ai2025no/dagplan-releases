import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, View } from 'react-native';
import { C } from '../theme';
import { Txt, st } from './ui';
import { actImage } from '../assets';

/** Oppgaven flyr fra skrivefeltet til plassen sin, så du ser hvor den havnet. fly: { id, title, from:{x,y,w,h}, to:{x,y,w,h}, away } */
export default function Fly({ fly, origin, onDone }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!fly) return;
    a.setValue(0);
    const an = Animated.timing(a, { toValue: 1, duration: fly.away ? 380 : 430, easing: Easing.bezier(0.3, 0, 0.1, 1), useNativeDriver: true });
    an.start(({ finished }) => { if (finished) onDone(); });
    return () => an.stop();
  }, [fly]);
  if (!fly) return null;
  const { from, to } = fly, im = actImage(fly.title), w = Math.min(from.w, to.w);
  const at = r => [0, 1].map(i => (i ? r.y + r.h / 2 - 26 - origin.y : r.x + (r.w - w) / 2 - origin.x));
  const [fx, fy] = at(from), [tx, ty] = at(to);
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, zIndex: 20,
      opacity: a.interpolate({ inputRange: fly.away ? [0, 0.08, 0.7, 1] : [0, 0.08, 0.82, 1], outputRange: [0, 1, fly.away ? 0.9 : 1, 0] }),
      transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [fx, tx] }) }, { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [fy, ty] }) },
        { scale: a.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.97, 1.02, fly.away ? 0.4 : 1] }) }] }}>
      <View style={[st.glass, { backgroundColor: C.solid, height: 52, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 12 }]}>
        {im ? <Image source={im} style={{ width: 30, height: 30 }} /> : <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.checkOff }} />}
        <Txt w="s" numberOfLines={1} style={{ fontSize: 15, flex: 1 }}>{fly.title}</Txt>
      </View>
    </Animated.View>
  );
}
