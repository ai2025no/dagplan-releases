import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StatusBar, View, useWindowDimensions } from 'react-native';
import { C } from '../theme';
import Icon from './Icon';
import FocusRing from './FocusRing';
import { Background, Txt } from './ui';
import { F } from '../theme';
import { fmtClock, liveRemain } from '../logic/focus';
import { clock } from '../logic/dates';
import { haptic } from '../native/haptics';

let KA = null;
try { KA = require('expo-keep-awake'); } catch (e) { KA = null; }

/**
 * Fullskjerm fokus: bare oppgaven, ringen og tiden – ingen knapper eller faner.
 * Trykk én gang for pause/fortsett, dra i ringen for å justere brukt tid, dobbelttrykk for å gå tilbake.
 */
export default function FullFocus({ visible, focus, title, color, onClose, onToggle, onSetElapsed }) {
  const { width, height } = useWindowDimensions();
  const [now, setNow] = useState(Date.now());
  const [dragSec, setDragSec] = useState(null);
  const hint = useRef(new Animated.Value(1)).current;
  const icon = useRef(new Animated.Value(0)).current;
  const last = useRef(0);
  const single = useRef(null);
  useEffect(() => {
    if (!visible) return undefined;
    try { KA && KA.activateKeepAwakeAsync && KA.activateKeepAwakeAsync('dagplan-full'); } catch (e) {}
    hint.setValue(1);
    Animated.timing(hint, { toValue: 0, duration: 900, delay: 2600, useNativeDriver: true }).start();
    const iv = setInterval(() => setNow(Date.now()), 500);
    return () => { clearInterval(iv); try { KA && KA.deactivateKeepAwake && KA.deactivateKeepAwake('dagplan-full'); } catch (e) {} };
  }, [visible]);
  if (!visible) return null;
  const total = Math.max(1, focus.len * 60);
  const remain = dragSec != null ? total - dragSec : liveRemain(focus, now);
  const pct = 1 - remain / total;
  const wide = width > height;
  const size = Math.min(wide ? height * 0.72 : width * 0.86, 560);
  const end = new Date(now + remain * 1000);
  const tap = () => {
    const t = Date.now();
    if (t - last.current < 320) { clearTimeout(single.current); last.current = 0; haptic('light'); onClose(); return; }
    last.current = t;
    single.current = setTimeout(() => {
      onToggle(); haptic('medium');
      icon.setValue(1); Animated.timing(icon, { toValue: 0, duration: 900, delay: 200, useNativeDriver: true }).start();
    }, 330);
  };
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar hidden />
      <Pressable onPress={tap} style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 22, padding: 24 }}>
        {C.glass ? <Background name="focus" drift={focus.running} /> : null}
        <View style={{ display: C.glass ? 'none' : 'flex', position: 'absolute', width: size * 1.25, height: size * 1.25, borderRadius: size, backgroundColor: color, opacity: 0.08 }} />
        <Txt w="x" numberOfLines={2} style={{ fontSize: Math.min(30, size / 14), textAlign: 'center', letterSpacing: -0.6, maxWidth: size * 1.1 }}>{title}</Txt>
        <FocusRing size={size} stroke={C.glass ? Math.max(18, size / 20) : Math.max(12, size / 26)} pct={pct} color={color} total={total}
          onDrag={setDragSec} onDragEnd={s => { setDragSec(null); onSetElapsed(s); }}>
          <Txt w="x" style={{ fontSize: size / (remain >= 3600 ? 6.4 : 4.6), letterSpacing: C.glass ? -size / 110 : -2, ...(C.glass ? { fontFamily: F.s } : null), fontVariant: ['tabular-nums'] }}>{fmtClock(remain)}</Txt>
          <Txt style={{ fontSize: Math.max(14, size / 22), color: C.muted, marginTop: 4 }}>
            {dragSec != null ? 'brukt ' + fmtClock(dragSec) : focus.running ? 'ferdig ' + clock(end.getHours() * 60 + end.getMinutes()) : 'pauset · trykk for å fortsette'}
          </Txt>
          <Animated.View pointerEvents="none" style={{ position: 'absolute', opacity: icon, transform: [{ scale: icon.interpolate({ inputRange: [0, 1], outputRange: [1.4, 1] }) }] }}>
            <View style={{ width: 90, height: 90, borderRadius: 45, backgroundColor: C.glass ? 'rgba(97,100,218,0.86)' : 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={focus.running ? 'play' : 'pause'} size={36} color="#FFFFFF" fill />
            </View>
          </Animated.View>
        </FocusRing>
        <Animated.View style={{ opacity: hint }}>
          <Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>Trykk: pause · Dra i ringen: juster tid · Dobbelttrykk: tilbake</Txt>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}
