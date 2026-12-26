import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, LayoutAnimation, PanResponder, View } from 'react-native';
import { C, habitHue, projHue, solidShadow } from '../theme';
import Icon from '../components/Icon';
import { Btn, Chip, Press, Sheet, Txt, st, Tile } from '../components/ui';
import { GlassBar, GlassFill } from '../components/Charts';
import { celebrate } from '../components/Celebrate';
import { useStore } from '../store';
import { useNav } from '../nav';
import { planDay } from '../logic/plan';
import { estimateFor } from '../logic/learn';
import { backlog, reviewWeek, weekSummary } from '../logic/week';
import { DAYN, LET, addDays, clock, dayTitle, fmtDur, fromKey, isoWeek, shortDate, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';
import { IMG } from '../assets';

const EASE = { duration: 240, create: { type: 'easeInEaseOut', property: 'opacity' }, update: { type: 'spring', springDamping: 0.85 }, delete: { type: 'easeInEaseOut', property: 'opacity' } };

/**
 * Morgengjennomgang: sveip gjennom det som henger igjen fra tidligere og dagens oppgaver.
 * Høyre = gjør i dag · venstre = i morgen · knapper for innboks og slett.
 */
const SEEN = { day: null, ids: [] };
export function MorningSheet() {
  const { state, A, events } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'morning';
  const t = todayKey(), tm = addDays(t, 1);
  const [seen, setSeen] = useState([]);
  const [startN, setStartN] = useState(0);
  const P = visible ? planDay(state, t, { events }) : null;
  const late = visible ? backlog(state, t, 365) : [];
  const all = P ? late.concat(P.placed.filter(x => !x.done)) : [];
  const queue = all.filter(x => seen.indexOf(x.id) < 0);
  const card = queue[0];
  const x = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const cardRef = useRef(card); cardRef.current = card;

  // Lukker du og åpner igjen samme dag, fortsetter du der du slapp
  useEffect(() => { SEEN.ids = SEEN.day === t ? SEEN.ids.concat(seen.filter(i => SEEN.ids.indexOf(i) < 0)) : seen; SEEN.day = t; }, [seen]);
  useEffect(() => { if (visible) { const before = SEEN.day === t ? SEEN.ids : []; setSeen(before); setStartN(all.length); x.setValue(0); fade.setValue(1); } }, [visible]);
  useEffect(() => { if (visible && !card && startN > 0 && state.settings.morningDone !== t) A.setSetting('morningDone', t); }, [visible, !card, startN]);

  const act = kind => {
    const c = cardRef.current; if (!c) return;
    const done = () => {
      x.setValue(0); fade.setValue(1);
      if (kind === 'today') { if (c.date !== t) A.place(c.id, t); }
      else if (kind === 'tomorrow') A.place(c.id, tm);
      else if (kind === 'inbox') A.place(c.id, null);
      else if (kind === 'delete') A.deleteTask(c.id);
      setSeen(s => s.concat([c.id]));
      haptic(kind === 'today' ? 'light' : 'medium');
    };
    if (kind === 'today' || kind === 'tomorrow') Animated.timing(x, { toValue: kind === 'today' ? 420 : -420, duration: 190, useNativeDriver: true }).start(done);
    else Animated.timing(fade, { toValue: 0, duration: 160, useNativeDriver: true }).start(done);
  };
  const actRef = useRef(act); actRef.current = act;
  const pr = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (e, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderMove: (e, g) => x.setValue(g.dx),
    onPanResponderRelease: (e, g) => { if (g.dx > 100) actRef.current('today'); else if (g.dx < -100) actRef.current('tomorrow'); else Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(); },
    onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start()
  }), []);

  const isLate = card && card.date < t;
  const est = card ? estimateFor(state, card.title, { exceptId: card.id, tplId: card.tplId }) : null;
  const showEst = est && Math.abs(est.min - card.min) >= 10;
  const pc = card && card.project ? projHue(state, card.project) : null;
  const first = P ? P.placed.find(p => !p.done) : null;
  const over = P && P.free < 0;
  const stepN = startN - queue.length;

  return (
    <Sheet visible={visible} onClose={nav.close} title="God morgen" header={<Image source={IMG.ill.planned} style={{ width: 104, height: 104, alignSelf: 'center' }} resizeMode="contain" />}>
      {P ? (
        <>
          <Txt style={{ fontSize: 13, color: C.muted, marginTop: -8 }}>
            I dag: {P.placed.filter(p => !p.done).length} oppgaver · {fmtDur(P.total - P.doneMin)} · {over ? fmtDur(-P.free) + ' for mye' : fmtDur(P.free) + ' ledig'}
          </Txt>
          {card ? (
            <>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {all.slice(0, 24).map((q, i) => <View key={q.id} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < stepN ? C.accent : C.faint }} />)}
              </View>
              <View style={{ height: 222, justifyContent: 'center' }}>
                {queue[1] ? <View style={[st.field, { position: 'absolute', left: 14, right: 14, height: 180, top: 34, opacity: 0.6 }]} /> : null}
                <Animated.View {...pr.panHandlers} style={[{ height: 196, borderRadius: 26, backgroundColor: C.solid, padding: 20, justifyContent: 'space-between', ...solidShadow, shadowOpacity: 0.15 },
                  { opacity: fade, transform: [{ translateX: x }, { rotate: x.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-8deg', '0deg', '8deg'] }) }] }]}>
                  <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 16, top: 16, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: C.accent, opacity: x.interpolate({ inputRange: [0, 90], outputRange: [0, 1], extrapolate: 'clamp' }) }}>
                    <Txt w="x" style={{ fontSize: 12, color: '#FFFFFF' }}>I DAG</Txt>
                  </Animated.View>
                  <Animated.View pointerEvents="none" style={{ position: 'absolute', right: 16, top: 16, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: C.alt, opacity: x.interpolate({ inputRange: [-90, 0], outputRange: [1, 0], extrapolate: 'clamp' }) }}>
                    <Txt w="x" style={{ fontSize: 12, color: '#FFFFFF' }}>I MORGEN</Txt>
                  </Animated.View>
                  <View style={{ gap: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9, backgroundColor: isLate ? 'rgba(211,38,58,0.12)' : C.accentSoft }}>
                        <Txt w="b" style={{ fontSize: 11.5, color: isLate ? C.imp : C.accentText }}>{isLate ? 'Henger igjen fra ' + dayTitle(card.date).toLowerCase() : 'Planlagt ' + clock(card.s)}</Txt>
                      </View>
                      <Txt style={{ fontSize: 12, color: C.muted }}>{fmtDur(card.min)}</Txt>
                      {pc ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: pc.c }} /><Txt style={{ fontSize: 12, color: C.muted }}>{card.project}</Txt></View> : null}
                      {card.imp ? <Icon name="flag" size={13} color={C.imp} stroke={2.4} /> : null}
                    </View>
                    <Txt w="x" numberOfLines={2} style={{ fontSize: 22, letterSpacing: -0.4 }}>{card.title}</Txt>
                    {showEst ? (
                      <Press onPress={() => { A.patch(card.id, { min: est.min }); haptic('select'); }} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 28, borderRadius: 14, backgroundColor: C.ghost }}>
                        <Icon name="spark" size={12} color={C.accent} stroke={2.4} />
                        <Txt w="b" style={{ fontSize: 12 }}>Pleier å ta {fmtDur(est.min)} · bruk</Txt>
                      </Press>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Txt w="b" style={{ fontSize: 12, color: C.muted }}>← I morgen</Txt>
                    <Txt w="b" style={{ fontSize: 12, color: C.muted }}>{queue.length} igjen</Txt>
                    <Txt w="b" style={{ fontSize: 12, color: C.accent }}>I dag →</Txt>
                  </View>
                </Animated.View>
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Btn label="I morgen" kind="soft" icon="move" onPress={() => act('tomorrow')} style={{ flex: 1 }} />
                <Btn label="Gjør i dag" icon="check" onPress={() => act('today')} style={{ flex: 1 }} />
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                <Chip small icon="inbox" label="Innboks" onPress={() => act('inbox')} />
                <Chip small icon="flag" label={card.imp ? 'Ikke viktig' : 'Viktig'} onPress={() => { A.patch(card.id, { imp: !card.imp }); haptic('select'); }} />
                <Chip small icon="trash" label="Slett" onPress={() => act('delete')} />
                {queue.length > 1 ? <Chip small icon="check" label="Resten er greit" onPress={() => { haptic('success'); setSeen(s => s.concat(queue.map(q => q.id))); }} /> : null}
              </View>
            </>
          ) : (
            <View style={{ alignItems: 'center', gap: 10, paddingVertical: 6 }}>
              <Txt w="x" style={{ fontSize: 19 }}>{P.placed.some(p => !p.done) ? 'Dagen er klar' : 'Ingenting på planen i dag'}</Txt>
              <Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center', lineHeight: 19 }}>
                {over ? 'Du har ' + fmtDur(-P.free) + ' mer enn dagen rommer. Flytt noe til i morgen, eller la meg prioritere det viktigste først.'
                  : first ? 'Første oppgave er ' + first.title + ' kl. ' + clock(first.s) + '. Ferdig ca. ' + clock(P.end) + '.' : 'Legg til en oppgave, eller hent noe fra innboksen.'}
              </Txt>
              {first ? (
                <View style={{ alignSelf: 'stretch', gap: 8 }}>
                  <Btn label="Legg opp dagen smart" icon="wand" onPress={() => { A.setDay(t, { smart: true }); celebrate('sparkle'); nav.setDate(t); nav.setTab('day'); nav.close(); }} />
                  <Btn label={'Start: ' + first.title} kind="soft" icon="play" onPress={() => { A.focusTask(first.id); nav.close(); }} />
                </View>
              ) : <Btn label="Lukk" kind="soft" onPress={nav.close} />}
            </View>
          )}
        </>
      ) : null}
    </Sheet>
  );
}

