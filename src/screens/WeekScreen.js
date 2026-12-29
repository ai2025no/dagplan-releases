import React, { useMemo, useRef, useState } from 'react';
import { Animated, LayoutAnimation, PanResponder, ScrollView, View, Image, useWindowDimensions } from 'react-native';
import { IMG } from '../assets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassFill } from '../components/Charts';
import { C, TAB_H, projHue } from '../theme';
import Icon from '../components/Icon';
import Composer from '../components/Composer';
import WeekOverview from '../components/WeekOverview';
import InboxList from '../components/InboxList';
import AheadView from '../components/AheadView';
import FollowUp from '../components/FollowUp';
import ProjectsView from '../components/ProjectsView';
import { followUps } from '../logic/pulse';
import { IconBtn, Btn, FadeIn, Glass, Label, Columns, Press, Segmented, st, Txt, Sheen, Tile } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { planDay, nextDays } from '../logic/plan';
import { projectList } from '../logic/model';
import { addDays, clock, dateLabel, dayTitle, fmtDur, isoWeek, shortDate, todayKey, holiday } from '../logic/dates';
import { haptic } from '../native/haptics';
import { useKeyboard } from '../native/keyboard';
import { LAY, guardSwipe } from '../native/motion';

// Sju kort med to grå knapper hver ble støy: i Glass er de tekst med ikon
const QUIET = { height: 32, paddingHorizontal: 6, backgroundColor: 'transparent' };
const SEG = [['week', 'Uke'], ['inbox', 'Innboks'], ['wait', 'Oppfølging'], ['projects', 'Prosjekter']];

