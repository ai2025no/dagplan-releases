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
import { Bar, Btn, FadeIn, Glass, Label, Columns, Press, Segmented, st, Txt, Sheen, Tile } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { planDay, nextDays } from '../logic/plan';
import { projectList } from '../logic/model';
import { addDays, clock, dateLabel, dayTitle, fmtDur, isoWeek, shortDate, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';

const SEG = [['week', 'Uke'], ['inbox', 'Innboks'], ['wait', 'Venter'], ['projects', 'Prosjekter']];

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
  const inbox = state.tasks.filter(t => !t.date && !t.repeat && !t.done && !t.someday).sort((a, b) => (b.imp - a.imp) || (a.order - b.order));
  const someday = state.tasks.filter(t => !t.date && !t.repeat && !t.done && t.someday);
  const waiting = state.tasks.filter(t => t.waiting && !t.done && !t.repeat).sort((a, b) => (a.waiting.since || 0) - (b.waiting.since || 0));
  const [showSomeday, setShowSomeday] = useState(false);
  const projects = useMemo(() => projectList(state), [state]);
  const bottomPad = Math.max(insets.bottom, 10) + TAB_H + 16;
  const view = state.settings.weekView || 'cards';
  const anim = () => LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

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

  return (
    <View {...pan.panHandlers} style={{ flex: 1, paddingTop: insets.top + 10, paddingBottom: bottomPad }}>
      <View style={{ paddingHorizontal: 22, gap: 12 }}>
        <Label>Uke {isoWeek(new Date())} · {shortDate(days[0])} – {shortDate(days[6])}</Label>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt w="x" style={{ fontSize: 32, letterSpacing: -1.1, flex: 1 }}>{seg === 'week' ? 'Uka' : seg === 'inbox' ? 'Innboks' : seg === 'wait' ? 'Venter på' : 'Prosjekter'}</Txt>
          <Press onPress={() => { haptic('light'); nav.open('lists'); }} accessibilityLabel="Delte lister" hitSlop={8}
            style={[st.chipBg, { height: 36, paddingHorizontal: 12, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
            <Icon name="users" size={16} color={C.text} />
            <Txt w="b" style={{ fontSize: 12.5 }}>Lister</Txt>
          </Press>
        </View>
        <View style={[st.chipBg, { flexDirection: 'row', alignSelf: 'flex-start', padding: 4, borderRadius: 20 }]}>
          {SEG.map(([k, l]) => (
            <Press key={k} onPress={() => { haptic('select'); anim(); setSeg(k); }} style={[{ height: 32, paddingHorizontal: 14, borderRadius: 16, justifyContent: 'center' }, seg === k && st.ink]}>
              {seg === k ? <Sheen r={16} /> : null}
              <Txt w="b" style={{ fontSize: 12.5, color: seg === k ? '#FFFFFF' : C.text }}>{l}{k === 'inbox' && inbox.length ? ' · ' + inbox.length : k === 'wait' && waiting.length ? ' · ' + waiting.length : ''}</Txt>
            </Press>
          ))}
        </View>
      </View>

      <ScrollView style={[{ flex: 1, marginTop: 14 }, C.glass && { marginHorizontal: 8, borderRadius: 26 }]} scrollEnabled={!drag} contentContainerStyle={{ paddingHorizontal: C.glass ? 8 : 16, paddingBottom: 20, gap: 10 }} keyboardShouldPersistTaps="handled">
        {seg === 'week' ? (
          <>
            <Segmented small value={view} onChange={v => { anim(); A.setSetting('weekView', v); haptic('select'); }} options={[['cards', 'Kort', 'list'], ['overview', 'Oversikt', 'chart']]} />
            {inbox.length ? (
              <Glass style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                {C.glass ? <Tile icon="wand" color={C.accent} size={40} /> : <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="wand" size={17} color="#FFFFFF" stroke={2.1} /></View>}
                <View style={{ flex: 1 }}>
                  <Txt w="b" style={{ fontSize: 14 }}>{inbox.length} i innboksen</Txt>
                  <Txt style={{ fontSize: 12.5, color: C.muted }}>Fordel dem på hverdager med ledig tid</Txt>
                </View>
                <Btn label="Fordel" onPress={() => { anim(); A.distribute(); }} style={{ height: 34 }} />
              </Glass>
            ) : null}
            {view !== 'cards' ? (
              <FadeIn>
                <WeekOverview days={days} plans={plans} state={state} onTask={id => nav.open('task', id)} onLong={(t, k) => startDrag(t, k)}
                  onOpenDay={k => { haptic('select'); nav.setDate(k); nav.setTab('day'); }} />
              </FadeIn>
            ) : <Columns wide={two} left={[0, 2, 4, 6]} gap={14}>{days.map((k, i) => {
              const P = plans[i], over = P.free < 0, sel = target === k;
              return (
                <FadeIn key={k} delay={i * 40}>
                  <Glass style={[{ padding: 14, gap: 10 }, two && { padding: 16 }, sel && { borderColor: C.accent, borderWidth: 1.5 }, sel && C.glass && { backgroundColor: C.cardStrong, borderColor: C.dark ? '#A79CF0' : '#A99BEA', boxShadow: C.shadowUp }]}>
                    <Press scale={0.99} onPress={() => { haptic('select'); setTarget(k); }} style={{ gap: 8 }} accessibilityLabel={'Velg ' + dateLabel(k)}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Txt w="x" style={{ fontSize: 16 }}>{dayTitle(k)} <Txt style={{ fontSize: 12.5, color: C.muted }}>{shortDate(k)}</Txt></Txt>
                          {P.D.smart ? <Icon name="wand" size={13} color={C.accent} stroke={2.2} /> : null}
                        </View>
                        <Txt w="b" style={{ fontSize: 12, color: over ? C.imp : C.muted }}>{P.placed.length} · {over ? fmtDur(-P.free) + ' for mye' : fmtDur(P.free) + ' ledig'}</Txt>
                      </View>
                      <View style={{ flexDirection: 'row', height: C.glass ? 10 : 6, borderRadius: C.glass ? 5 : 3, overflow: 'hidden', backgroundColor: C.faint }}>
                        {P.placed.map(t => <View key={t.id} style={{ width: (Math.min(t.min, P.avail) / Math.max(1, P.avail, P.total)) * 100 + '%', backgroundColor: t.project ? projHue(state, t.project).c : C.accent, opacity: C.glass ? (t.done ? 0.45 : 1) : t.done ? 1 : 0.5, marginRight: 1.5, borderRadius: C.glass ? 3 : 0, overflow: 'hidden' }}>{C.glass ? <GlassFill vertical c={t.project ? projHue(state, t.project).c : C.none} /> : null}</View>)}
                        {over && !C.glass ? <View style={{ flex: 1, backgroundColor: C.imp }} /> : null}
                      </View>
                    </Press>
                    {P.placed.slice(0, 6).map(t => (
                      <Press key={t.id} scale={0.98} onPress={() => nav.open('task', t.id)} onLongPress={() => startDrag(t, k)} delayLongPress={280}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: drag && drag.id === t.id ? 0.35 : 1 }}>
                        <Press onPress={() => { anim(); A.toggleDone(t.id); }} hitSlop={8} style={{ width: 20, height: 20, borderRadius: 10, overflow: 'hidden', borderWidth: C.glass ? 1.8 : 2, borderColor: t.done ? C.accent : t.imp ? C.imp : t.project ? projHue(state, t.project).c : C.checkOff, backgroundColor: t.done ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                          {t.done ? <Icon name="check" size={11} color="#FFFFFF" stroke={3.4} /> : null}
                        </Press>
                        <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 13.5, color: t.done ? C.muted : C.text, textDecorationLine: t.done ? 'line-through' : 'none' }}>{t.title}</Txt>
                        <Txt style={{ fontSize: 12, color: C.muted, fontVariant: ['tabular-nums'] }}>{clock(t.s)} · {fmtDur(t.min)}</Txt>
                      </Press>
                    ))}
                    {P.placed.length > 6 ? <Txt style={{ fontSize: 12, color: C.muted }}>+ {P.placed.length - 6} til</Txt> : null}
                    {i === 0 && P.placed.length && !drag ? <Txt style={{ fontSize: 11.5, color: C.muted }}>Hold på en oppgave for å flytte den til en annen dag</Txt> : null}
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Btn label="Åpne dagen" kind="ghost" icon="chevR" onPress={() => { nav.setDate(k); nav.setTab('day'); }} style={{ height: 32 }} />
                      {!P.D.smart && P.placed.length ? <Btn label="Planlegg" kind="ghost" icon="spark" onPress={() => { anim(); A.setDay(k, { smart: true }); }} style={{ height: 32 }} /> : null}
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
                <Press style={{ flex: 1 }} onPress={() => nav.open('task', t.id)}>
                  <Txt w="s" numberOfLines={1} style={{ fontSize: 14, color: C.muted }}>{t.title}</Txt>
                  <Txt style={{ fontSize: 11.5, color: C.muted }}>{fmtDur(t.min)}{t.project ? ' · #' + t.project : ''}</Txt>
                </Press>
                <Btn label="Til innboks" kind="soft" style={{ height: 30 }} onPress={() => { anim(); A.setSomeday(t.id, false); }} />
              </Glass>
            )) : null}
          </View>
        ) : null}

        {seg === 'wait' ? (
          waiting.length ? waiting.map((t, i) => {
            const days0 = Math.floor((Date.now() - (t.waiting.since || Date.now())) / 86400000);
            const due = days0 >= (state.settings.waitDays || 3);
            return (
              <FadeIn key={t.id} delay={i * 30}>
                <Glass style={{ padding: 14, gap: 10 }}>
                  <Press scale={0.99} onPress={() => nav.open('task', t.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: C.glass ? 'transparent' : due ? C.amber : C.info, alignItems: 'center', justifyContent: 'center' }}>{C.glass ? <Tile icon="clock" size={40} color={C.info} /> : <Icon name="clock" size={17} color="#FFFFFF" stroke={2.2} />}</View>
                    <View style={{ flex: 1 }}>
                      <Txt w="b" style={{ fontSize: 15 }}>{t.title}</Txt>
                      <Txt style={{ fontSize: 12, color: due ? C.amber : C.muted, marginTop: 2 }}>{t.waiting.who ? 'Venter på ' + t.waiting.who + ' · ' : ''}{days0 === 0 ? 'siden i dag' : days0 + (days0 === 1 ? ' dag' : ' dager')}{due ? ' – på tide å purre' : ''}</Txt>
                    </View>
                  </Press>
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    <Btn label="Fikk svar" kind="soft" icon="check" style={{ height: 32 }} onPress={() => { anim(); A.setWaiting(t.id, false); }} />
                    <Btn label="Purr i dag" kind="soft" icon="share" style={{ height: 32 }} onPress={() => { anim(); A.addFromText('Purre: ' + t.title + (t.waiting.who ? ' (' + t.waiting.who + ')' : '') + ' 10M', { date: todayKey() }); A.patch(t.id, { waiting: Object.assign({}, t.waiting, { since: Date.now() }) }); }} />
                    <Btn label="Ferdig" kind="soft" style={{ height: 32 }} onPress={() => { anim(); A.toggleDone(t.id); }} />
                  </View>
                </Glass>
              </FadeIn>
            );
          }) : (
            <Glass style={{ padding: 28, alignItems: 'center', gap: 8 }}>
              {C.glass ? <Image source={IMG.ill.hourglass} style={{ width: 130, height: 130 }} resizeMode="contain" /> : <Icon name="clock" size={30} color={C.muted} />}
              <Txt w="x" style={{ fontSize: 16 }}>Ingen ting du venter på</Txt>
              <Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>Slå på «Venter på svar» i en oppgave når ballen ligger hos noen andre. Du får en påminnelse om å purre.</Txt>
            </Glass>
          )
        ) : null}

        {seg === 'projects' ? (
          projects.length ? projects.map((p, i) => (
            <FadeIn key={p.name} delay={i * 40}>
              <Glass style={{ padding: 16, gap: 10 }}>
                <Press scale={0.99} onPress={() => { anim(); setOpenProj(openProj === p.name ? null : p.name); }} style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: projHue(state, p.name).c, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>{C.glass ? <GlassFill c={projHue(state, p.name).c} /> : null}<Icon name="folder" size={18} color={C.glass ? projHue(state, p.name).t : '#FFFFFF'} stroke={2.2} /></View>
                    <View style={{ flex: 1 }}>
                      <Txt w="x" style={{ fontSize: 16 }}>{p.name}</Txt>
                      <Txt w="s" style={{ fontSize: 12, color: p.status === 'late' ? C.imp : C.muted }}>{p.note}</Txt>
                    </View>
                    <Txt w="x" style={{ fontSize: 15, fontVariant: ['tabular-nums'] }}>{p.total ? Math.round(p.doneM / p.total * 100) : 0} %</Txt>
                  </View>
                  <Bar pct={p.total ? p.doneM / p.total * 100 : 0} color={p.status === 'late' ? C.imp : projHue(state, p.name).c} height={7} />
                  <Txt style={{ fontSize: 12, color: C.muted }}>{fmtDur(p.left)} igjen · {p.open} åpne oppgaver{p.deadline ? ' · frist ' + shortDate(p.deadline) : ''}</Txt>
                </Press>
                {openProj === p.name ? (
                  <View style={{ gap: 8, marginTop: 4 }}>
                    {p.tasks.slice(0, 12).map(t => (
                      <Press key={t.id} scale={0.98} onPress={() => nav.open('task', t.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.done ? C.accent : C.checkOff }} />
                        <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 13.5, color: t.done ? C.muted : C.text, textDecorationLine: t.done ? 'line-through' : 'none' }}>{t.title}</Txt>
                        <Txt style={{ fontSize: 12, color: C.muted }}>{t.date ? dayTitle(t.date) : 'Innboks'}</Txt>
                      </Press>
                    ))}
                    <Btn label="Prognose, timer per uke og frist" kind="soft" icon="chart" onPress={() => nav.open('project', p.name)} style={{ alignSelf: 'flex-start', height: 34 }} />
                  </View>
                ) : null}
              </Glass>
            </FadeIn>
          )) : (
            <Glass style={{ padding: 28, alignItems: 'center', gap: 8 }}>
              <Image source={IMG.ill.projects} style={{ width: 150, height: 150 }} resizeMode="contain" />
              <Txt w="x" style={{ fontSize: 16 }}>Ingen prosjekter ennå</Txt>
              <Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>Skriv #prosjektnavn bak en oppgave, f.eks. «Logo 2T #Nettside».</Txt>
            </Glass>
          )
        ) : null}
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

      {drag ? null : <Composer dateKey={target} placeholder={seg === 'inbox' ? 'Til innboksen … f.eks. Idé 30M' : 'Til ' + dayTitle(target).toLowerCase() + ' … f.eks. Rapport 1T'}
        onSubmit={txt => { anim(); A.addFromText(txt, seg === 'inbox' ? { inbox: true } : { date: target }); }} />}
    </View>
  );
}