function Delta({ v, unit, good = 1 }) {
  if (v == null || !isFinite(v) || v === 0) return <Txt style={{ fontSize: 11, color: C.muted }}>som forrige uke</Txt>;
  const up = v > 0, ok = (up ? 1 : -1) * good > 0;
  return <Txt w="b" style={{ fontSize: 11, color: ok ? C.okText : C.imp }}>{up ? '▲ ' : '▼ '}{unit === 'dur' ? fmtDur(Math.abs(v)) : Math.abs(v) + (unit || '')} {up ? 'mer' : 'mindre'}</Txt>;
}

/** Ukesgjennomgang: se uka som gikk mot forrige, og flytt det som ikke ble gjort videre. */
export function WeekReviewSheet() {
  const { state, A } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'weekReview';
  const t = todayKey();
  const ws = visible ? (nav.sheet.id || reviewWeek(t)) : null;
  const cur = useMemo(() => (ws ? { ws, W: weekSummary(state, ws, t), Pv: weekSummary(state, addDays(ws, -7), t) } : null), [state.tasks, state.habits, state.focusLog, ws, t]);
  // Behold siste innhold mens arket glir ut
  const keep = useRef(null);
  if (cur) keep.current = cur;
  if (!keep.current) return null;
  const W = keep.current.W, Pv = keep.current.Pv, wk = keep.current.ws;
  const past = W.we < t;
  const nextMon = past && t > addDays(wk, 7) ? t : addDays(wk, 7);
  const maxMin = Math.max(60, ...W.days.map(d => d.min));
  const ids = W.open.map(x => x.id);
  const anim = fn => { LayoutAnimation.configureNext(EASE); fn(); };
  const d0 = fromKey(wk);
  const finish = () => { A.setSetting('weekReviewDone', wk); haptic('success'); if (W.doneN) celebrate('confetti'); nav.close(); };
  return (
    <Sheet visible={visible} onClose={nav.close} title={past ? 'Uka som gikk' : 'Uka så langt'} header={<Image source={IMG.ill.streak} style={{ width: 104, height: 104, alignSelf: 'center' }} resizeMode="contain" />}>
      <Txt style={{ fontSize: 13, color: C.muted, marginTop: -8 }}>Uke {isoWeek(d0)} · {d0.getDate()}.–{shortDate(W.we)}</Txt>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[['check', C.good, W.doneN + '/' + W.total, 'oppgaver gjort', <Delta key="a" v={W.doneN - Pv.doneN} />],
          ['timer', C.accent, fmtDur(W.focusMin), 'fokus', <Delta key="b" v={Math.round(W.focusMin - Pv.focusMin)} unit="dur" />],
          ['habit', C.amber, W.habitPct == null ? '–' : W.habitPct + '%', 'vaner', W.habitPct == null || Pv.habitPct == null ? null : <Delta key="c" v={W.habitPct - Pv.habitPct} unit=" p.p." />]].map(([ic, col, v, l, delta]) => (
          <View key={l} style={[st.glass, { flex: 1, padding: 12, borderRadius: 18, gap: 3 }]}>
            <Tile icon={ic} color={col} size={24} />
            <Txt w="x" style={{ fontSize: 19, letterSpacing: -0.4 }}>{v}</Txt>
            <Txt style={{ fontSize: 11.5, color: C.muted }}>{l}</Txt>
            {delta}
          </View>
        ))}
      </View>

      <View style={[st.glass, { padding: 14, borderRadius: 20, gap: 10 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt w="b" style={{ fontSize: 13 }}>Arbeid per dag</Txt>
          <Txt style={{ fontSize: 12, color: C.muted }}>{fmtDur(W.doneMin)} totalt</Txt>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 84 }}>
          {W.days.map(d => {
            const best = W.best && W.best.key === d.key;
            return (
              <View key={d.key} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                <Txt w="b" style={{ fontSize: 10, color: best ? C.text : C.muted }}>{d.done || ''}</Txt>
                <View style={{ width: '100%', height: 62, justifyContent: 'flex-end', alignItems: C.glass ? 'center' : 'stretch' }}>
                  {C.glass ? <><GlassBar ghost h={62} width={26} /><GlassBar h={d.min ? Math.max(6, (d.min / maxMin) * 62) : 0} full={62} width={26} sel={best} /></> : <View style={{ height: d.future ? 3 : Math.max(3, (d.min / maxMin) * 62), borderRadius: 5, backgroundColor: d.future ? C.faint : best ? C.accent : C.accentSoft }} />}
                </View>
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {W.days.map((d, i) => <Txt key={d.key} w={d.today ? 'x' : 's'} style={{ flex: 1, textAlign: 'center', fontSize: 11, color: d.today ? C.text : C.muted }}>{LET[i]}</Txt>)}
        </View>
        {W.best ? <Txt style={{ fontSize: 12.5, color: C.muted }}>Beste dag: <Txt w="b" style={{ fontSize: 12.5 }}>{DAYN[fromKey(W.best.key).getDay()]}</Txt> · {W.best.done} oppgaver, {fmtDur(W.best.min)}</Txt> : <Txt style={{ fontSize: 12.5, color: C.muted }}>Ingen oppgaver krysset av denne uka ennå.</Txt>}
        {W.biggest ? <Txt style={{ fontSize: 12.5, color: C.muted }}>Størst: <Txt w="b" style={{ fontSize: 12.5 }}>{W.biggest.title}</Txt> · {fmtDur(W.biggest.actual > 0 ? W.biggest.actual : W.biggest.min)}</Txt> : null}
      </View>

      {W.projects.length ? (
        <View style={[st.glass, { padding: 14, borderRadius: 20, gap: 9 }]}>
          <Txt w="b" style={{ fontSize: 13 }}>Hvor tiden gikk</Txt>
          <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: C.faint }}>
            {W.projects.map(p => <View key={p.name || '_'} style={{ flex: p.min, backgroundColor: p.name ? projHue(state, p.name).c : C.none, marginRight: 2 }}>{C.glass ? <GlassFill vertical c={p.name ? projHue(state, p.name).c : C.none} /> : null}</View>)}
          </View>
          {W.projects.slice(0, 4).map(p => (
            <View key={p.name || '_'} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: p.name ? projHue(state, p.name).c : C.none }} />
              <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>{p.name || 'Uten prosjekt'}</Txt>
              <Txt style={{ fontSize: 12, color: C.muted, fontVariant: ['tabular-nums'] }}>{fmtDur(p.min)}</Txt>
            </View>
          ))}
        </View>
      ) : null}

      {W.habits.some(h => h.on) ? (
        <View style={[st.glass, { padding: 14, borderRadius: 20, gap: 9 }]}>
          <Txt w="b" style={{ fontSize: 13 }}>Vaner</Txt>
          {W.habits.filter(h => h.on).map(h => {
            const hc = habitHue(h);
            return (
              <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Tile icon={h.icon || 'leaf'} color={hc.c} size={22} />
                <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>{h.name}</Txt>
                <View style={{ flexDirection: 'row', gap: 3 }}>
                  {Array.from({ length: h.on }).map((_, i) => <View key={i} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: i < h.done ? hc.c : hc.soft }} />)}
                </View>
                <Txt w="b" style={{ width: 30, textAlign: 'right', fontSize: 12, fontVariant: ['tabular-nums'] }}>{h.done}/{h.on}</Txt>
              </View>
            );
          })}
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <Txt w="b" style={{ fontSize: 13, color: C.muted }}>{W.open.length ? 'Ikke rukket · ' + W.open.length : 'Alt som var planlagt er gjort'}</Txt>
        {W.open.slice(0, 8).map(o => (
          <View key={o.id} style={[st.field, { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
            <View style={{ flex: 1 }}>
              <Txt w="s" numberOfLines={1}>{o.title}</Txt>
              <Txt style={{ fontSize: 11.5, color: C.muted }}>{dayTitle(o.date).toLowerCase()} · {fmtDur(o.min)}</Txt>
            </View>
            <Chip small label="Gjort" onPress={() => anim(() => A.toggleDone(o.id))} />
            <Chip small icon="inbox" onPress={() => anim(() => A.place(o.id, null))} accessibilityLabel="Til innboksen" />
          </View>
        ))}
        {W.open.length > 8 ? <Txt style={{ fontSize: 12, color: C.muted }}>+ {W.open.length - 8} til</Txt> : null}
        {W.open.length ? (
          <View style={{ gap: 8 }}>
            <Btn label={'Finn dager til ' + W.open.length + ' i ' + (past ? 'denne' : 'neste') + ' uka'} icon="wand" onPress={() => anim(() => A.spread(ids, nextMon))} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label={'Alle til ' + (nextMon === t ? 'i dag' : 'mandag')} kind="soft" icon="move" style={{ flex: 1 }} onPress={() => anim(() => A.moveMany(ids, nextMon, nextMon === t ? 'i dag' : 'mandag'))} />
              <Btn label="Til innboksen" kind="soft" icon="inbox" style={{ flex: 1 }} onPress={() => anim(() => A.moveMany(ids, null))} />
            </View>
          </View>
        ) : null}
      </View>

      <Btn label={past ? 'Ferdig – god ny uke!' : 'Ferdig'} icon="check" onPress={finish} />
    </Sheet>
  );
}
