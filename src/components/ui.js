import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as RN from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgLinear, RadialGradient as SvgRadial, Rect, Stop } from 'react-native-svg';
import { Animated, Easing, Image, PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { IMG, GLASS_IC, glassBg } from '../assets';
import { Circle } from "react-native-svg";
import { C, F, PEARL, RAD, WG, pearl as pearlAt, solidShadow } from '../theme';
import Icon from './Icon';
import { useKeyboard } from '../native/keyboard';
import { haptic } from '../native/haptics';
import { T, measureNode, ms, openFrom, still, takeFrom, useStill } from '../native/motion';

/** All tekst. I Glass er 11,5 minste størrelse, og store skriftstørrelser fra telefonen følges til 1,4 (titler 1,2) så radene holder. */
export const MIN_FS = 11.5;
export function Txt({ style, w = 'm', children, ...rest }) {
  if (!C.glass) return <Text {...rest} style={[{ fontFamily: F[w], color: C.text, fontSize: 15 }, style]}>{children}</Text>;
  const fs = (StyleSheet.flatten(style) || {}).fontSize || 15;
  return <Text maxFontSizeMultiplier={fs >= 24 ? 1.2 : 1.4} {...rest} style={[{ fontFamily: F[WG[w] || w], color: C.text, fontSize: 15 }, style, fs < MIN_FS && { fontSize: MIN_FS }]}>{children}</Text>;
}

/** Vannrett rad med valg: i Glass går den helt ut til kanten av arket, og skyggene kuttes ikke. bleed = margen rundt. */
export function Strip({ children, bleed = 20, wide, style, contentContainerStyle, ...rest }) {
  const out = C.glass || wide;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" {...rest}
      style={[out && { marginHorizontal: -bleed }, C.glass && { marginVertical: -8, flexGrow: 0 }, style]}
      contentContainerStyle={[{ gap: 6 }, out && { paddingHorizontal: bleed }, C.glass && { paddingVertical: 8 }, contentContainerStyle]}>{children}</ScrollView>
  );
}

export function Label({ children, style, numberOfLines }) {
  return <Txt w="b" numberOfLines={numberOfLines} style={[{ fontSize: 11, letterSpacing: C.glass ? 1.3 : 1.6, color: C.muted, textTransform: 'uppercase' }, style]}>{children}</Txt>;
}

import Toast from './Toast';

/** `grow`: arket som åpnes ved trykk, vokser ut fra denne flaten. */
export function Press({ style, children, scale = 0.96, grow, ...rest }) {
  const ref = useRef(null);
  return (
    <Pressable accessibilityRole="button" {...rest} {...(grow ? { ref, onPress: () => openFrom(ref, rest.onPress) } : null)} style={({ pressed }) => [typeof style === 'function' ? style({ pressed }) : style, pressed && { transform: [{ scale }], opacity: 0.88 }]}>
      {children}
    </Pressable>
  );
}

/** Glansen i glass-knapper: indigo glass, eller «pearl» (perlemor med indigo skrift). Legges som første barn i en knapp med st.ink / st.pearl. */
export function Sheen({ r = 19, pearl }) {
  if (!C.glass) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: r, overflow: 'hidden' }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgLinear id="sheenA" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={pearl ? pearlAt(0) : '#7564D2'} />
            <Stop offset="0.5" stopColor={pearl ? pearlAt(1) : '#5C5FD6'} />
            <Stop offset="1" stopColor={pearl ? pearlAt(2) : '#476CC8'} />
          </SvgLinear>
          <SvgLinear id="sheenB" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={pearl ? 0.6 : 0.2} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={pearl ? 0.12 : 0.03} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </SvgLinear>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#sheenA)" />
        <Rect x="0" y="0" width="100" height="100" fill="url(#sheenB)" />
      </Svg>
    </View>
  );
}

export function Glass({ style, strong, children, ...rest }) {
  return <View {...rest} style={[st.glass, strong && { backgroundColor: C.cardStrong }, style]}>{children}</View>;
}

export function Chip({ label, icon, onPress, onLongPress, active, style, small, danger, accessibilityLabel }) {
  const fg = active ? '#FFFFFF' : danger ? C.imp : C.text;
  return (
    <Press onPress={onPress} onLongPress={onLongPress} hitSlop={small ? 5 : undefined} accessibilityRole="button" accessibilityLabel={accessibilityLabel || label}
      style={[st.chip, small && { height: 32, paddingHorizontal: 12 }, active && st.ink, style]}>
      {active ? <Sheen r={small ? 15 : 19} /> : null}
      {icon ? <Icon name={icon} size={small ? 13 : 15} color={fg} stroke={C.glass ? 1.9 : 2} /> : null}
      {label ? <Txt w="b" style={{ fontSize: small ? 12 : 13, color: fg }}>{label}</Txt> : null}
    </Press>
  );
}

export function Btn({ label, icon, onPress, kind = 'ink', style, disabled }) {
  const ink = kind === 'ink';
  const idle = disabled && C.glass; // avslått: stille flate med lesbar tekst, ikke en utvasket knapp
  if (idle) return (
    <View accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: true }} style={[st.btn, { borderWidth: 1, borderColor: 'transparent', backgroundColor: C.ghost }, style]}>
      {icon ? <Icon name={icon} size={15} color={C.muted} stroke={2.1} /> : null}
      <Txt w="b" style={{ fontSize: 13, color: C.muted }}>{label}</Txt>
    </View>
  );
  const fg = ink ? '#FFFFFF' : kind === 'danger' ? '#FFFFFF' : C.text;
  return (
    <Press onPress={disabled ? undefined : onPress} accessibilityRole="button" accessibilityLabel={label}
      style={[st.btn, ink && st.ink, kind === 'ghost' && { backgroundColor: C.ghost }, kind === 'soft' && st.chipBg, kind === 'danger' && { backgroundColor: C.imp }, disabled && { opacity: 0.4 }, style]}>
      {ink ? <Sheen r={((style && StyleSheet.flatten(style).borderRadius) || 19)} /> : null}
      {icon ? <Icon name={icon} size={15} color={fg} stroke={2.1} /> : null}
      <Txt w="b" style={{ fontSize: 13, color: fg }}>{label}</Txt>
    </Press>
  );
}

