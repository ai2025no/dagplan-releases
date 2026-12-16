import React from 'react';
import { Animated as A2, Easing as E2, View } from 'react-native';
import Svg, { Circle as SvgCircle, Defs, LinearGradient as SvgLG, Rect as SvgRect, Stop } from 'react-native-svg';
import { C } from '../theme';
import { Txt } from './ui';
import { fmtDur, fromKey, isoWeek } from '../logic/dates';

const hrs = m => (m >= 60 ? (Math.round(m / 6) / 10).toString().replace('.', ',') + ' t' : Math.round(m) + ' m');

/** Søyler per uke (minutter). Verdi over søyla for høyeste og nåværende uke, ukenummer under. */
export function WeekBars({ weeks, color, height = 72, target }) {
  const max = Math.max(30, target || 0, ...weeks.map(w => w.min));
  const peak = weeks.reduce((a, w) => (w.min > a.min ? w : a), weeks[0] || { min: 0 });
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: height + 14 }}>
        {target ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: (target / max) * height, height: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: C.gap }} /> : null}
        {weeks.map(w => (
          <View key={w.ws} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
            <Txt w="b" style={{ fontSize: 9.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{w.min > 0 && (w.cur || w === peak) ? hrs(w.min) : ''}</Txt>
            <View style={{ width: '100%', height: Math.max(4, (w.min / max) * height), alignItems: 'center', opacity: w.cur || !w.min ? 1 : 0.7 }}>
              {w.min > 0 ? <GlassBar h={(w.min / max) * height} width={18} color={color} sel={w.cur} /> : <View style={{ position: 'absolute', bottom: 0, width: 18, height: 4, borderRadius: 2, backgroundColor: C.faint }} />}
            </View>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
        {weeks.map(w => <Txt key={w.ws} w={w.cur ? 'x' : 's'} style={{ flex: 1, textAlign: 'center', fontSize: 10, color: w.cur ? C.text : C.muted }}>{w.cur ? 'nå' : 'u' + isoWeek(fromKey(w.ws))}</Txt>)}
      </View>
    </View>
  );
}

/** Stablede søyler per uke – én farge per prosjekt. rows = [{ name, color, weeks:[{ws,min,cur}] }] */
export function StackedWeeks({ rows, height = 96 }) {
  if (!rows.length) return null;
  const n = rows[0].weeks.length;
  const totals = []; for (let i = 0; i < n; i++) totals.push(rows.reduce((a, r) => a + r.weeks[i].min, 0));
  const max = Math.max(60, ...totals);
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: height + 14 }}>
        {totals.map((tot, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
            <Txt w="b" style={{ fontSize: 9.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{tot > 0 ? hrs(tot) : ''}</Txt>
            <View style={{ width: '82%', height: Math.max(4, (tot / max) * height), borderRadius: 9, overflow: 'hidden', backgroundColor: C.faint, justifyContent: 'flex-end', borderWidth: 1, borderColor: C.dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.8)' }}>
              {rows.map(r => (r.weeks[i].min > 0 ? <View key={r.name} style={{ height: (r.weeks[i].min / max) * height, backgroundColor: r.color, opacity: 0.88, marginTop: 2, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} /> : null))}
              <View pointerEvents="none" style={{ position: 'absolute', left: 3, top: 3, bottom: 3, width: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.45)' }} />
            </View>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        {rows[0].weeks.map(w => <Txt key={w.ws} w={w.cur ? 'x' : 's'} style={{ flex: 1, textAlign: 'center', fontSize: 10, color: w.cur ? C.text : C.muted }}>{w.cur ? 'nå' : 'u' + isoWeek(fromKey(w.ws))}</Txt>)}
      </View>
    </View>
  );
}

export { hrs, fmtDur };

/* ───────────── Glass-grafer (samme palett som 3D-bildene: fersken → lilla → blå) ───────────── */

export const GLASS_STOPS = ['#F4B496', '#E3A6C8', '#B49BEA', '#8DB2EE'];
function hx(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
export function glassAt(t) {
  const s = GLASS_STOPS, x = Math.max(0, Math.min(1, t)) * (s.length - 1), i = Math.min(s.length - 2, Math.floor(x)), f = x - i;
  const a = hx(s[i]), b = hx(s[i + 1]);
  return '#' + a.map((v, k) => Math.round(v + (b[k] - v) * f).toString(16).padStart(2, '0')).join('');
}
function deeper(h, k = 0.78) { return '#' + hx(h).map(v => Math.round(v * k).toString(16).padStart(2, '0')).join(''); }

/** Én vertikal glass-søyle som vokser fram. t (0–1) bestemmer farge langs paletten. */
export function GlassBar({ h, width = 22, t = 0.5, ghost, sel, delay = 0, color }) {
  const a = React.useRef(new A2.Value(0)).current;
  React.useEffect(() => { a.setValue(0); A2.timing(a, { toValue: 1, duration: 750, delay, easing: E2.out(E2.cubic), useNativeDriver: false }).start(); }, [h]);
  const height = a.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(ghost ? 0 : 4, h)] });
  const top = color || glassAt(t), bot = deeper(color || glassAt(Math.min(1, t + 0.25)), C.dark ? 0.9 : 0.82);
  const id = 'gb' + top.slice(1) + (ghost ? 'g' : '') + (C.dark ? 'd' : '');
  const r = Math.min(width / 2, 11);
  if (ghost) return <A2.View style={{ position: 'absolute', bottom: 0, width, height, borderRadius: r, backgroundColor: C.dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.55)', borderWidth: 1, borderColor: C.dark ? 'rgba(255,255,255,0.14)' : 'rgba(150,140,200,0.22)' }} />;
  return (
    <A2.View style={{ position: 'absolute', bottom: 0, width, height, borderRadius: r, overflow: 'hidden', shadowColor: bot, shadowOpacity: sel ? 0.55 : 0.25, shadowRadius: sel ? 12 : 6, shadowOffset: { width: 0, height: 4 }, elevation: sel ? 5 : 2 }}>
      <Svg width={width} height={200} style={{ position: 'absolute', bottom: 0 }}>
        <Defs>
          <SvgLG id={id} x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={bot} stopOpacity={0.95} />
            <Stop offset="1" stopColor={top} stopOpacity={0.9} />
          </SvgLG>
          <SvgLG id={id + 's'} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.55} />
            <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0.05} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.18} />
          </SvgLG>
        </Defs>
        <SvgRect x="0" y="0" width={width} height={200} fill={'url(#' + id + ')'} />
        <SvgRect x="0" y="0" width={width} height={200} fill={'url(#' + id + 's)'} />
      </Svg>
      <A2.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: r, borderWidth: 1, borderColor: 'rgba(255,255,255,0.65)' }} />
      <A2.View style={{ position: 'absolute', left: width * 0.22, top: 3, width: 2.5, height: 14, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.75)' }} />
    </A2.View>
  );
}

/** Horisontal glass-måler (0–100 %). */
export function GlassMeter({ pct, height = 10, t = 0.3, color, delay = 0, track = true }) {
  const a = React.useRef(new A2.Value(0)).current;
  React.useEffect(() => { a.setValue(0); A2.timing(a, { toValue: Math.max(0, Math.min(100, pct || 0)), duration: 800, delay, easing: E2.out(E2.cubic), useNativeDriver: false }).start(); }, [pct]);
  const w = a.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });
  const c1 = color || glassAt(t), c2 = color ? deeper(color, 0.85) : glassAt(Math.min(1, t + 0.45));
  const id = 'gm' + c1.slice(1) + c2.slice(1);
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track ? (C.dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.6)') : 'transparent', borderWidth: track ? 1 : 0, borderColor: C.dark ? 'rgba(255,255,255,0.1)' : 'rgba(150,140,200,0.18)', overflow: 'hidden' }}>
      <A2.View style={{ width: w, height: '100%', borderRadius: height / 2, overflow: 'hidden' }}>
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 10" style={{ position: 'absolute' }}>
          <Defs>
            <SvgLG id={id} x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={c1} /><Stop offset="1" stopColor={c2} /></SvgLG>
          </Defs>
          <SvgRect x="0" y="0" width="100" height="10" fill={'url(#' + id + ')'} />
          <SvgRect x="0" y="0.8" width="100" height="3" fill="#FFFFFF" opacity={0.35} />
        </Svg>
      </A2.View>
    </View>
  );
}

