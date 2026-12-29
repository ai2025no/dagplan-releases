import React, { useEffect, useState } from 'react';
import { Image, LayoutAnimation, ScrollView, View, useWindowDimensions } from 'react-native';
import { C } from '../theme';
import { IMG } from '../assets';
import Icon from '../components/Icon';
import { MonthPick } from '../components/DatePick';
import { Btn, Chip, Press, RowIcon, Sheet, Txt, st, artPad } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { addDays, cap, dateLabel, dayTitle, fmtDur, todayKey } from '../logic/dates';
import { carryMode, isOff, scopeTasks } from '../logic/week';
import { haptic } from '../native/haptics';

const EASE = LayoutAnimation.Presets.easeInEaseOut;
const plur = (n, a, b) => n + ' ' + (n === 1 ? a : b);

/** Et stort, tydelig valg med ikon, tittel og én linje om hva som skjer. */
function Choice({ icon, title, sub, onPress, danger, last }) {
  return (
    <Press scale={0.98} onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: 14, paddingVertical: 9, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
      <RowIcon name={icon} size={36} color={danger ? C.imp : C.text} />
      <View style={{ flex: 1 }}>
        <Txt w="b" style={{ fontSize: 15.5, color: danger ? C.imp : C.text }}>{title}</Txt>
        {sub ? <Txt style={{ fontSize: 12.5, color: C.muted, marginTop: 1 }}>{sub}</Txt> : null}
      </View>
      <Icon name="chevR" size={15} color={C.muted} />
    </Press>
  );
}

export const CARRY = [['ask', 'Spør meg'], ['today', 'Ta med til i dag'], ['inbox', 'Til innboksen'], ['leave', 'La ligge']];