export function IconBtn({ name, onPress, label, size = 44, ink, color }) {
  if (!ink && !color && C.glass && GLASS_IC[name]) {
    return (
      <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={GLASS_IC[name]} style={{ width: size * 0.9, height: size * 0.9 }} resizeMode="contain" />
      </Press>
    );
  }
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }, ink ? st.ink : st.chipBg]}>
      {ink ? <Sheen r={size / 2} /> : null}
      <Icon name={name} size={size * 0.42} color={color || (ink ? '#FFFFFF' : C.text)} stroke={2} />
    </Press>
  );
}

export function Switch({ value, onChange, label }) {
  const x = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => { Animated.spring(x, { toValue: value ? 1 : 0, useNativeDriver: true, damping: 16, stiffness: 220 }).start(); }, [value]);
  return (
    <Pressable onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: !!value }} accessibilityLabel={label}
      style={{ width: 50, height: 30, borderRadius: 15, backgroundColor: value ? C.accent : C.switchOff, justifyContent: 'center' }}>
      {value ? <Sheen r={15} /> : null}
      <Animated.View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.glass ? '#FFFFFF' : C.solid, marginLeft: 3, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }], ...solidShadow, shadowOpacity: 0.2, elevation: 2 }} />
    </Pressable>
  );
}

export function Stepper({ value, onMinus, onPlus, sub, big, labels, compact }) {
  const b = compact ? 34 : 42;
  return (
    <View style={[st.field, { flexDirection: 'row', alignItems: 'center', padding: compact ? 5 : 7, gap: compact ? 4 : 8 }]}>
      <Press onPress={onMinus} accessibilityLabel={labels ? labels[0] : 'Mindre'} style={[st.stepBtn, { width: b, height: b, borderRadius: b / 3 }]}><Txt w="b" style={{ fontSize: 19 }}>−</Txt></Press>
      <View style={{ flex: 1, alignItems: 'center', minWidth: 0 }}>
        <Txt w="x" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontSize: big ? 23 : compact ? 16 : 18, fontVariant: ['tabular-nums'] }}>{value}</Txt>
        {sub ? <Txt numberOfLines={1} style={{ fontSize: 11, color: C.muted }}>{sub}</Txt> : null}
      </View>
      <Press onPress={onPlus} accessibilityLabel={labels ? labels[1] : 'Mer'} style={[st.stepBtn, { width: b, height: b, borderRadius: b / 3 }]}><Txt w="b" style={{ fontSize: 19 }}>+</Txt></Press>
    </View>
  );
}