const ACircle = A2.createAnimatedComponent(SvgCircle);
/** Stor glass-ring med gradient (andel 0–1) og innhold i midten. */
export function GlassRing({ value = 0, size = 132, stroke = 14, children }) {
  const a = React.useRef(new A2.Value(0)).current;
  React.useEffect(() => { A2.timing(a, { toValue: Math.max(0, Math.min(1, value)), duration: 1000, easing: E2.out(E2.cubic), useNativeDriver: false }).start(); }, [value]);
  const r = (size - stroke) / 2, cf = 2 * Math.PI * r;
  const off = a.interpolate({ inputRange: [0, 1], outputRange: [cf, 0] });
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <SvgLG id="gring" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={GLASS_STOPS[0]} /><Stop offset="0.5" stopColor={GLASS_STOPS[2]} /><Stop offset="1" stopColor={GLASS_STOPS[3]} />
          </SvgLG>
        </Defs>
        <SvgCircle cx={size / 2} cy={size / 2} r={r} stroke={C.dark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.7)'} strokeWidth={stroke} fill="none" />
        <SvgCircle cx={size / 2} cy={size / 2} r={r + stroke / 2 - 0.5} stroke={C.dark ? 'rgba(255,255,255,0.12)' : 'rgba(150,140,200,0.2)'} strokeWidth={1} fill="none" />
        <ACircle cx={size / 2} cy={size / 2} r={r} stroke="url(#gring)" strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={cf + ' ' + cf} strokeDashoffset={off} />
        <ACircle cx={size / 2} cy={size / 2} r={r - stroke * 0.22} stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={stroke * 0.18} strokeLinecap="round" fill="none" strokeDasharray={cf + ' ' + cf} strokeDashoffset={off} />
      </Svg>
      {children}
    </View>
  );
}
