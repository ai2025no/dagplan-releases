import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, LayoutAnimation, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, TAB_H, habitHue } from '../theme';
import Icon from '../components/Icon';
import Composer from '../components/Composer';
import { Chip, Columns, FadeIn, Glass, Label, Press, Ring, Tile, Txt, st, Sheen } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { habitDone, habitOn, habitSlots, habitTarget, isMulti } from '../logic/plan';
import { habitStreak } from '../logic/model';
import { addDays, clock, isoWeek, LET, todayKey, weekStart } from '../logic/dates';
import { repeatLabel } from '../logic/parse';
import { haptic } from '../native/haptics';
import { useKeyboard } from '../native/keyboard';
import { IMG, MOOD_IMG, flameFor, actImage, GLASS_IC } from '../assets';
import CountUp from '../components/CountUp';
import { LAY as EASE, still, useStill } from '../native/motion';
import { MOODS } from '../sheets/TimeSheets';

// Tallvaner (f.eks. 10 000 skritt): større steg og graf
const stepOf = h => h.step || (h.target >= 50 ? Math.round(h.target / 10) : 1);
const stepChoices = h => { const b = stepOf(h); return b === 1 ? [1, 2, 5] : [b, b * 2, b * 5].filter(v => v <= h.target); };
const fmtNum = v => Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const last14 = (h, t) => { const out = []; for (let i = 13; i >= 0; i--) { const k = addDays(t, -i); out.push({ k, v: (h.log || {})[k] || 0 }); } return out; };
const avg14 = (h, t) => { const l = last14(h, t).filter(d => d.k < t || d.v > 0); return l.length ? l.reduce((a, d) => a + d.v, 0) / l.length : 0; };


/** Liten flamme som blafrer – større jo lengre rekke. */
function Flame({ streak, size = 16 }) {
  const a = useRef(new Animated.Value(0)).current;
  const quiet = useStill();
  useEffect(() => {
    if (quiet || C.glass) { a.setValue(0.5); return undefined; } // i Glass står ikonet rolig: én flamme per rad som blafrer er støy
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 520 + (streak % 5) * 40, useNativeDriver: true }),
      Animated.timing(a, { toValue: 0, duration: 640, useNativeDriver: true })
    ]));
    loop.start(); return () => loop.stop();
  }, [quiet]);
  return (
    <Animated.Image source={C.glass ? GLASS_IC.flame : flameFor(streak)} resizeMode="contain" style={{ width: C.glass ? size + 4 : size, height: C.glass ? size + 4 : size,
      transform: [{ scaleY: a.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.1] }) }, { rotate: a.interpolate({ inputRange: [0, 1], outputRange: ['-5deg', '5deg'] }) }] }} />
  );
}

function CheckBtn({ done, onPress, label, color }) {
  const s = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (done && !still()) Animated.sequence([Animated.spring(s, { toValue: 1.25, useNativeDriver: true, speed: 40, bounciness: 12 }), Animated.spring(s, { toValue: 1, useNativeDriver: true })]).start();
  }, [done]);
  return (
    <Press onPress={onPress} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={label}>
      {C.glass ? (
        <Animated.View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', transform: [{ scale: s }] }}>
          {done ? <Image source={GLASS_IC.check} style={{ width: 38, height: 38 }} resizeMode="contain" />
            : <View style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: C.dark ? 'rgba(255,255,255,0.35)' : 'rgba(120,110,210,0.35)', backgroundColor: C.dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={15} color={C.dark ? 'rgba(255,255,255,0.4)' : 'rgba(110,100,200,0.45)'} stroke={2.6} /></View>}
        </Animated.View>
      ) : (
      <Animated.View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: done ? 0 : 2, borderColor: color, backgroundColor: done ? color : 'transparent', transform: [{ scale: s }] }}>
        <Icon name="check" size={16} color={done ? '#FFFFFF' : color} stroke={3} />
      </Animated.View>
      )}
    </Press>
  );
}

