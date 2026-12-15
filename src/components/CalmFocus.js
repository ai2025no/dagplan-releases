import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StatusBar, View } from 'react-native';
import { Txt } from './ui';
import { fmtClock, liveRemain } from '../logic/focus';
import { clock } from '../logic/dates';

let KA = null;
try { KA = require('expo-keep-awake'); } catch (e) { KA = null; }

/** Rolig fokusskjerm: svart, stor klokke, skjermen holdes på. Trykk for pause, hold for å lukke. */
export default function CalmFocus({ visible, focus, title, onClose, onToggle }) {
  const [now, setNow] = useState(Date.now());
  const fade = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) return;
    try { KA && KA.activateKeepAwakeAsync && KA.activateKeepAwakeAsync('dagplan-ro'); } catch (e) {}
    const iv = setInterval(() => setNow(Date.now()), 1000);
    Animated.timing(fade, { toValue: 1, duration: 600, useNativeDriver: true }).start();
    // Klokka flytter seg sakte, så skjermen ikke brenner seg inn
    const a = Animated.loop(Animated.sequence([
      Animated.timing(drift, { toValue: 1, duration: 60000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(drift, { toValue: 0, duration: 60000, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
    ]));
    a.start();
    return () => { clearInterval(iv); a.stop(); fade.setValue(0); try { KA && KA.deactivateKeepAwake && KA.deactivateKeepAwake('dagplan-ro'); } catch (e) {} };
  }, [visible]);
  const r = liveRemain(focus, now);
  const pct = 1 - r / Math.max(1, focus.len * 60);
  const end = new Date(now + r * 1000);
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar hidden />
      <Pressable onPress={onToggle} onLongPress={onClose} delayLongPress={500} style={{ flex: 1, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ alignItems: 'center', opacity: fade, transform: [{ translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [-40, 40] }) }] }}>
          <Txt style={{ fontSize: 15, color: 'rgba(255,255,255,0.45)', letterSpacing: 2 }}>{focus.mode === 'break' ? 'PAUSE' : (title || 'FOKUS').toUpperCase()}</Txt>
          <Txt w="x" style={{ fontSize: r >= 3600 ? 78 : 104, color: focus.running ? '#F2F3F8' : 'rgba(255,255,255,0.4)', letterSpacing: -3, fontVariant: ['tabular-nums'], marginVertical: 6 }}>{fmtClock(r)}</Txt>
          <View style={{ width: 220, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.12)' }}>
            <View style={{ width: Math.round(pct * 220), height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.7)' }} />
          </View>
          <Txt style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', marginTop: 14 }}>{focus.running ? 'ferdig ' + clock(end.getHours() * 60 + end.getMinutes()) : 'pauset – trykk for å fortsette'}</Txt>
        </Animated.View>
        <Txt style={{ position: 'absolute', bottom: 40, fontSize: 12, color: 'rgba(255,255,255,0.25)' }}>Trykk: pause/fortsett · hold: lukk</Txt>
      </Pressable>
    </Modal>
  );
}
