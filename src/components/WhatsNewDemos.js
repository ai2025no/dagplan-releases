import { GlassBar, GlassRing } from './Charts';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { C } from '../theme';
import Icon from './Icon';
import { Txt } from './ui';
import { GLASS_IC, IMG, actImage as actImageFor } from '../assets';

// Små animasjoner som viser hva som er nytt. Hver tekst i «Hva er nytt» får den som passer best.

const ACircle = Animated.createAnimatedComponent(Circle);
const loop = (v, steps) => Animated.loop(Animated.sequence(steps.map(([to, ms, delay]) => Animated.timing(v, { toValue: to, duration: ms, delay: delay || 0, easing: Easing.inOut(Easing.cubic), useNativeDriver: false })))).start();
function useLoop(steps, deps) {
  const v = useRef(new Animated.Value(steps[0] ? 0 : 0)).current;
  useEffect(() => { v.setValue(0); loop(v, steps); return () => v.stopAnimation(); }, deps || []);
  return v;
}

function Phone({ children, dark, w = 118, h = 176 }) {
  return (
    <View style={{ width: w, height: h, borderRadius: 24, borderWidth: 3, borderColor: dark ? '#2A2E3E' : C.text, backgroundColor: dark ? '#141722' : C.bg, overflow: 'hidden', padding: 9, gap: 5 }}>
      {children}
    </View>
  );
}
const Bar = ({ w = '70%', c, h = 6, o = 1 }) => <View style={{ height: h, width: w, borderRadius: h / 2, backgroundColor: c || C.faint, opacity: o }} />;
const Row = ({ c, done }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, padding: 5, borderRadius: 8, backgroundColor: C.card }}>
    <View style={{ width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: done ? C.accent : C.checkOff, backgroundColor: done ? C.accent : 'transparent' }} />
    <Bar w="60%" h={5} c={c || C.faint} />
  </View>
);
function Finger({ x, y, s }) {
  return <Animated.View style={{ position: 'absolute', left: x, top: y, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(28,32,51,0.28)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)', transform: [{ scale: s || 1 }] }} />;
}

/** Dra i fokus-ringen */
function RingDemo() {
  const v = useLoop([[0.62, 1300, 400], [0.62, 1, 700], [0.25, 1100], [0.25, 1, 600]]);
  const S = 150, R = 58, CIRC = 2 * Math.PI * R;
  const off = v.interpolate({ inputRange: [0, 1], outputRange: [CIRC, 0] });
  const pts = Array.from({ length: 21 }, (_, i) => i / 20);
  const kx = v.interpolate({ inputRange: pts, outputRange: pts.map(p => S / 2 + R * Math.sin(p * 2 * Math.PI) - 15) });
  const ky = v.interpolate({ inputRange: pts, outputRange: pts.map(p => S / 2 - R * Math.cos(p * 2 * Math.PI) - 15) });
  const mins = useNum(v, x => Math.round(x * 60));
  return (
    <View style={{ width: S, height: S, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={S} height={S} style={{ position: 'absolute' }}>
        <Defs><LinearGradient id="rdG" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#F4B496" /><Stop offset="0.5" stopColor="#B49BEA" /><Stop offset="1" stopColor="#6F86EC" /></LinearGradient></Defs>
        <Circle cx={S / 2} cy={S / 2} r={R} stroke={C.glass ? 'rgba(255,255,255,0.8)' : C.faint} strokeWidth={10} fill={C.glass ? 'rgba(255,255,255,0.35)' : 'none'} />
        <ACircle cx={S / 2} cy={S / 2} r={R} stroke={C.glass ? 'url(#rdG)' : C.accent} strokeWidth={10} fill="none" strokeLinecap="round" strokeDasharray={CIRC + ' ' + CIRC} strokeDashoffset={off} transform={'rotate(-90 ' + S / 2 + ' ' + S / 2 + ')'} />
      </Svg>
      <Txt w="x" style={{ fontSize: 24 }}>{mins} m</Txt>
      <Txt style={{ fontSize: 10, color: C.muted }}>brukt</Txt>
      <Animated.View style={{ position: 'absolute', left: kx, top: ky, width: 30, height: 30, borderRadius: 15, backgroundColor: '#FFFFFF', borderWidth: 4, borderColor: C.glass ? '#B49BEA' : C.accent }} />
      <Animated.View style={{ position: 'absolute', left: Animated.add(kx, 6), top: Animated.add(ky, 10) }}><Finger x={0} y={0} /></Animated.View>
    </View>
  );
}
function useNum(v, f) {
  const [n, setN] = useState(f(0));
  useEffect(() => { const id = v.addListener(({ value }) => setN(f(value))); return () => v.removeListener(id); }, []);
  return n;
}

/** Trykk midt i ringen: pause / start */
function TapDemo() {
  const v = useLoop([[1, 160, 700], [0, 200], [0, 1, 900]]);
  const [on, setOn] = useState(true);
  useEffect(() => { const iv = setInterval(() => setOn(x => !x), 2060); return () => clearInterval(iv); }, []);
  return (
    <View style={{ width: 150, height: 150, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: 130, height: 130, borderRadius: 65, borderWidth: 10, borderColor: C.faint }} />
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: on ? C.accent : C.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={on ? 'pause' : 'play'} size={26} color="#FFFFFF" fill />
      </View>
      <Finger x={70} y={74} s={v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.75] })} />
    </View>
  );
}

