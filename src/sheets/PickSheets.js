import React, { useEffect, useMemo, useState } from 'react';
import { LayoutAnimation, ScrollView, View } from 'react-native';
import { C, projHue } from '../theme';
import Icon from '../components/Icon';
import InboxList from '../components/InboxList';
import { Btn, Chip, Press, Sheet, Txt, st } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { planDay } from '../logic/plan';
import { addDays, dateLabel, dayTitle, fmtDur, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';

const EASE = { duration: 220, create: { type: 'easeInEaseOut', property: 'opacity' }, update: { type: 'spring', springDamping: 0.85 }, delete: { type: 'easeInEaseOut', property: 'opacity' } };

/** Innboksen: oppgaver uten dag. Åpnes fra innboks-knappen på Dag. */
export function InboxSheet() {
  const { state, A, events, say } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'inbox';
  const inbox = visible ? state.tasks.filter(t => !t.date && !t.done && !t.repeat && !t.someday).sort((a, b) => (b.imp ? 1 : 0) - (a.imp ? 1 : 0) || (b.order || 0) - (a.order || 0)) : [];
  const someday = visible ? state.tasks.filter(t => !t.done && t.someday).length : 0;
  const days = useMemo(() => { const r = []; for (let i = 1; i <= 14; i++) r.push(addDays(todayKey(), i)); return r; }, [visible]);
  const nextFree = t => {
    const free = {};
    const k = days.find(d => { if (free[d] == null) free[d] = planDay(state, d, { events }).free; return free[d] >= t.min; });
    return k || days[1];
  };
  const total = inbox.reduce((a, t) => a + t.min, 0);
  return (
    <Sheet visible={visible} onClose={nav.close} title="Innboks">
      <Txt style={{ fontSize: 13, color: C.muted, marginTop: -6, lineHeight: 19 }}>
        Her ligger oppgaver uten dag – det du sender «Til innboksen», notater fra fokus, delte lenker og e-post. Gi dem en dag med ett trykk, eller fordel alle der det er plass.
      </Txt>
      {inbox.length > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Txt w="b" style={{ flex: 1, fontSize: 13 }}>{inbox.length} oppgaver · {fmtDur(total)}</Txt>
          <Chip small icon="spark" label="Fordel alle i uka" onPress={() => { LayoutAnimation.configureNext(EASE); A.spread(inbox.map(t => t.id), addDays(todayKey(), 1)); }} />
        </View>
      ) : null}
      <InboxList state={state} A={A} nav={nav} tasks={inbox} nextFree={nextFree} say={say} />
      {someday ? <Press onPress={() => { nav.close(); nav.setTab('week'); }} style={{ alignSelf: 'center', padding: 6 }}><Txt style={{ fontSize: 13, color: C.accent }}>{someday} i «Kanskje en dag» – se under Uke</Txt></Press> : null}
    </Sheet>
  );
}

/**
 * Velg hvilke oppgaver som skal flyttes. Brukes for:
 *  - 'late'      oppgaver som henger igjen fra tidligere dager
 *  - 'carried'   oppgaver som ble flyttet automatisk til i dag
 *  - 'over:DATO' oppgaver som ikke får plass på dagen
 */