/** Segmentert valg – én pille som glir mellom valgene. */
export function Segmented({ options, value, onChange, small, none }) {
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.findIndex(o => o[0] === value));
  const a = useRef(new Animated.Value(idx)).current;
  useEffect(() => { Animated.spring(a, { toValue: idx, useNativeDriver: true, damping: 18, stiffness: 220 }).start(); }, [idx]);
  const tw = w / options.length;
  const h = small ? 34 : 40;
  return (
    <View onLayout={e => setW(e.nativeEvent.layout.width - 8)} style={{ flexDirection: 'row', padding: 4, borderRadius: h / 2 + 4, backgroundColor: C.ghost }}>
      {w > 0 && !none ? <Animated.View style={{ position: 'absolute', top: 4, left: 4, height: h, width: tw, borderRadius: h / 2, backgroundColor: C.glass && C.dark ? 'rgba(164,158,248,0.30)' : C.solid, ...(C.glass ? { boxShadow: C.shadowRow } : { ...solidShadow, shadowOpacity: 0.12, elevation: 2 }), transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, tw] }) }] }} /> : null}
      {options.map(([k, l, ic]) => {
        const on = k === value;
        return (
          <Pressable key={k} onPress={() => onChange(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={l}
            style={{ flex: 1, height: h, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 5 }}>
            {ic ? <Icon name={ic} size={14} color={on ? C.text : C.muted} stroke={2.1} /> : null}
            <Txt w="b" numberOfLines={1} style={{ fontSize: small ? 12 : 12.5, color: on ? C.text : C.muted }}>{l}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Fargeprikker å velge mellom. */
export function Swatches({ colors, value, onChange, size = 34 }) {
  // Alle på én linje, også på sammenbrettet skjerm
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', maxWidth: colors.length * (size + 18) }}>
      {colors.map(([k, c, label]) => {
        const on = k === value;
        return (
          <Press key={k} onPress={() => onChange(k)} accessibilityLabel={label || k} accessibilityState={{ selected: on }}
            style={{ width: size + 8, height: size + 8, borderRadius: (size + 8) / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: on ? c : 'transparent' }}>
            <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c, alignItems: 'center', justifyContent: 'center' }}>
              {on ? <Icon name="check" size={size * 0.45} color="#FFFFFF" stroke={3} /> : null}
            </View>
          </Press>
        );
      })}
    </View>
  );
}

/** Ikon i en farget, myk firkant – gir fargeklatter i lister. */
/** Mørkere utgave av en farge (til ikonet i glass-flisene). */
function shade(hex, k) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex;
  const n = parseInt(m[1], 16), f = c => Math.max(0, Math.min(255, Math.round(c * k)));
  return '#' + [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
}

/**
 * Ikon-flis i glass-stil (samme uttrykk som «ferdig»-haken): lys glassflate tonet i fargen,
 * glans øverst til venstre, tynn kant og ikonet i en dyp utgave av fargen.
 */
/** Ikon foran en rad eller et valg: glassbilde i Glass, strekikon i Klassisk (og der bildet ikke finnes). */
export function RowIcon({ name, size = 28, color }) {
  const src = C.glass && GLASS_IC[name];
  return src ? <Image source={src} style={{ width: size, height: size }} resizeMode="contain" />
    : <View style={C.glass ? { width: size, alignItems: 'center' } : null}><Icon name={name} size={18} color={color || C.text} stroke={2.1} /></View>;
}

export function Tile({ icon, color, size = 34, solid, flat, src }) {
  const r = size * 0.32;
  const glass = (src && C.glass) ? src : !solid && !flat && C.glass && GLASS_IC[icon];
  if (glass) {
    return <Image source={glass} style={{ width: size * 1.12, height: size * 1.12, margin: -size * 0.06 }} resizeMode="contain" />;
  }
  if (solid) {
    return (
      <View style={{ width: size, height: size, borderRadius: r, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <Sheen r={r} />
        <Icon name={icon} size={size * 0.5} color="#FFFFFF" stroke={2.2} />
      </View>
    );
  }
  const id = 't' + String(color).replace(/[^0-9a-z]/gi, '') + (C.dark ? 'd' : 'l');
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', shadowColor: color, shadowOpacity: 0.28, shadowRadius: size * 0.18, shadowOffset: { width: 0, height: size * 0.08 }, elevation: 2, borderRadius: r }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Defs>
          <SvgLinear id={id + 'a'} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={C.dark ? '#FFFFFF' : '#FFFFFF'} stopOpacity={C.dark ? 0.22 : 0.97} />
            <Stop offset="1" stopColor={color} stopOpacity={C.dark ? 0.55 : 0.34} />
          </SvgLinear>
          <SvgLinear id={id + 'b'} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.9} />
            <Stop offset="1" stopColor={color} stopOpacity={0.55} />
          </SvgLinear>
          <SvgRadial id={id + 'c'} cx="0.3" cy="0.18" rx="0.55" ry="0.35">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={C.dark ? 0.35 : 0.85} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </SvgRadial>
        </Defs>
        <Rect x="0.75" y="0.75" width={size - 1.5} height={size - 1.5} rx={r} fill={'url(#' + id + 'a)'} stroke={'url(#' + id + 'b)'} strokeWidth={1.5} />
        <Rect x={size * 0.1} y={size * 0.06} width={size * 0.8} height={size * 0.46} rx={r * 0.8} fill={'url(#' + id + 'c)'} />
      </Svg>
      <Icon name={icon} size={size * 0.5} color={C.dark ? '#FFFFFF' : shade(color, 0.82)} stroke={2.3} />
    </View>
  );
}

/**
 * Tidsrom-glidebryter med to håndtak (f.eks. arbeidsdag 08–16).
 * Verdien oppdateres lokalt mens du drar og lagres når du slipper.
 */
export function RangeSlider({ min, max, step = 15, low, high, minGap = 60, onChange, color, marks = [], fmt = String }) {
  const [w, setW] = useState(0);
  const [v, setV] = useState([low, high]);
  const ref = useRef({ v: [low, high], w: 0, x0: 0, which: 0, drag: false, cb: onChange });
  ref.current.cb = onChange; ref.current.w = w;
  useEffect(() => { if (!ref.current.drag) { ref.current.v = [low, high]; setV([low, high]); } }, [low, high]);
  const toX = m => ((m - min) / (max - min)) * w;
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: (e, gs) => Math.abs(gs.dx) > 4,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: e => {
      const r = ref.current; r.drag = true;
      r.x0 = e.nativeEvent.pageX - e.nativeEvent.locationX;
      const px = e.nativeEvent.locationX;
      const m = min + (px / Math.max(1, r.w)) * (max - min);
      r.which = Math.abs(m - r.v[0]) <= Math.abs(m - r.v[1]) ? 0 : 1;
      haptic('select');
    },
    onPanResponderMove: e => {
      const r = ref.current;
      const px = e.nativeEvent.pageX - r.x0;
      let m = Math.round((min + (px / Math.max(1, r.w)) * (max - min)) / step) * step;
      const n = r.v.slice();
      if (r.which === 0) n[0] = Math.max(min, Math.min(m, n[1] - minGap));
      else n[1] = Math.min(max, Math.max(m, n[0] + minGap));
      if (n[0] !== r.v[0] || n[1] !== r.v[1]) { r.v = n; setV(n); haptic('select'); }
    },
    onPanResponderRelease: () => { const r = ref.current; r.drag = false; r.cb(r.v[0], r.v[1]); },
    onPanResponderTerminate: () => { const r = ref.current; r.drag = false; r.cb(r.v[0], r.v[1]); }
  }), [min, max, step, minGap]);
  const col = color || C.accent;
  const hours = []; for (let m = Math.ceil(min / 120) * 120; m <= max; m += 120) hours.push(m);
  return (
    <View>
      <View {...pan.panHandlers} onLayout={e => setW(e.nativeEvent.layout.width)}
        style={{ height: 44, justifyContent: 'center' }} accessibilityRole="adjustable" accessibilityLabel={'Fra ' + fmt(v[0]) + ' til ' + fmt(v[1])}>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { justifyContent: 'center' }]}>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: C.faint }} />
          {w > 0 ? (
            <>
              <View style={{ position: 'absolute', left: toX(v[0]), width: Math.max(0, toX(v[1]) - toX(v[0])), height: 8, borderRadius: 4, backgroundColor: col, overflow: 'hidden' }}><Sheen r={4} /></View>
              {marks.map((mk, i) => <View key={i} style={{ position: 'absolute', left: toX(mk[0]), width: Math.max(3, toX(mk[1]) - toX(mk[0])), height: 8, borderRadius: 2, backgroundColor: C.cardStrong }} />)}
              {[0, 1].map(i => (
                <View key={i} style={{ position: 'absolute', left: toX(v[i]) - 14, width: 28, height: 28, borderRadius: 14, backgroundColor: C.solid, borderWidth: 3, borderColor: col, ...solidShadow, shadowOpacity: 0.18, elevation: 3 }} />
              ))}
            </>
          ) : null}
        </View>
      </View>
      <View style={{ height: 14 }}>
        {w > 0 ? hours.map(m => <Txt key={m} style={{ position: 'absolute', left: toX(m) - 8, width: 16, textAlign: 'center', fontSize: 10.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{fmt(m).slice(0, 2)}</Txt>) : null}
      </View>
    </View>
  );
}

