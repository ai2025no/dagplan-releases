import React, { useEffect, useMemo, useState } from 'react';
import { LayoutAnimation, TextInput, View } from 'react-native';
import { C, F, projHue } from '../theme';
import Icon from '../components/Icon';
import { MonthPick } from '../components/DatePick';
import { Btn, Chip, Press, Row, Segmented, Sheet, Tile, Txt, st } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { allTemplates, findTemplate, planTemplate, templateInfo, templateSource } from '../logic/templates';
import { projName, projectList } from '../logic/model';
import { addDays, cap, dateLabel, dayTitle, fmtDur, shortDate, todayKey, weekStart } from '../logic/dates';
import { haptic } from '../native/haptics';

const ease = () => LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
const input = () => [st.field, { minHeight: 50, paddingHorizontal: 14, fontFamily: F.m, fontSize: 16, color: C.text }];
const Head = ({ children }) => <Txt w="b" style={{ fontSize: 13, color: C.muted }}>{children}</Txt>;
export const infoText = t => { const i = templateInfo(t); return i.n + ' steg · ' + fmtDur(i.min) + (t.kind !== 'plan' ? ' · én dag' : i.days > 1 ? ' · over ' + i.days + ' arbeidsdager' : ''); };

/** Alle malene: dine egne, de ferdige, og «lag av et prosjekt». */
export function TemplatesSheet() {
  const { state } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'templates';
  const all = visible ? allTemplates(state) : [], own = all.filter(t => !t.ready), ready = all.filter(t => t.ready);
  const projects = visible ? projectList(state).filter(p => p.tasks.filter(t => !t.tplId).length > 1).slice(0, 12) : [];
  const list = l => (
    <View style={[st.glass, { borderRadius: 22, overflow: 'hidden' }]}>
      {l.map((t, i) => (
        <Press key={t.id} scale={0.98} onPress={() => { haptic('select'); nav.open('template', t.id); }} accessibilityLabel={'Mal: ' + t.name}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
          <Tile icon={t.icon || 'list'} color={C.accent} size={34} />
          <View style={{ flex: 1 }}><Txt w="b" numberOfLines={1} style={{ fontSize: 15.5 }}>{t.name}</Txt><Txt style={{ fontSize: 12.5, color: C.muted, marginTop: 1 }}>{infoText(t)}</Txt></View>
          <Icon name="chevR" size={16} color={C.muted} />
        </Press>
      ))}
    </View>
  );
  return (
    <Sheet visible={visible} onClose={nav.close} title="Maler">
      <Txt style={{ fontSize: 13.5, lineHeight: 20, color: C.muted, marginTop: -6 }}>Faste steg du slipper å skrive på nytt. Velg en startdato, så legges de på arbeidsdagene.</Txt>
      {own.length ? <><Head>Dine</Head>{list(own)}</> : null}
      {ready.length ? <><Head>Ferdige</Head>{list(ready)}</> : null}
      {projects.length ? (
        <>
          <Head>Lag en mal av et prosjekt</Head>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{projects.map(p => <Chip key={p.name} icon="folder" label={p.name} accessibilityLabel={'Lag mal av ' + p.name} onPress={() => nav.open('savetpl', p.name)} />)}</View>
        </>
      ) : null}
    </Sheet>
  );
}