/** Dobbelttrykk for fullskjerm */
function FullDemo() {
  const v = useLoop([[1, 700, 900], [1, 1, 1400], [0, 600]]);
  const fade = v.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const grow = v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.15] });
  return (
    <Phone>
      <Animated.View style={{ opacity: fade, gap: 4 }}><Bar w="45%" /><Bar w="80%" h={14} /></Animated.View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ width: 62, height: 62, borderRadius: 31, borderWidth: 7, borderColor: C.accent, alignItems: 'center', justifyContent: 'center', transform: [{ scale: grow }] }}>
          <Txt w="x" style={{ fontSize: 11 }}>24:10</Txt>
        </Animated.View>
      </View>
      <Animated.View style={{ opacity: fade, flexDirection: 'row', gap: 4, justifyContent: 'center' }}>
        {[0, 1, 2].map(i => <View key={i} style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: i === 1 ? C.ink : C.faint }} />)}
      </Animated.View>
      <Animated.View style={{ opacity: fade }}><Bar w="100%" h={12} /></Animated.View>
    </Phone>
  );
}

/** Låseskjerm med nedtelling */
function LockDemo() {
  const [sec, setSec] = useState(24 * 60 + 10);
  useEffect(() => { const iv = setInterval(() => setSec(s => (s <= 23 * 60 ? 24 * 60 + 10 : s - 1)), 1000); return () => clearInterval(iv); }, []);
  return (
    <Phone dark>
      <Txt w="x" style={{ fontSize: 26, color: '#FFFFFF', textAlign: 'center', marginTop: 10 }}>09:41</Txt>
      <Txt style={{ fontSize: 8, color: 'rgba(255,255,255,0.6)', textAlign: 'center' }}>onsdag 16. desember</Txt>
      <View style={{ flex: 1 }} />
      <View style={{ backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 12, padding: 7, gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent }} />
          <Txt w="b" style={{ fontSize: 8.5, color: '#FFFFFF', flex: 1 }} numberOfLines={1}>Skrive tilbud</Txt>
          <Txt w="x" style={{ fontSize: 9, color: '#FFFFFF', fontVariant: ['tabular-nums'] }}>{Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}</Txt>
        </View>
        <View style={{ height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)' }}><View style={{ height: 3, width: '42%', borderRadius: 2, backgroundColor: C.accent }} /></View>
        <View style={{ flexDirection: 'row', gap: 8 }}><Txt w="b" style={{ fontSize: 7.5, color: '#9DA6FF' }}>PAUSE</Txt><Txt w="b" style={{ fontSize: 7.5, color: '#9DA6FF' }}>FERDIG</Txt></View>
      </View>
    </Phone>
  );
}

/** Ren visning med dobbelttrykk */
function CleanDemo() {
  const v = useLoop([[1, 600, 1000], [1, 1, 1500], [0, 600]]);
  const h = v.interpolate({ inputRange: [0, 1], outputRange: [34, 0] });
  const o = v.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  return (
    <Phone>
      <Txt w="x" style={{ fontSize: 15 }}>I dag</Txt>
      <Animated.View style={{ height: h, opacity: o, overflow: 'hidden', gap: 4 }}>
        <View style={{ flexDirection: 'row', gap: 3 }}>{[0, 1, 2, 3, 4].map(i => <View key={i} style={{ flex: 1, height: 16, borderRadius: 5, backgroundColor: i === 0 ? C.ink : C.faint }} />)}</View>
        <Bar w="85%" h={7} />
      </Animated.View>
      <Row done /><Row c={C.accent} /><Row /><Row />
      <Finger x={12} y={6} s={v.interpolate({ inputRange: [0, 0.1, 1], outputRange: [1, 0.8, 1] })} />
    </Phone>
  );
}

/** Innboks med tall */
function InboxDemo() {
  const v = useLoop([[1, 900, 300], [1, 1, 900], [0, 1]]);
  const y = v.interpolate({ inputRange: [0, 1], outputRange: [-46, 0] });
  const n = useNum(v, x => (x > 0.95 ? 3 : 2));
  return (
    <View style={{ width: 150, height: 150, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', top: 30, transform: [{ translateY: y }], opacity: v }}>
        <View style={{ paddingHorizontal: 10, height: 22, borderRadius: 8, backgroundColor: C.card, justifyContent: 'center' }}><Bar w={50} h={5} c={C.accent} /></View>
      </Animated.View>
      <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: C.faint, alignItems: 'center', justifyContent: 'center', marginTop: 30 }}>
        <Icon name="inbox" size={36} color={C.text} />
        <View style={{ position: 'absolute', top: 2, right: 2, minWidth: 26, height: 26, borderRadius: 13, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}><Txt w="x" style={{ color: '#FFFFFF', fontSize: 13 }}>{n}</Txt></View>
      </View>
    </View>
  );
}

/** Dra-linje for tid */
function ScrubDemo() {
  const v = useLoop([[0.7, 1100, 400], [0.7, 1, 600], [0.3, 900], [0.3, 1, 500]]);
  const W = 170;
  const x = v.interpolate({ inputRange: [0, 1], outputRange: [0, W] });
  const m = useNum(v, p => Math.round((p * 90) / 5) * 5);
  return (
    <View style={{ width: W + 20, alignItems: 'center', gap: 14 }}>
      <Txt w="x" style={{ fontSize: 34, letterSpacing: -1 }}>{m >= 60 ? '1 t ' + (m - 60) : m + ' m'}</Txt>
      <View style={{ width: W, height: 12, borderRadius: 6, backgroundColor: C.faint }}>
        <Animated.View style={{ width: x, height: 12, borderRadius: 6, backgroundColor: C.accent }} />
        <Animated.View style={{ position: 'absolute', top: -10, left: Animated.add(x, -16), width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 4, borderColor: C.accent }} />
      </View>
      <Txt style={{ fontSize: 11, color: C.muted }}>eller trykk på tallet og skriv 1:30</Txt>
    </View>
  );
}

/** Ugjort flyttes øverst til i dag */
function CarryDemo() {
  const v = useLoop([[1, 900, 600], [1, 1, 1300], [0, 1]]);
  const x = v.interpolate({ inputRange: [0, 1], outputRange: [0, 96] });
  const y = v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [40, 0, 18] });
  return (
    <View style={{ width: 200, height: 150, flexDirection: 'row', gap: 12 }}>
      {['I går', 'I dag'].map((l, i) => (
        <View key={l} style={{ flex: 1, borderRadius: 16, backgroundColor: C.faint, padding: 8, gap: 5 }}>
          <Txt w="b" style={{ fontSize: 11, color: C.muted }}>{l}</Txt>
          {i === 0 ? <><Row done /><View style={{ height: 19 }} /><Row done /></> : <><View style={{ height: 19 }} /><Row /><Row /></>}
        </View>
      ))}
      <Animated.View style={{ position: 'absolute', left: 8, width: 78, top: y, transform: [{ translateX: x }] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, padding: 5, borderRadius: 8, backgroundColor: C.solid, borderWidth: 1.5, borderColor: C.amber }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: C.amber }} /><Bar w="55%" h={5} c={C.amber} />
        </View>
      </Animated.View>
    </View>
  );
}

