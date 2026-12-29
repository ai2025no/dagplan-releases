import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, solidShadow, TAB_H } from '../theme';
import { Press, Txt } from './ui';
import { GLASS_IC } from '../assets';
import { useStore } from '../store';
import { useNav } from '../nav';
import { T, ms } from '../native/motion';

/** `sheet`: vises inne i et ark (ark ligger over resten av appen). */
export default function Toast({ sheet, hidden }) {
  const { toast: now, A } = useStore();
  const [last, setLast] = useState(now); // toner ut i stedet for å forsvinne brått
  const toast = now || last;
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (now) { setLast(now); a.setValue(0); Animated.timing(a, { toValue: 1, duration: ms(240), easing: Easing.out(Easing.back(1.2)), useNativeDriver: true }).start(); }
    else if (last) Animated.timing(a, { toValue: 0, duration: ms(T.out - 40), useNativeDriver: true }).start(({ finished }) => { if (finished) setLast(null); });
  }, [now && now.id]);
  if (!toast || hidden) return null; // et åpent ark viser beskjeden selv
  return (
    <View pointerEvents={now ? 'box-none' : 'none'} style={{ position: 'absolute', left: 0, right: 0, ...(sheet || nav.typing ? { top: Math.max(insets.top, 24) + 8 } : { bottom: Math.max(insets.bottom, 10) + TAB_H + (C.glass ? 118 : 96) }), alignItems: 'center' }}>
      <Animated.View accessibilityLiveRegion="polite" style={{
        opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) }],
        flexDirection: 'row', alignItems: 'center', gap: 12, maxWidth: nav.typing && !sheet ? 330 : 400, marginHorizontal: 16, minHeight: 44, borderRadius: 24, backgroundColor: C.glass ? C.bar : C.ink,
        paddingLeft: C.glass ? 8 : 18, paddingRight: toast.undo ? 7 : 18, paddingVertical: 7, ...(C.glass ? { gap: 9, borderWidth: 1, borderColor: C.cardBorder, boxShadow: C.shadowUp } : solidShadow)
      }}>
        {C.glass ? <Image source={GLASS_IC.check} style={{ width: 28, height: 28 }} /> : null}
        <Txt w="b" numberOfLines={2} style={{ color: C.glass ? C.text : '#FFFFFF', fontSize: 13, flexShrink: 1 }}>{toast.text}</Txt>
        {toast.act ? (
          <Press onPress={() => { nav.closeAll(); nav.setDate(toast.act.date); nav.setTab('day'); }} accessibilityLabel={toast.act.label} style={{ height: 30, paddingHorizontal: 13, borderRadius: 15, backgroundColor: C.glass ? C.accentSoft : C.glassLo, justifyContent: 'center' }}>
            <Txt w="x" style={{ color: C.glass ? C.accentText : '#FFFFFF', fontSize: 12.5 }}>{toast.act.label}</Txt>
          </Press>
        ) : null}
        {toast.undo ? (
          <Press onPress={A.undo} accessibilityLabel="Angre" style={{ height: 30, paddingHorizontal: 13, borderRadius: 15, backgroundColor: C.glass ? C.accentSoft : C.glassLo, justifyContent: 'center' }}>
            <Txt w="x" style={{ color: C.glass ? C.accentText : '#FFFFFF', fontSize: 12.5 }}>Angre</Txt>
          </Press>
        ) : null}
      </Animated.View>
    </View>
  );
}
