import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, LayoutAnimation, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, HUES, TAB_H, habitHue, projHue, rgba } from '../theme';
import { habitDone, habitOn } from '../logic/plan';
import { habitStreak } from '../logic/model';
import { addDays } from '../logic/dates';
import { GLASS_IC, IMG, MOOD_IMG, badgeForStreak, flameFor } from '../assets';
import CountUp from '../components/CountUp';
import { still } from '../native/motion';
import { GlassArea, GlassBar, GlassMeter, GlassRing, GlassStack, StackedWeeks, glassAt } from '../components/Charts';
import { learnedList } from '../logic/learn';
import { allProjectWeeks, projectForecast } from '../logic/week';
import { energyCurve } from '../logic/plan';
import { MOODS, kr, monthReport } from '../sheets/TimeSheets';
import Icon from '../components/Icon';
import { Btn, Chip, Columns, FadeIn, Glass, Label, Press, Txt, st, Tile, Sheen } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { computeStats } from '../logic/model';
import { fmtDur, isoWeek, LET, monIdx, shortDate, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';

const TITLE = { fontSize: 16, letterSpacing: -0.2 };
const KPI_COL = ['#2E9670', '#4F5BEA', '#CF8217', '#E0604B'];
const KPI_IC = ['check', 'timer', 'clock', 'flame'];

function Grow({ pct, color, height = 8, delay = 0, from = 'left', style }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (still()) { a.setValue(1); return; } a.setValue(0); Animated.timing(a, { toValue: 1, duration: 700, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [pct]);
  return (
    <Animated.View style={[{ height, borderRadius: height / 2, backgroundColor: color, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.55)', width: a.interpolate({ inputRange: [0, 1], outputRange: ['0%', Math.max(0, Math.min(100, pct)) + '%'] }), alignSelf: from === 'right' ? 'flex-end' : 'flex-start', shadowColor: color, shadowOpacity: 0.3, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 1 }, style]}>
      <View style={{ position: 'absolute', left: 3, right: 3, top: 1, height: Math.max(1.5, height * 0.28), borderRadius: height, backgroundColor: 'rgba(255,255,255,0.45)' }} />
    </Animated.View>
  );
}

function Column({ plan, done, max, sel, onPress, label, delay, t }) {
  return (
    <Press onPress={onPress} scale={0.95} accessibilityLabel={label + ': ' + fmtDur(done) + ' gjort av ' + fmtDur(plan)} style={{ flex: 1, height: 128, alignItems: 'center', justifyContent: 'flex-end', opacity: C.glass ? 1 : sel ? 1 : 0.72 }}>
      <GlassBar ghost h={(plan / max) * 120} width={C.glass ? 28 : 24} delay={delay} />
      {done > 0 ? <GlassBar h={(done / max) * 120} width={C.glass ? 28 : 24} full={120} t={t} sel={sel} delay={delay + 80} /> : null}
    </Press>
  );
}

export default function StatsScreen() {
  const { state, A, events, say } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const [range, setRange] = useState('uke');
  const [sel, setSel] = useState(null);
  const [heatW, setHeatW] = useState(0);
  const { width: winW } = useWindowDimensions();
  const wide = C.glass && winW >= 760;
  const S = useMemo(() => computeStats(state, range, { events }), [state, range, events]);
  const max = Math.max(60, ...S.bars.map(b => Math.max(b.plan, b.done)));
  const selB = S.bars.find(b => b.key === sel) || S.bars.find(b => b.cur) || S.bars[S.bars.length - 1];
  const bottomPad = Math.max(insets.bottom, 10) + TAB_H + 24;
  const set = state.settings;

  const kpis = [
    ['Fullført', S.total ? S.pct + ' %' : '–', S.doneN + ' av ' + S.total + ' oppgaver'],
    ['Fokustid', fmtDur(S.focusMin), S.sessionsToday + (S.sessionsToday === 1 ? ' økt i dag' : ' økter i dag')],
    ['Anslag', S.accAvg == null ? '–' : (S.accAvg > 0 ? '+' : '') + S.accAvg + ' %', S.accAvg == null ? 'logg tid for å lære' : S.accAvg > 0 ? 'lengre enn planlagt' : 'raskere enn planlagt'],
    ['Beste rekke', S.best.n + ' d', S.best.name || 'ingen vaner ennå']
  ];
  const big = S.accRows.find(r => r.label === 'Store');
  const insights = [
    { icon: 'spark', title: big && big.v > 0 ? 'Store oppgaver tar ' + big.v + ' % lengre tid' : 'Buffer etter store oppgaver', body: (big && big.v < 0 ? 'Du er i snitt ' + -big.v + ' % raskere enn anslått på store oppgaver, så dette er valgfritt. ' : '') + 'Legg inn 10 minutter etter alt over 1 time, så sprekker ikke resten av dagen.', on: set.buffer, act: () => A.setSetting('buffer', !set.buffer) },
    { icon: 'sun', title: set.energy === 'morning' ? 'Du er et morgenmenneske' : 'Du er et kveldsmenneske', body: set.energy === 'morning' ? 'Smart-plan legger de tunge oppgavene tidlig. Bytt hvis du er skarpest senere.' : 'Smart-plan tar småting først og tunge oppgaver senere på dagen.', on: true, label: set.energy === 'morning' ? 'Bytt til kveld' : 'Bytt til morgen', act: () => A.setSetting('energy', set.energy === 'morning' ? 'evening' : 'morning') },
    { icon: 'coffee', title: 'Pauser', body: 'Etter 90 minutter sammenhengende arbeid legges det inn en pause på 10 minutter.', on: set.breaks, act: () => A.setSetting('breaks', !set.breaks) }
  ];
  const step = [0.12, 0.3, 0.5, 0.75, 1];
  const t0 = todayKey();
  const focus7 = useMemo(() => {
    const days = [], tot = {};
    for (let i = 6; i >= 0; i--) {
      const k = addDays(t0, -i);
      const logs = (state.focusLog || []).filter(x => x.date === k);
      const parts = {};
      logs.forEach(x => {
        const tk = state.tasks.find(tt => tt.id === x.taskId);
        const pk = tk && tk.project ? tk.project : '_';
        if (!parts[pk]) parts[pk] = { k: pk, min: 0, c: pk === '_' ? C.accent : projHue(state, pk).c };
        parts[pk].min += x.min;
        const tkk = x.taskId || 'x';
        if (!tot[tkk]) tot[tkk] = { k: tkk, title: tk ? tk.title : 'Fokus', min: 0, c: tk && tk.project ? projHue(state, tk.project).c : C.accent };
        tot[tkk].min += x.min;
      });
      const pl = Object.keys(parts).map(x => parts[x]);
      days.push({ key: k, label: LET[(new Date(k + 'T12:00:00').getDay() + 6) % 7], today: k === t0, min: pl.reduce((a, x) => a + x.min, 0), parts: pl });
    }
    const max = Math.max(30, ...days.map(d => d.min));
    const top = Object.keys(tot).map(x => tot[x]).sort((a, b) => b.min - a.min).slice(0, 4);
    return { days, max, total: days.reduce((a, d) => a + d.min, 0), top };
  }, [state.focusLog, state.tasks, state.projects, t0]);
  const habitRows = useMemo(() => {
    const n = range === 'mnd' ? 28 : 7;
    return state.habits.map(h => {
      let on = 0, dn = 0;
      for (let i = 0; i < n; i++) { const k = addDays(t0, -i); if (!habitOn(h, k)) continue; if (k === t0 && !habitDone(h, k)) continue; on++; if (habitDone(h, k)) dn++; }
      const hc = habitHue(h);
      return { id: h.id, name: h.name, icon: h.icon || 'leaf', c: hc.c, pct: on ? Math.round((dn / on) * 100) : 0, streak: habitStreak(h) };
    }).sort((a, b) => b.pct - a.pct);
  }, [state.habits, range, t0]);
  const alpha = a => rgba(C.accent, a);
  const heatCol = v => C.glass ? rgba(['#D9B8E6', '#C3A6EE', '#A99BEA', '#959AEE', '#8397EE'][Math.max(0, Math.min(4, Math.round(v * 4)))], 0.3 + v * 0.6) : rgba(glassAt(0.1 + v * 0.9), 0.45 + v * 0.55);
  const learned = useMemo(() => learnedList(state, 5), [state.tasks]);
  const pva = useMemo(() => {
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const k = addDays(t0, -i);
      const ts = state.tasks.filter(t => t.date === k && !t.repeat);
      days.push({ k, plan: ts.reduce((a, t) => a + t.min, 0), done: ts.filter(t => t.done).reduce((a, t) => a + t.min, 0) });
    }
    const past = days.filter(d => d.k < t0 && d.plan > 0);
    const rate = past.length ? Math.round((past.reduce((a, d) => a + d.done, 0) / Math.max(1, past.reduce((a, d) => a + d.plan, 0))) * 100) : 0;
    return { days, max: Math.max(60, ...days.map(d => d.plan)), rate };
  }, [state.tasks, t0]);
  const energy = useMemo(() => {
    const e = energyCurve(state);
    const max = Math.max(1, ...e.hours);
    const peak = e.total ? e.hours.indexOf(max) : null;
    return Object.assign({}, e, { max, peak });
  }, [state.focusLog]);
  const moodRows = useMemo(() => {
    const by = {}; let n = 0;
    Object.keys(state.mood || {}).forEach(k => {
      const m = state.mood[k]; if (!m || k >= t0) return;
      const d = state.tasks.filter(t => t.done && !t.repeat && (t.date === k)).length;
      (by[m] = by[m] || []).push(d); n++;
    });
    const rows = Object.keys(by).map(Number).sort((a, b) => b - a).map(m => ({ m, n: by[m].length, avg: by[m].reduce((a, x) => a + x, 0) / by[m].length }));
    return { rows, n, max: Math.max(1, ...rows.map(r => r.avg)) };
  }, [state.mood, state.tasks, t0]);
  const postponed = useMemo(() => state.tasks.filter(t => !t.done && !t.repeat && (t.moves || 0) >= 3).sort((a, b) => b.moves - a.moves).slice(0, 4), [state.tasks]);
  const billing = useMemo(() => monthReport(state, t0.slice(0, 7)).billable, [state.tasks, state.focusLog, state.projects, t0]);
  const projWeeks = useMemo(() => {
    const rows = allProjectWeeks(state, 6, t0);
    const top = rows.slice(0, 5).map(r => Object.assign({}, r, { color: r.name ? projHue(state, r.name).c : C.glass ? C.none : '#BFB8DE' }));
    return top;
  }, [state.tasks, state.focusLog, state.projects, t0]);

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: bottomPad, paddingHorizontal: 16, gap: C.glass ? 14 : 12 }}>
      <View style={{ paddingHorizontal: 6, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Label>Uke {isoWeek(new Date())} · hittil</Label>
          <Txt w="x" style={{ fontSize: C.glass ? 34 : 32, letterSpacing: C.glass ? -1.2 : -1.1, marginTop: C.glass ? 3 : 4 }}>Innsikt</Txt>
        </View>
        <Press onPress={() => { haptic('select'); nav.open('weekReview'); }} accessibilityLabel="Åpne ukesgjennomgang" style={[st.chipBg, { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: 19, marginBottom: 4 }]}>
          <Icon name="chart" size={15} color={C.accent} stroke={2.2} />
          <Txt w="b" style={{ fontSize: 12.5 }}>Ukesgjennomgang</Txt>
        </Press>
      </View>
      <View style={[st.chipBg, { flexDirection: 'row', alignSelf: 'flex-start', padding: 4, borderRadius: 20, marginLeft: 6 }]}>
        {[['uke', 'Denne uka'], ['mnd', 'Siste 4 uker']].map(([k, l]) => (
          <Press key={k} onPress={() => { haptic('select'); setRange(k); setSel(null); }} style={[{ height: 32, paddingHorizontal: 14, borderRadius: 16, justifyContent: 'center' }, range === k && st.ink]}>
            {range === k ? <Sheen r={16} /> : null}
            <Txt w="b" style={{ fontSize: 12.5, color: range === k ? '#FFFFFF' : C.text }}>{l}</Txt>
          </Press>
        ))}
      </View>
      {S.total || S.focusMin ? (
        <FadeIn>
          <Glass style={{ padding: 18, flexDirection: 'row', alignItems: 'center', gap: 18 }}>
            <GlassRing value={S.total ? S.doneN / S.total : 0} size={C.glass ? (wide ? 148 : 132) : 124} stroke={C.glass ? 16 : 13}>
              {C.glass ? <CountUp id="pct" value={S.total ? S.pct : 0} style={{ fontSize: 34, letterSpacing: -1.4 }}><Txt w="b" style={{ fontSize: 15, letterSpacing: 0, color: C.muted }}> %</Txt></CountUp>
                : <Txt w="x" style={{ fontSize: 28, letterSpacing: -1, fontVariant: ['tabular-nums'] }}>{S.total ? S.pct : 0}<Txt w="b" style={{ fontSize: 14, color: C.muted }}> %</Txt></Txt>}
              <Txt style={{ fontSize: C.glass ? 12 : 11, color: C.muted }}>{C.glass ? S.doneN + ' av ' + S.total + ' gjort' : 'fullført'}</Txt>
            </GlassRing>
            {C.glass ? (
              <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', gap: wide ? 10 : 12 }}>
                {[['timer', S.focusMin, fmtDur, 'Fokustid', kpis[1][2]], ['clock', S.accAvg, x => (x > 0 ? '+' : '') + x + ' %', 'Mot anslaget', kpis[2][2]], ['flame', S.best.n, x => x + ' dager', 'Beste rekke', kpis[3][2]]].map(([ic, v, fmt, l, sub]) => (
                  <View key={l} style={{ flex: wide ? 1 : undefined, minWidth: 0, flexDirection: wide ? 'column' : 'row', alignItems: wide ? 'flex-start' : 'center', gap: 10 }}>
                    <Tile icon={ic} color={C.accent} size={wide ? 36 : 34} />
                    <View style={{ flexShrink: 1, minWidth: 0, maxWidth: '100%' }}>
                      {v == null ? <Txt w="x" style={{ fontSize: wide ? 26 : 19 }}>–</Txt> : <CountUp id={ic} value={v} fmt={fmt} numberOfLines={1} style={{ fontSize: wide ? 26 : 19, letterSpacing: wide ? -0.9 : -0.5 }} />}
                      <Txt numberOfLines={1} style={{ fontSize: 12, color: C.muted }}>{wide ? l : sub}</Txt>
                      {wide ? <Txt numberOfLines={1} style={{ fontSize: 12, color: C.muted }}>{sub}</Txt> : null}
                    </View>
                  </View>
                ))}
              </View>
            ) : (
            <View style={{ flex: 1, gap: 10 }}>
              <View>
                <Txt w="x" style={{ fontSize: 20, letterSpacing: -0.5, fontVariant: ['tabular-nums'] }}>{fmtDur(S.focusMin)}</Txt>
                <Txt style={{ fontSize: 12, color: C.muted }}>fokustid {range === 'mnd' ? 'siste 4 uker' : 'denne uka'}</Txt>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Image source={badgeForStreak(S.best.n) || IMG.ill.streak} style={{ width: 40, height: 40 }} resizeMode="contain" />
                <View style={{ flex: 1 }}>
                  <Txt w="b" style={{ fontSize: 14, fontVariant: ['tabular-nums'] }}>{S.best.n} dager på rad</Txt>
                  <Txt numberOfLines={1} style={{ fontSize: 11.5, color: C.muted }}>{S.best.n >= 3 ? S.best.name : 'Neste merke ved 3 dager'}</Txt>
                </View>
              </View>
            </View>
            )}
          </Glass>
        </FadeIn>
      ) : (
        <FadeIn>
          <Glass style={{ padding: 20, alignItems: 'center', gap: 6 }}>
            <Image source={IMG.ill.stats} style={{ width: 150, height: 150 }} resizeMode="contain" />
            <Txt w="b" style={{ fontSize: 16 }}>Ingen data ennå</Txt>
            <Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>Fullfør oppgaver og kjør fokusøkter, så fyller grafene seg opp her.</Txt>
          </Glass>
        </FadeIn>
      )}
      {C.glass ? null : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {kpis.map(([l, v, sub], i) => (
          <FadeIn key={l + range} delay={i * 50} style={{ width: '48.4%' }}>
            <Glass style={{ padding: 14, gap: 3 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <Tile icon={KPI_IC[i]} color={KPI_COL[i]} size={22} />
                <Label style={{ fontSize: 10.5 }}>{l}</Label>
              </View>
              <Txt w="x" style={{ fontSize: 27, letterSpacing: -0.8, fontVariant: ['tabular-nums'] }}>{v}</Txt>
              <Txt style={{ fontSize: 12, color: C.muted }} numberOfLines={1}>{sub}</Txt>
            </Glass>
          </FadeIn>
        ))}
      </View>}

      {/* venstre: dager, varmekart, prosjekt, plan, form – høyre: døgnrytme, uker, fokus, vaner, anslag, rapport */}
      <Columns wide={wide} left={[0, 1, 2, 4, 8, 10, 12, 13]}>
      <Glass style={{ padding: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Txt w="b" style={C.glass ? TITLE : null}>{range === 'mnd' ? 'Timer per uke' : 'Timer per dag'}</Txt>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: C.glass ? '#9B96EC' : glassAt(0.55) }} /><Txt style={{ fontSize: 11.5, color: C.muted }}>Gjort</Txt></View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: C.glass ? C.groove : C.dark ? 'rgba(255,255,255,0.15)' : '#FFFFFF', borderWidth: 1, borderColor: 'rgba(150,140,200,0.35)' }} /><Txt style={{ fontSize: 11.5, color: C.muted }}>Planlagt</Txt></View>
          </View>
        </View>
        <Txt w="s" style={{ fontSize: 13, fontVariant: ['tabular-nums'] }}>
          {selB ? (range === 'mnd' ? selB.name : shortDate(selB.key)) + ' · ' + (selB.plan ? fmtDur(selB.done) + ' gjort av ' + fmtDur(selB.plan) : 'ingen plan') : ''}
        </Txt>
        <View style={{ height: 128, flexDirection: 'row', alignItems: 'flex-end', gap: 4, borderBottomWidth: 1, borderBottomColor: C.faint }}>
          <View style={{ position: 'absolute', left: 0, right: 0, top: 4, borderTopWidth: 1, borderStyle: 'dashed', borderColor: C.faint }} />
          <Txt style={{ position: 'absolute', right: 0, top: C.glass ? -14 : -12, fontSize: C.glass ? 11 : 10, color: C.muted }}>{fmtDur(max)}</Txt>
          {S.bars.map((b, i) => <Column key={b.key} plan={b.plan} done={b.done} max={max} t={i / Math.max(1, S.bars.length - 1)} sel={b.key === (selB && selB.key)} delay={i * 45} label={b.name} onPress={() => { haptic('select'); setSel(b.key); }} />)}
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {S.bars.map(b => <Txt key={b.key} w={b.key === (selB && selB.key) ? 'x' : 's'} style={{ flex: 1, textAlign: 'center', fontSize: 11, color: b.key === (selB && selB.key) ? C.text : C.muted }}>{b.label}</Txt>)}
        </View>
      </Glass>

      <Glass style={{ padding: 16, gap: 12 }}>
        <View>
          <Txt w="b" style={C.glass ? TITLE : null}>Hvor godt du anslår tid</Txt>
          <Txt style={{ fontSize: 12, color: C.muted, marginTop: 3 }}>Faktisk tid mot anslått. Bruk tidtaking eller fokus for å fylle dette.</Txt>
        </View>
        {S.accRows.map(r => (
          <View key={r.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Txt w="s" style={{ width: 70, fontSize: 12.5 }}>{r.label}</Txt>
            <View style={{ flex: 1, height: 16, flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>{r.v != null && r.v < 0 ? <Grow pct={Math.min(100, Math.abs(r.v) * 2)} color={glassAt(0.85)} height={10} from="right" /> : null}</View>
              <View style={{ width: 1, height: 22, backgroundColor: C.checkOff }} />
              <View style={{ flex: 1 }}>{r.v != null && r.v > 0 ? <Grow pct={Math.min(100, r.v * 2)} color={glassAt(0.04)} height={10} /> : null}</View>
            </View>
            <Txt w="x" style={{ width: 54, textAlign: 'right', fontSize: 12.5, fontVariant: ['tabular-nums'] }}>{r.v == null ? '–' : (r.v > 0 ? '+' : '') + r.v + ' %'}</Txt>
          </View>
        ))}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 80, paddingRight: 64 }}>
          <Txt style={{ fontSize: 11, color: C.muted }}>raskere</Txt><Txt style={{ fontSize: 11, color: C.muted }}>tregere</Txt>
        </View>
      </Glass>

      <Glass style={{ padding: 16, gap: 12 }}>
        <View>
          <Txt w="b" style={C.glass ? TITLE : null}>Tid per prosjekt</Txt>
          <Txt style={{ fontSize: 12, color: C.muted, marginTop: 3 }}>{range === 'mnd' ? 'Siste 4 uker' : 'Denne uka'}, gjort og planlagt</Txt>
        </View>
        {S.projects.length ? S.projects.map((p, i) => (
          <View key={p.name} style={{ gap: 5 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: p.name === 'Uten prosjekt' ? C.none : projHue(state, p.name).c }} /><Txt w="s" style={{ fontSize: 12.5 }}>{p.name}</Txt></View><Txt w="b" style={{ fontSize: 12.5 }}>{fmtDur(p.min)}</Txt></View>
            <GlassMeter pct={p.min / S.projects[0].min * 100} height={C.glass ? 12 : 10} color={C.glass ? (p.name === 'Uten prosjekt' ? C.none : projHue(state, p.name).c) : undefined} t={i / Math.max(1, S.projects.length)} delay={i * 60} />
          </View>
        )) : <Txt style={{ fontSize: 13, color: C.muted }}>Ingen oppgaver i perioden ennå.</Txt>}
      </Glass>

      {projWeeks.length ? (
        <Glass style={{ padding: 16, gap: 12 }}>
          <View>
            <Txt w="b" style={C.glass ? TITLE : null}>Prosjekter over tid</Txt>
            <Txt style={{ fontSize: 12, color: C.muted, marginTop: 3 }}>Arbeid per uke de siste 6 ukene · trykk et prosjekt for prognose</Txt>
          </View>
          <StackedWeeks rows={projWeeks} />
          <View style={{ gap: 6 }}>
            {projWeeks.map(r => {
              const f = r.name ? projectForecast(state, r.name, t0) : null;
              const stt = f && f.status !== 'none' ? { ok: ['i rute', C.okText], tight: ['knapt', C.amber], late: ['ligger etter', C.imp], done: ['ferdig', C.okText] }[f.status] : null;
              return (
                <Press key={r.name || '_'} scale={0.98} disabled={!r.name} onPress={() => nav.open('project', r.name)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: r.color }} />
                  <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>{r.name || 'Uten prosjekt'}</Txt>
                  {stt ? <Txt w="b" style={{ fontSize: 11.5, color: stt[1] }}>{stt[0]}</Txt> : null}
                  <Txt style={{ width: 56, textAlign: 'right', fontSize: 12, color: C.muted, fontVariant: ['tabular-nums'] }}>{fmtDur(r.total)}</Txt>
                  {r.name ? <Icon name="chevR" size={13} color={C.muted} /> : <View style={{ width: 13 }} />}
                </Press>
              );
            })}
          </View>
        </Glass>
      ) : null}

      <Glass style={{ padding: 16, gap: 12 }}>
        <View>
          <Txt w="b" style={C.glass ? TITLE : null}>Siste 5 uker</Txt>
          <Txt style={{ fontSize: 12, color: C.muted, marginTop: 3 }}>Andel av planen som ble gjort hver dag</Txt>
        </View>
        <View onLayout={e => setHeatW(e.nativeEvent.layout.width)}>
          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }}>
            {LET.map((l, i) => <Txt key={'h' + i} w="s" style={{ flex: 1, textAlign: 'center', fontSize: C.glass ? 11.5 : 10.5, color: C.muted }}>{l}</Txt>)}
          </View>
          {heatW ? Array.from({ length: Math.ceil(S.heat.length / 7) }, (_, r) => (
            <View key={r} style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }}>
              {S.heat.slice(r * 7, r * 7 + 7).map(c => {
                const cell = (heatW - 36) / 7;
                return (
                  <View key={c.key} accessibilityLabel={c.v == null ? 'Kommende dag' : Math.round(c.v * 100) + ' prosent gjort'}
                    style={[{ width: cell, height: Math.min(cell, C.glass ? 34 : 44), borderRadius: C.glass ? 11 : 10, alignItems: 'center', justifyContent: 'center' },
                      c.v == null ? { borderWidth: C.glass ? 1 : 1.5, borderStyle: 'dashed', borderColor: C.glass ? C.gap : C.checkOff } : c.empty ? { backgroundColor: C.glass ? C.groove : C.dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.45)', borderWidth: 1, borderColor: C.glass ? 'transparent' : C.dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.85)' } : { backgroundColor: heatCol(c.v), borderWidth: 1, borderColor: C.dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.6)', ...(C.glass ? { boxShadow: 'inset 0px 2px 3px rgba(255,255,255,0.45), inset 0px -4px 6px rgba(70,60,170,0.12)' } : null) },
                      c.today && { borderWidth: 2, borderColor: glassAt(0.7), shadowColor: glassAt(0.7), shadowOpacity: 0.7, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 4 }]}>
                    {!C.glass && !c.empty && c.v != null ? <View pointerEvents="none" style={{ position: 'absolute', left: 4, right: 4, top: 3, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)' }} /> : null}
                    {!C.glass && c.v != null && !c.empty && c.v >= 0.999 ? <Icon name="check" size={12} color="#FFFFFF" stroke={3} /> : null}
                  </View>
                );
              })}
            </View>
          )) : <View style={{ height: 200 }} />}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 5 }}>
          <Txt style={{ fontSize: 11, color: C.muted, marginRight: 3 }}>Mindre</Txt>
          {step.map(a => <View key={a} style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: heatCol(a) }} />)}
          <Txt style={{ fontSize: 11, color: C.muted, marginLeft: 3 }}>Mer</Txt>
        </View>
      </Glass>

      <Glass style={{ padding: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <View>
            <Txt w="b" style={C.glass ? TITLE : null}>Fokus siste 7 dager</Txt>
            <Txt style={{ fontSize: 12, color: C.muted, marginTop: 3 }}>{fmtDur(focus7.total)} totalt · snitt {fmtDur(focus7.total / 7)} per dag</Txt>
          </View>
        </View>
        <View style={{ height: 96, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          {focus7.days.map((d, i) => (
            <View key={d.key} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
              <Txt w="b" style={{ fontSize: C.glass ? 11 : 10, color: C.muted, fontVariant: ['tabular-nums'] }}>{d.min ? Math.round(d.min) : ''}</Txt>
              {C.glass ? <GlassStack track width={26} height={70} max={focus7.max} delay={i * 45} parts={d.parts.map(pp => ({ k: pp.k, min: pp.min, c: pp.k === '_' ? C.none : pp.c }))} /> : <View style={{ width: 26, height: 70, justifyContent: 'flex-end', borderRadius: 13, overflow: 'hidden', backgroundColor: C.dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.55)', borderWidth: 1, borderColor: C.dark ? 'rgba(255,255,255,0.1)' : 'rgba(150,140,200,0.2)' }}>
                {d.parts.map(pp => <View key={pp.k} style={{ height: Math.max(2, (pp.min / focus7.max) * 70), backgroundColor: pp.c, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.7)' }} />)}
                <View pointerEvents="none" style={{ position: 'absolute', left: 3, top: 3, bottom: 3, width: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.45)' }} />
              </View>}
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {focus7.days.map(d => <Txt key={d.key} w={d.today ? 'x' : 's'} style={{ flex: 1, textAlign: 'center', fontSize: 11, color: d.today ? C.text : C.muted }}>{d.label}</Txt>)}
        </View>
        {focus7.top.length ? focus7.top.map(x => (
          <View key={x.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: x.c }} />
            <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>{x.title}</Txt>
            <Txt style={{ fontSize: 12, color: C.muted, fontVariant: ['tabular-nums'] }}>{fmtDur(x.min)}</Txt>
          </View>
        )) : <Txt style={{ fontSize: 13, color: C.muted }}>Start en fokusøkt for å fylle denne.</Txt>}
      </Glass>

      {state.habits.length ? (
        <Glass style={{ padding: 16, gap: 14 }}>
          <View>
            <Txt w="b" style={C.glass ? TITLE : null}>Vaner</Txt>
            <Txt style={{ fontSize: 12, color: C.muted, marginTop: 3 }}>{range === 'mnd' ? 'Siste 28 dager' : 'Siste 7 dager'} · andel av dagene vanen gjaldt</Txt>
          </View>
          {habitRows.map((h, i) => (
            <View key={h.id} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Tile icon={h.icon} color={h.c} size={22} />
                <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>{h.name}</Txt>
                {h.streak >= 2 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><Image source={C.glass ? GLASS_IC.flame : flameFor(h.streak)} style={{ width: C.glass ? 20 : 14, height: C.glass ? 20 : 14 }} /><Txt w="b" style={{ fontSize: 12 }}>{h.streak}</Txt></View> : null}
                <Txt w="x" style={{ width: 44, textAlign: 'right', fontSize: 13, fontVariant: ['tabular-nums'] }}>{h.pct}%</Txt>
              </View>
              <GlassMeter pct={h.pct} t={C.glass ? 0.1 : (i * 0.18) % 0.6} delay={i * 60} />
            </View>
          ))}
        </Glass>
      ) : null}

      <Press scale={0.98} onPress={() => nav.open('month')} style={[st.glass, { padding: 16, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
        <Tile icon="chart" color={C.good} size={40} />
        <View style={{ flex: 1 }}>
          <Txt w="b" style={{ fontSize: 14.5 }}>Månedsrapport</Txt>
          <Txt style={{ fontSize: 12.5, color: C.muted, marginTop: 2 }}>Høydepunkter, timer per prosjekt{billing ? ', ' + kr(billing) + ' fakturerbart' : ''} – kan deles</Txt>
        </View>
        <Icon name="chevR" size={16} color={C.muted} />
      </Press>

      <Glass style={{ padding: 16, gap: 12 }}>
        <View>
          <Txt w="b" style={C.glass ? TITLE : null}>Plan mot faktisk</Txt>
          <Txt style={{ fontSize: 12, color: C.muted, marginTop: 3 }}>Siste 14 dager · lys = planlagt, mørk = gjort</Txt>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 90 }}>
          {pva.days.map((d, idx) => (
            <View key={d.k} style={{ flex: 1, height: 90, alignItems: 'center', justifyContent: 'flex-end' }}>
              <GlassBar ghost h={(d.plan / pva.max) * 90} width={13} delay={idx * 30} />
              {d.done > 0 ? <GlassBar h={Math.min(d.done, d.plan || d.done) / pva.max * 90} width={13} full={90} t={idx / 13} color={!C.glass && d.done >= d.plan && d.plan ? '#7FCBA8' : undefined} delay={idx * 30 + 60} /> : null}
            </View>
          ))}
        </View>
        <Txt style={{ fontSize: 12.5, color: C.muted }}>Du fullfører i snitt <Txt w="b" style={{ fontSize: 12.5 }}>{pva.rate} %</Txt> av det du planlegger{pva.rate < 70 ? ' – prøv å planlegge litt mindre per dag.' : pva.rate >= 95 ? ' – sterkt!' : '.'}</Txt>
      </Glass>

      {energy.total >= 60 ? (
        <Glass style={{ padding: 16, gap: 10 }}>
          <View>
            <Txt w="b" style={C.glass ? TITLE : null}>Når du får mest gjort</Txt>
            <Txt style={{ fontSize: 12, color: C.muted, marginTop: 3 }}>Fokustid fordelt på timer i døgnet{energy.peak != null ? ' · sterkest rundt ' + String(energy.peak).padStart(2, '0') + ':00' : ''}</Txt>
          </View>
          {C.glass ? <GlassArea values={energy.hours.slice(6, 23)} peak={energy.peak != null && energy.peak >= 6 && energy.peak < 23 ? energy.peak - 6 : null} peakLabel={energy.peak != null ? 'kl. ' + String(energy.peak).padStart(2, '0') : null} /> : <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 60 }}>
            {energy.hours.slice(6, 23).map((v, i) => <View key={i} style={{ flex: 1, height: 60, alignItems: 'center', justifyContent: 'flex-end' }}><GlassBar h={Math.max(3, (v / energy.max) * 60)} width={9} t={i / 16} sel={i + 6 === energy.peak} delay={i * 25} /></View>)}
          </View>}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{['06', '10', '14', '18', '22'].map(h => <Txt key={h} style={{ fontSize: C.glass ? 11.5 : 10.5, color: C.muted }}>{h}</Txt>)}</View>
          {state.settings.energy !== 'auto' && energy.pick ? (
            <Press onPress={() => { A.setSetting('energy', 'auto'); say('Smart-plan bruker nå energikurven din'); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="wand" size={14} color={C.accent} stroke={2.2} />
              <Txt w="b" style={{ fontSize: 12.5, color: C.accent }}>La smart-plan følge kurven ({energy.pick === 'morning' ? 'morgenmenneske' : 'kveldsmenneske'})</Txt>
            </Press>
          ) : null}
        </Glass>
      ) : null}

      {moodRows.n >= 3 ? (
        <Glass style={{ padding: 16, gap: 10 }}>
          <View>
            <Txt w="b" style={C.glass ? TITLE : null}>Form og innsats</Txt>
            <Txt style={{ fontSize: 12, color: C.muted, marginTop: 3 }}>Oppgaver gjort i snitt, etter hvordan formen var</Txt>
          </View>
          {moodRows.rows.map(r => (
            <View key={r.m} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {C.glass ? <Image source={MOOD_IMG[r.m - 1]} style={{ width: 24, height: 24 }} /> : <Txt style={{ fontSize: 18, width: 26 }}>{MOODS[r.m - 1]}</Txt>}
              <View style={{ flex: 1 }}><GlassMeter pct={(r.avg / moodRows.max) * 100} t={0.3} /></View>
              <Txt w="b" style={{ width: 70, textAlign: 'right', fontSize: 12, fontVariant: ['tabular-nums'] }}>{r.avg.toFixed(1).replace('.', ',')} · {r.n} d</Txt>
            </View>
          ))}
        </Glass>
      ) : null}

      {postponed.length ? (
        <Glass style={{ padding: 16, gap: 10 }}>
          <View>
            <Txt w="b" style={C.glass ? TITLE : null}>Skyves stadig på</Txt>
            <Txt style={{ fontSize: 12, color: C.muted, marginTop: 3 }}>Flyttet 3 ganger eller mer. Del dem opp, gjør dem først i morgen – eller slipp dem.</Txt>
          </View>
          {postponed.map(t => (
            <View key={t.id} style={{ gap: 6 }}>
              <Press grow onPress={() => nav.open('task', t.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 13.5 }}>{t.title}</Txt>
                <Txt w="b" style={{ fontSize: 12, color: C.amber }}>{t.moves}× utsatt</Txt>
              </Press>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Chip small label="Del i to" onPress={() => A.split(t.id)} />
                <Chip small label="Først i morgen" onPress={() => { A.patch(t.id, { date: addDays(todayKey(), 1), imp: true, moves: 0 }); say('Viktig i morgen: ' + t.title); }} />
                <Chip small label="Kanskje en dag" onPress={() => A.setSomeday(t.id, true)} />
              </View>
            </View>
          ))}
        </Glass>
      ) : null}

      <Label style={{ marginTop: 6, marginLeft: 6 }}>Lært av deg</Label>
      <Glass style={{ padding: 16, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Tile icon="spark" color={C.plum} size={36} />
          <View style={{ flex: 1 }}>
            <Txt w="b" style={{ fontSize: 14 }}>Så lang tid tar det egentlig</Txt>
            <Txt style={{ fontSize: 12.5, color: C.muted, marginTop: 2 }}>{learned.length ? 'Nye oppgaver med samme navn får denne varigheten automatisk.' : 'Bruk fokus eller «Ta tid», så lærer appen hvor lang tid oppgavene dine faktisk tar.'}</Txt>
          </View>
        </View>
        {learned.map(l => (
          <View key={l.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>{l.title}</Txt>
            <Txt style={{ fontSize: 12, color: C.muted, fontVariant: ['tabular-nums'], textDecorationLine: Math.abs(l.diff) >= 10 ? 'line-through' : 'none' }}>{fmtDur(l.plan)}</Txt>
            <Txt w="x" style={{ width: 58, textAlign: 'right', fontSize: 13, fontVariant: ['tabular-nums'], color: l.diff >= 10 ? C.imp : l.diff <= -10 ? C.okText : C.text }}>{fmtDur(l.actual)}</Txt>
            <Txt style={{ width: 26, textAlign: 'right', fontSize: 11, color: C.muted }}>×{l.n}</Txt>
          </View>
        ))}
      </Glass>
      {insights.map((it, i) => (
        <FadeIn key={it.icon} delay={i * 50}>
          <Glass style={{ padding: 14, flexDirection: 'row', gap: 12 }}>
            <Tile icon={it.icon} color={HUES[(i * 3 + 1) % HUES.length].c} size={34} />
            <View style={{ flex: 1 }}>
              <Txt w="b" style={{ fontSize: 14 }}>{it.title}</Txt>
              <Txt style={{ fontSize: 12.5, lineHeight: 18, color: C.muted, marginTop: 3 }}>{it.body}</Txt>
              <Btn label={it.label || (it.on ? 'På – trykk for å skru av' : 'Skru på')} kind={it.label ? 'ink' : it.on ? 'ghost' : 'ink'}
                onPress={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); it.act(); haptic('light'); say('Planen er oppdatert'); }} style={{ alignSelf: 'flex-start', marginTop: 10, height: 34 }} />
            </View>
          </Glass>
        </FadeIn>
      ))}
      </Columns>
    </ScrollView>
  );
}