/** Nullstill dager */
function ResetDemo() {
  const v = useLoop([[1, 1200, 300], [1, 1, 500], [2, 500], [2, 1, 900], [0, 1]]);
  const step = useNum(v, x => (x < 0.33 ? 0 : x < 0.66 ? 1 : x < 1.5 ? 2 : 3));
  return (
    <View style={{ width: 170, gap: 4 }}>
      {[0, 1, 2].map(r => (
        <View key={r} style={{ flexDirection: 'row', gap: 4 }}>
          {[0, 1, 2, 3, 4, 5, 6].map(c => {
            const i = r * 7 + c, picked = (i === 8 && step >= 0 && step < 3) || (i === 9 && step >= 1 && step < 3) || (i === 10 && step >= 2 && step < 3);
            const cleared = step >= 3 && (i === 8 || i === 9 || i === 10);
            return <View key={c} style={{ flex: 1, height: 26, borderRadius: 7, backgroundColor: picked ? C.accent : C.faint, alignItems: 'center', justifyContent: 'center' }}>
              {!cleared && [3, 8, 9, 10, 12, 15].includes(i) ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: picked ? '#FFFFFF' : C.muted }} /> : null}
            </View>;
          })}
        </View>
      ))}
      <View style={{ marginTop: 6, height: 26, borderRadius: 13, backgroundColor: step >= 2 ? C.ink : C.faint, alignItems: 'center', justifyContent: 'center' }}>
        <Txt w="b" style={{ fontSize: 11, color: step >= 2 ? '#FFFFFF' : C.muted }}>{step >= 3 ? '✓ Nullstilt' : 'Start på nytt · 3 dager'}</Txt>
      </View>
    </View>
  );
}

