import React from 'react';
import { Animated as A2, Easing as E2, View } from 'react-native';
import Svg, { Circle as SvgCircle, Defs, LinearGradient as SvgLG, Path as SvgPath, Rect as SvgRect, Stop } from 'react-native-svg';
import { C } from '../theme';
import { still } from '../native/motion';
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
            <Txt w="b" style={{ fontSize: C.glass ? 11 : 9.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{w.min > 0 && (w.cur || w === peak) ? hrs(w.min) : ''}</Txt>
            <View style={{ width: '100%', height: Math.max(4, (w.min / max) * height), alignItems: 'center', opacity: w.cur || !w.min ? 1 : 0.7 }}>
              {w.min > 0 ? <GlassBar h={(w.min / max) * height} width={18} color={color} sel={w.cur} /> : <View style={{ position: 'absolute', bottom: 0, width: 18, height: 4, borderRadius: 2, backgroundColor: C.faint }} />}
            </View>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
        {weeks.map(w => <Txt key={w.ws} w={w.cur ? 'x' : 's'} style={{ flex: 1, textAlign: 'center', fontSize: C.glass ? 11 : 10, color: w.cur ? C.text : C.muted }}>{w.cur ? 'nå' : 'u' + isoWeek(fromKey(w.ws))}</Txt>)}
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
            <Txt w="b" style={{ fontSize: C.glass ? 11 : 9.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{tot > 0 ? hrs(tot) : ''}</Txt>
            {C.glass ? <GlassStack parts={rows.map(r => ({ k: r.name, min: r.weeks[i].min, c: r.color })).filter(p => p.min > 0)} max={max} height={height} width={34} delay={i * 60} /> : <View style={{ width: '82%', height: Math.max(4, (tot / max) * height), borderRadius: 9, overflow: 'hidden', backgroundColor: C.faint, justifyContent: 'flex-end', borderWidth: 1, borderColor: C.dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.8)' }}>
              {rows.map(r => (r.weeks[i].min > 0 ? <View key={r.name} style={{ height: (r.weeks[i].min / max) * height, backgroundColor: r.color, opacity: 0.88, marginTop: 2, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} /> : null))}
              <View pointerEvents="none" style={{ position: 'absolute', left: 3, top: 3, bottom: 3, width: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.45)' }} />
            </View>}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        {rows[0].weeks.map(w => <Txt key={w.ws} w={w.cur ? 'x' : 's'} style={{ flex: 1, textAlign: 'center', fontSize: C.glass ? 11 : 10, color: w.cur ? C.text : C.muted }}>{w.cur ? 'nå' : 'u' + isoWeek(fromKey(w.ws))}</Txt>)}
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
export function GlassBar(p) { return C.glass ? <TempBar {...p} /> : <OldBar {...p} />; }

/**
 * Glass-søyle der fargen følger høyden: blå nederst, lilla i midten, fersken på topp. Gradienten er låst til
 * hele grafhøyden (full), så lave søyler er blå og bare de høyeste når fersken – fargen betyr altså «mye».
 */
function TempBar({ h, width = 22, ghost, sel, delay = 0, color, full = 120, dim }) {
  const a = React.useRef(new A2.Value(0)).current;
  React.useEffect(() => { if (still()) { a.setValue(1); return; } a.setValue(0); A2.spring(a, { toValue: 1, delay, damping: 15, stiffness: 120, mass: 0.9, useNativeDriver: false }).start(); }, [h]);
  const target = h > 0 ? Math.max(ghost ? 0 : 6, h) : 0, r = Math.min(width / 2, 12);
  const height = a.interpolate({ inputRange: [0, 1], outputRange: [0, target] });
  if (ghost) return <A2.View style={{ position: 'absolute', bottom: 0, width, height, borderRadius: r, backgroundColor: C.groove, borderWidth: 1, borderColor: C.dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)' }} />;
  const H = Math.max(full, h);
  return (
    <A2.View style={{ position: 'absolute', bottom: 0, width, height, borderRadius: r, overflow: 'hidden', opacity: dim ? 0.55 : 1, boxShadow: sel ? '0px 6px 16px rgba(120,104,220,0.45)' : '0px 3px 8px rgba(96,84,180,0.16)' }}>
      <Svg width={width} height={H} style={{ position: 'absolute', bottom: 0 }}>
        <Defs>
          <SvgLG id="tb" x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={color ? deeper(color, 0.86) : '#7F9FF0'} /><Stop offset="0.5" stopColor={color || '#B49BEA'} /><Stop offset="1" stopColor={color || '#F4B496'} />
          </SvgLG>
          <SvgLG id="tbs" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.5} /><Stop offset="0.38" stopColor="#FFFFFF" stopOpacity={0.08} /><Stop offset="0.8" stopColor="#FFFFFF" stopOpacity={0} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.28} />
          </SvgLG>
        </Defs>
        <SvgRect x="0" y="0" width={width} height={H} fill="url(#tb)" />
        <SvgRect x="0" y="0" width={width} height={H} fill="url(#tbs)" />
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: r, borderWidth: 1, borderColor: 'rgba(255,255,255,0.55)' }} />
    </A2.View>
  );
}

/** Stablet glass-søyle: runde glassbiter med luft mellom, én per prosjekt. */
export function GlassStack({ parts, max, height, width = 30, delay = 0, track }) {
  const a = React.useRef(new A2.Value(0)).current;
  const sum = parts.reduce((x, p) => x + p.min, 0);
  React.useEffect(() => { if (still()) { a.setValue(1); return; } a.setValue(0); A2.spring(a, { toValue: 1, delay, damping: 15, stiffness: 120, useNativeDriver: false }).start(); }, [sum]);
  return (
    <View style={{ width, height: track ? height : Math.max(4, (sum / max) * height), justifyContent: 'flex-end' }}>
      {track ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: width / 2, backgroundColor: C.groove }} /> : null}
      <A2.View style={{ gap: (sum / max) * height > 22 ? 2 : 0, overflow: 'hidden', borderRadius: Math.min(width / 3, ((sum / max) * height) / 2), height: a.interpolate({ inputRange: [0, 1], outputRange: [0, (sum / max) * height] }) }}>
        {parts.map((p, i) => (
          <View key={p.k || '_'} style={{ flexGrow: p.min, flexBasis: 0, minHeight: 1, overflow: 'hidden', borderRadius: (sum / max) * height > 22 ? 5 : 0 }}>
            <GlassFill c={p.c} />
          </View>
        ))}
      </A2.View>
    </View>
  );
}

/** Fyller en flate med én farge som glass: lys øverst til venstre, dypere nederst. */
export function GlassFill({ c, vertical }) {
  return (
    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 10 10" style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <SvgLG id="gf" x1="0" y1="0" x2={vertical ? '0' : '1'} y2="1"><Stop offset="0" stopColor={mixW(c, 0.42)} /><Stop offset="0.45" stopColor={c} /><Stop offset="1" stopColor={deeper(c, 0.9)} /></SvgLG>
      </Defs>
      <SvgRect x="0" y="0" width="10" height="10" fill="url(#gf)" />
    </Svg>
  );
}
function mixW(h, k) { return '#' + hx(h).map(v => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0')).join(''); }

/** Myk kurve med lys under – til døgnrytmen. values = tall, peak = indeks som løftes fram. */
export function GlassArea({ values, height = 110, peak, peakLabel }) {
  const [w, setW] = React.useState(0);
  const a = React.useRef(new A2.Value(0)).current;
  React.useEffect(() => { if (w) { if (still()) { a.setValue(1); return; } a.setValue(0); A2.timing(a, { toValue: 1, duration: 900, easing: E2.out(E2.cubic), useNativeDriver: false }).start(); } }, [w, values.join()]);
  const max = Math.max(1, ...values), pad = 26, base = height - 2;
  const pts = values.map((v, i) => [8 + (i / Math.max(1, values.length - 1)) * (w - 16), base - 4 - (v / max) * (height - pad - 8)]);
  // Monoton kurve: kontrollpunktene ligger vannrett ut fra hvert punkt, så den aldri bikker under null
  let d = ''; pts.forEach((p, i) => { if (!i) { d = 'M' + p[0] + ' ' + p[1]; return; } const q = pts[i - 1], m = (q[0] + p[0]) / 2; d += ' C' + m + ' ' + q[1] + ' ' + m + ' ' + p[1] + ' ' + p[0] + ' ' + p[1]; });
  const pk = peak != null && pts[peak];
  return (
    <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height }}>
      {w ? (
        <A2.View style={{ height, overflow: 'hidden', width: a.interpolate({ inputRange: [0, 1], outputRange: [0, w] }) }}>
          <Svg width={w} height={height}>
            <Defs>
              <SvgLG id="ln" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#F0A184" /><Stop offset="0.5" stopColor="#A98BE6" /><Stop offset="1" stopColor="#6F86EC" /></SvgLG>
              <SvgLG id="fl" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#B49BEA" stopOpacity={C.dark ? 0.5 : 0.55} /><Stop offset="1" stopColor="#8DB2EE" stopOpacity={0.04} /></SvgLG>
            </Defs>
            <SvgPath d={d + ' L' + (w - 8) + ' ' + base + ' L8 ' + base + ' Z'} fill="url(#fl)" />
            <SvgPath d={d} stroke="url(#ln)" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            {pk ? <SvgRect x={pk[0] - 0.75} y={pk[1]} width={1.5} height={base - pk[1]} fill="#A98BE6" opacity={0.45} /> : null}
            {pk ? <SvgCircle cx={pk[0]} cy={pk[1]} r={11} fill="#A98BE6" opacity={0.25} /> : null}
            {pk ? <SvgCircle cx={pk[0]} cy={pk[1]} r={6} fill="#FFFFFF" stroke="#A98BE6" strokeWidth={3} /> : null}
          </Svg>
        </A2.View>
      ) : null}
      {pk && peakLabel ? <View pointerEvents="none" style={{ position: 'absolute', left: Math.max(0, Math.min(w - 60, pk[0] - 30)), top: Math.max(0, pk[1] - 34), width: 60, alignItems: 'center' }}><Txt w="x" style={{ fontSize: 12.5, color: C.accentText, fontVariant: ['tabular-nums'] }}>{peakLabel}</Txt></View> : null}
    </View>
  );
}

function OldBar({ h, width = 22, t = 0.5, ghost, sel, delay = 0, color }) {
  const a = React.useRef(new A2.Value(0)).current;
  React.useEffect(() => { if (still()) { a.setValue(1); return; } a.setValue(0); A2.timing(a, { toValue: 1, duration: 750, delay, easing: E2.out(E2.cubic), useNativeDriver: false }).start(); }, [h]);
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
  React.useEffect(() => { if (still()) { a.setValue(Math.max(0, Math.min(100, pct || 0))); return; } a.setValue(0); A2.timing(a, { toValue: Math.max(0, Math.min(100, pct || 0)), duration: 800, delay, easing: E2.out(E2.cubic), useNativeDriver: false }).start(); }, [pct]);
  const w = a.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });
  const c1 = color ? (C.glass ? mixW(color, 0.35) : color) : glassAt(t), c2 = color ? deeper(color, C.glass ? 0.94 : 0.85) : glassAt(Math.min(1, t + 0.45));
  const id = 'gm' + c1.slice(1) + c2.slice(1);
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track ? C.groove || 'rgba(255,255,255,0.6)' : 'transparent', borderWidth: track && !C.glass ? 1 : 0, borderColor: C.dark ? 'rgba(255,255,255,0.1)' : 'rgba(150,140,200,0.18)', overflow: 'hidden' }}>
      <A2.View style={{ width: w, height: '100%', borderRadius: height / 2, overflow: 'hidden' }}>
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 10" style={{ position: 'absolute' }}>
          <Defs>
            <SvgLG id={id} x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={c1} /><Stop offset="1" stopColor={c2} /></SvgLG>
          </Defs>
          <SvgRect x="0" y="0" width="100" height="10" fill={'url(#' + id + ')'} />
          <SvgRect x="0" y={C.glass ? 0 : 0.8} width="100" height={C.glass ? 4.5 : 3} fill="#FFFFFF" opacity={C.glass ? 0.28 : 0.35} />
        </Svg>
      </A2.View>
    </View>
  );
}