/** Sett inn én mal. id: malens id, eller { id, project, start } når noe alt er skrevet. */
export function TemplateSheet() {
  const { state, A, events } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'template';
  const arg = visible ? (typeof nav.sheet.id === 'object' ? nav.sheet.id : { id: nav.sheet.id }) : {};
  const tpl = visible ? findTemplate(state, arg.id) : null, plan = !!tpl && tpl.kind === 'plan', t0 = todayKey();
  const [project, setProject] = useState(''), [start, setStart] = useState(t0), [spread, setSpread] = useState(false), [skip, setSkip] = useState([]), [pick, setPick] = useState(false), [sure, setSure] = useState(false);
  useEffect(() => { if (visible) { setProject(arg.project || ''); setStart(arg.start || t0); setSpread(false); setSkip([]); setPick(false); setSure(false); } }, [visible, arg.id]);
  const o = { start, project, spread, skip };
  const R = useMemo(() => (tpl ? planTemplate(state, tpl, Object.assign({ opts: { events } }, o)) : null), [tpl, start, project, spread, skip, state.tasks, state.days, state.settings, events]);
  if (!tpl) return <Sheet visible={false} onClose={nav.close}>{null}</Sheet>;
  const mon = addDays(weekStart(t0), 7), quick = [[t0, 'I dag'], [addDays(t0, 1), 'I morgen'], [mon, 'Mandag ' + shortDate(mon)]].filter(([k], i, a) => a.findIndex(x => x[0] === k) === i);
  const n = R.tasks.length, exists = plan && project.trim() && state.tasks.some(t => t.project === projName(state, project.trim().replace(/^#/, '')));
  let at = 0, prev = null;
  return (
    <Sheet visible={visible} onClose={nav.close} title={tpl.name}>
      <Txt style={{ fontSize: 13.5, color: C.muted, marginTop: -6 }}>{infoText(tpl)}</Txt>
      {plan ? (
        <View style={{ gap: 6 }}>
          <TextInput value={project} onChangeText={setProject} placeholder={tpl.project ? 'Prosjekt: ' + tpl.project : tpl.hint || 'Navn på prosjektet'} placeholderTextColor={C.placeholder} accessibilityLabel="Navn på prosjektet" style={input()} />
          {exists ? <Txt style={{ fontSize: 12.5, color: C.muted, marginLeft: 4 }}>Prosjektet finnes. Stegene legges til i det.</Txt> : null}
        </View>
      ) : null}
      <Head>{plan ? 'Starter' : 'Legges på'}</Head>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {quick.map(([k, l]) => <Chip key={k} label={l} active={start === k} onPress={() => { haptic('select'); ease(); setPick(false); setStart(k); }} />)}
        <Chip icon="cal" label={quick.some(([k]) => k === start) ? 'Velg dag' : cap(shortDate(start))} accessibilityLabel="Velg startdag" active={!quick.some(([k]) => k === start)} onPress={() => { ease(); setPick(x => !x); }} />
      </View>
      {pick ? <MonthPick value={start} min={t0} onPick={k => { ease(); setStart(k); setPick(false); }} /> : null}
      {plan ? (
        <View style={{ gap: 6 }}>
          <Segmented value={spread ? 'free' : 'fixed'} onChange={v => { haptic('select'); ease(); setSpread(v === 'free'); }} options={[['fixed', 'Fast avstand'], ['free', 'Der det er ledig']]} />
          <Txt style={{ fontSize: 12.5, lineHeight: 18, color: C.muted, marginHorizontal: 4 }}>{spread ? 'Hvert steg går til den første dagen med nok ledig tid. Rekkefølgen holdes.' : 'Samme avstand hver gang. Helg, røde dager og fridager hoppes over.'}</Txt>
        </View>
      ) : null}
      <View style={[st.glass, { borderRadius: 22, overflow: 'hidden' }]}>
        {tpl.tasks.map((p, i) => {
          const off = skip.indexOf(i) >= 0, t = off ? null : R.tasks[at++], head = t && t.date !== prev; if (t) prev = t.date;
          return (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingLeft: 14, paddingRight: 6, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: off ? 0.45 : 1 }}>
              <Txt w={head ? 'b' : 'm'} numberOfLines={1} style={{ width: 78, fontSize: 12.5, color: head ? C.accentText : C.faint, fontVariant: ['tabular-nums'] }}>{head ? cap(dateLabel(t.date).slice(0, 3)) + ' ' + shortDate(t.date) : ''}</Txt>
              <View style={{ flex: 1, paddingVertical: 7 }}><Txt w="s" numberOfLines={2} style={{ fontSize: 14.5, textDecorationLine: off ? 'line-through' : 'none' }}>{p.imp ? '! ' : ''}{p.title}</Txt></View>
              <Txt style={{ fontSize: 12.5, color: C.muted }}>{fmtDur(p.min)}</Txt>
              <Press onPress={() => { haptic('select'); setSkip(s => (off ? s.filter(x => x !== i) : s.concat([i]))); }} accessibilityLabel={(off ? 'Ta med: ' : 'Hopp over: ') + p.title} style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name={off ? 'plus' : 'x'} size={15} color={C.muted} /></Press>
            </View>
          );
        })}
      </View>
      <Btn icon="check" disabled={!n} label={!n ? 'Velg minst ett steg' : 'Legg inn ' + n + ' steg' + (R.first !== R.last ? ' · ferdig ' + shortDate(R.last) : ' · ' + dayTitle(R.first).toLowerCase())} style={{ height: 50, borderRadius: 25 }}
        onPress={() => { ease(); A.insertTemplate(tpl.id, o); nav.close(); }} />
      {tpl.ready ? null : <Row icon="trash" label={sure ? 'Trykk en gang til for å slette malen' : 'Slett malen'} hint="Oppgaver du alt har laget, blir liggende" last onPress={() => { if (!sure) { setSure(true); return; } A.deleteTemplate(tpl.id); nav.close(); }} />}
    </Sheet>
  );
}

/** Lagre som mal. id: prosjektnavn, eller { ids, name } for et utvalg oppgaver. */
export function SaveTemplateSheet() {
  const { state, A } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'savetpl', arg = visible ? nav.sheet.id : null, proj = typeof arg === 'string' ? arg : null;
  const list = useMemo(() => (!arg ? [] : proj ? templateSource(state, proj) : (arg.ids || []).map(id => state.tasks.find(t => t.id === id)).filter(Boolean)), [arg, state.tasks]);
  const [name, setName] = useState(''), [drop, setDrop] = useState({});
  useEffect(() => { if (visible) { setName((arg && arg.name) || ''); setDrop({}); } }, [visible, arg]);
  const ids = list.filter(t => !drop[t.id]).map(t => t.id), same = (state.templates || []).some(t => t.name.trim().toLowerCase() === name.trim().toLowerCase());
  const h = proj ? projHue(state, proj) : null;
  return (
    <Sheet visible={visible} onClose={nav.close} title="Lagre som mal">
      <Txt style={{ fontSize: 13.5, lineHeight: 20, color: C.muted, marginTop: -6 }}>{proj ? 'Av prosjektet ' + proj + '. ' : ''}Steg, varighet, notater og avstanden mellom dagene tas vare på. Ta bort det som bare gjaldt denne gangen.</Txt>
      <TextInput value={name} onChangeText={setName} placeholder="Navn på malen, f.eks. «Ny kunde»" placeholderTextColor={C.placeholder} accessibilityLabel="Navn på malen" style={input()} />
      {same && name.trim() ? <Txt style={{ fontSize: 12.5, color: C.muted, marginTop: -6, marginLeft: 4 }}>Du har en mal som heter dette. Den byttes ut.</Txt> : null}
      {list.length > 6 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt w="b" style={{ flex: 1, fontSize: 13, color: C.muted }}>{ids.length} av {list.length} med</Txt>
          <Chip small label={ids.length ? 'Velg ingen' : 'Velg alle'} onPress={() => { haptic('select'); const o = {}; if (ids.length) list.forEach(t => { o[t.id] = true; }); setDrop(o); }} />
        </View>
      ) : null}
      <View style={[st.glass, { borderRadius: 22, overflow: 'hidden' }]}>
        {list.map((t, i) => {
          const off = drop[t.id];
          return (
            <Press key={t.id} scale={0.99} onPress={() => { haptic('select'); setDrop(d => Object.assign({}, d, { [t.id]: !off })); }} accessibilityRole="checkbox" accessibilityState={{ checked: !off }} accessibilityLabel={t.title}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: off ? 0.45 : 1 }}>
              <View style={{ width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: off ? C.checkOff : h ? h.c : C.accent, backgroundColor: off ? 'transparent' : h ? h.c : C.accent, alignItems: 'center', justifyContent: 'center' }}>{off ? null : <Icon name="check" size={14} color="#FFFFFF" stroke={3} />}</View>
              <Txt w="s" numberOfLines={2} style={{ flex: 1, fontSize: 14.5 }}>{t.title}</Txt>
              <Txt style={{ fontSize: 12.5, color: C.muted }}>{fmtDur(t.min)}</Txt>
            </Press>
          );
        })}
        {!list.length ? <Txt style={{ padding: 18, textAlign: 'center', color: C.muted }}>Ingen oppgaver å lagre ennå.</Txt> : null}
      </View>
      <Btn icon="check" disabled={!ids.length || !name.trim()} label={!name.trim() ? 'Gi malen et navn' : 'Lagre malen · ' + ids.length + ' steg'} style={{ height: 50, borderRadius: 25 }} onPress={() => { A.saveTemplateFrom(ids, name); nav.close(); }} />
    </Sheet>
  );
}

/** Maltreff i søk og lignende: en rad som åpner malen. */
export function TemplateHit({ hit, onPress }) {
  return (
    <Press scale={0.98} onPress={onPress} accessibilityLabel={'Bruk malen ' + hit.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 12 }}>
      <Tile icon={hit.icon} color={C.accent} size={30} />
      <View style={{ flex: 1 }}><Txt w="b" numberOfLines={1} style={{ fontSize: 15 }}>{hit.name}{hit.project ? ' · ' + hit.project : ''}</Txt><Txt style={{ fontSize: 12.5, color: C.muted }}>Mal · {hit.n} steg · {fmtDur(hit.min)}{hit.start ? ' · fra ' + dateLabel(hit.start) : ''}</Txt></View>
      <Icon name="chevR" size={16} color={C.muted} />
    </Press>
  );
}