/** Ukeoversikt med søyler */
function WeekDemo() {
  const v = useLoop([[1, 1000, 200], [1, 1, 1500], [0, 400]]);
  const hs = [0.5, 0.8, 1.05, 0.4, 0.7, 0.2, 0.1];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 7, height: 130 }}>
      {hs.map((h, i) => (
        <View key={i} style={{ alignItems: 'center', gap: 4 }}>
          <View style={{ width: 18, height: 100, alignItems: 'center', justifyContent: 'flex-end' }}>
            <GlassBar ghost h={100} width={18} />
            <Animated.View style={{ position: 'absolute', bottom: 0, width: 18, height: 100, transform: [{ scaleY: v }], justifyContent: 'flex-end' }}>
              <GlassBar h={Math.min(100, h * 92)} width={18} t={i / 6} />
            </Animated.View>
          </View>
          <Txt w="b" style={{ fontSize: 9.5, color: C.muted }}>{'MTOTFLS'[i]}</Txt>
        </View>
      ))}
    </View>
  );
}

/** Innstillinger med forhåndsvisning */
function SettingsDemo() {
  const cols = ['#5E69EC', C.coral, C.good, C.plum];
  const [i, setI] = useState(0);
  useEffect(() => { const iv = setInterval(() => setI(x => (x + 1) % cols.length), 1100); return () => clearInterval(iv); }, []);
  return (
    <Phone>
      <View style={{ flexDirection: 'row', gap: 4 }}>{cols.map((c, n) => <View key={c} style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: c, borderWidth: n === i ? 2 : 0, borderColor: C.text }} />)}</View>
      <View style={{ borderRadius: 10, backgroundColor: C.faint, padding: 6, gap: 4, marginTop: 4 }}>
        <View style={{ height: 14, width: 40, borderRadius: 7, backgroundColor: cols[i] }} />
        <Row done /><Row c={cols[i]} />
      </View>
      {[0, 1, 2].map(n => <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 }}><View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: cols[(n + 1) % 4], opacity: 0.8 }} /><Bar w="60%" h={5} /></View>)}
    </Phone>
  );
}

/** Fold: to kolonner */
function FoldDemo() {
  const v = useLoop([[1, 900, 500], [1, 1, 1400], [0, 700]]);
  const w = v.interpolate({ inputRange: [0, 1], outputRange: [96, 200] });
  return (
    <Animated.View style={{ width: w, height: 150, borderRadius: 18, borderWidth: 3, borderColor: C.text, backgroundColor: C.bg, padding: 8, flexDirection: 'row', gap: 6, overflow: 'hidden' }}>
      <View style={{ flex: 1, gap: 4, minWidth: 74 }}><Txt w="x" style={{ fontSize: 12 }}>I dag</Txt><Row done /><Row c={C.accent} /><Row /></View>
      <Animated.View style={{ width: 80, gap: 4, opacity: v }}><Txt w="x" style={{ fontSize: 12 }}>Innboks</Txt><Row /><Row /></Animated.View>
    </Animated.View>
  );
}