const ACircle = A2.createAnimatedComponent(SvgCircle);
/** Stor glass-ring med gradient (andel 0–1) og innhold i midten. */
export function GlassRing({ value = 0, size = 132, stroke = 14, ms = 1000, children }) {
  const a = React.useRef(new A2.Value(0)).current;
  React.useEffect(() => { A2.timing(a, { toValue: Math.max(0, Math.min(1, value)), duration: still() ? 0 : ms, easing: E2.out(E2.cubic), useNativeDriver: false }).start(); }, [value]);
  const r = (size - stroke) / 2, cf = 2 * Math.PI * r;
  const off = a.interpolate({ inputRange: [0, 1], outputRange: [cf, 0] });
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <SvgLG id="gring" x1={C.glass ? 1 : 0} y1={C.glass ? 0.5 : 0} x2={C.glass ? 0 : 1} y2={C.glass ? 0.5 : 1}>
            <Stop offset="0" stopColor={GLASS_STOPS[0]} /><Stop offset="0.5" stopColor={GLASS_STOPS[2]} /><Stop offset="1" stopColor={GLASS_STOPS[3]} />
          </SvgLG>
        </Defs>
        <SvgCircle cx={size / 2} cy={size / 2} r={r} stroke={C.groove || 'rgba(255,255,255,0.7)'} strokeWidth={stroke} fill="none" />
        <SvgCircle cx={size / 2} cy={size / 2} r={r + stroke / 2 - 0.5} stroke={C.dark ? 'rgba(255,255,255,0.12)' : 'rgba(150,140,200,0.2)'} strokeWidth={1} fill="none" />
        <ACircle cx={size / 2} cy={size / 2} r={r} stroke="url(#gring)" strokeWidth={stroke} strokeLinecap={value > 0 ? 'round' : 'butt'} fill="none" strokeDasharray={cf + ' ' + cf} strokeDashoffset={off} />
        {stroke >= 8 ? <ACircle cx={size / 2} cy={size / 2} r={r - stroke * 0.22} stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={stroke * 0.18} strokeLinecap="round" fill="none" strokeDasharray={cf + ' ' + cf} strokeDashoffset={off} /> : null}
      </Svg>
      {children}
    </View>
  );
}