export default function WeekScreen() {
  const { state, A, events, say } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width: winW } = useWindowDimensions();
  const two = C.glass && winW >= 760; // brettet ut: to dager i bredden
  const [seg, setSeg] = useState('week');
  const [target, setTarget] = useState(todayKey());
  const [openProj, setOpenProj] = useState(null);
  const days = nextDays(7);
  const plans = useMemo(() => days.map(k => planDay(state, k, { events })), [state, events, nav.tick]);
  const inbox = state.tasks.filter(t => !t.date && !t.repeat && !t.done && !t.someday && !t.waiting).sort((a, b) => (b.imp - a.imp) || (a.order - b.order));
  const someday = state.tasks.filter(t => !t.date && !t.repeat && !t.done && t.someday);
  const waiting = state.tasks.filter(t => t.waiting && !t.done && !t.repeat).sort((a, b) => (a.waiting.since || 0) - (b.waiting.since || 0));
  const dueN = useMemo(() => followUps(state).filter(x => x.late != null && x.late >= 0).length, [state.people, state.tasks]);
  const [showSomeday, setShowSomeday] = useState(false);
  const projects = useMemo(() => projectList(state), [state]);
  const kb = useKeyboard(), bottomPad = kb ? kb + 6 : Math.max(insets.bottom, 10) + TAB_H + 16;
  const view = state.settings.weekView || 'cards';
  const anim = () => LayoutAnimation.configureNext(LAY);

  // ---- Flytt mellom dager: hold på en oppgave og dra den til en dag (eller slipp og velg) ----
  const [drag, setDrag] = useState(null);
  const [hover, setHover] = useState(null);
  const [moving, setMoving] = useState(false);
  const dragRef = useRef(null);
  const rects = useRef({});
  const refs = useRef({});
  const ghost = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const startDrag = (t, from) => {
    haptic('medium');
    dragRef.current = { id: t.id, from, moving: false };
    rects.current = {};
    setHover(null);
    setDrag({ id: t.id, title: t.title, min: t.min, from });
  };
  const endDrag = () => { dragRef.current = null; setDrag(null); setHover(null); setMoving(false); };
  const dropTo = k => {
    const d = dragRef.current; if (!d) return;
    if (k !== d.from) { anim(); A.moveTask(d.id, k === 'inbox' ? null : k); haptic('success'); }
    endDrag();
  };
  const measure = k => { const r = refs.current[k]; if (r && r.measureInWindow) r.measureInWindow((x, y, w, h) => { rects.current[k] = { x, y, w, h }; }); };
  const hit = (px, py) => Object.keys(rects.current).find(k => { const r = rects.current[k]; return px >= r.x && px <= r.x + r.w && py >= r.y - 10 && py <= r.y + r.h + 10; }) || null;
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: () => !!dragRef.current,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e, g) => { if (dragRef.current) dragRef.current.moving = true; setMoving(true); ghost.setValue({ x: g.moveX || g.x0, y: g.moveY || g.y0 }); },
    onPanResponderMove: (e, g) => {
      ghost.setValue({ x: g.moveX, y: g.moveY });
      const k = hit(g.moveX, g.moveY);
      setHover(h => { if (h !== k && k) haptic('select'); return k; });
    },
    onPanResponderRelease: (e, g) => {
      const k = hit(g.moveX, g.moveY);
      if (k) dropTo(k); else if (dragRef.current) dragRef.current.moving = false;
      setHover(null); setMoving(false);
    },
    onPanResponderTerminate: () => { if (dragRef.current) dragRef.current.moving = false; setHover(null); setMoving(false); }
  }), []);

  // Kort/Oversikt: brettet ut står valget på linje med fanene, i stedet for å ta en hel rad
  const viewPick = <Segmented small value={view} onChange={v => { anim(); A.setSetting('weekView', v); haptic('select'); }} options={[['cards', 'Kort', 'list'], ['overview', 'Oversikt', 'chart'], ['ahead', 'Fremover', 'cal']]} />;
  return (
    <View {...pan.panHandlers} style={{ flex: 1, paddingTop: insets.top + 10, paddingBottom: bottomPad }}>
      <View style={{ paddingHorizontal: 22, gap: 12 }}>
        <Label>Uke {isoWeek(new Date())} · {shortDate(days[0])} – {shortDate(days[6])}</Label>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt w="x" style={{ fontSize: C.glass ? 34 : 32, letterSpacing: C.glass ? -1.2 : -1.1, flex: 1, marginTop: C.glass ? -9 : 0 }}>{seg === 'week' ? 'Uka' : seg === 'inbox' ? 'Innboks' : seg === 'wait' ? 'Oppfølging' : 'Prosjekter'}</Txt>
          <View style={{ marginRight: 8 }}><IconBtn name="search" label="Søk" onPress={() => nav.open('search')} /></View>
          <Press onPress={() => { haptic('light'); nav.open('lists'); }} accessibilityLabel="Delte lister" hitSlop={8}
            style={[st.chipBg, { height: 36, paddingHorizontal: 12, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
            <Icon name="users" size={16} color={C.text} />
            <Txt w="b" style={{ fontSize: 12.5 }}>Lister</Txt>
          </Press>
        </View>
        <View style={two ? { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' } : null}>
        <ScrollView {...guardSwipe} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -22 }} contentContainerStyle={{ paddingHorizontal: 22 }}><View style={[st.chipBg, { flexDirection: 'row', alignSelf: 'flex-start', padding: 4, borderRadius: 20 }]}>
          {SEG.map(([k, l]) => (
            <Press key={k} onPress={() => { haptic('select'); anim(); setSeg(k); }} style={[{ height: 32, paddingHorizontal: 14, borderRadius: 16, justifyContent: 'center' }, seg === k && st.ink]}>
              {seg === k ? <Sheen r={16} /> : null}
              <Txt w="b" style={{ fontSize: 12.5, color: seg === k ? '#FFFFFF' : C.text }}>{l}{k === 'inbox' && inbox.length ? ' · ' + inbox.length : k === 'wait' && dueN ? ' · ' + dueN : ''}</Txt>
            </Press>
          ))}
        </View></ScrollView>
        {two && seg === 'week' ? <View style={{ width: 300 }}>{viewPick}</View> : null}
        </View>
      </View>

      <ScrollView style={[{ flex: 1, marginTop: 14 }, C.glass && { marginHorizontal: 8, borderRadius: 26 }]} scrollEnabled={!drag} contentContainerStyle={{ paddingHorizontal: C.glass ? 8 : 16, paddingBottom: 20, gap: 10 }} keyboardShouldPersistTaps="handled">
        {seg === 'week' ? (
          <>
            {two ? null : viewPick}
            {view === 'ahead' ? <AheadView state={state} events={events} nav={nav} wide={two} /> : null}
            {inbox.length && view !== 'ahead' ? (
              <Glass style={C.glass ? { paddingVertical: 10, paddingLeft: 16, paddingRight: 12, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 } : { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                {C.glass ? <Tile icon="wand" color={C.accent} size={32} /> : <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="wand" size={17} color="#FFFFFF" stroke={2.1} /></View>}
                <View style={{ flex: 1 }}>
                  <Txt w="b" style={{ fontSize: 14 }}>{inbox.length} i innboksen</Txt>
                  <Txt style={{ fontSize: 12.5, color: C.muted }}>Fordel dem på hverdager med ledig tid</Txt>
                </View>
                <Btn label="Finn dager" onPress={() => { anim(); A.distribute(); }} style={{ height: 34 }} />
              </Glass>
            ) : null}
            {view === 'ahead' ? null : view !== 'cards' ? (
              <FadeIn>
                <WeekOverview days={days} plans={plans} state={state} onTask={id => nav.open('task', id)} onLong={(t, k) => startDrag(t, k)}
                  onOpenDay={k => { haptic('select'); nav.setDate(k); nav.setTab('day'); }} />
              </FadeIn>
            ) : <Columns wide={two} left={[0, 1, 2]} gap={14}>{days.map((k, i) => {
              const P = plans[i], over = !P.rest && P.free < 0, sel = target === k;
              // Tom dag i Glass: én linje. Da rager dagene med innhold, og hele uka får plass.
              if (C.glass && !P.placed.length) return (
                <FadeIn key={k} delay={i * 40}>
                  <Press scale={0.99} onPress={() => { haptic('select'); setTarget(k); }} accessibilityLabel={'Velg ' + dateLabel(k)}
                    style={[st.glass, { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingLeft: 16, paddingRight: 6, borderRadius: 22, boxShadow: C.shadowRow }, sel && { backgroundColor: C.cardStrong, borderWidth: 1.5, borderColor: C.dark ? '#A79CF0' : '#A99BEA', boxShadow: C.shadowUp }]}>
                    <Txt w="x" numberOfLines={1} style={{ flex: 1, fontSize: 18, letterSpacing: -0.4 }}>{dayTitle(k)} <Txt style={{ fontSize: 13, letterSpacing: 0, color: C.muted }}>{shortDate(k)}</Txt></Txt>
                    <Txt w="b" style={{ fontSize: 13, fontVariant: ['tabular-nums'], color: C.muted }}>{P.off ? 'Fri' : P.rest ? (holiday(k) || 'Helg') : fmtDur(P.free) + ' ledig'}</Txt>
                    <Press onPress={() => { nav.setDate(k); nav.setTab('day'); }} accessibilityRole="button" accessibilityLabel={'Åpne ' + dateLabel(k)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="chevR" size={16} color={C.muted} /></Press>
                  </Press>
                </FadeIn>
              );
              return (
                <FadeIn key={k} delay={i * 40}>
                  <Glass style={[{ padding: 14, gap: 10 }, C.glass && { padding: 16 }, sel && { borderColor: C.accent, borderWidth: 1.5 }, sel && C.glass && { backgroundColor: C.cardStrong, borderColor: C.dark ? '#A79CF0' : '#A99BEA', boxShadow: C.shadowUp }]}>
                    <Press scale={0.99} onPress={() => { haptic('select'); setTarget(k); }} style={{ gap: 8 }} accessibilityLabel={'Velg ' + dateLabel(k)}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Txt w="x" style={{ fontSize: C.glass ? 18 : 16, letterSpacing: C.glass ? -0.4 : 0 }}>{dayTitle(k)} <Txt style={{ fontSize: C.glass ? 13 : 12.5, letterSpacing: 0, color: C.muted }}>{shortDate(k)}</Txt></Txt>
                          {P.D.smart ? <Icon name="wand" size={13} color={C.accent} stroke={2.2} /> : null}
                        </View>
                        <Txt w="b" style={{ fontSize: C.glass ? 13 : 12, fontVariant: C.glass ? ['tabular-nums'] : undefined, color: over ? C.imp : C.muted }}>{P.placed.length} · {P.off ? 'fri' : P.rest ? (holiday(k) || 'helg') : over ? fmtDur(-P.free) + ' for mye' : fmtDur(P.free) + ' ledig'}</Txt>
                      </View>
                      <View style={{ flexDirection: 'row', height: C.glass ? 8 : 6, borderRadius: C.glass ? 4 : 3, overflow: 'hidden', backgroundColor: C.glass ? C.groove : C.faint }}>
                        {P.placed.map(t => <View key={t.id} style={{ width: (Math.min(t.min, P.avail) / Math.max(1, P.avail, P.total)) * 100 + '%', backgroundColor: t.project ? projHue(state, t.project).c : C.accent, opacity: C.glass ? (t.done ? 0.45 : 1) : t.done ? 1 : 0.5, marginRight: 1.5, borderRadius: C.glass ? 3 : 0, overflow: 'hidden' }}>{C.glass ? <GlassFill vertical c={t.project ? projHue(state, t.project).c : C.none} /> : null}</View>)}
                        {over && !C.glass ? <View style={{ flex: 1, backgroundColor: C.imp }} /> : null}
                      </View>
                    </Press>
                    {P.placed.slice(0, 6).map(t => (
                      <Press grow key={t.id} scale={0.98} onPress={() => nav.open('task', t.id)} onLongPress={() => startDrag(t, k)} delayLongPress={280}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: drag && drag.id === t.id ? 0.35 : 1 }}>
                        <Press onPress={() => { anim(); A.toggleDone(t.id); }} hitSlop={10} accessibilityRole="checkbox" accessibilityLabel={'Merk som gjort: ' + t.title} style={{ width: 20, height: 20, borderRadius: 10, overflow: 'hidden', borderWidth: C.glass ? 1.8 : 2, borderColor: t.done ? C.accent : t.imp ? C.imp : t.project ? projHue(state, t.project).c : C.checkOff, backgroundColor: t.done ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                          {t.done ? <Icon name="check" size={11} color="#FFFFFF" stroke={3.4} /> : null}
                        </Press>
                        <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: C.glass ? 14 : 13.5, color: t.done ? C.muted : C.text, textDecorationLine: t.done ? 'line-through' : 'none' }}>{t.title}</Txt>
                        {C.glass ? <><Txt style={{ fontSize: 12.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{clock(t.s)}</Txt><Txt w="b" style={{ minWidth: 40, textAlign: 'right', fontSize: 12.5, fontVariant: ['tabular-nums'], color: t.done ? C.muted : C.text }}>{fmtDur(t.len && !t.done ? t.len : t.min)}</Txt></>
                          : <Txt style={{ fontSize: 12, color: C.muted, fontVariant: ['tabular-nums'] }}>{clock(t.s)} · {fmtDur(t.len && !t.done ? t.len : t.min)}</Txt>}
                      </Press>
                    ))}
                    {P.placed.length > 6 ? <Txt style={{ fontSize: 12, color: C.muted }}>+ {P.placed.length - 6} til</Txt> : null}
                    {i === 0 && P.placed.length && !drag ? <Txt style={{ fontSize: 11.5, color: C.muted }}>Hold på en oppgave for å flytte den til en annen dag</Txt> : null}
                    <View style={C.glass ? { flexDirection: 'row', gap: 18, marginLeft: -6, marginBottom: -6 } : { flexDirection: 'row', gap: 8 }}>
                      <Btn label="Åpne dagen" kind="ghost" icon="chevR" onPress={() => { nav.setDate(k); nav.setTab('day'); }} style={C.glass ? QUIET : { height: 32 }} />
                      {!P.D.smart && P.placed.length ? <Btn label="Planlegg" kind="ghost" icon="spark" onPress={() => { anim(); A.setDay(k, { smart: true }); }} style={C.glass ? QUIET : { height: 32 }} /> : null}
                    </View>
                  </Glass>
                </FadeIn>
              );
            })}</Columns>}
          </>
        ) : null}

        {seg === 'inbox' ? (
          inbox.length ? (
            <>
              <Txt style={{ fontSize: 12.5, color: C.muted, lineHeight: 18, paddingHorizontal: 4 }}>Oppgaver uten dag. Gi dem en dag med ett trykk, eller hold og dra til en dag. Du finner også innboksen fra knappen på Dag.</Txt>
              <InboxList state={state} A={A} nav={nav} tasks={inbox} say={say} onLongPress={t => startDrag(t, 'inbox')}
                nextFree={t => days.slice(1).find((d, n) => plans[n + 1].free >= t.min) || days[1]} />
            </>
          ) : (
            <Glass style={{ padding: 28, alignItems: 'center', gap: 8 }}>
              <Image source={IMG.ill.inboxEmpty} style={{ width: 150, height: 150 }} resizeMode="contain" />
              <Txt w="x" style={{ fontSize: 16 }}>Innboksen er tom</Txt>
              <Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>Skriv ting uten dato her, eller legg «senere» bak en oppgave.</Txt>
            </Glass>
          )
        ) : null}
        {seg === 'inbox' && someday.length ? (
          <View style={{ gap: 8 }}>
            <Press onPress={() => { anim(); setShowSomeday(v => !v); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6, paddingVertical: 6 }}>
              <Icon name="moon" size={15} color={C.muted} />
              <Txt w="b" style={{ flex: 1, fontSize: 13, color: C.muted }}>Kanskje en dag · {someday.length}</Txt>
              <Icon name={showSomeday ? 'up' : 'down'} size={15} color={C.muted} />
            </Press>
            {showSomeday ? someday.map(t => (
              <Glass key={t.id} style={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.glassLo }}>
                <Press grow style={{ flex: 1 }} onPress={() => nav.open('task', t.id)}>
                  <Txt w="s" numberOfLines={1} style={{ fontSize: 14, color: C.muted }}>{t.title}</Txt>
                  <Txt style={{ fontSize: 11.5, color: C.muted }}>{fmtDur(t.min)}{t.project ? ' · #' + t.project : ''}</Txt>
                </Press>
                <Btn label="Til innboks" kind="soft" style={{ height: 30 }} onPress={() => { anim(); A.setSomeday(t.id, false); }} />
              </Glass>
            )) : null}
          </View>
        ) : null}

        {seg === 'wait' ? <FollowUp state={state} A={A} nav={nav} /> : null}

        {seg === 'projects' ? <ProjectsView state={state} A={A} nav={nav} wide={two} /> : null}
      </ScrollView>

      {drag ? (
        <View style={{ paddingHorizontal: 12, paddingTop: 8, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
            <Txt w="b" numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>Flytt «{drag.title}» til …</Txt>
            <Press onPress={endDrag} style={{ paddingHorizontal: 10, paddingVertical: 4 }}><Txt w="b" style={{ fontSize: 13, color: C.muted }}>Avbryt</Txt></Press>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {['inbox'].concat(days).map((k, i) => {
              const P = k === 'inbox' ? null : plans[days.indexOf(k)];
              const on = hover === k, cur = drag.from === k;
              const fits = P ? P.free >= drag.min : true;
              return (
                <View key={k} ref={r => { refs.current[k] = r; }} collapsable={false} onLayout={() => setTimeout(() => measure(k), 30)} style={{ width: '23.5%' }}>
                <Press onPress={() => dropTo(k)} accessibilityLabel={'Flytt til ' + (k === 'inbox' ? 'innboksen' : dateLabel(k))}
                  style={[{ height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1.5, borderColor: cur ? C.accent : 'transparent' }, on ? { backgroundColor: C.accent, transform: [{ scale: 1.06 }] } : st.chipBg]}>
                  <Txt w="x" style={{ fontSize: 13, color: on ? '#FFFFFF' : C.text }}>{k === 'inbox' ? 'Innboks' : i === 1 ? 'I dag' : i === 2 ? 'I morgen' : dayTitle(k).slice(0, 3) + ' ' + Number(k.slice(8))}</Txt>
                  <Txt style={{ fontSize: 10.5, color: on ? 'rgba(255,255,255,0.85)' : fits ? C.muted : C.imp }}>{P ? (P.free >= 0 ? fmtDur(P.free) + ' ledig' : 'full') : 'uten dato'}</Txt>
                </Press>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {drag && moving ? (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, transform: [{ translateX: Animated.add(ghost.x, -110) }, { translateY: Animated.add(ghost.y, -70) }] }}>
          <View style={[st.glass, { width: 220, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.cardStrong, shadowColor: '#0F1119', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 12 }]}>
            <Txt w="b" numberOfLines={1} style={{ fontSize: 14 }}>{drag.title}</Txt>
            <Txt style={{ fontSize: 11.5, color: C.muted }}>{fmtDur(drag.min)}{hover ? ' → ' + (hover === 'inbox' ? 'Innboks' : dayTitle(hover)) : ''}</Txt>
          </View>
        </Animated.View>
      ) : null}

      {drag || seg === 'wait' || seg === 'projects' || (seg === 'week' && view === 'ahead') ? null : <Composer dateKey={target} inbox={seg === 'inbox'} events={events} placeholder={seg === 'inbox' ? 'Til innboksen … f.eks. Idé 30 min' : 'Til ' + dayTitle(target).toLowerCase() + ' … f.eks. Rapport 1 t'}
        onSubmit={(txt, over) => { anim(); A.addFromText(txt, seg === 'inbox' ? { inbox: true, over } : { date: target, over }); }} />}
    </View>
  );
}