export function Ring({ size = 56, stroke = 6, pct = 0, color = C.accent, track = C.faint, children }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const g = C.glass;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        {g ? <Defs><SvgLinear id="ringG" x1="1" y1="0.5" x2="0" y2="0.5"><Stop offset="0" stopColor="#F4B496" /><Stop offset="0.5" stopColor="#A99BEA" /><Stop offset="1" stopColor="#6F86EC" /></SvgLinear></Defs> : null}
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={g ? C.groove : track} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={g ? 'url(#ringG)' : color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c + ' ' + c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, pct)))} />
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{children}</View>
    </View>
  );
}

export function Bar({ pct, pct2, color = C.ink, height = 6, track = C.faint }) {
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      {pct2 != null ? <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: Math.min(100, pct2) + '%', backgroundColor: color, opacity: 0.3, borderRadius: height / 2 }} /> : null}
      <View style={{ width: Math.min(100, Math.max(0, pct)) + '%', height, backgroundColor: color, borderRadius: height / 2 }} />
    </View>
  );
}

/** Bakgrunn etter tid på døgnet (morgen, dag, kveld) og egen bakgrunn i fokus – myk overgang mellom dem. */
const DARK_BG = { default: 'night', morning: 'dusk', evening: 'night', focus: 'night', light: 'night', warm: 'dusk', lavender: 'night' };
export function Background({ name: raw = 'default', drift: want }) {
  const drift = !useStill() && want;
  // Fokus i gang: auroraen puster sakte (én native-drevet transform på ett bilde)
  const dr = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!drift || !C.glass) { Animated.timing(dr, { toValue: 0, duration: 1200, useNativeDriver: true }).start(); return undefined; }
    const l = Animated.loop(Animated.sequence([1, 0].map(v => Animated.timing(dr, { toValue: v, duration: 14000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }))));
    l.start(); return () => l.stop();
  }, [!!drift]);
  const name = C.dark && !C.glass ? (DARK_BG[raw] || raw) : raw;
  const [layers, setLayers] = useState([{ name, a: new Animated.Value(1) }]);
  useEffect(() => {
    if (layers[layers.length - 1].name === name) return;
    const a = new Animated.Value(0);
    setLayers(l => l.slice(-1).concat([{ name, a }]));
    Animated.timing(a, { toValue: 1, duration: ms(700), easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => setLayers(l => l.slice(-1)));
  }, [name]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]} />
      {layers.map((l, i) => (
        <Animated.Image key={l.name + i} source={C.glass ? glassBg(l.name, C.dark)[0] : IMG.bg[l.name] || IMG.bg.default} resizeMode="cover" style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: l.a }, C.glass && { transform: [{ scale: dr.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) }, { translateY: dr.interpolate({ inputRange: [0, 1], outputRange: [0, -18] }) }] }]} />
      ))}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: C.overlay }]} />
    </View>
  );
}

/** Toner innholdet ut i bakgrunnen bak fanelinja, så ingenting skinner gjennom den. */
export function BottomFade({ name, height, flat }) {
  if (!C.glass) return null;
  return <Image pointerEvents="none" source={IMG.fade} resizeMode="stretch" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height, tintColor: flat ? C.bg : glassBg(name, C.dark)[1] }} />;
}

/**
 * Bunnark. Dra ned hvor som helst når innholdet er på toppen for å lukke.
 * Mens innholdet står øverst styres scrollingen av gesten (så vi kan skille «lukk» fra «scroll»);
 * så snart du har scrollet ned, tar den vanlige, native scrollingen over.
 */
// Fargen nederst i et ark (C.sheet med auroraen over), brukt til å tone innholdet ut bak navigasjonslinja
const sheetFoot = () => { const a = C.sheet, b = glassBg('default', C.dark)[1], k = C.dark ? 0.55 : 0.5, p = (h, i) => parseInt(h.slice(i, i + 2), 16); return '#' + [1, 3, 5].map(i => Math.round(p(a, i) * (1 - k) + p(b, i) * k).toString(16).padStart(2, '0')).join(''); };
// Inne i et Modal-vindu måles navigasjonslinja ofte til 0. Vi husker målet fra hovedvinduet og bruker det største.
const LAST_INSETS = { bottom: 0 };
export function rememberInsets(i) { if (i && i.bottom > LAST_INSETS.bottom) LAST_INSETS.bottom = i.bottom; }

/** Luft til høyre for teksten rett under tittelen når arket har bilde. */
export const artPad = () => (C.glass ? { paddingRight: 86 } : null);
/** `grow`: id-en til det arket viser. Er raden det ble åpnet fra målt (openFrom), vokser arket ut fra den og tilbake igjen. */
/**
 * Et lag over hele appen, i samme vindu. (Android gir Modal et eget vindu med egne mål og eget tastatur, og da stemmer verken
 * høyden, bakgrunnen eller rullingen når telefonen brettes eller tastaturet kommer.) Tilbake-knappen lukker laget.
 */
export function Overlay({ children, onBack, onH }) {
  const back = useRef(onBack); back.current = onBack;
  useEffect(() => {
    if (!RN.BackHandler || !RN.BackHandler.addEventListener) return undefined;
    const h = RN.BackHandler.addEventListener('hardwareBackPress', () => { if (back.current) back.current(); return true; });
    return () => h && h.remove && h.remove();
  }, []);
  return <View pointerEvents="box-none" accessibilityViewIsModal onLayout={e => onH && onH(e.nativeEvent.layout.height)} style={[StyleSheet.absoluteFill, { zIndex: 100, elevation: 60 }]}>{children}</View>;
}

