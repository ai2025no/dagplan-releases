import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Stop } from 'react-native-svg';
import { C } from '../theme';
import { haptic } from '../native/haptics';

/**
 * Fokus-ringen. Den fargede buen viser hvor mye av økten som er brukt, og knotten i enden kan dras
 * rundt ringen for å sette brukt tid direkte (f.eks. «jeg har egentlig jobbet 40 min»).
 * Bare berøring nær selve ringen fanges, så trykk i midten virker som før.
 */
export default function FocusRing({ size, stroke = 12, pct, color, total, onDrag, onDragEnd, children, track, fill }) {
  const R = (size - stroke) / 2 - 8;
  const CIRC = 2 * Math.PI * R, TR = R - stroke / 2 - 13;
  const [drag, setDrag] = useState(null);
  const ref = useRef({});
  ref.current.total = total; ref.current.onDrag = onDrag; ref.current.onDragEnd = onDragEnd; ref.current.pct = pct;

  const pan = useMemo(() => {
    const fracAt = (x, y) => {
      const dx = x - size / 2, dy = y - size / 2;
      let a = Math.atan2(dx, -dy); // 0 = toppen, med klokka
      if (a < 0) a += 2 * Math.PI;
      return a / (2 * Math.PI);
    };
    // Bare prikken i enden av buen kan dras – resten av ringen er et vanlig trykk (pause/start)
    const nearRing = (x, y) => {
      const p = Math.max(0, Math.min(1, ref.current.pct || 0)), a = p * 2 * Math.PI;
      const kx = size / 2 + R * Math.sin(a), ky = size / 2 - R * Math.cos(a);
      return Math.hypot(x - kx, y - ky) < 30;
    };
    const step = () => { const t = ref.current.total || 1; return t > 7200 ? 300 : 60; }; // hele minutter (5 min for lange økter)
    const apply = (x, y, first) => {
      let fr = fracAt(x, y);
      const last = ref.current.last;
      // Ikke la knotten hoppe over toppen (fra fullt til tomt eller omvendt)
      if (!first && last != null) {
        if (last > 0.8 && fr < 0.2) fr = 1;
        else if (last < 0.2 && fr > 0.8) fr = 0;
      }
      const t = ref.current.total || 1, s = step();
      const sec = Math.max(0, Math.min(t, Math.round((fr * t) / s) * s));
      const p = sec / t;
      if (ref.current.sec !== sec) { ref.current.sec = sec; haptic('select'); ref.current.onDrag && ref.current.onDrag(sec); }
      ref.current.last = p;
      setDrag(p);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: e => !!ref.current.onDragEnd && nearRing(e.nativeEvent.locationX, e.nativeEvent.locationY),
      onStartShouldSetPanResponderCapture: e => !!ref.current.onDragEnd && nearRing(e.nativeEvent.locationX, e.nativeEvent.locationY),
      onMoveShouldSetPanResponderCapture: () => false,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e => { ref.current.last = ref.current.pct; ref.current.sec = null; ref.current.x0 = e.nativeEvent.locationX; ref.current.y0 = e.nativeEvent.locationY; ref.current.live = false; haptic('light'); const p0 = Math.max(0, Math.min(1, ref.current.pct || 0)); setDrag(p0); if (ref.current.onDrag) ref.current.onDrag(Math.round(p0 * (ref.current.total || 0))); },
      onPanResponderMove: e => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        // Ikke hopp: tiden endres først når fingeren faktisk har flyttet seg litt
        if (!ref.current.live && Math.hypot(x - ref.current.x0, y - ref.current.y0) < 10) return;
        ref.current.live = true;
        apply(x, y, false);
      },
      onPanResponderRelease: () => { const s = ref.current.sec; setDrag(null); if (s != null && ref.current.live && ref.current.onDragEnd) { ref.current.onDragEnd(s); haptic('medium'); } else if (ref.current.onDrag) ref.current.onDrag(null); },
      onPanResponderTerminate: () => setDrag(null)
    });
  }, [size]);

  const p = drag != null ? drag : Math.max(0, Math.min(1, pct || 0));
  const ang = p * 2 * Math.PI;
  const kx = size / 2 + R * Math.sin(ang), ky = size / 2 - R * Math.cos(ang);
  const knob = onDragEnd ? (drag != null ? 17 : 12) : 0;
  return (
    <View {...pan.panHandlers} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {C.glass ? (
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Defs>
            <LinearGradient id="frArc" x1="1" y1="0.5" x2="0" y2="0.5">
              <Stop offset="0" stopColor="#F4B496" /><Stop offset="0.45" stopColor="#B49BEA" /><Stop offset="1" stopColor="#6F86EC" />
            </LinearGradient>
            <RadialGradient id="frFill" cx="0.35" cy="0.25" rx="0.8" ry="0.8">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={C.dark ? 0.17 : 0.9} />
              <Stop offset="0.6" stopColor={C.dark ? '#C9C2FF' : '#FFFFFF'} stopOpacity={C.dark ? 0.08 : 0.58} />
              <Stop offset="1" stopColor={C.dark ? '#8DB2EE' : '#D9D3FA'} stopOpacity={C.dark ? 0.1 : 0.55} />
            </RadialGradient>
            <LinearGradient id="frRim" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={C.dark ? 0.16 : 0.85} /><Stop offset="0.5" stopColor={C.dark ? '#B49BEA' : '#FFFFFF'} stopOpacity={C.dark ? 0.08 : 0.35} /><Stop offset="1" stopColor={C.dark ? '#8DB2EE' : '#FFFFFF'} stopOpacity={C.dark ? 0.16 : 0.7} />
            </LinearGradient>
          </Defs>
          {/* skål av glass: ytre kant, spor for buen, linse i midten og 60 minuttstreker */}
          <Circle cx={size / 2} cy={size / 2} r={R + stroke / 2 + 5} fill="url(#frRim)" stroke={C.dark ? 'rgba(226,222,255,0.22)' : 'rgba(255,255,255,0.95)'} strokeWidth={1.5} />
          <Circle cx={size / 2} cy={size / 2} r={R} stroke={C.dark ? 'rgba(10,10,34,0.42)' : 'rgba(146,128,232,0.20)'} strokeWidth={stroke} fill="none" />
          <Circle cx={size / 2} cy={size / 2} r={R - stroke / 2 - 1} fill="url(#frFill)" stroke={C.dark ? 'rgba(226,222,255,0.16)' : 'rgba(255,255,255,0.95)'} strokeWidth={1.5} />
          <Circle cx={size / 2} cy={size / 2} r={TR} stroke={C.dark ? 'rgba(217,214,255,0.34)' : 'rgba(84,76,170,0.30)'} strokeWidth={6} fill="none" strokeDasharray={'1.6 ' + ((2 * Math.PI * TR) / 60 - 1.6)} transform={'rotate(-90.3 ' + size / 2 + ' ' + size / 2 + ')'} />
          <Circle cx={size / 2} cy={size / 2} r={TR - 1} stroke={C.dark ? 'rgba(217,214,255,0.75)' : 'rgba(84,76,170,0.62)'} strokeWidth={9} fill="none" strokeLinecap="butt" strokeDasharray={'2.4 ' + ((2 * Math.PI * (TR - 1)) / 12 - 2.4)} transform={'rotate(-90.4 ' + size / 2 + ' ' + size / 2 + ')'} />
          <Circle cx={size / 2} cy={size / 2} r={R} stroke="url(#frArc)" strokeWidth={stroke} fill="none" strokeLinecap="round"
            strokeDasharray={CIRC + ' ' + CIRC} strokeDashoffset={CIRC * (1 - p)} transform={'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'} />
          <Circle cx={size / 2} cy={size / 2} r={R - stroke * 0.25} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={stroke * 0.18} fill="none" strokeLinecap="round"
            strokeDasharray={CIRC + ' ' + CIRC} strokeDashoffset={CIRC * (1 - p)} transform={'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'} />
          {knob ? <Circle cx={kx} cy={ky} r={knob + (drag != null ? 9 : 6)} fill="#B49BEA" opacity={drag != null ? 0.3 : 0.2} /> : null}
          {knob ? <Circle cx={kx} cy={ky} r={knob} fill="#FFFFFF" stroke="#A99BEA" strokeWidth={3} /> : null}
          {knob ? <Circle cx={kx - knob * 0.25} cy={ky - knob * 0.3} r={knob * 0.35} fill="#FFFFFF" opacity={0.9} /> : null}
        </Svg>
      ) : (
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={R} stroke={track || C.ghost} strokeWidth={stroke} fill={fill || C.glassLo} />
        <Circle cx={size / 2} cy={size / 2} r={R} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={CIRC + ' ' + CIRC} strokeDashoffset={CIRC * (1 - p)} transform={'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'} />
        {knob ? <Circle cx={kx} cy={ky} r={knob + (drag != null ? 6 : 4)} fill={color} opacity={drag != null ? 0.22 : 0.16} /> : null}
        {knob ? <Circle cx={kx} cy={ky} r={knob} fill="#FFFFFF" stroke={color} strokeWidth={4} /> : null}
      </Svg>
      )}
      {children}
    </View>
  );
}
