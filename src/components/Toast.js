import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, solidShadow, TAB_H } from '../theme';
import { Press, Txt } from './ui';
import { useStore } from '../store';

export default function Toast() {
  const { toast, A } = useStore();
  const insets = useSafeAreaInsets();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (toast) { a.setValue(0); Animated.timing(a, { toValue: 1, duration: 300, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start(); }
  }, [toast && toast.id]);
  if (!toast) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 10) + TAB_H + 96, alignItems: 'center' }}>
      <Animated.View accessibilityLiveRegion="polite" style={{
        opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) }],
        flexDirection: 'row', alignItems: 'center', gap: 12, maxWidth: 360, minHeight: 44, borderRadius: 24, backgroundColor: C.ink,
        paddingLeft: 18, paddingRight: toast.undo ? 7 : 18, paddingVertical: 7, ...solidShadow
      }}>
        <Txt w="b" numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 13, flexShrink: 1 }}>{toast.text}</Txt>
        {toast.undo ? (
          <Press onPress={A.undo} accessibilityLabel="Angre" style={{ height: 30, paddingHorizontal: 13, borderRadius: 15, backgroundColor: C.glassLo, justifyContent: 'center' }}>
            <Txt w="x" style={{ color: '#FFFFFF', fontSize: 12.5 }}>Angre</Txt>
          </Press>
        ) : null}
      </Animated.View>
    </View>
  );
}