/** art = lite bilde til høyre på tittellinja (Glass). Klassisk viser det midtstilt over tittelen, som før. */
export function Sheet({ visible, onClose, children: kids, title: head, onSwipeH, header: top, grow, art: pic, artSize = 104, full, scrollKey }) {
  // Innholdet beholdes mens arket lukkes, ellers klapper det sammen til en tom stripe
  const last = useRef({}); if (visible) last.current = { kids, head, top, grow, pic };
  const { kids: children, head: title, top: header, pic: art } = last.current;
  const insets = useSafeAreaInsets();
  const navBar = Math.max(insets.bottom, LAST_INSETS.bottom, 16);
  const y = useRef(new Animated.Value(800)).current;
  const x = useRef(new Animated.Value(0)).current;
  const [show, setShow] = useState(visible);
  const kb = useKeyboard(), [boxH, setBoxH] = useState(0);
  // Feltet du skriver i skal alltid ligge over tastaturet
  useEffect(() => {
    if (!kb || !visible) return undefined;
    const tm = setTimeout(() => {
      let f = null; try { f = TextInput.State.currentlyFocusedInput(); } catch (e) { f = null; }
      if (!f || !f.measureInWindow || !boxH) return;
      f.measureInWindow((fx, fy, fw, fh) => {
        const over = fy + Math.min(fh || 0, 130) + 18 - (boxH - kb);
        if (over > 0) { g.sy = Math.min(g.max, g.sy + over); scrollTo(g.sy, true); if (g.sy > 2) setOn(true); }
      });
    }, 140);
    return () => clearTimeout(tm);
  }, [kb, visible]);
  const [scrollOn, setScrollOn] = useState(false);
  const scrollRef = useRef(null);
  const g = useRef({ sy: 0, max: 0, viewH: 0, contentH: 0, start: 0, mode: null, on: false }).current;
  const cb = useRef({}); cb.current = { onClose, onSwipeH };
  // Vokser fra raden: gr går fra 0 (raden) til 1 (arket). geo er forskjellen mellom dem.
  const gr = useRef(new Animated.Value(1)).current;
  const [geo, setGeo] = useState(null);
  const m = useRef({ from: null, key: null, wait: null, box: null, at: 0 }).current;
  const geoOf = f => {
    const b = m.box, sx = f.w / b.width, sy = f.h / b.height, dy = f.y + f.h / 2 - b.y - b.height / 2;
    // top: innholdet skaleres likt i begge retninger (ingen klemt tekst) og følger flatens overkant
    return { sx, sy, dx: f.x + f.w / 2 - b.x - b.width / 2, dy, top: dy + (b.height / 2) * (sx - sy) };
  };
  const slideIn = () => { gr.setValue(1); setGeo(null); y.setValue(800); Animated.spring(y, { toValue: 0, useNativeDriver: true, damping: 24, stiffness: 230, mass: 0.9 }).start(); };
  const gone = ({ finished }) => { if (finished) setShow(false); }; // åpnet på nytt underveis: ikke skjul
  const slideOut = () => { const flick = g.flick; g.flick = false; Animated.timing(y, { toValue: 900, duration: ms(T.out), easing: flick ? Easing.linear : Easing.in(Easing.quad), useNativeDriver: true }).start(gone); };
  const onBox = e => {
    m.box = e.nativeEvent.layout;
    if (m.wait && m.box.height > 120) { clearTimeout(m.wait); m.wait = null; setGeo(Object.assign(geoOf(m.from.rect), { to: 1 })); }
  };
  useEffect(() => {
    if (!geo) return;
    Animated.timing(gr, { toValue: geo.to, duration: geo.to ? T.sheet : T.out + 20, easing: geo.to ? Easing.out(Easing.cubic) : Easing.inOut(Easing.quad), useNativeDriver: true }).start(geo.to ? undefined : gone);
    if (!geo.to) Animated.timing(y, { toValue: 0, duration: T.out, useNativeDriver: true }).start();
  }, [geo]);
  useEffect(() => () => clearTimeout(m.wait), []);
  const setOn = v => { if (g.on !== v) { g.on = v; setScrollOn(v); } };
  const scrollTo = (v, animated) => { if (scrollRef.current) scrollRef.current.scrollTo({ y: v, animated: !!animated }); };

  useEffect(() => {
    if (visible || show) { try { RN.Keyboard.dismiss(); } catch (e) { /* ingen tastatur */ } }
    if (visible) {
      setShow(true); m.open = true; m.at = Date.now(); // et raskt dobbelttrykk skal ikke lukke arket igjen
      g.flick = false;
      x.setValue(0); g.sy = 0; setOn(false); clearTimeout(m.wait); m.wait = null;
      m.from = grow != null ? takeFrom() : null; m.key = grow;
      if (still()) { gr.setValue(1); y.setValue(0); return; }
      if (!m.from) { slideIn(); return; }
      setGeo(null); gr.setValue(0); y.setValue(0);
      m.wait = setTimeout(() => { m.wait = null; m.from = null; slideIn(); }, 260);
    } else if (show) {
      m.open = false; clearTimeout(m.wait); m.wait = null;
      const f = m.from;
      if (still() || !f || !m.box || last.current.grow !== m.key) { gr.setValue(1); slideOut(); return; }
      measureNode(f.node, b => {
        if (m.open) return;
        // Raden er borte eller rullet ut av syne: gli ned som vanlig
        if (!b || b.y < 0 || b.y + 20 > m.box.y + m.box.height) slideOut(); else setGeo(Object.assign(geoOf(b), { to: 0 }));
      });
    }
  }, [visible]);

  // Ny side i samme ark: start øverst
  useEffect(() => { if (scrollKey == null) return; g.sy = 0; scrollTo(0); setOn(false); }, [scrollKey]);

  const settle = () => {
    Animated.spring(y, { toValue: 0, useNativeDriver: true, damping: 22, stiffness: 260 }).start();
    Animated.spring(x, { toValue: 0, useNativeDriver: true, damping: 20, stiffness: 240 }).start();
  };
  const swipeH = gs => {
    if (cb.current.onSwipeH && Math.abs(gs.dx) > 70) {
      const dir = gs.dx < 0 ? 1 : -1;
      Animated.timing(x, { toValue: -dir * 380, duration: 140, useNativeDriver: true }).start(() => {
        cb.current.onSwipeH(dir); x.setValue(dir * 380); g.sy = 0; scrollTo(0); setOn(false);
        Animated.spring(x, { toValue: 0, useNativeDriver: true, damping: 20, stiffness: 220 }).start();
      });
    } else settle();
  };

  const pan = useMemo(() => PanResponder.create({
    // Loddrett: ta over i fangstfasen mens innholdet står på toppen
    onMoveShouldSetPanResponderCapture: (e, gs) => !g.on && Math.abs(gs.dy) > 6 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.25,
    // Vannrett: bare der ingen vannrett liste tar gesten selv (forrige/neste)
    onMoveShouldSetPanResponder: (e, gs) => !!cb.current.onSwipeH && Math.abs(gs.dx) > 14 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.8,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e, gs) => { g.mode = Math.abs(gs.dx) > Math.abs(gs.dy) ? 'h' : 'v'; g.start = g.sy; },
    onPanResponderMove: (e, gs) => {
      if (g.mode === 'h') { x.setValue(gs.dx * 0.6); return; }
      const want = g.start - gs.dy;
      if (want < 0) { y.setValue(-want); if (g.sy !== 0) { g.sy = 0; scrollTo(0); } }
      else {
        y.setValue(0);
        const v = want > g.max ? g.max + (want - g.max) * 0.25 : want;
        g.sy = Math.min(v, g.max); scrollTo(g.sy);
      }
    },
    onPanResponderRelease: (e, gs) => {
      if (g.mode === 'h') { swipeH(gs); return; }
      const want = g.start - gs.dy;
      if (want < 0) {
        if (-want > 110 || (-want > 24 && gs.vy > 0.9)) { g.flick = true; cb.current.onClose(); } else settle();
        return;
      }
      settle();
      const target = Math.max(0, Math.min(g.max, want - gs.vy * 420));
      g.sy = target; scrollTo(target, true);
      if (target > 2) setOn(true);
    },
    onPanResponderTerminate: () => settle()
  }), []);

  // Toppen (håndtak + tittel) kan alltid dras ned, også når innholdet er scrollet
  const headPan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (e, gs) => Math.abs(gs.dy) > 4,
    onPanResponderMove: (e, gs) => { if (Math.abs(gs.dx) > Math.abs(gs.dy) && cb.current.onSwipeH) x.setValue(gs.dx * 0.6); else y.setValue(Math.max(0, gs.dy)); },
    onPanResponderRelease: (e, gs) => {
      if (Math.abs(gs.dx) > Math.abs(gs.dy)) { swipeH(gs); return; }
      if (gs.dy > 110 || (gs.dy > 24 && gs.vy > 0.9)) { g.flick = true; cb.current.onClose(); } else settle();
    },
    onPanResponderTerminate: () => settle()
  }), []);

  const onScroll = e => { g.sy = e.nativeEvent.contentOffset.y; };
  const atRest = e => { const v = e.nativeEvent.contentOffset.y; g.sy = v; if (v <= 1) setOn(false); };
  const [long, setLong] = useState(false); // innholdet er lengre enn arket: ton det ut nederst
  const measure = () => { g.max = Math.max(0, g.contentH - g.viewH); if (g.viewH) setLong(g.max > 8); };

  if (!show) return null;
  const gi = (inputRange, outputRange) => gr.interpolate({ inputRange, outputRange });
  const bg = C.glass ? <Image source={glassBg('default', C.dark)[0]} resizeMode="cover" style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', borderTopLeftRadius: RAD.sheet, borderTopRightRadius: RAD.sheet, opacity: C.dark ? 0.55 : 0.5 }]} /> : null;
  const plate = last.current.grow != null, k = geo || { sx: 1, sy: 1, dx: 0, dy: 0, top: 0 };
  const Body = plate ? Animated.View : React.Fragment;
  return (
    <Overlay onBack={onClose} onH={setBoxH}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.scrim, opacity: Animated.multiply(gr, y.interpolate({ inputRange: [0, 700], outputRange: [1, 0], extrapolate: 'clamp' })) }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => { if (Date.now() - m.at > 350) onClose(); }} accessibilityLabel="Lukk" />
      </Animated.View>
      <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: kb }} pointerEvents="box-none">
        <Animated.View {...pan.panHandlers} pointerEvents={visible ? 'auto' : 'none'} onLayout={onBox} style={[st.sheet, plate && { backgroundColor: 'transparent' }, { paddingBottom: C.glass || kb ? 0 : navBar, maxHeight: kb && boxH ? boxH - kb - insets.top - 6 : '92%', ...(full ? { maxWidth: 1040, height: '92%' } : null), transform: [{ translateY: y }, { translateX: x }] }]}>
          {plate ? (
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: C.sheet, borderTopLeftRadius: C.glass ? RAD.sheet : 30, borderTopRightRadius: C.glass ? RAD.sheet : 30, opacity: gi([0, 0.12, 1], [0, 1, 1]), transform: [{ translateX: gi([0, 1], [k.dx, 0]) }, { translateY: gi([0, 1], [k.dy, 0]) }, { scaleX: gi([0, 1], [k.sx, 1]) }, { scaleY: gi([0, 1], [k.sy, 1]) }] }]}>{bg}</Animated.View>
          ) : bg}
          <Body {...(plate ? { style: { flexShrink: 1, flexGrow: full ? 1 : 0, opacity: gi([0, 0.55, 0.92, 1], [0, 0, 1, 1]), transform: [{ translateX: gi([0, 1], [k.dx, 0]) }, { translateY: gi([0, 1], [k.top, 0]) }, { scale: gi([0, 1], [k.sx, 1]) }] } } : null)}>
          <View {...headPan.panHandlers} style={{ paddingBottom: 4 }}>
            <View style={st.grabber} />
            {header || null}
            {art && !C.glass ? <Image source={art} style={{ width: artSize, height: artSize, alignSelf: 'center' }} resizeMode="contain" /> : null}
            {title ? <Txt w="x" style={{ fontSize: C.glass ? 24 : 22, letterSpacing: C.glass ? -0.7 : -0.4, marginBottom: 4, paddingRight: art && C.glass ? 92 : 0 }}>{title}</Txt> : null}
            {art && C.glass ? <Image source={art} pointerEvents="none" style={{ position: 'absolute', right: 0, top: 0, width: 80, height: 80 }} resizeMode="contain" /> : null}
          </View>
          <ScrollView ref={scrollRef} scrollEnabled={scrollOn} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
            overScrollMode="never" bounces={false} scrollEventThrottle={16} onScroll={onScroll}
            onScrollEndDrag={atRest} onMomentumScrollEnd={atRest}
            onLayout={e => { g.viewH = e.nativeEvent.layout.height; measure(); }}
            onContentSizeChange={(w, h) => { g.contentH = h; measure(); }}
            style={C.glass ? { marginHorizontal: -20 } : null} contentContainerStyle={[{ paddingBottom: 28, paddingTop: 8, gap: 14 }, C.glass && { paddingHorizontal: 20, paddingBottom: 28 + (kb ? 0 : navBar) }]}>
            {children}
          </ScrollView>
          {C.glass && long ? <Image pointerEvents="none" source={IMG.fade} resizeMode="stretch" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: (kb ? 0 : navBar) + 22, tintColor: sheetFoot() }} /> : null}
          </Body>
        </Animated.View>
      </View>
      {visible ? <Toast sheet={navBar} /> : null}
    </Overlay>
  );
}

