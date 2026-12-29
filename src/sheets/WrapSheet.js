import React, { useEffect, useState } from 'react';
import { Image, LayoutAnimation, View } from 'react-native';
import { C } from '../theme';
import Icon from '../components/Icon';
import { Btn, Chip, FadeIn, Press, Sheet, Txt, artPad, st } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { planDay, tooMuch } from '../logic/plan';
import { addDays, clock, dayTitle, fmtDur, holiday, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';
import { IMG, MOOD_IMG, actImage } from '../assets';

const EASE = LayoutAnimation.Presets.easeInEaseOut;
const MOODS = ['Tung', 'Litt tung', 'Helt grei', 'God', 'Veldig god'];
const Head = ({ children }) => <Txt w="b" style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>{children}</Txt>;

/** Rund av dagen: hva ble gjort, hva skjer med resten, og hva er viktigst i morgen. Tre korte steg i ett ark. */
export function WrapSheet() {
  const { state, A, events, say } = useStore();
  const nav = useNav();
  const kind = nav.sheet && nav.sheet.kind, visible = kind === 'review' || kind === 'evening';
  const t = todayKey(), tm = addDays(t, 1);
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(null);
  useEffect(() => { if (visible) { setStep(kind === 'evening' ? 2 : 0); setOpen(null); } }, [visible, kind]);
  const P = visible ? planDay(state, t, { events }) : null;
  const N = visible ? planDay(state, tm, { events }) : null;
  const done = P ? P.placed.filter(x => x.done) : [];
  const later = P ? P.placed.filter(x => !x.done && x.pinned && x.e > P.now) : [];
  const rest = P ? P.placed.filter(x => !x.done && later.indexOf(x) < 0) : [];
  const ids = rest.map(x => x.id);
  const go = n => { haptic('select'); LayoutAnimation.configureNext(EASE); setStep(n); setOpen(null); };
  const anim = fn => { LayoutAnimation.configureNext(EASE); fn(); };
  const tmr = N ? N.placed.filter(x => !x.done) : [], stars = tmr.filter(x => x.imp).length, over = N && N.free < 0 ? tooMuch(N) : [];
  const finish = () => { if (tmr.length) A.setDay(tm, { smart: true }); haptic('success'); nav.close(); say(tmr.length ? 'Morgendagen er lagt opp. God kveld!' : 'Dagen er rundet av. God kveld!'); };
  const TITLES = ['Rund av dagen', 'Det som er igjen', dayTitle(tm)];
  const img = [IMG.ill.review, IMG.ill.evening, IMG.ill.planned][step];
  const mood = (state.mood || {})[t];
  return (
    <Sheet visible={visible} onClose={nav.close} title={TITLES[step]} art={img}>
      {P ? (
        <>
          <View accessibilityLabel={'Steg ' + (step + 1) + ' av 3'} style={[{ flexDirection: 'row', gap: 6, marginTop: -4 }, artPad()]}>
            {[0, 1, 2].map(i => <Press key={i} onPress={() => go(i)} accessibilityLabel={['I dag', 'Det som er igjen', 'I morgen'][i]} hitSlop={{ top: 14, bottom: 14 }} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= step ? C.accent : C.faint }} />)}
          </View>
          <FadeIn key={step} from={10} style={{ gap: 12 }}>
            {step === 0 ? (
              <>
                <Txt style={{ fontSize: 14, color: C.muted }}>{done.length ? done.length + (done.length === 1 ? ' oppgave' : ' oppgaver') + ' og ' + fmtDur(done.reduce((a, x) => a + (x.actual || x.min), 0)) + ' arbeid er gjort.' : 'Ingenting er krysset av i dag.'}</Txt>
                <Head>Hvordan var dagen?</Head>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  {MOOD_IMG.map((src, i) => <Press key={i} onPress={() => { haptic('select'); A.setMood(t, i + 1); }} accessibilityLabel={MOODS[i]} accessibilityState={{ selected: mood === i + 1 }} style={{ alignItems: 'center', gap: 4, padding: 4, borderRadius: 20, backgroundColor: mood === i + 1 ? C.accentSoft : 'transparent' }}><Image source={src} style={{ width: 50, height: 50, opacity: mood && mood !== i + 1 ? 0.5 : 1 }} /></Press>)}
                </View>
                {done.length ? <Head>Tok noe lengre eller kortere tid? Trykk på det</Head> : null}
                {done.length ? <View style={[st.glass, { backgroundColor: C.cardStrong, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 2 }]}>
                  {done.map((x, i) => { const im = actImage(x.title), on = open === x.id; return (
                    <View key={x.id} style={{ borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
                      <Press scale={0.99} onPress={() => anim(() => setOpen(on ? null : x.id))} accessibilityLabel={x.title + ', ' + fmtDur(x.actual || x.min) + '. Endre tid'} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 48 }}>
                        {im ? <Image source={im} style={{ width: 28, height: 28 }} /> : <Icon name="check" size={18} color={C.accent} />}
                        <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 14.5 }}>{x.title}</Txt>
                        <Txt w="b" style={{ fontSize: 13, color: x.actual && x.actual !== x.min ? C.accentText : C.muted }}>{fmtDur(x.actual || x.min)}</Txt>
                      </Press>
                      {on ? <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', paddingBottom: 12 }}>
                        {[['Som planlagt', x.min], ['Raskere', Math.max(5, Math.round(x.min * 0.15) * 5)], ['+15 m', x.min + 15], ['+30 m', x.min + 30], ['Dobbelt', x.min * 2]].map(([l, v]) => <Chip key={l} small label={l} active={x.actual === v} onPress={() => { haptic('select'); A.setActual(x.id, v, x.date); }} />)}
                      </View> : null}
                    </View>); })}
                </View> : null}
                <Btn label={rest.length ? 'Videre: ' + rest.length + ' igjen' : 'Videre til i morgen'} icon="chevR" onPress={() => go(rest.length ? 1 : 2)} />
              </>
            ) : step === 1 ? (
              <>
                <Txt style={{ fontSize: 14, color: C.muted }}>{rest.length ? 'Velg for alt på én gang, eller ta dem hver for seg.' : 'Ingenting henger igjen fra i dag.'}</Txt>
                {rest.length ? <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  {[['I morgen', 'move', () => A.moveOpen(t, tm)], ['Finn dager', 'spark', () => A.spread(ids, tm)], ['Innboksen', 'inbox', () => A.moveMany(ids, null)], ['Slett alle ' + rest.length, 'trash', () => A.deleteMany(ids)]].map(([l, ic, fn], i) => <Btn key={l} label={i ? l : 'Alt til i morgen'} kind={i ? 'soft' : undefined} icon={ic} style={i ? { flexGrow: 1 } : { width: '100%' }} onPress={() => { anim(fn); go(2); }} />)}
                </View> : null}
                {rest.map(x => (
                  <View key={x.id} style={[st.field, { padding: 12, gap: 10 }]}>
                    <View style={{ flexDirection: 'row', gap: 10 }}><Txt w="s" style={{ flex: 1 }} numberOfLines={1}>{x.title}</Txt><Txt style={{ fontSize: 12.5, color: C.muted }}>{fmtDur(x.len || x.min)}</Txt></View>
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      <Chip small icon="check" label="Gjort" onPress={() => anim(() => A.toggleDone(x.id))} />
                      <Chip small label="I morgen" onPress={() => anim(() => A.moveTask(x.id, tm))} />
                      <Chip small label="Innboks" onPress={() => anim(() => A.moveTask(x.id, null))} />
                      <Chip small label="Slett" danger onPress={() => anim(() => A.deleteTask(x.id))} />
                    </View>
                  </View>
                ))}
                {later.length ? <Txt style={{ fontSize: 13, color: C.muted }}>Blir i kveld: {later.map(x => x.title + ' ' + clock(x.s)).join(', ')}</Txt> : null}
                <Btn label="Videre til i morgen" kind={rest.length ? 'soft' : undefined} icon="chevR" onPress={() => go(2)} />
              </>
            ) : (
              <>
                <Txt style={{ fontSize: 14, color: C.muted }}>{N.off ? 'Du har fri.' : (holiday(tm) ? holiday(tm) + '. ' : '') + (tmr.length ? tmr.length + (tmr.length === 1 ? ' oppgave' : ' oppgaver') + ' · ' + (N.free >= 0 ? fmtDur(N.free) + ' ledig' : fmtDur(-N.free) + ' for mye') : 'Ingenting er lagt inn ennå.')}</Txt>
                {over.length ? <View style={[st.field, { padding: 12, gap: 10 }]}><Txt style={{ fontSize: 13.5, lineHeight: 19 }}>{over.map(x => x.title).slice(0, 2).join(' og ')}{over.length > 2 ? ' og ' + (over.length - 2) + ' til' : ''} får ikke plass.</Txt><Btn label="Finn en annen dag" kind="soft" icon="spark" onPress={() => anim(() => A.spread(over.map(x => x.id), addDays(tm, 1)))} /></View> : null}
                {tmr.length ? <Head>{stars ? 'Viktigst: ' + stars + (stars > 3 ? '. Tre er ofte nok' : '') : 'Hva er viktigst? Trykk på opptil tre'}</Head> : null}
                {tmr.length ? <View style={[st.glass, { backgroundColor: C.cardStrong, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 2 }]}>
                  {tmr.map((x, i) => { const im = actImage(x.title); return (
                    <Press key={x.id} scale={0.99} onPress={() => { haptic('select'); A.patch(x.id, { imp: !x.imp }); }} onLongPress={() => nav.open('task', x.id)} accessibilityLabel={x.title + (x.imp ? ', viktig' : '')} accessibilityState={{ selected: !!x.imp }} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 50, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
                      {im ? <Image source={im} style={{ width: 28, height: 28 }} /> : <View style={{ width: 28 }} />}
                      <View style={{ flex: 1 }}><Txt w={x.imp ? 'b' : 's'} numberOfLines={1} style={{ fontSize: 14.5 }}>{x.title}</Txt><Txt style={{ fontSize: 12, color: C.muted }}>{clock(x.s)} · {fmtDur(x.len || x.min)}</Txt></View>
                      <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: x.imp ? C.accent : C.accentSoft }}><Icon name="star" size={15} color={x.imp ? '#FFFFFF' : C.accentText} /></View>
                    </Press>); })}
                </View> : null}
                <Btn label={tmr.length ? 'Legg opp dagen og avslutt' : 'Ferdig'} icon="check" onPress={finish} />
                <Btn label="Se morgendagen" kind="ghost" onPress={() => { nav.setDate(tm); nav.setTab('day'); nav.close(); }} />
              </>
            )}
          </FadeIn>
        </>
      ) : null}
    </Sheet>
  );
}
