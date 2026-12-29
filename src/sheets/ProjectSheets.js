import React, { useEffect, useState } from 'react';
import { TextInput, View, useWindowDimensions } from 'react-native';
import { C, F, HUES, hue } from '../theme';
import Icon from '../components/Icon';
import { MonthPick } from '../components/DatePick';
import ProjectRoom, { TABS, TASK_FILTER } from '../components/ProjectRoom';
import { PROJ_ICONS, ProjIcon, dueText } from '../components/ProjectBits';
import { Btn, Chip, IconBtn, Press, Row, Segmented, Sheet, Strip, Swatches, Txt, st } from '../components/ui';
import { metaOf } from '../logic/projects';
import { addDays, dateLabel, todayKey } from '../logic/dates';
import { useStore } from '../store';
import { useNav } from '../nav';
import { haptic } from '../native/haptics';

const LAST = { name: null, tab: 'over' }; // kommer du tilbake fra en oppgave, er du på samme fane

/** Prosjektet: egen side med faner. Sveip til siden eller trykk for å bytte. */
export function ProjectSheet() {
  const { state, A } = useStore();
  const nav = useNav(), wide = useWindowDimensions().width >= 720;
  const visible = !!nav.sheet && nav.sheet.kind === 'project', name = visible ? nav.sheet.id : null;
  const [tab, setT] = useState('over');
  useEffect(() => { if (visible) setT(LAST.name === name ? LAST.tab : 'over'); LAST.name = visible ? name : nav.sheet && nav.sheet.back ? LAST.name : null; }, [visible, name]);
  const setTab = (k, f) => { TASK_FILTER.v = f || null; LAST.tab = k; setT(k); haptic('select'); };
  const m = name ? metaOf(state, name) : {}, i = TABS.findIndex(x => x[0] === tab);
  const sub = [m.client, { pause: 'På pause', ide: 'Idé', ferdig: 'Ferdig' }[m.status], m.deadline ? 'frist ' + dueText(m.deadline) : null].filter(Boolean).join(' · ');
  return (
    <Sheet full visible={visible} onClose={nav.close} onSwipeH={d => { const n = TABS[Math.max(0, Math.min(TABS.length - 1, Math.max(0, i) + d))]; setTab(n[0]); }} scrollKey={tab} header={name ? (
      <View style={{ gap: 12, marginBottom: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <ProjIcon state={state} name={name} size={46} />
          <View style={{ flex: 1 }}><Txt w="x" numberOfLines={1} style={{ fontSize: 23, letterSpacing: -0.6 }}>{name}</Txt>{sub ? <Txt numberOfLines={1} style={{ fontSize: 13, color: C.muted }}>{sub}</Txt> : null}</View>
          <IconBtn name={tab === 'edit' ? 'check' : 'settings'} label={tab === 'edit' ? 'Ferdig' : 'Endre prosjektet'} onPress={() => setTab(tab === 'edit' ? 'over' : 'edit')} />
        </View>
        <Segmented small value={tab === 'edit' ? '' : tab} none={tab === 'edit'} onChange={setTab} options={TABS} />
      </View>
    ) : null}>
      {name ? <ProjectRoom key={name + tab} name={name} state={state} A={A} nav={nav} tab={tab} setTab={setTab} wide={wide} /> : null}
    </Sheet>
  );
}

/** Nytt prosjekt: navn er nok, resten er valgfritt. */
export function NewProjectSheet() {
  const { state, A } = useStore();
  const nav = useNav(), visible = !!nav.sheet && nav.sheet.kind === 'newproject';
  const [name, setName] = useState(''), [m, setM] = useState({}), [pick, setPick] = useState(false), t0 = todayKey(), up = o => { haptic('select'); setM(v => ({ ...v, ...o })); };
  useEffect(() => { if (visible) { setName(typeof nav.sheet.id === 'string' ? nav.sheet.id : ''); setM({ color: HUES[Object.keys(state.projects || {}).length % HUES.length].key, icon: 'folder' }); setPick(false); } }, [visible]);
  const make = () => { const n = A.newProject(name, m); if (n) nav.open('project', n); };
  const clients = Array.from(new Set(Object.keys(state.projects || {}).map(k => state.projects[k].client).filter(Boolean))).slice(0, 8), h = hue(m.color);
  const input = [st.field, { minHeight: 50, paddingHorizontal: 16, fontFamily: F.m, fontSize: 15, color: C.text }];
  return (
    <Sheet visible={visible} onClose={nav.close} title="Nytt prosjekt">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><ProjIcon name={name || 'nytt'} meta={m} size={50} /><TextInput autoFocus value={name} onChangeText={setName} onSubmitEditing={make} maxLength={40} placeholder="Navn" placeholderTextColor={C.placeholder} accessibilityLabel="Navn på prosjektet" style={[input, { flex: 1, fontFamily: F.x, fontSize: 18 }]} /></View>
      <Btn icon="check" label="Lag prosjektet" disabled={!name.trim()} style={{ height: 50, borderRadius: 25 }} onPress={make} />
      <TextInput value={m.client || ''} onChangeText={v => setM(x => ({ ...x, client: v }))} placeholder="Kunde eller område (valgfritt)" placeholderTextColor={C.placeholder} accessibilityLabel="Kunde" style={input} />
      {clients.length && !m.client ? <Strip>{clients.map(c => <Chip key={c} small label={c} onPress={() => up({ client: c })} />)}</Strip> : null}
      <Strip>
        {[['Ingen frist', null], ['Om 1 uke', addDays(t0, 7)], ['Om 2 uker', addDays(t0, 14)], ['Om 1 måned', addDays(t0, 30)]].map(([l, k]) => <Chip key={l} small label={l} active={(m.deadline || null) === k} onPress={() => { setPick(false); up({ deadline: k }); }} />)}
        <Chip small icon="cal" label={pick || !m.deadline ? 'Velg dato' : dateLabel(m.deadline)} active={pick} onPress={() => setPick(v => !v)} />
      </Strip>
      {pick ? <MonthPick value={m.deadline} min={t0} onPick={k => { setPick(false); up({ deadline: k }); }} /> : null}
      <Swatches size={26} colors={HUES.map(x => [x.key, hue(x.key).c])} value={m.color} onChange={k => up({ color: k })} />
      <Strip>{PROJ_ICONS.map(k => <Press key={k} onPress={() => up({ icon: k })} accessibilityLabel={'Ikon ' + k} accessibilityState={{ selected: m.icon === k }} style={{ width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: m.icon === k ? h.c : 'transparent', backgroundColor: m.icon === k ? h.soft : C.ghost }}><Icon name={k} size={19} color={m.icon === k ? h.t : C.text} stroke={2.1} /></Press>)}</Strip>
      <Row icon="list" label="Start fra en mal i stedet" hint="Ny kunde, ny nettside, arrangement …" last onPress={() => nav.open('templates')} />
    </Sheet>
  );
}