/**
 * To spalter når skjermen er brettet ut. left = plassene (0, 1, 2 …) til barna som skal til venstre; resten havner til høyre.
 * Smal skjerm: barna tegnes som før, i samme rekkefølge.
 */
export function Columns({ wide, left, gap = 14, ratio = 1, children }) {
  if (!wide) return <>{children}</>;
  // React gir barna nøkler med plassen i base 36 («.3», «.c», «.e:$id»); lister med egne nøkler («.$id») bruker rekkefølgen
  const all = React.Children.toArray(children), isL = (c, i) => { const m = /^\.([0-9a-z]+)(?::|$)/.exec(String(c.key)); return left.indexOf(m ? parseInt(m[1], 36) : i) >= 0; };
  return (
    <View style={{ alignSelf: 'stretch', flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
      <View style={{ flex: ratio, minWidth: 0, gap, alignItems: 'stretch' }}>{all.filter(isL)}</View>
      <View style={{ flex: 1, minWidth: 0, gap, alignItems: 'stretch' }}>{all.filter((c, i) => !isL(c, i))}</View>
    </View>
  );
}

export function Row({ icon, label, hint, onPress, color, last }) {
  return (
    <Press onPress={onPress} scale={0.98} accessibilityRole="button" accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingVertical: 8, paddingHorizontal: 4, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
      {C.glass && GLASS_IC[icon] ? <Tile icon={icon} size={30} color={color || C.accent} /> : <Icon name={icon} size={20} color={color || C.text} />}
      <View style={{ flex: 1 }}>
        <Txt w="s" numberOfLines={1} style={{ color: color || C.text }}>{label}</Txt>
        {hint ? <Txt numberOfLines={2} style={{ fontSize: 12, color: C.muted, marginTop: 1 }}>{hint}</Txt> : null}
      </View>
      <Icon name="chevR" size={15} color={C.muted} />
    </Press>
  );
}

export function FadeIn({ delay = 0, children, style, from = 14 }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (still()) { a.setValue(1); return; } Animated.timing(a, { toValue: 1, duration: T.page, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  return <Animated.View style={[style, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}

/** Felles stiler. Bygges på nytt når tema (lys/mørk) endres – objektet beholdes, så alle importer ser nye verdier. */
export const st = {};
export function syncStyles() { const G = C.glass; Object.assign(st, StyleSheet.create({
  glass: G ? { backgroundColor: C.card, borderColor: C.cardBorder, borderWidth: 1, borderRadius: RAD.card, boxShadow: C.shadow } : { backgroundColor: C.card, borderColor: C.cardBorder, borderWidth: 1, borderRadius: 22 },
  // Perlemor med indigo skrift: den ene, store handlingen på en skjerm
  pearl: G ? { backgroundColor: PEARL[1], borderColor: 'rgba(255,255,255,0.9)', borderWidth: 1.5, boxShadow: C.shadowPearl } : { backgroundColor: C.ink },
  chip: { height: 38, paddingHorizontal: 14, borderRadius: 19, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: C.chip, borderWidth: 1, borderColor: C.cardBorder, ...(G ? { boxShadow: C.shadowRow } : null) },
  chipBg: { backgroundColor: C.chip, borderWidth: 1, borderColor: C.cardBorder, ...(G ? { boxShadow: C.shadowRow } : null) },
  ink: G ? { backgroundColor: C.ink, borderColor: 'rgba(255,255,255,0.45)', borderWidth: 1, boxShadow: C.shadowInk } : { backgroundColor: C.ink, borderColor: C.ink, ...solidShadow },
  btn: { height: 38, paddingHorizontal: G ? 16 : 15, borderRadius: 19, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  field: { backgroundColor: C.field, borderRadius: 18, borderWidth: 1, borderColor: C.ghost },
  stepBtn: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.ghost, alignItems: 'center', justifyContent: 'center' },
  sheet: { backgroundColor: C.sheet, borderTopLeftRadius: G ? RAD.sheet : 30, borderTopRightRadius: G ? RAD.sheet : 30, paddingHorizontal: 20, paddingTop: 10, maxHeight: '92%', width: '100%', maxWidth: 680, alignSelf: 'center' },
  grabber: { alignSelf: 'center', width: G ? 36 : 44, height: G ? 4 : 5, borderRadius: 3, backgroundColor: C.switchOff, marginBottom: 12, marginTop: 2 }
})); }
syncStyles();



// ---------------------------------------------------------------------------------------------
// Tid: dra-linje og en samlet tidsvelger (stort tall du kan skrive i + dra-linje + hurtigvalg)
// ---------------------------------------------------------------------------------------------
const durTxt = m => { m = Math.round(Math.abs(m)); const h = Math.floor(m / 60), r = m % 60; return h ? h + ' t' + (r ? ' ' + r : '') : r + ' m'; };

/** Tolker «45», «1:30», «1t30», «1,5t», «90m» til minutter. */
export function parseMinutes(txt) {
  const s = String(txt || '').trim().toLowerCase().replace(',', '.');
  if (!s) return null;
  let m = s.match(/^(\d+):(\d{1,2})$/); if (m) return +m[1] * 60 + +m[2];
  m = s.match(/^(\d+(?:\.\d+)?)\s*t(?:imer?)?\s*(\d+)?\s*m?$/); if (m) return Math.round(+m[1] * 60 + (m[2] ? +m[2] : 0));
  m = s.match(/^(\d+)\s*m(?:in)?$/); if (m) return +m[1];
  m = s.match(/^\d+(?:\.\d+)?$/); if (m) return Math.round(+s);
  return null;
}

/** Dra-linje for minutter: dra eller trykk hvor som helst på linja. */
export function Scrub({ value, max, onChange, color, step }) {
  const [w, setW] = useState(0);
  const ref = useRef({ w: 0, max, cb: onChange, last: value });
  ref.current.w = w; ref.current.max = max; ref.current.cb = onChange;
  const snapM = m => (step ? Math.round(m / step) * step : m < 20 ? Math.round(m) : Math.round(m / 5) * 5);
  const at = x => snapM(Math.max(0, Math.min(1, x / Math.max(1, ref.current.w))) * ref.current.max);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: e => { const v = at(e.nativeEvent.locationX); ref.current.x0 = e.nativeEvent.pageX - e.nativeEvent.locationX; ref.current.last = v; ref.current.cb(v); haptic('select'); },
    onPanResponderMove: e => { const v = at(e.nativeEvent.pageX - ref.current.x0); if (v !== ref.current.last) { ref.current.last = v; ref.current.cb(v); haptic('select'); } }
  }), []);
  const x = w * Math.min(1, Math.max(0, value) / Math.max(1, max));
  const every = max > 300 ? 60 : max > 150 ? 30 : max > 60 ? 15 : 10;
  const ticks = []; for (let m = 0; m <= max; m += every) ticks.push(m);
  const lbl = m => (m === 0 ? '0' : m % 60 === 0 ? m / 60 + 't' : m > 60 ? Math.floor(m / 60) + 't' + (m % 60) : String(m));
  return (
    <View>
      <View {...pan.panHandlers} onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height: 52, justifyContent: 'center', paddingHorizontal: 0 }} accessibilityRole="adjustable" accessibilityLabel={'Tid ' + durTxt(value)}>
        <View pointerEvents="none" style={{ height: 12, borderRadius: 6, backgroundColor: C.faint, overflow: 'hidden' }}>
          <View style={{ width: x, height: 12, borderRadius: C.glass ? 6 : 0, overflow: 'hidden', backgroundColor: color || C.accent }}>{color ? null : <Sheen r={6} />}</View>
        </View>
        {w ? <View pointerEvents="none" style={{ position: 'absolute', left: Math.max(0, Math.min(w - 32, x - 16)), width: 32, height: 32, borderRadius: 16, backgroundColor: C.solid, borderWidth: 4, borderColor: color || C.accent, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4 }} /> : null}
      </View>
      <View style={{ height: 16 }}>
        {w ? ticks.map(m => <Txt key={m} style={{ position: 'absolute', left: Math.max(0, Math.min(w - 34, (m / max) * w - 17)), width: 34, textAlign: m === 0 ? 'left' : m === max ? 'right' : 'center', fontSize: 10.5, color: C.muted }}>{lbl(m)}</Txt>) : null}
      </View>
    </View>
  );
}

/** Tidsvelger: trykk tallet for å skrive inn (45, 1:30, 1t30), dra på linja, eller trykk et hurtigvalg. */
export function DurationPicker({ value, onChange, max, color, chips, sub, big = 44, bleed = 12 }) {
  const [typing, setTyping] = useState(false);
  const [txt, setTxt] = useState('');
  const mx = Math.max(max || 120, Math.ceil(((value || 0) * 1.25) / 30) * 30);
  const commit = () => { const m = parseMinutes(txt); if (m != null) onChange(Math.max(0, Math.min(1440, m))); setTyping(false); };
  const step = d => onChange(Math.max(0, (value || 0) + d));
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable onPress={() => step(value <= 20 ? -1 : -5)} accessibilityLabel="Mindre" style={[st.chipBg, { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }]}><Txt w="x" style={{ fontSize: 20 }}>−</Txt></Pressable>
        <Pressable onPress={() => { setTxt(''); setTyping(true); }} accessibilityLabel="Skriv inn tid" style={{ flex: 1, alignItems: 'center' }}>
          {typing ? (
            <TextInput autoFocus value={txt} onChangeText={setTxt} onSubmitEditing={commit} onBlur={commit} keyboardType="numbers-and-punctuation" returnKeyType="done"
              placeholder={durTxt(value)} placeholderTextColor={C.placeholder}
              style={{ fontFamily: F.x, fontSize: big * 0.8, color: C.text, textAlign: 'center', minWidth: 150, paddingVertical: 0, borderBottomWidth: 2, borderBottomColor: color || C.accent }} />
          ) : <Txt w="x" style={{ fontSize: big, letterSpacing: -1.4, fontVariant: ['tabular-nums'] }}>{durTxt(value)}</Txt>}
          <Txt style={{ fontSize: 11.5, color: sub ? (sub.color || C.muted) : C.muted, marginTop: 2 }}>{typing ? '45 · 1:30 · 1t30 · 90m' : sub ? sub.text : 'trykk for å skrive inn'}</Txt>
        </Pressable>
        <Pressable onPress={() => step(value < 20 ? 1 : 5)} accessibilityLabel="Mer" style={[st.chipBg, { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }]}><Txt w="x" style={{ fontSize: 20 }}>+</Txt></Pressable>
      </View>
      <Scrub value={value} max={mx} onChange={onChange} color={color} />
      {chips && chips.length ? (
        <Strip bleed={bleed}>
          {chips.map(c => <Chip key={c.label} small label={c.label} active={c.value === value} onPress={() => { haptic('select'); onChange(c.value); }} />)}
        </Strip>
      ) : null}
    </View>
  );
}