/** Statistikk for én vane: beste rekke, andel siste 30 dager, totalt, beste ukedag og et 15-ukers aktivitetskart. */
function habitStats(h, t) {
  let best = 0, run = 0, on = 0, done = 0, total = 0;
  const dow = [0, 0, 0, 0, 0, 0, 0], dowOn = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 365; i >= 0; i--) {
    const k = addDays(t, -i);
    const n = (h.log || {})[k] || 0;
    if (n && habitDone(h, k)) total++;
    if (!habitOn(h, k)) continue;
    const d = habitDone(h, k);
    if (d) { run++; best = Math.max(best, run); } else if (k !== t) run = 0;
    if (i < 30) { on++; if (d) done++; }
    if (i < 84) { const w = (new Date(k + 'T12:00:00').getDay() + 6) % 7; dowOn[w]++; if (d) dow[w]++; }
  }
  let bd = -1, bv = -1;
  dow.forEach((v, i) => { const r = dowOn[i] ? v / dowOn[i] : -1; if (r > bv) { bv = r; bd = i; } });
  // 15 uker, kolonne = uke, rad = ukedag (man–søn)
  const start = addDays(weekStart(t), -14 * 7);
  const grid = [];
  for (let w = 0; w < 15; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const k = addDays(start, w * 7 + d);
      col.push({ k, future: k > t, on: habitOn(h, k), v: Math.min(1, ((h.log || {})[k] || 0) / habitTarget(h, k)), today: k === t });
    }
    grid.push(col);
  }
  return { best, rate: on ? Math.round((done / on) * 100) : 0, total, bestDow: bv > 0 ? bd : -1, bestDowPct: Math.round(bv * 100), grid };
}

const DOWN = ['mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag', 'søndag'];

function Heatmap({ grid, color, soft }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      <View style={{ gap: 4, marginRight: 2 }}>
        {LET.map((l, i) => <Txt key={i} style={{ height: 13, fontSize: C.glass ? 10.5 : 9, lineHeight: 13, color: C.muted, opacity: i % 2 ? 0 : 1 }}>{l}</Txt>)}
      </View>
      {grid.map((col, w) => (
        <View key={w} style={{ flex: 1, gap: 4 }}>
          {col.map(c => (
            <View key={c.k} style={{ height: 13, borderRadius: 4,
              backgroundColor: c.future ? 'transparent' : !c.on ? C.ghost : c.v >= 1 ? color : c.v > 0 ? soft : C.ghost,
              borderWidth: c.today ? 1.5 : 0, borderColor: color }} />
          ))}
        </View>
      ))}
    </View>
  );
}

