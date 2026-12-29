import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutAnimation, ScrollView, View } from 'react-native';
import { C, projHue } from '../theme';
import { IMG } from '../assets';
import Icon from '../components/Icon';
import InboxList from '../components/InboxList';
import { Btn, Chip, Press, Sheet, Txt, st, Strip } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { planDay, tooMuch } from '../logic/plan';
import { addDays, dateLabel, dayTitle, fmtDur, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';

const EASE = { duration: 220, create: { type: 'easeInEaseOut', property: 'opacity' }, update: { type: 'spring', springDamping: 0.85 }, delete: { type: 'easeInEaseOut', property: 'opacity' } };

/** Innboksen: oppgaver uten dag. Åpnes fra innboks-knappen på Dag. */
export function InboxSheet() {
  const { state, A, events, say } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'inbox';
  const inbox = visible ? state.tasks.filter(t => !t.date && !t.done && !t.repeat && !t.someday && !t.waiting).sort((a, b) => (b.imp ? 1 : 0) - (a.imp ? 1 : 0) || (b.order || 0) - (a.order || 0)) : [];
  const someday = visible ? state.tasks.filter(t => !t.done && t.someday).length : 0;
  const days = useMemo(() => { const r = []; for (let i = 1; i <= 14; i++) r.push(addDays(todayKey(), i)); return r; }, [visible]);
  // Regnes ut én gang per dag, ikke én gang per rad (300 rader × 14 dager ga over ett sekund per tegning på telefon)
  const free = useMemo(() => ({}), [visible, state.tasks, state.settings, state.days, events]);
  const nextFree = t => {
    const k = days.find(d => { if (free[d] == null) free[d] = planDay(state, d, { events }).free; return free[d] >= t.min; });
    return k || days[1];
  };
  const total = inbox.reduce((a, t) => a + t.min, 0);
  return (
    <Sheet visible={visible} onClose={nav.close} title="Innboks">
      <Txt style={{ fontSize: 13, color: C.muted, marginTop: -6, lineHeight: 19 }}>
        Oppgaver uten dag. Gi dem en dag med ett trykk, eller la appen finne dager der det er plass.
      </Txt>
      <Btn kind="soft" icon="spark" label="Tøm hodet: skriv eller si alt på én gang" onPress={() => nav.open('dump')} />
      {inbox.length > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Txt w="b" style={{ flex: 1, fontSize: 13 }}>{inbox.length} oppgaver · {fmtDur(total)}</Txt>
          <Chip small icon="spark" label="Finn dager til alle" onPress={() => { LayoutAnimation.configureNext(EASE); A.spread(inbox.map(t => t.id), addDays(todayKey(), 1)); }} />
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
  const dayKey = mode.startsWith('day:') ? mode.slice(4) : null;
  const list = useMemo(() => {
    if (!visible) return [];
    if (mode === 'late') return state.tasks.filter(t => t.date && t.date < today && !t.done && !t.missed && !t.repeat && !t.someday).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (mode === 'carried') { const ids = (state.carryNote && state.carryNote.ids) || []; return state.tasks.filter(t => ids.indexOf(t.id) >= 0 && !t.done); }
    if (overKey) return planDay(state, overKey, { events }).over.map(o => state.tasks.find(t => t.id === o.id)).filter(Boolean);
    if (dayKey === 'inbox') return state.tasks.filter(t => !t.date && !t.done && !t.repeat && !t.someday && !t.waiting);
    if (dayKey) return planDay(state, dayKey, { events }).placed.filter(t => !t.done).map(o => state.tasks.find(t => t.id === o.id)).filter(Boolean);
    return [];
  }, [visible, mode, state.tasks]);
  const [sel, setSel] = useState({});
  useEffect(() => {
    if (!visible) return;
    const o = {};
    // Fra tidligere: alt valgt. For full: bare så mye som må til. Flervalg: ingenting valgt.
    const need = overKey ? tooMuch(planDay(state, overKey, { events })).map(t => t.id) : [];
    if (!dayKey) list.forEach(t => { o[t.id] = !need.length || need.indexOf(t.id) >= 0; });
    setSel(o);
  }, [visible, mode]);
  const ids = list.filter(t => sel[t.id]).map(t => t.id);
  const min = list.filter(t => sel[t.id]).reduce((a, t) => a + t.min, 0);
  const toggle = id => { haptic('select'); setSel(s => Object.assign({}, s, { [id]: !s[id] })); };
  const all = ids.length === list.length;
  const done = () => { if (ids.length < list.length && !overKey) { setSel({}); return; } if (state.carryNote && mode === 'carried') A.clearCarryNote(); nav.close(); };
  const tomorrow = addDays(overKey || (dayKey && dayKey !== 'inbox' && dayKey > today ? dayKey : today), 1);
  const titles = { late: 'Fra tidligere dager', carried: 'Flyttet til i dag', over: 'Får ikke plass', day: 'Velg flere' };
  const intro = dayKey ? 'Huk av det det gjelder, og velg hva som skal skje.' : mode === 'carried' ? 'Disse ble ikke gjort og ligger nå øverst i dag. Fjern haken på det du vil ta i dag – resten kan flyttes.'
    : mode === 'late' ? 'Velg hvilke som skal tas i dag (de havner øverst), og hva som skal et annet sted.'
      : 'Disse havner etter arbeidsdagen. Velg hvilke som skal flyttes.';
  const shut = () => { if (state.carryNote && mode === 'carried') A.clearCarryNote(); nav.close(); };
  const none = useRef(false); if (visible) none.current = !list.length; // huskes mens arket glir ut
  if (C.glass && none.current) return (
    <Sheet visible={visible} onClose={shut} title={titles[overKey ? 'over' : dayKey ? 'day' : mode]} art={IMG.ill.allDone}>
      <Txt style={{ fontSize: 14, color: C.muted, lineHeight: 20, marginTop: -4, paddingRight: 92 }}>{overKey ? 'Alt får plass på dagen.' : dayKey ? 'Ingen oppgaver å velge her.' : 'Ingenting henger igjen fra før.'}</Txt>
      <Btn kind="soft" label="Lukk" onPress={shut} style={{ marginTop: 14 }} />
    </Sheet>
  );
  return (
    <Sheet visible={visible} onClose={shut} title={titles[overKey ? 'over' : dayKey ? 'day' : mode]}>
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
        {mode !== 'carried' && !overKey && dayKey !== today ? <Btn label={'Øverst i dag · ' + ids.length} icon="up" onPress={() => { A.moveMany(ids, today, 'øverst i dag', true); done(); }} /> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn label={'Til ' + dayTitle(tomorrow).toLowerCase()} kind="soft" icon="chevR" style={{ flex: 1 }} onPress={() => { A.moveMany(ids, tomorrow, null, !dayKey); done(); }} />
          <Btn label="Fordel i uka" kind="soft" icon="spark" style={{ flex: 1 }} onPress={() => { A.spread(ids, tomorrow); done(); }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn label="Innboks" disabled={dayKey === 'inbox'} kind="soft" icon="inbox" style={{ flex: 1 }} onPress={() => { A.moveMany(ids, null); done(); }} />
          <Btn label="Gjort" kind="soft" icon="check" style={{ flex: 1 }} onPress={() => { A.doneMany(ids); done(); }} />
          <Btn label="Slett" kind="soft" icon="trash" style={{ flex: 1 }} onPress={() => { A.deleteMany(ids); done(); }} />
        </View>
        {dayKey ? <Btn label="Lagre som mal" kind="soft" icon="list" onPress={() => nav.open('savetpl', { ids })} /> : null}
      </View>
    </Sheet>
  );
}

/** Nullstill dager: velg én eller flere dager (eller alle unntatt noen), og hva som skal nullstilles. Kan angres. */
export function ResetSheet() {
  const { state, A } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'reset';
  const today = todayKey();
  const [sel, setSel] = useState({});
  const [invert, setInvert] = useState(false);
  const [mode, setMode] = useState('fresh');
  const [sure, setSure] = useState(false);
  // 5 uker: forrige uke, denne og tre fram – mandag først
  const start = addDays(today, -7 - ((new Date(today + 'T12:00').getDay() + 6) % 7));
  const grid = useMemo(() => { const r = []; for (let i = 0; i < 35; i++) r.push(addDays(start, i)); return r; }, [start]);
  const count = useMemo(() => {
    const c = {};
    if (visible) state.tasks.forEach(t => { if (t.date && !t.repeat) c[t.date] = (c[t.date] || 0) + 1; });
    return c;
  }, [visible, state.tasks]);
  const withTasks = Object.keys(count);
  useEffect(() => { if (visible) { const k = nav.sheet.id || today; setSel({ [k]: true }); setInvert(false); setMode('fresh'); setSure(false); } }, [visible]);
  const chosen = invert ? withTasks.filter(k => !sel[k]) : Object.keys(sel).filter(k => sel[k]);
  const affected = chosen.reduce((a, k) => a + (count[k] || 0), 0);
  const pick = keys => { haptic('select'); const o = {}; keys.forEach(k => { o[k] = true; }); setSel(o); setSure(false); };
  const weekOf = off => { const m = addDays(today, -((new Date(today + 'T12:00').getDay() + 6) % 7) + off * 7); const r = []; for (let i = 0; i < 7; i++) r.push(addDays(m, i)); return r; };
  const MODES = [
    ['fresh', 'Fjern kryss og brukt tid', 'Fjern avkrysning og brukt tid. Oppgavene blir liggende.', 'rotate'],
    ['time', 'Bare brukt tid', 'Nullstill tidslogg og brukt tid, behold avkrysning.', 'clock'],
    ['inbox', 'Til innboksen', 'Tøm dagene – oppgavene legges i innboksen.', 'inbox'],
    ['clear', 'Slett oppgavene', 'Fjern oppgavene helt. Gjentakende rutiner berøres ikke.', 'trash']
  ];
  const run = () => {
    if (mode === 'clear' && !sure) { setSure(true); haptic('medium'); return; }
    A.resetDays(chosen, mode); nav.close();
  };
  return (
    <Sheet visible={visible} onClose={nav.close} title="Nullstill dager">
      <Txt style={{ fontSize: 13, color: C.muted, marginTop: -6, lineHeight: 19 }}>Trykk dagene du vil nullstille. Tallet viser hvor mange oppgaver dagen har. Du kan alltid angre etterpå.</Txt>
      <Strip>
        <Chip small label="I dag" onPress={() => pick([today])} />
        <Chip small label="I går" onPress={() => pick([addDays(today, -1)])} />
        <Chip small label="Denne uka" onPress={() => pick(weekOf(0))} />
        <Chip small label="Neste uke" onPress={() => pick(weekOf(1))} />
        <Chip small label="Alle før i dag" onPress={() => pick(withTasks.filter(k => k < today))} />
        <Chip small label="Velg ingen" onPress={() => pick([])} />
      </Strip>
      <View style={[st.glass, { borderRadius: 20, padding: 10 }]}>
        <View style={{ flexDirection: 'row', marginBottom: 4 }}>
          {['M', 'T', 'O', 'T', 'F', 'L', 'S'].map((l, i) => <Txt key={i} w="b" style={{ flex: 1, textAlign: 'center', fontSize: 10.5, color: C.muted }}>{l}</Txt>)}
        </View>
        {[0, 1, 2, 3, 4].map(w => (
          <View key={w} style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
            {grid.slice(w * 7, w * 7 + 7).map(k => {
              const picked = !!sel[k];
              const on = invert ? !picked && !!count[k] : picked;
              const d = new Date(k + 'T12:00');
              return (
                <Press key={k} scale={0.94} onPress={() => { haptic('select'); setSure(false); setSel(o => Object.assign({}, o, { [k]: !o[k] })); }} accessibilityLabel={dateLabel(k) + (count[k] ? ', ' + count[k] + ' oppgaver' : '')} accessibilityState={{ selected: on }}
                  style={{ flex: 1, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? (mode === 'clear' ? C.imp : C.glass ? C.ink : C.accent) : invert && picked ? C.faint : 'transparent', borderWidth: k === today ? 1.5 : 0, borderColor: C.accent, opacity: k < today && !count[k] ? 0.45 : 1 }}>
                  <Txt w={on ? 'x' : 's'} style={{ fontSize: 14, color: on ? '#FFFFFF' : C.text, textDecorationLine: invert && picked ? 'line-through' : 'none' }}>{d.getDate()}</Txt>
                  {count[k] ? <Txt w="b" style={{ fontSize: 9.5, color: on ? (C.glass ? '#FFFFFF' : 'rgba(255,255,255,0.85)') : C.muted }}>{count[k]}</Txt> : null}
                </Press>
              );
            })}
          </View>
        ))}
      </View>
      <Press onPress={() => { haptic('select'); setInvert(v => !v); setSure(false); }} style={[st.glass, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18 }]}>
        <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: invert ? C.accent : C.checkOff, backgroundColor: invert ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{invert ? <Icon name="check" size={13} color="#FFFFFF" stroke={3} /> : null}</View>
        <View style={{ flex: 1 }}>
          <Txt w="s" style={{ fontSize: 14 }}>Alle dager unntatt de valgte</Txt>
          <Txt style={{ fontSize: 11.5, color: C.muted }}>F.eks. nullstill alt bortsett fra i dag og i morgen</Txt>
        </View>
      </Press>
      <View style={[st.glass, { borderRadius: 20, overflow: 'hidden' }]}>
        {MODES.map(([k, l, d, ic], i) => (
          <Press key={k} onPress={() => { haptic('select'); setMode(k); setSure(false); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, backgroundColor: mode === k ? C.accentSoft : 'transparent' }}>
            <Icon name={ic} size={18} color={mode === k ? (k === 'clear' ? C.imp : C.accent) : C.muted} />
            <View style={{ flex: 1 }}>
              <Txt w={mode === k ? 'b' : 's'} style={{ fontSize: 14 }}>{l}</Txt>
              <Txt style={{ fontSize: 11.5, color: C.muted }}>{d}</Txt>
            </View>
            <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: mode === k ? C.accent : C.checkOff, alignItems: 'center', justifyContent: 'center' }}>{mode === k ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.accent }} /> : null}</View>
          </Press>
        ))}
      </View>
      <Btn label={!chosen.length ? 'Velg minst én dag' : sure ? 'Ja, slett ' + affected + ' oppgaver' : MODES.find(m => m[0] === mode)[1] + ' · ' + chosen.length + (chosen.length === 1 ? ' dag' : ' dager') + ' · ' + affected + ' oppgaver'}
        icon={mode === 'clear' ? 'trash' : 'rotate'} kind={mode === 'clear' ? 'danger' : undefined} disabled={!chosen.length || !affected} onPress={run} />
    </Sheet>
  );
}