export function PickSheet() {
  const { state, A, events } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'pick';
  const mode = visible ? String(nav.sheet.id || 'late') : 'late';
  const today = todayKey();
  const overKey = mode.startsWith('over:') ? mode.slice(5) : null;
  const list = useMemo(() => {
    if (!visible) return [];
    if (mode === 'late') return state.tasks.filter(t => t.date && t.date < today && !t.done && !t.repeat && !t.someday).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (mode === 'carried') { const ids = (state.carryNote && state.carryNote.ids) || []; return state.tasks.filter(t => ids.indexOf(t.id) >= 0 && !t.done); }
    if (overKey) return planDay(state, overKey, { events }).over.map(o => state.tasks.find(t => t.id === o.id)).filter(Boolean);
    return [];
  }, [visible, mode, state.tasks]);
  const [sel, setSel] = useState({});
  useEffect(() => {
    if (!visible) return;
    const o = {};
    // Fra tidligere: alt valgt. Ikke plass: alt valgt (de som skal flyttes).
    list.forEach(t => { o[t.id] = true; });
    setSel(o);
  }, [visible, mode]);
  const ids = list.filter(t => sel[t.id]).map(t => t.id);
  const min = list.filter(t => sel[t.id]).reduce((a, t) => a + t.min, 0);
  const toggle = id => { haptic('select'); setSel(s => Object.assign({}, s, { [id]: !s[id] })); };
  const all = ids.length === list.length;
  const done = () => { if (state.carryNote && mode === 'carried') A.clearCarryNote(); nav.close(); };
  const tomorrow = addDays(overKey || today, 1);
  const titles = { late: 'Fra tidligere dager', carried: 'Flyttet til i dag', over: 'Får ikke plass' };
  const intro = mode === 'carried' ? 'Disse ble ikke gjort og ligger nå øverst i dag. Fjern haken på det du vil ta i dag – resten kan flyttes.'
    : mode === 'late' ? 'Velg hvilke som skal tas i dag (de havner øverst), og hva som skal et annet sted.'
      : 'Disse havner etter arbeidsdagen. Velg hvilke som skal flyttes.';
  return (
    <Sheet visible={visible} onClose={done} title={titles[overKey ? 'over' : mode]}>
      <Txt style={{ fontSize: 13, color: C.muted, marginTop: -6, lineHeight: 19 }}>{intro}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Txt w="b" style={{ flex: 1, fontSize: 13 }}>{ids.length} av {list.length} valgt · {fmtDur(min)}</Txt>
        <Chip small label={all ? 'Velg ingen' : 'Velg alle'} onPress={() => { const o = {}; list.forEach(t => { o[t.id] = !all; }); setSel(o); }} />
      </View>
      <View style={[st.glass, { borderRadius: 20, overflow: 'hidden' }]}>
        <ScrollView style={{ maxHeight: 380 }} nestedScrollEnabled>
          {list.map((t, i) => {
            const on = !!sel[t.id];
            const h = t.project ? projHue(state, t.project) : null;
            return (
              <Press key={t.id} onPress={() => toggle(t.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: on ? C.accent : C.checkOff, backgroundColor: on ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {on ? <Icon name="check" size={14} color="#FFFFFF" stroke={3} /> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Txt w="b" numberOfLines={2} style={{ fontSize: 14.5 }}>{t.imp ? '! ' : ''}{t.title}</Txt>
                  <Txt style={{ fontSize: 11.5, color: C.muted, marginTop: 1 }}>{fmtDur(t.min)}{h ? ' · #' + t.project : ''}{t.carriedFrom || (mode === 'late' && t.date) ? ' · fra ' + dateLabel(t.carriedFrom || t.date).toLowerCase() : ''}{t.moves > 1 ? ' · flyttet ' + t.moves + '×' : ''}</Txt>
                </View>
                {h ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: h.c }} /> : null}
              </Press>
            );
          })}
          {!list.length ? <Txt style={{ padding: 18, textAlign: 'center', color: C.muted }}>Ingenting her 🎉</Txt> : null}
        </ScrollView>
      </View>
      <View style={{ gap: 8, opacity: ids.length ? 1 : 0.5 }} pointerEvents={ids.length ? 'auto' : 'none'}>
        {mode !== 'carried' && !overKey ? <Btn label={'Øverst i dag · ' + ids.length} icon="up" onPress={() => { A.moveMany(ids, today, 'øverst i dag', true); done(); }} /> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn label={'Til ' + (overKey && overKey !== today ? dayTitle(tomorrow).toLowerCase() : 'i morgen')} kind="soft" icon="chevR" style={{ flex: 1 }} onPress={() => { A.moveMany(ids, tomorrow, null, true); done(); }} />
          <Btn label="Fordel i uka" kind="soft" icon="spark" style={{ flex: 1 }} onPress={() => { A.spread(ids, tomorrow); done(); }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn label="Innboks" kind="soft" icon="inbox" style={{ flex: 1 }} onPress={() => { A.moveMany(ids, null); done(); }} />
          <Btn label="Gjort" kind="soft" icon="check" style={{ flex: 1 }} onPress={() => { A.doneMany(ids); done(); }} />
          <Btn label="Slett" kind="soft" icon="trash" style={{ flex: 1 }} onPress={() => { A.deleteMany(ids); done(); }} />
        </View>
      </View>
    </Sheet>
  );
}