export default function HabitsScreen() {
  const { state, A } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(null);
  const { width: winW } = useWindowDimensions();
  const two = C.glass && winW >= 760;
  const [overview, setOverview] = useState(two); // brettet ut er det plass til uka fra start
  const t = todayKey();
  const ws = weekStart(t);
  const today = state.habits.filter(h => habitOn(h, t));
  const doneN = today.filter(h => habitDone(h, t)).length;
  const streaks = state.habits.map(h => habitStreak(h));
  const best = Math.max(0, ...streaks);
  const kb = useKeyboard(), bottomPad = kb ? kb + 6 : Math.max(insets.bottom, 10) + TAB_H + 16;
  const anim = fn => { LayoutAnimation.configureNext(EASE); fn(); };
  const mood = (state.mood || {})[t] || 0;
  const isOff = state.habits.length > 0 && state.habits.every(h => (h.off || []).indexOf(t) >= 0);

  // Ukesoversikt: andel av planlagte vane-dager som er gjort denne uka
  let wOn = 0, wDone = 0;
  state.habits.forEach(h => { for (let d = 0; d < 7; d++) { const k = addDays(ws, d); if (k > t || !habitOn(h, k)) continue; wOn++; if (habitDone(h, k)) wDone++; } });
  const nameW = two ? 150 : C.glass ? 104 : 92;
  const weekPct = wOn ? Math.round((wDone / wOn) * 100) : 0;

  return (
    <View style={{ flex: 1, paddingTop: insets.top + 10, paddingBottom: bottomPad }}>
      <View style={{ paddingHorizontal: 22, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Label>Uke {isoWeek(new Date())}</Label>
          <Txt w="x" style={{ fontSize: C.glass ? 34 : 32, letterSpacing: C.glass ? -1.2 : -1.1, marginTop: C.glass ? 3 : 4 }}>Vaner</Txt>
        </View>
        <Press onPress={() => anim(() => setOverview(v => !v))} accessibilityLabel="Vis ukeoversikt" style={[st.chipBg, { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, paddingRight: 12, height: 44, borderRadius: 22, marginBottom: 2 }]}>
          <Ring size={32} stroke={4} pct={today.length ? doneN / today.length : 0}>{C.glass ? null : <Txt w="x" style={{ fontSize: 10 }}>{doneN}</Txt>}</Ring>
          <Txt w="b" style={{ fontSize: 13 }}>{doneN}/{today.length}</Txt>
          {best >= 2 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><Flame streak={best} size={16} /><Txt w="b" style={{ fontSize: 13 }}>{best}</Txt></View> : null}
          <Icon name={overview ? 'up' : 'down'} size={14} color={C.muted} />
        </Press>
      </View>

      <ScrollView style={[{ flex: 1, marginTop: 14 }, C.glass && { marginHorizontal: 8, borderRadius: 26 }]} contentContainerStyle={{ paddingHorizontal: C.glass ? 8 : 16, paddingBottom: 20, gap: C.glass ? 12 : 8 }} keyboardShouldPersistTaps="handled">
        <Glass style={C.glass ? { padding: 16, gap: 12 } : { padding: 12, gap: 10, backgroundColor: C.glassLo }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt w="b" style={{ flexShrink: 1, fontSize: C.glass ? 15 : 13 }}>{mood ? 'Formen i dag' : 'Hvordan er formen i dag?'}</Txt>
            <Press onPress={() => A.dayOff(t, !isOff)} hitSlop={6} style={[st.chipBg, { height: 28, paddingHorizontal: 10, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 5 }, isOff && { backgroundColor: C.accentSoft }]}>
              <Icon name="moon" size={12} color={isOff ? C.accentText : C.muted} stroke={2.2} />
              <Txt w="b" style={{ fontSize: 11.5, color: isOff ? C.accentText : C.muted }}>{isOff ? 'Fri-dag · angre' : 'Ta fri i dag'}</Txt>
            </Press>
          </View>
          <View style={C.glass ? { flexDirection: 'row', borderRadius: 24, backgroundColor: C.ghost } : { flexDirection: 'row', gap: 6 }}>
            {MOODS.map((m, i) => (
              <Press key={i} onPress={() => A.setMood(t, mood === i + 1 ? 0 : i + 1)} accessibilityLabel={'Form ' + (i + 1) + ' av 5'}
                style={[{ flex: 1, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, C.glass && { height: 48, borderRadius: 24 }, mood === i + 1 ? { backgroundColor: C.accentSoft, borderWidth: C.glass ? 0 : 2, borderColor: C.accent } : C.glass ? null : st.chipBg]}>
                {C.glass ? <Image source={MOOD_IMG[i]} style={{ width: mood === i + 1 ? 38 : 34, height: mood === i + 1 ? 38 : 34, opacity: mood && mood !== i + 1 ? 0.5 : 1 }} />
                  : <Txt style={{ fontSize: 22, opacity: mood && mood !== i + 1 ? 0.45 : 1 }}>{m}</Txt>}
              </Press>
            ))}
          </View>
          {isOff ? <Txt style={{ fontSize: 12, color: C.muted }}>Vanene gjelder ikke i dag, og rekkene dine brytes ikke.</Txt> : null}
        </Glass>

        {overview && (!C.glass || state.habits.length) ? (
          <FadeIn>
            <Glass style={C.glass ? { padding: 18, gap: 18, marginBottom: 4 } : { padding: 14, gap: 12, marginBottom: 4 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {[[weekPct + '%', 'denne uka'], [String(best), 'lengste rekke'], [doneN + '/' + today.length, 'i dag']].map(([v, l]) => (
                  <View key={l} style={C.glass ? { flex: 1 } : { flex: 1, padding: 10, borderRadius: 16, backgroundColor: C.card }}>
                    {C.glass ? <CountUp id={'h' + l} value={parseInt(v, 10)} fmt={x => v.replace(/^\d+/, x)} style={{ fontSize: 26, letterSpacing: -0.8 }} /> : <Txt w="x" style={{ fontSize: 20 }}>{v}</Txt>}
                    <Txt style={{ fontSize: C.glass ? 13 : 11.5, color: C.muted }}>{l}</Txt>
                  </View>
                ))}
              </View>
              <View style={{ gap: 7 }}>
                <View style={{ flexDirection: 'row', paddingLeft: nameW }}>
                  {LET.map((l, d) => <Txt key={d} w="s" style={{ flex: 1, textAlign: 'center', fontSize: C.glass ? 11.5 : 10.5, color: addDays(ws, d) === t ? C.text : C.muted }}>{l}</Txt>)}
                </View>
                {state.habits.map(h => {
                  const hc = habitHue(h);
                  return (
                    <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Txt w={C.glass ? 'm' : 's'} numberOfLines={1} style={{ width: nameW, fontSize: C.glass ? 13 : 12 }}>{h.name}</Txt>
                      {LET.map((l, d) => {
                        const k = addDays(ws, d), dn = habitDone(h, k), onDay = habitOn(h, k);
                        return (
                          <View key={d} style={{ flex: 1, alignItems: 'center' }}>
                            <View style={{ width: C.glass ? (k > t || !onDay ? 6 : 24) : 16, height: C.glass ? (k > t || !onDay ? 6 : 24) : 16, marginVertical: C.glass && (k > t || !onDay) ? 9 : 0, borderRadius: C.glass ? (k > t || !onDay ? 3 : 12) : 5, ...(C.glass && dn ? { boxShadow: 'inset 0px 2px 3px rgba(255,255,255,0.55)' } : null), backgroundColor: dn ? hc.c : !onDay ? 'transparent' : k > t ? (C.glass ? C.gap : C.ghost) : hc.soft, borderWidth: k === t && !dn ? 1.5 : 0, borderColor: hc.c }} />
                          </View>
                        );
                      })}
                    </View>
                  );
                })}
              </View>
            </Glass>
          </FadeIn>
        ) : null}

        {!state.habits.length ? (
          <Glass style={{ padding: 22, alignItems: 'center', gap: 6 }}>
            <Image source={IMG.ill.habits} style={{ width: 140, height: 140 }} resizeMode="contain" />
            <Txt w="x" style={{ fontSize: 16 }}>Ingen vaner ennå</Txt>
            <Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>Skriv en nederst, f.eks. «Trening 45 min kl 7 hverdager».</Txt>
            {C.glass ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 10 }}>{['Drikk vann', 'Trening kl 7', 'Les 20 min'].map(l => <Chip key={l} icon="plus" label={l} onPress={() => { haptic('success'); anim(() => A.addHabit(l)); }} />)}</View> : null}
          </Glass>
        ) : null}

        <Columns wide={two} gap={10} left={state.habits.map((h, i) => i).filter(i => i % 2 === 0)}>{state.habits.map((h, i) => {
          const done = habitDone(h, t), on = habitOn(h, t), n = (h.log || {})[t] || 0;
          const hc = habitHue(h);
          const isOpen = open === h.id;
          const multi = isMulti(h), slots = multi ? habitSlots(h, t) : [];
          const sub = [h.at != null && !multi ? clock(h.at) : null, h.target > 1 ? h.target + ' ' + (h.unit || 'ganger') : null, h.repeat ? repeatLabel(h.repeat) : null, !on ? 'fri i dag' : null].filter(Boolean).join(' · ');
          const stats = isOpen ? habitStats(h, t) : null;
          return (
            <FadeIn key={h.id} delay={i * 30}>
              <Press scale={0.985} onPress={() => anim(() => setOpen(isOpen ? null : h.id))} onLongPress={() => { haptic('medium'); nav.open('habit', h.id); }} delayLongPress={350}
                accessibilityLabel={h.name + (isOpen ? ', skjul detaljer' : ', vis detaljer')}
                style={[st.glass, { padding: C.glass ? 12 : 10, paddingRight: 12, minHeight: C.glass ? 68 : undefined, justifyContent: 'center', borderRadius: C.glass ? 24 : 20, opacity: on || C.glass ? 1 : 0.65 }, C.glass && !on && { backgroundColor: 'transparent', boxShadow: undefined }, isOpen && { backgroundColor: C.cardStrong, borderColor: hc.mid, padding: 12 }]}>
                {isOpen ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: C.glass ? 24 : 20, backgroundColor: hc.soft }} /> : null}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  {h.target > 1 ? (
                    C.glass ? <Ring size={42} stroke={3.5} pct={n / h.target} color={hc.c} track={hc.soft}><Tile icon={h.icon || 'leaf'} src={actImage(h.name)} color={hc.c} size={24} /></Ring>
                    : <Ring size={38} stroke={3.5} pct={n / h.target} color={hc.c} track={hc.soft}><Icon name={h.icon || 'leaf'} size={16} color={hc.c} stroke={2.2} /></Ring>
                  ) : C.glass ? <View style={{ width: 42, alignItems: 'center' }}><Tile icon={h.icon || 'leaf'} src={actImage(h.name)} color={hc.c} size={36} /></View> : <Tile icon={h.icon || 'leaf'} src={actImage(h.name)} color={hc.c} size={38} />}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt w="b" numberOfLines={1} style={{ fontSize: 15, color: done || (C.glass && !on) ? C.muted : C.text }}>{h.name}</Txt>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 }}>
                      {streaks[i] >= 2 ? <><Flame streak={streaks[i]} size={14} /><Txt w="b" style={{ fontSize: 12 }}>{streaks[i]}</Txt>{sub ? <Txt style={{ fontSize: 12, color: C.muted }}> · </Txt> : null}</> : null}
                      {sub ? <Txt numberOfLines={1} style={{ flexShrink: 1, fontSize: 12, color: C.muted }}>{sub}</Txt> : streaks[i] < 2 ? <Txt style={{ fontSize: 12, color: C.muted }}>Start en rekke i dag</Txt> : null}
                    </View>
                  </View>
                  {h.target > 1 ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Txt w="x" style={{ fontSize: C.glass ? 15 : 14, fontVariant: ['tabular-nums'], color: done ? (C.glass ? hc.t : hc.c) : C.text }}>{n}/{h.target}</Txt>
                      {multi ? null : <Press onPress={() => { A.habitSet(h.id, t, n + stepOf(h)); haptic(n + stepOf(h) >= h.target ? 'success' : 'light'); }} hitSlop={6} accessibilityLabel={'Legg til ' + stepOf(h)}
                        style={[{ width: 36, height: 36, borderRadius: 18, backgroundColor: hc.c, alignItems: 'center', justifyContent: 'center' }, C.glass && st.ink]}>
                        <Sheen r={18} />
                        <Icon name="plus" size={16} color="#FFFFFF" stroke={2.6} />
                      </Press>}
                    </View>
                  ) : (
                    <CheckBtn done={done} color={hc.c} label={(done ? 'Angre ' : 'Fullfør ') + h.name} onPress={() => { A.habitSet(h.id, t, done ? 0 : 1); haptic(done ? 'light' : 'success'); }} />
                  )}
                </View>

                {multi && on ? <SlotPills slots={slots} hc={hc} name={h.name} onPress={x => A.habitSlot(h.id, t, x.id, !x.done)} /> : null}
                {isOpen ? (
                  <View style={{ marginTop: 14, gap: 14 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      {LET.map((l, d) => {
                        const k = addDays(ws, d), dn = habitDone(h, k), past = k < t, isT = k === t, onDay = habitOn(h, k);
                        return (
                          <Press key={d} disabled={k > t || !onDay} onPress={() => { A.habitSet(h.id, k, dn ? 0 : habitTarget(h, k)); haptic('select'); }} style={{ alignItems: 'center', gap: 4, width: 36 }} accessibilityLabel={l + (dn ? ' gjort' : '')}>
                            <Txt w={isT ? 'x' : 's'} style={{ fontSize: 10.5, color: isT ? hc.c : C.muted }}>{l}</Txt>
                            <View style={[{ width: 34, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
                              dn ? { backgroundColor: hc.c } : !onDay ? { borderWidth: 1, borderColor: C.faint } : isT ? { borderWidth: 2, borderColor: hc.c, backgroundColor: C.cardStrong } : past ? { backgroundColor: C.card } : { borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.checkOff }]}>
                              {dn ? <Icon name="check" size={14} color="#FFFFFF" stroke={3} /> : <Txt w="b" style={{ fontSize: 12, color: past && onDay ? C.muted : C.text }}>{new Date(k + 'T12:00:00').getDate()}</Txt>}
                            </View>
                          </Press>
                        );
                      })}
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {[['flame', String(streaks[i]), 'dager på rad'], ['star', String(stats.best), 'beste rekke'], ['chart', stats.rate + '%', 'siste 30 d'], ['check', String(stats.total), 'totalt']].map(([ic, v, l]) => (
                        <View key={l} style={{ flex: 1, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 16, backgroundColor: C.cardStrong, alignItems: 'center', gap: 2 }}>
                          <Icon name={ic} size={14} color={hc.c} stroke={2.3} />
                          <Txt w="x" style={{ fontSize: 18, letterSpacing: -0.4 }}>{v}</Txt>
                          <Txt numberOfLines={1} style={{ fontSize: 10.5, color: C.muted }}>{l}</Txt>
                        </View>
                      ))}
                    </View>
                    {h.target > 1 ? (
                      <View style={{ padding: 12, borderRadius: 16, backgroundColor: C.cardStrong, gap: 8 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Txt w="b" style={{ fontSize: 12.5 }}>Siste 14 dager</Txt>
                          <Txt style={{ fontSize: 12, color: C.muted }}>snitt {fmtNum(avg14(h, t))} {h.unit || ''}</Txt>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 56 }}>
                          {last14(h, t).map(d => (
                            <View key={d.k} style={{ flex: 1, height: Math.max(3, Math.min(1, d.v / Math.max(1, h.target)) * 50), borderRadius: 3, backgroundColor: d.v >= h.target ? hc.c : d.v > 0 ? hc.mid : C.faint }} />
                          ))}
                        </View>
                        {multi ? null : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          {stepChoices(h).map(v => <Chip key={v} small label={'+' + fmtNum(v)} onPress={() => { A.habitSet(h.id, t, n + v); haptic('light'); }} />)}
                          <Chip small label="Nullstill i dag" onPress={() => A.habitSet(h.id, t, 0)} />
                        </View>}
                      </View>
                    ) : null}
                    <View style={{ padding: 12, borderRadius: 16, backgroundColor: C.cardStrong, gap: 10 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Txt w="b" style={{ fontSize: 12.5 }}>Siste 15 uker</Txt>
                        {stats.bestDow >= 0 ? <Txt style={{ fontSize: 12, color: C.muted }}>Sterkest på {DOWN[stats.bestDow]} · {stats.bestDowPct}%</Txt> : null}
                      </View>
                      <Heatmap grid={stats.grid} color={hc.c} soft={hc.mid} />
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {h.target > 1 && !multi ? <Mini icon="x" label="En mindre" onPress={() => A.habitSet(h.id, t, n - 1)} /> : null}
                      <Mini icon="rotate" label="Gjorde i går" onPress={() => { A.habitSet(h.id, addDays(t, -1), habitTarget(h, addDays(t, -1))); haptic('success'); }} />
                      <Mini icon="settings" label="Rediger" onPress={() => nav.open('habit', h.id)} />
                    </View>
                  </View>
                ) : null}
              </Press>
            </FadeIn>
          );
        })}</Columns>
        {state.habits.length ? <Txt style={{ fontSize: 11.5, color: C.muted, textAlign: 'center', marginTop: 4 }}>Trykk for uke og statistikk · hold for å redigere</Txt> : null}
      </ScrollView>
      <Composer mode="habit" placeholder={C.glass && winW < 600 ? 'Ny vane … f.eks. Tur kl 7 og 20' : 'Ny vane … f.eks. Tur med hunden kl 7 og 20'} onSubmit={txt => { LayoutAnimation.configureNext(EASE); A.addHabit(txt); }} />
    </View>
  );
}

/** Dagens klokkeslett for en vane med flere: ett trykk per gang. */
function SlotPills({ slots, hc, name, onPress }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginLeft: C.glass ? 48 : 50 }}>
      {slots.map(x => (
        <Press key={x.id} onPress={() => onPress(x)} hitSlop={4} accessibilityRole="checkbox" accessibilityState={{ checked: x.done }} accessibilityLabel={name + ' ' + clock(x.at)}
          style={[{ flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingLeft: 7, paddingRight: 14, borderRadius: 20 }, x.done ? { backgroundColor: hc.soft } : st.chipBg]}>
          <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: x.done ? hc.c : 'transparent', borderWidth: x.done ? 0 : 1.5, borderColor: C.checkOff }}>{x.done ? <Icon name="check" size={13} color="#FFFFFF" stroke={3} /> : null}</View>
          <Txt w="b" style={{ fontSize: 13.5, fontVariant: ['tabular-nums'], color: x.done ? C.muted : C.text }}>{clock(x.at)}</Txt>
        </Press>
      ))}
    </View>
  );
}

function Mini({ icon, label, onPress }) {
  return (
    <Press onPress={onPress} accessibilityLabel={label} style={{ height: 32, paddingHorizontal: 12, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.ghost }}>
      <Icon name={icon} size={13} color={C.text} stroke={2.2} />
      <Txt w="b" style={{ fontSize: 12 }}>{label}</Txt>
    </Press>
  );
}