/** Ny dag: det som ikke ble gjort. Dagen er blank, og du velger hva som skjer med resten – alt på én gang eller noe av det. */
export function NewDaySheet() {
  const { state, A } = useStore();
  const nav = useNav(), ww = useWindowDimensions().width;
  const visible = !!nav.sheet && nav.sheet.kind === 'newday';
  const today = todayKey(), tm = addDays(today, 1);
  const late = visible ? scopeTasks(state, 'late') : [];
  // Avtaler med fast tid er enten holdt eller ikke. De skal aldri bli arbeid i dag.
  const appt = late.filter(t => t.at != null);
  const list = late.filter(t => t.at == null).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.order || 0) - (b.order || 0)));
  const [off, setOff] = useState({});
  useEffect(() => { if (visible) setOff({}); }, [visible]);
  const ids = list.filter(t => !off[t.id]).map(t => t.id), n = ids.length, all = n === list.length;
  const min = list.filter(t => !off[t.id]).reduce((a, t) => a + t.min, 0);
  const days = list.map(t => t.date).filter((d, i, a) => a.indexOf(d) === i);
  // Lukk når alt er tatt hånd om; ellers bli stående med resten
  const run = fn => { if (!n) return; LayoutAnimation.configureNext(EASE); fn(); if (all && !appt.length) { A.clearCarryNote(); nav.close(); } };
  const what = all ? (n === 1 ? 'den' : n === 2 ? 'begge' : 'alle ' + n) : n + ' valgte';
  const openToday = state.tasks.filter(t => t.date === today && !t.done && !t.repeat).length;
  return (
    <Sheet visible={visible} onClose={() => { A.clearCarryNote(); nav.close(); }} title="Ny dag" art={C.glass || ww >= 600 ? IMG.ill.planned : null} artSize={80}>
      <Txt style={[{ fontSize: 13.5, color: C.muted, marginTop: -8, lineHeight: 20 }, artPad()]}>
        {list.length ? plur(list.length, 'oppgave', 'oppgaver') + ' fra ' + (days.length === 1 ? dayTitle(days[0]).toLowerCase() : 'de siste dagene') + ' ble ikke gjort. ' : appt.length ? '' : 'Ingenting henger igjen. '}
        {openToday ? 'I dag har du ' + plur(openToday, 'oppgave', 'oppgaver') + ' fra før.' : 'Dagen i dag er blank.'}
      </Txt>
      {appt.length ? (
        <View style={[st.glass, { borderRadius: 22, padding: 14, gap: 10 }]}>
          <View><Txt w="b" style={{ fontSize: 14.5 }}>{plur(appt.length, 'avtale er', 'avtaler er')} forbi</Txt>
            <Txt numberOfLines={2} style={{ fontSize: 12.5, color: C.muted, marginTop: 1 }}>{appt.map(t => t.title).join(', ')}</Txt></View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Chip icon="check" label="Skjedde" onPress={() => { LayoutAnimation.configureNext(EASE); A.doneMany(appt.map(t => t.id)); if (!list.length) nav.close(); }} />
            <Chip icon="inbox" label="Ny dag senere" onPress={() => { LayoutAnimation.configureNext(EASE); A.moveMany(appt.map(t => t.id), null); if (!list.length) nav.close(); }} />
            <Chip icon="trash" label="Fjern" onPress={() => { LayoutAnimation.configureNext(EASE); A.deleteMany(appt.map(t => t.id)); if (!list.length) nav.close(); }} />
          </View>
        </View>
      ) : null}
      {list.length ? (
        <>
          <View style={[st.glass, { borderRadius: 22, overflow: 'hidden' }]}>
            <ScrollView style={{ maxHeight: 190 }} nestedScrollEnabled>
              {list.map((t, i) => {
                const on = !off[t.id];
                return (
                  <Press key={t.id} onPress={() => { haptic('select'); setOff(o => Object.assign({}, o, { [t.id]: on })); }} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={t.title}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 14, paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                    <View style={{ width: 24, height: 24, borderRadius: 9, borderWidth: 2, borderColor: on ? C.accent : C.checkOff, backgroundColor: on ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                      {on ? <Icon name="check" size={13} color="#FFFFFF" stroke={3} /> : null}
                    </View>
                    <Txt w="b" numberOfLines={1} style={{ flex: 1, fontSize: 14.5, color: on ? C.text : C.muted }}>{t.title}</Txt>
                    <Txt style={{ fontSize: 12, color: C.muted }}>{days.length > 1 ? dayTitle(t.date) + ' · ' : ''}{fmtDur(t.min)}</Txt>
                  </Press>
                );
              })}
            </ScrollView>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Txt w="b" style={{ flex: 1, fontSize: 13, color: C.muted }}>{n ? n + ' valgt · ' + fmtDur(min) : 'Velg minst én'}</Txt>
            {list.length > 1 ? <Chip small label={all ? 'Velg ingen' : 'Velg alle'} onPress={() => { const o = {}; if (all) list.forEach(t => { o[t.id] = true; }); setOff(o); }} /> : null}
          </View>
          <View pointerEvents={n ? 'auto' : 'none'} style={[st.glass, { borderRadius: 24, overflow: 'hidden', opacity: n ? 1 : 0.45 }]}>
            <Choice icon="sun" title={'Ta ' + what + ' i dag'} sub="Legges øverst på dagen" onPress={() => run(() => A.moveMany(ids, today, 'i dag', true))} />
            <Choice icon="inbox" title={'Send ' + what + ' til innboksen'} sub="Uten dato, til du velger selv" onPress={() => run(() => A.moveMany(ids, null))} />
            <Choice icon="cal" title={'Fordel ' + what + ' utover uka'} sub="På hverdager med ledig tid" onPress={() => run(() => A.spread(ids, tm))} />
            <Choice icon="trash" danger last title={'Slett ' + what} sub="Start med blanke ark. Kan angres." onPress={() => run(() => A.deleteMany(ids))} />
          </View>
        </>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
        <Chip icon="moon" label="Ta fri i dag" onPress={() => nav.open('pause', today)} />
        <Chip icon="trash" label="Rydd mer" onPress={() => nav.open('clean')} />
        {openToday ? <Chip icon="move" label="Én og én" onPress={() => nav.open('morning')} /> : null}
      </View>
      <View style={{ gap: 8 }}>
        <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Når en ny dag starter</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {CARRY.map(([k, l]) => <Chip key={k} small label={l} active={carryMode(state.settings) === k} onPress={() => { haptic('select'); A.setSetting('carryMode', k); }} />)}
        </View>
      </View>
    </Sheet>
  );
}

const AREAS = [
  ['late', 'Fra tidligere dager', 'rotate'], ['today', 'I dag', 'sun'], ['ahead', 'Fremover', 'cal'], ['inbox', 'Innboksen', 'inbox']
];

/** Rydd: tøm et helt område med ett trykk. Ferdige oppgaver, vaner og innstillinger røres ikke. */
export function CleanSheet() {
  const { state, A } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'clean';
  const [ask, setAsk] = useState(null);
  useEffect(() => { if (visible) setAsk(null); }, [visible]);
  // Står du på en annen dag, er det den du vil rydde: den ligger øverst
  const at = visible ? (typeof nav.sheet.id === 'string' && nav.sheet.id) || (nav.tab === 'day' ? nav.date : null) : null;
  const areas = at && at !== todayKey() ? [['day:' + at, dayTitle(at), 'cal']].concat(AREAS) : AREAS;
  const count = k => (visible ? scopeTasks(state, k).length : 0);
  const total = count('all');
  // Mange på en gang krever to trykk. Små ryddinger går rett på (kan angres).
  const go = (k, how, n) => {
    if (how === 'delete' && n > 5 && ask !== k) { setAsk(k); haptic('medium'); return; }
    LayoutAnimation.configureNext(EASE); setAsk(null); A.clearScope(k, how);
  };
  return (
    <Sheet visible={visible} onClose={nav.close} title="Rydd">
      <Txt style={{ fontSize: 13.5, color: C.muted, marginTop: -8, lineHeight: 20 }}>Gjelder det som ikke er gjort. Ferdige oppgaver, vaner og innstillinger blir liggende.</Txt>
      <View style={[st.glass, { borderRadius: 24, overflow: 'hidden' }]}>
        {areas.map(([k, l, ic], i) => {
          const n = count(k);
          return (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingLeft: 14, paddingRight: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: n ? 1 : 0.5 }}>
              <RowIcon name={ic} size={34} />
              <View style={{ flex: 1 }}>
                <Txt w="b" numberOfLines={1} style={{ fontSize: 15 }}>{l}</Txt>
                <Txt style={{ fontSize: 12.5, color: C.muted }}>{n ? plur(n, 'oppgave', 'oppgaver') : 'Tomt'}</Txt>
              </View>
              {n && k !== 'inbox' ? <Chip icon="inbox" label="Innboks" accessibilityLabel={l + ': til innboksen'} onPress={() => go(k, 'inbox', n)} /> : null}
              {n ? <Chip label={ask === k ? 'Slett ' + n + '?' : 'Slett'} danger={ask !== k} active={ask === k} accessibilityLabel={l + ': slett'} onPress={() => go(k, 'delete', n)} /> : null}
            </View>
          );
        })}
      </View>
      {total ? <Btn icon="trash" kind={ask === 'all' ? 'ink' : 'soft'} label={ask === 'all' ? 'Trykk igjen for å slette ' + total : 'Slett alle ' + total + ' oppgaver jeg har lagt inn'} onPress={() => { if (ask !== 'all') { setAsk('all'); haptic('medium'); } else { A.clearScope('all', 'delete'); nav.close(); } }} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
        <Chip small icon="moon" label="Ta fri" onPress={() => nav.open('pause', todayKey())} />
        <Chip small icon="rotate" label="Nullstill bestemte dager" onPress={() => nav.open('reset', nav.date)} />
      </View>
    </Sheet>
  );
}

/** Ta fri: én dag, resten av uka eller til en dato. Planen skyves, og vanerekkene er trygge. */
export function PauseSheet() {
  const { state, A } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'pause';
  const today = todayKey();
  const from = visible && nav.sheet.id && nav.sheet.id >= today ? nav.sheet.id : today;
  const [pick, setPick] = useState(false);
  useEffect(() => { if (visible) setPick(false); }, [visible]);
  const sun = addDays(from, (7 - new Date(from + 'T12:00:00').getDay()) % 7);
  const go = to => { LayoutAnimation.configureNext(EASE); A.pauseDays(from, to); nav.setDate(from); nav.setTab('day'); nav.close(); };
  const move = to => state.tasks.filter(t => t.date && t.date >= from && t.date <= to && !t.done && !t.repeat && !t.tplId && t.at == null).length;
  const sub = to => { const n = move(to); return (n ? plur(n, 'oppgave', 'oppgaver') + ' venter til ' + dateLabel(addDays(to, 1)) : 'Ingenting å flytte'); };
  return (
    <Sheet visible={visible} onClose={nav.close} title="Ta fri" art={IMG.ill.evening} artSize={92}>
      <Txt style={[{ fontSize: 13.5, color: C.muted, marginTop: -8, lineHeight: 20 }, artPad()]}>Planen venter, vanerekkene er trygge, og appen maser ikke. Avtaler med fast tid blir liggende.</Txt>
      {isOff(state, from) ? <Btn icon="sun" label="Start dagen likevel" onPress={() => { A.unpause(from); nav.close(); }} /> : (
        <View style={[st.glass, { borderRadius: 24, overflow: 'hidden' }]}>
          <Choice icon="moon" title={from === today ? 'Bare i dag' : 'Bare ' + dateLabel(from)} sub={sub(from)} onPress={() => go(from)} />
          {sun !== from ? <Choice icon="leaf" title="Resten av uka" sub={sub(sun)} onPress={() => go(sun)} /> : null}
          <Choice icon="cal" last title="Til og med en dato" sub="Ferie, sykdom eller bare pause" onPress={() => { haptic('select'); setPick(p => !p); }} />
        </View>
      )}
      {pick ? <MonthPick min={from} onPick={go} /> : null}
    </Sheet>
  );
}