function IconsDemo() {
  const v = useLoop([[1, 700, 200], [1, 1, 1600], [0, 500]]);
  const keys = ['check', 'focus', 'cal', 'inbox', 'flame', 'coffee', 'moon', 'bell', 'users'];
  return (
    <View style={{ width: 210, flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
      {keys.map((k, i) => <Animated.Image key={k} source={GLASS_IC[k]} style={{ width: 56, height: 56, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6 + i * 0.02, 1] }) }] }} />)}
    </View>
  );
}
function PicDemo({ src }) {
  const v = useLoop([[1, 800, 200], [1, 1, 1800], [0, 600]]);
  return <Animated.Image source={src} resizeMode="contain" style={{ width: 150, height: 150, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }} />;
}
const StreakDemo = () => <PicDemo src={IMG.badge.flame30} />;
const IllDemo = () => <PicDemo src={IMG.ill.emptyDay} />;
const DoneDemo = () => <PicDemo src={IMG.badge.dayDone} />;
const OnbDemo = () => <PicDemo src={IMG.ill.focusPhone} />;
const BgDemo = () => (
  <View style={{ flexDirection: 'row', gap: 6 }}>{['light', 'warm', 'lavender', 'dusk', 'night'].map(k => <Image key={k} source={IMG.bg[k]} style={{ width: 36, height: 64, borderRadius: 9 }} />)}</View>
);
const HeroDemo = () => <GlassRing value={0.72} size={130} stroke={14}><Txt w="x" style={{ fontSize: 26 }}>72 %</Txt></GlassRing>;

/** Intro: skriv en oppgave → den dukker opp med riktig ikon og blir fullført */
export function TypeDemo() {
  const txt = 'Tur med Kiara 30M';
  const [n, setN] = useState(0);
  useEffect(() => { const iv = setInterval(() => setN(x => (x >= txt.length + 22 ? 0 : x + 1)), 110); return () => clearInterval(iv); }, []);
  const shown = txt.slice(0, Math.min(n, txt.length)), added = n > txt.length + 2, done = n > txt.length + 12;
  return (
    <View style={{ width: 250, gap: 10 }}>
      <View style={{ height: 44, borderRadius: 22, backgroundColor: C.dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.8)', borderWidth: 1, borderColor: C.dark ? 'rgba(255,255,255,0.2)' : '#FFFFFF', flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 4 }}>
        <Txt style={{ flex: 1, fontSize: 14, color: shown ? C.text : C.muted }}>{added ? 'Ny oppgave …' : shown || 'Ny oppgave …'}<Txt style={{ color: '#8E86F2' }}>{!added && n % 6 < 3 ? '|' : ''}</Txt></Txt>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#6266E6', alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={16} color="#FFFFFF" stroke={2.6} /></View>
      </View>
      {added ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 18, backgroundColor: C.dark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.65)', borderWidth: 1, borderColor: C.dark ? 'rgba(255,255,255,0.2)' : '#FFFFFF' }}>
          <Image source={done ? GLASS_IC.check : (actImageFor('Tur med Kiara') || GLASS_IC.shoe)} style={{ width: 34, height: 34 }} />
          <Txt w="s" style={{ flex: 1, fontSize: 14, color: done ? C.muted : C.text, textDecorationLine: done ? 'line-through' : 'none' }}>Tur med Kiara</Txt>
          <Txt style={{ fontSize: 12, color: C.muted }}>30 m</Txt>
        </View>
      ) : <View style={{ height: 56 }} />}
    </View>
  );
}
export const ONB_DEMOS = [TypeDemo, WeekDemo, RingDemo];

function Sparkle() { return <Image source={IMG.sparkles} style={{ width: 120, height: 120 }} resizeMode="contain" />; }

const RULES = [
  [/glassikon|3d-ikon|ikon/i, IconsDemo],
  [/glassring|stor ring/i, HeroDemo],
  [/søyle|graf/i, WeekDemo],
  [/rekke-merke|merker|medalje/i, StreakDemo],
  [/illustrasjon/i, IllDemo],
  [/onboarding|intro/i, OnbDemo],
  [/bakgrunn/i, BgDemo],
  [/konfetti|fullført/i, DoneDemo],
  [/midt i ringen|pause eller start|pause\/start/i, TapDemo],
  [/ringen/i, RingDemo],
  [/fullskjerm/i, FullDemo],
  [/låseskjerm/i, LockDemo],
  [/ren visning|«i dag»/i, CleanDemo],
  [/nullstill/i, ResetDemo],
  [/dra-linje|tidslogg|brukt tid|skriv/i, ScrubDemo],
  [/ugjort|flytt|velg hvilke/i, CarryDemo],
  [/innboks/i, InboxDemo],
  [/uke|søyle/i, WeekDemo],
  [/innstilling|forhåndsvis|utseende/i, SettingsDemo],
  [/fold|brettet/i, FoldDemo]
];
export function demoFor(text) {
  const r = RULES.find(([re]) => re.test(text));
  return r ? r[1] : Sparkle;
}
