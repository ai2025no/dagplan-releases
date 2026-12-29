import React, { useState } from 'react';
import { LayoutAnimation, Share, TextInput, View } from 'react-native';
import { C, F, HUES, hue, projHue } from '../theme';
import { actImage } from '../assets';
import Icon from './Icon';
import { MonthPick } from './DatePick';
import { WeekBars } from './Charts';
import { Btn, Chip, Columns, Press, Row, RowIcon, Sheen, Stepper, Strip, Swatches, Tile, Txt, st } from './ui';
import { PROJ_ICONS, Pill, ProjBar, ProjTask, dueText } from './ProjectBits';
import { openLink } from '../native/attach';
import { projectPulse } from '../logic/pulse';
import { projectBias } from '../logic/learn';
import { projectForecast, projectWeeks } from '../logic/week';
import { kr, linkOf, metaOf, projectFeed, projectHints, projectStats, stagesOf, statusText, tasksOf, timesheet } from '../logic/projects';
import { addDays, cap, dateLabel, dayTitle, diffDays, fmtDur, shortDate, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';
import { LAY as EASE } from '../native/motion';

export const STATUSES = [['aktiv', 'Aktivt'], ['pause', 'På pause'], ['ide', 'Idé'], ['ferdig', 'Ferdig']];
export const TABS = [['over', 'Oversikt'], ['tasks', 'Oppgaver'], ['plan', 'Plan'], ['log', 'Logg'], ['time', 'Tid']];
const SETS = [['Nettside', ['Oppstart', 'Design', 'Bygging', 'Test', 'Lansering']], ['App', ['Idé', 'Skisse', 'Prototype', 'Testing', 'Publisering']], ['Kunde', ['Tilbud', 'Avtale', 'Levering', 'Faktura', 'Oppfølging']], ['Arrangement', ['Planlegging', 'Invitasjoner', 'Innkjøp', 'Gjennomføring', 'Etterarbeid']]];
const ease = () => LayoutAnimation.configureNext(EASE);
const card = () => [st.glass, { borderRadius: 24, padding: 16, gap: 12 }];
const H = ({ children, right }) => <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 26 }}><Txt w="x" style={{ flex: 1, fontSize: 15 }}>{children}</Txt>{right || null}</View>;

/** Skrivefelt med knapp. */
function Add({ value, onChange, onAdd, placeholder, label, multiline }) {
  return (
    <View style={[st.field, { flexDirection: 'row', alignItems: multiline ? 'flex-end' : 'center', minHeight: 50, paddingLeft: 16, paddingRight: 6, borderRadius: 25 }]}>
      <TextInput value={value} onChangeText={onChange} onSubmitEditing={multiline ? undefined : onAdd} blurOnSubmit={false} multiline={multiline} placeholder={placeholder} placeholderTextColor={C.placeholder} accessibilityLabel={label || placeholder}
        style={{ flex: 1, fontFamily: F.m, fontSize: 15, color: C.text, paddingVertical: multiline ? 13 : 0, minHeight: multiline ? 48 : undefined }} />
      <Press onPress={onAdd} accessibilityLabel={'Legg til: ' + (label || placeholder)} style={[st.ink, { width: 38, height: 38, borderRadius: 19, marginBottom: multiline ? 5 : 0, alignItems: 'center', justifyContent: 'center' }]}><Sheen r={19} /><Icon name="plus" size={16} color="#FFFFFF" stroke={2.4} /></Press>
    </View>
  );
}
const Fact = ({ big, small, warn }) => <View style={{ flex: 1, minWidth: 0 }}><Txt w="x" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 18, letterSpacing: -0.4, color: warn ? C.imp : C.text }}>{big}</Txt><Txt numberOfLines={1} style={{ fontSize: 12, color: C.muted }}>{small}</Txt></View>;

/** Knapp på perlemorsflaten: lys med mørk skrift i begge temaer. */
const OnPearl = ({ label, onPress }) => <Press onPress={onPress} accessibilityLabel={label} style={{ height: 38, paddingHorizontal: 15, borderRadius: 19, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.82)' }}><Txt w="b" style={{ fontSize: 13, color: '#1B1C3A' }}>{label}</Txt></Press>;

/** Prosjektrommet. Fanene styres av arket rundt, så sveip til siden også bytter fane. */
export default function ProjectRoom({ name, state, A, nav, tab, setTab, wide }) {
  const p = projectPulse(state).find(x => x.name === name);
  if (!p) return null;
  const ctx = { name, state, A, nav, wide, setTab, p, m: metaOf(state, name), s: projectStats(state, name), hc: projHue(state, name) };
  const V = { over: Over, tasks: Tasks, plan: Plan, log: Log, time: Time, edit: Edit }[tab] || Over;
  return <V {...ctx} />;
}

function Over({ name, state, A, nav, wide, setTab, p, m, s, hc }) {
  const Fc = projectForecast(state, name), hints = projectHints(state, name), stages = stagesOf(state, name).filter(x => x.id), feed = projectFeed(state, name, 3), folk = (state.people || []).filter(x => !x.archived && x.project === name), t0 = todayKey();
  const pill = s.undated && m.deadline && Fc.daysLeft >= 0 && Fc.status === 'late' ? ['Ikke planlagt'] : Fc.status === 'late' ? ['Ligger etter', 'warn'] : Fc.status === 'tight' ? ['Knapt', 'warn'] : Fc.status === 'ok' ? ['I rute', 'ok'] : Fc.status === 'done' ? ['Alt gjort', 'ok'] : null;
  const act = { today: () => { const ids = tasksOf(state, name).filter(t => !t.done && t.date && t.date < t0).map(t => t.id); ease(); A.moveMany(ids, t0, 'i dag'); }, spread: () => { ease(); A.planProject(name); }, plan: () => setTab('plan'), time: () => setTab('time'), edit: () => setTab('edit'), waiting: () => setTab('tasks', 'wait'), finish: () => A.setProjectStatus(name, 'ferdig') };
  return (
    <Columns wide={wide} left={[0, 1, 2]}>
      <View style={card()}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}><Txt w="x" style={{ fontSize: 30, letterSpacing: -1 }}>{s.pct} %</Txt><Txt style={{ flex: 1, fontSize: 13, color: C.muted }}>{s.doneN} av {s.n} gjort</Txt>{pill ? <Pill text={pill[0]} tone={pill[1]} /> : null}</View>
        <ProjBar pct={s.pct} color={hc.c} height={10} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Fact big={s.left ? fmtDur(s.left) : '0 m'} small="igjen" />
          <Fact big={m.deadline ? dueText(m.deadline) : '–'} small={m.deadline ? 'frist ' + shortDate(m.deadline) : 'ingen frist'} warn={!!m.deadline && m.deadline < t0 && s.open > 0} />
          <Fact big={fmtDur(s.used)} small={s.budget ? 'av ' + fmtDur(s.budget) : 'brukt'} warn={s.budgetPct > 100} />
        </View>
        {m.goal ? <Txt style={{ fontSize: 14, lineHeight: 20, color: C.text }}>{m.goal}</Txt> : null}
      </View>
      <View style={[st.pearl, { borderRadius: 24, padding: 16, gap: 10, overflow: 'hidden' }]}>
        <Sheen pearl r={24} />
        <Txt w="b" style={{ fontSize: 12.5, color: C.glass ? '#4448A8' : 'rgba(255,255,255,0.75)' }}>Neste steg</Txt>
        {p.next ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Tile icon="check" src={actImage(p.next.title)} size={36} color={C.accent} />
            <Press style={{ flex: 1 }} onPress={() => nav.open('task', p.next.id)}><Txt w="x" numberOfLines={2} style={{ fontSize: 17, color: C.glass ? '#1B1C3A' : '#FFFFFF' }}>{p.next.title}</Txt><Txt style={{ fontSize: 12.5, color: C.glass ? '#4A4E6E' : 'rgba(255,255,255,0.75)' }}>{fmtDur(p.next.min)} · {p.next.date ? dayTitle(p.next.date).toLowerCase() : 'uten dag'}</Txt></Press>
            {p.next.date !== t0 ? <OnPearl label="I dag" onPress={() => A.moveTask(p.next.id, t0)} /> : null}
            <Press onPress={() => { haptic('medium'); A.focusTask(p.next.id); nav.closeAll(); }} accessibilityLabel="Start fokus" style={[st.ink, { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }]}><Sheen r={22} /><Icon name="play" size={16} color="#FFFFFF" fill /></Press>
          </View>
        ) : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Txt style={{ flex: 1, fontSize: 14, color: C.glass ? '#4A4E6E' : 'rgba(255,255,255,0.8)' }}>Hva er det neste lille steget?</Txt><OnPearl label="Legg til" onPress={() => setTab('tasks')} /></View>}
      </View>
      {hints.length ? (
        <View style={[st.glass, { borderRadius: 24, paddingHorizontal: 14, paddingVertical: 4 }]}>
          {hints.map((h, i) => (
            <View key={h.k} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, minHeight: 54, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <RowIcon name={h.icon} size={26} color={C.accent} /><Txt style={{ flex: 1, minWidth: 130, fontSize: 13.5, lineHeight: 18 }}>{cap(h.text)}</Txt><Chip small label={h.label} onPress={() => { haptic('light'); act[h.act](); }} />
            </View>
          ))}
        </View>
      ) : <View />}
      {stages.length ? (
        <Press scale={0.99} onPress={() => setTab('plan')} accessibilityLabel="Åpne planen" style={card()}>
          <H right={<Icon name="chevR" size={15} color={C.muted} />}>Etapper</H>
          {stages.map(x => (
            <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Dot x={x} hc={hc} size={20} /><Txt w={x.current ? 'b' : 's'} numberOfLines={1} style={{ flex: 1, fontSize: 14, color: x.ready ? C.muted : C.text }}>{x.name}</Txt>
              <Txt style={{ fontSize: 12.5, color: x.late ? C.imp : C.muted }}>{x.ready ? 'ferdig' : x.due ? dueText(x.due) : x.n ? x.pct + ' %' : ''}</Txt>
            </View>
          ))}
        </Press>
      ) : <View />}
      <View style={card()}>
        <H>Om prosjektet</H>
        <TextInput value={m.notes || ''} onChangeText={v => A.setProject(name, { notes: v })} multiline placeholder="Hva er avtalt? Kontakt, ønsker, valg …" placeholderTextColor={C.placeholder} accessibilityLabel="Notat for prosjektet"
          style={{ minHeight: 60, padding: 0, fontFamily: F.m, fontSize: 14.5, lineHeight: 21, color: C.text, textAlignVertical: 'top' }} />
        {folk.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{folk.map(x => <Chip key={x.id} icon="users" label={x.name} onPress={() => nav.open('person', x.id)} />)}</View> : null}
        <Links name={name} m={m} A={A} />
      </View>
      {feed.length ? (
        <Press scale={0.99} onPress={() => setTab('log')} accessibilityLabel="Åpne loggen" style={card()}>
          <H right={<Icon name="chevR" size={15} color={C.muted} />}>Sist</H>
          {feed.reduce((a, d) => a.concat(d.items.map(i => ({ ...i, date: d.date }))), []).slice(0, 4).map(i => <View key={i.type + i.k} style={{ flexDirection: 'row', gap: 10 }}><Txt numberOfLines={2} style={{ flex: 1, fontSize: 13.5 }}>{i.text}</Txt><Txt style={{ fontSize: 12.5, color: C.muted }}>{i.date === t0 ? 'i dag' : shortDate(i.date)}</Txt></View>)}
        </Press>
      ) : <View />}
      <Btn icon="share" kind="soft" label="Del status" style={{ height: 46, borderRadius: 23 }} onPress={() => Share.share({ message: statusText(state, name) }).catch(() => {})} />
    </Columns>
  );
}

function Links({ name, m, A }) {
  const [url, setUrl] = useState(''), [nm, setNm] = useState(''), [on, setOn] = useState(false), [ed, setEd] = useState(false), L = (m.links || []).map(linkOf);
  const input = { flex: 1, fontFamily: F.m, fontSize: 14, color: C.text, paddingVertical: 0 };
  const add = () => { const u = url.trim(); if (!u) return; ease(); const v = /^[a-z]+:\/\//i.test(u) ? u : 'https://' + u; A.setProject(name, { links: (m.links || []).concat([nm.trim() ? { url: v, name: nm.trim() } : v]) }); setUrl(''); setNm(''); setOn(false); };
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {L.map((l, i) => <Chip key={l.url + i} icon={ed ? 'x' : 'share'} danger={ed} label={l.name.slice(0, 28)} accessibilityLabel={(ed ? 'Fjern lenken ' : 'Åpne ') + l.name} onPress={() => (ed ? (ease(), A.setProject(name, { links: m.links.filter((_, j) => j !== i) })) : openLink(l.url))} />)}
        <Chip icon="plus" label="Lenke" onPress={() => { ease(); setOn(v => !v); }} />
        {L.length ? <Chip label={ed ? 'Ferdig' : 'Rediger'} active={ed} onPress={() => setEd(v => !v)} /> : null}
      </View>
      {on ? (
        <View style={{ gap: 8 }}>
          <View style={[st.field, { height: 46, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center' }]}><TextInput value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" placeholder="Adresse (Vercel, GitHub, kundens side)" placeholderTextColor={C.placeholder} accessibilityLabel="Lenkeadresse" style={input} /></View>
          <View style={[st.field, { height: 46, paddingLeft: 14, paddingRight: 6, flexDirection: 'row', alignItems: 'center' }]}><TextInput value={nm} onChangeText={setNm} onSubmitEditing={add} placeholder="Navn (valgfritt)" placeholderTextColor={C.placeholder} accessibilityLabel="Navn på lenken" style={input} /><Chip small active label="Lagre" onPress={add} /></View>
        </View>
      ) : null}
    </View>
  );
}

const Dot = ({ x, hc, size = 24 }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: x.ready || x.current ? hc.c : C.checkOff, backgroundColor: x.ready ? hc.c : x.current ? hc.soft : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
    {x.ready ? <Icon name="check" size={size * 0.5} color={C.glass && !C.dark ? hc.t : C.glass ? '#1A1F3C' : '#FFFFFF'} stroke={3} /> : null}
  </View>
);

function useRows({ A, nav, p }) {
  return (t, i, extra) => <ProjTask key={t.id} t={t} first={!i} isNext={!!p.next && p.next.id === t.id} onCheck={() => { ease(); A.toggleDone(t.id); }} onOpen={() => nav.open('task', t.id)} onDay={() => nav.open('moveto', t.id)} {...extra} />;
}

export const TASK_FILTER = { v: null }; // «Vis» i et forslag åpner oppgavene med riktig filter
function Tasks({ name, state, A, nav, p, m, s }) {
  const [f, setF] = useState(() => { const v = TASK_FILTER.v || 'open'; TASK_FILTER.v = null; return v; }), [text, setText] = useState(''), [sel, setSel] = useState(null), [stage, setStage] = useState(null), row = useRows({ A, nav, p }), t0 = todayKey();
  const S = stagesOf(state, name), real = S.filter(x => x.id), ids = sel ? Object.keys(sel).filter(k => sel[k]) : [];
  const into = real.some(x => x.id === stage) ? stage : null;
  const add = () => { if (!text.trim()) return; ease(); const id = A.addFromText(text, { inbox: true, project: name }); if (id && into) A.patch(id, { stage: into }); setText(''); };
  const ok = { open: t => !t.done, now: t => !t.done && t.date && t.date <= addDays(t0, 6), none: t => !t.done && !t.date && !t.waiting, wait: t => !t.done && !!t.waiting, done: t => t.done }[f];
  const FL = [['open', 'Åpne', s.open], ['now', 'Neste 7 dager', S.reduce((a, x) => a + x.open.filter(t => t.date && t.date <= addDays(t0, 6)).length, 0)], ['none', 'Uten dag', s.undated], ['wait', 'Venter', s.waiting], ['done', 'Gjort', s.doneN]].filter(x => x[0] === 'open' || x[2] || x[0] === f);
  const groups = S.map(x => ({ x, list: x.open.concat(x.done).filter(ok) })).filter(g => g.list.length), all = groups.reduce((a, g) => a.concat(g.list), []);
  const after = () => { setSel(null); };
  const shut = fn => () => { ease(); fn(); after(); };
  return (
    <>
      <View style={{ gap: 8 }}>
        <Add value={text} onChange={setText} onAdd={add} placeholder="Ny oppgave, f.eks. Skisse 45 m fredag" label="Ny oppgave i prosjektet" />
        {real.length ? <Strip>{real.filter(x => !x.ready).map(x => <Chip key={x.id} small label={'Til ' + x.name} active={into === x.id} onPress={() => setStage(into === x.id ? null : x.id)} />)}</Strip> : null}
      </View>
      <Strip>
        {FL.map(([k, l, n]) => <Chip key={k} small label={l + (n ? ' ' + n : '')} active={f === k} onPress={() => { ease(); setF(k); haptic('select'); }} />)}
        {all.length > 1 ? <Chip small icon="list" label={sel ? 'Avbryt valg' : 'Velg flere'} onPress={() => { ease(); setSel(sel ? null : {}); }} /> : null}
      </Strip>
      {sel ? (
        <View style={[st.glass, { borderRadius: 22, padding: 14, gap: 10 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><Txt w="b" style={{ flex: 1, fontSize: 14 }}>{ids.length ? ids.length + ' valgt' : 'Trykk på oppgavene du vil endre'}</Txt><Chip small label={ids.length === all.length ? 'Ingen' : 'Alle'} onPress={() => setSel(ids.length === all.length ? {} : Object.fromEntries(all.map(t => [t.id, true])))} /></View>
          {ids.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[['I dag', t0], ['I morgen', addDays(t0, 1)], ['Neste uke', addDays(t0, 7)], ['Uten dag', null]].map(([l, d]) => <Chip key={l} small label={l} onPress={shut(() => A.moveMany(ids, d, l.toLowerCase()))} />)}
              {real.map(x => <Chip key={x.id} small icon="flag" label={x.name} onPress={shut(() => ids.forEach(id => A.patch(id, { stage: x.id })))} />)}
              {real.length ? <Chip small icon="x" label="Uten etappe" onPress={shut(() => ids.forEach(id => A.patch(id, { stage: null })))} /> : null}
              <Chip small icon="list" label="Lag mal" onPress={() => nav.open('savetpl', { ids, name })} />
            </View>
          ) : null}
        </View>
      ) : null}
      {groups.map(({ x, list }) => (
        <View key={x.id || 'none'} style={{ gap: 8 }}>
          {real.length ? <View style={{ flexDirection: 'row', paddingHorizontal: 6 }}><Txt w="b" style={{ flex: 1, fontSize: 13.5, color: x.current ? C.text : C.muted }}>{x.name}</Txt><Txt style={{ fontSize: 12.5, color: x.late ? C.imp : C.muted }}>{x.due ? dueText(x.due) : fmtDur(x.left)}</Txt></View> : null}
          <View style={[st.glass, { borderRadius: 22, overflow: 'hidden' }]}>{list.map((t, i) => row(t, i, sel ? { sel: !!sel[t.id], onSel: () => { haptic('select'); setSel(v => ({ ...v, [t.id]: !v[t.id] })); } } : { onLong: () => { haptic('medium'); if (!t.done) A.setProject(name, { nextId: t.id }); } }))}</View>
        </View>
      ))}
      {!all.length ? <View style={[st.glass, { borderRadius: 22, padding: 22, alignItems: 'center', gap: 4 }]}><Txt w="x" style={{ fontSize: 15 }}>{f === 'open' ? (s.n ? 'Alt er gjort' : 'Ingen oppgaver ennå') : 'Ingenting her'}</Txt><Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>{f === 'open' && !s.n ? 'Skriv den første over, eller start fra en mal.' : 'Velg et annet filter over.'}</Txt>{!s.n ? <Btn kind="soft" icon="list" label="Se malene" style={{ marginTop: 8 }} onPress={() => nav.open('templates')} /> : null}</View> : null}
      {f === 'open' && s.open > 1 && !sel ? <Txt style={{ fontSize: 12.5, color: C.muted, textAlign: 'center' }}>Hold inne på en oppgave for å gjøre den til neste steg</Txt> : null}
    </>
  );
}

function Plan({ name, state, A, nav, wide, p, m, s, hc }) {
  const S = stagesOf(state, name), real = S.filter(x => x.id), loose = S.find(x => !x.id), row = useRows({ A, nav, p });
  const [text, setText] = useState(''), [open, setOpen] = useState(() => { const c = real.find(x => x.current); return c ? c.id : null; }), [due, setDue] = useState(null), [ed, setEd] = useState(null), [add, setAdd] = useState('');
  const t0 = todayKey(), Fc = projectForecast(state, name), start = (m.created && m.created < t0 ? m.created : null) || t0, end = [m.deadline].concat(real.map(x => x.due)).filter(Boolean).sort().pop();
  const span = end && end > start ? diffDays(start, end) : 0, at = k => Math.max(0, Math.min(100, diffDays(start, k) / span * 100));
  const put = () => { if (!text.trim()) return; ease(); const id = A.addStage(name, text); setText(''); setOpen(id); };
  return (
    <>
      <View style={card()}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}><Txt w="x" style={{ fontSize: 17 }}>{m.deadline ? cap(dateLabel(m.deadline)) : 'Ingen frist'}</Txt><Txt style={{ fontSize: 13, color: C.muted }}>{m.deadline ? 'Frist ' + dueText(m.deadline) + (Fc.need && Fc.left && Fc.daysLeft >= 0 ? ' · ca. ' + fmtDur(Fc.need) + ' i uka' : '') : Fc.eta && Fc.left ? 'Med tempoet ditt er du ferdig rundt ' + shortDate(Fc.eta) : 'Sett en, så ser du om du er i rute'}</Txt></View>
          <Chip small icon="cal" active={due === 'proj'} label={m.deadline ? 'Endre' : 'Sett frist'} onPress={() => { ease(); setDue(due === 'proj' ? null : 'proj'); }} />
        </View>
        {due === 'proj' ? <View style={{ gap: 8 }}><MonthPick value={m.deadline} min={t0} onPick={k => { ease(); setDue(null); A.setProject(name, { deadline: k }); }} />{m.deadline ? <Chip label="Fjern fristen" onPress={() => { ease(); setDue(null); A.setProject(name, { deadline: null }); }} style={{ alignSelf: 'flex-start' }} /> : null}</View> : null}
        {span ? (
          <View style={{ height: 52, justifyContent: 'center', marginHorizontal: 8 }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: C.faint }}><View style={{ width: at(t0) + '%', height: 8, borderRadius: 4, backgroundColor: hc.mid }} /></View>
            {real.filter(x => x.due).map(x => <View key={x.id} style={{ position: 'absolute', left: at(x.due) + '%', marginLeft: -7, width: 14, height: 14, borderRadius: 7, borderWidth: 2.5, borderColor: hc.c, backgroundColor: x.ready ? hc.c : C.sheet }} />)}
            <View style={{ position: 'absolute', left: at(t0) + '%', marginLeft: -1.5, width: 3, height: 22, borderRadius: 2, backgroundColor: C.accent }} />
            <Txt w="b" style={{ position: 'absolute', bottom: -4, left: 0, fontSize: 11.5, color: C.muted }}>{shortDate(start)}</Txt><Txt w="b" style={{ position: 'absolute', bottom: -4, right: 0, fontSize: 11.5, color: C.muted }}>{shortDate(end)}</Txt>
          </View>
        ) : null}
        {s.undated ? <Btn icon="wand" label={'Planlegg resten (' + s.undated + ')'} style={{ height: 44, borderRadius: 22 }} onPress={() => { ease(); A.planProject(name); }} /> : null}
      </View>
      {real.map((x, i) => {
        const on = open === x.id, e = ed === x.id;
        return (
          <View key={x.id} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center', width: 26 }}>
              <Press onPress={() => { ease(); haptic('light'); A.patchStage(name, x.id, { done: !x.done }); }} disabled={x.ready && !x.done} hitSlop={10} accessibilityRole="checkbox" accessibilityState={{ checked: x.ready }} accessibilityLabel={'Etappen er ferdig: ' + x.name} style={{ marginTop: 16 }}><Dot x={x} hc={hc} size={26} /></Press>
              {i < real.length - 1 ? <View style={{ flex: 1, width: 2, marginTop: 4, marginBottom: -26, backgroundColor: x.ready ? hc.c : C.line }} /> : null}
            </View>
            <View style={[st.glass, { flex: 1, borderRadius: 22, overflow: 'hidden' }]}>
              <Press scale={0.99} onPress={() => { ease(); setOpen(on ? null : x.id); setEd(null); setDue(null); }} accessibilityLabel={x.name + (on ? ', lukk' : ', åpne')} accessibilityState={{ expanded: on }} style={{ padding: 14, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Txt w="x" numberOfLines={2} style={{ flex: 1, fontSize: 16, color: x.ready ? C.muted : C.text }}>{x.name}</Txt>{x.late ? <Pill text={'Frist ' + dueText(x.due)} tone="warn" /> : x.current ? <Pill text="Nå" /> : null}<Icon name={on ? 'up' : 'down'} size={15} color={C.muted} /></View>
                <Txt style={{ fontSize: 12.5, color: C.muted }}>{[x.n ? x.done.length + ' av ' + x.n + ' gjort' : 'Ingen oppgaver', x.left ? fmtDur(x.left) + ' igjen' : null, x.due && !x.late ? 'innen ' + shortDate(x.due) : null].filter(Boolean).join(' · ')}</Txt>
                {x.n ? <ProjBar pct={x.pct} color={hc.c} height={6} /> : null}
              </Press>
              {on ? (
                <View style={{ paddingBottom: 12 }}>
                  {x.open.concat(x.done).map((t, j) => row(t, j + 1))}
                  <View style={{ padding: 12, paddingBottom: 6, gap: 10 }}>
                    <Add value={add} onChange={setAdd} placeholder={'Ny oppgave i ' + x.name} onAdd={() => { if (!add.trim()) return; ease(); const id = A.addFromText(add, { inbox: true, project: name }); if (id) A.patch(id, { stage: x.id }); setAdd(''); }} />
                    {loose && loose.open.length ? <Strip bleed={12}>{loose.open.slice(0, 12).map(t => <Chip key={t.id} small icon="plus" label={t.title.slice(0, 26)} accessibilityLabel={'Legg i etappen: ' + t.title} onPress={() => { ease(); A.patch(t.id, { stage: x.id }); }} />)}</Strip> : null}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      <Chip small icon="cal" active={due === x.id} label={x.due ? shortDate(x.due) : 'Frist'} onPress={() => { ease(); setDue(due === x.id ? null : x.id); }} />
                      <Chip small icon="settings" active={e} label="Endre" onPress={() => { ease(); setEd(e ? null : x.id); }} />
                    </View>
                    {due === x.id ? <View style={{ gap: 8 }}><MonthPick value={x.due} onPick={k => { ease(); setDue(null); A.patchStage(name, x.id, { due: k }); }} />{x.due ? <Chip small label="Fjern fristen" style={{ alignSelf: 'flex-start' }} onPress={() => { ease(); setDue(null); A.patchStage(name, x.id, { due: null }); }} /> : null}</View> : null}
                    {e ? <StageEdit key={x.id} x={x} i={i} n={real.length} name={name} A={A} done={() => { ease(); setEd(null); }} /> : null}
                  </View>
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
      <Add value={text} onChange={setText} onAdd={put} placeholder={real.length ? 'Ny etappe' : 'Første etappe, f.eks. Design'} label="Ny etappe" />
      {!real.length ? (
        <View style={card()}>
          <H>Start med et vanlig løp</H>
          {SETS.map(([l, v]) => <Press key={l} scale={0.98} onPress={() => { ease(); A.addStages(name, v); }} accessibilityLabel={'Bruk etappene for ' + l} style={{ minHeight: 46, justifyContent: 'center' }}><Txt w="b" style={{ fontSize: 14.5 }}>{l}</Txt><Txt numberOfLines={1} style={{ fontSize: 12.5, color: C.muted }}>{v.join(' → ')}</Txt></Press>)}
        </View>
      ) : null}
    </>
  );
}
function StageEdit({ x, i, n, name, A, done }) {
  const [v, setV] = useState(x.name), save = () => { if (v.trim() && v.trim() !== x.name) A.patchStage(name, x.id, { name: v.trim() }); done(); };
  return (
    <View style={{ gap: 8 }}>
      <View style={[st.field, { height: 46, paddingLeft: 14, paddingRight: 6, flexDirection: 'row', alignItems: 'center' }]}><TextInput value={v} onChangeText={setV} onSubmitEditing={save} accessibilityLabel="Navn på etappen" style={{ flex: 1, fontFamily: F.m, fontSize: 15, color: C.text, paddingVertical: 0 }} /><Chip small active label="Lagre" onPress={save} /></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {i > 0 ? <Chip small icon="up" label="Opp" onPress={() => { ease(); A.moveStage(name, x.id, -1); }} /> : null}
        {i < n - 1 ? <Chip small icon="down" label="Ned" onPress={() => { ease(); A.moveStage(name, x.id, 1); }} /> : null}
        <Chip small danger icon="trash" label="Fjern" onPress={() => { ease(); A.deleteStage(name, x.id); }} />
      </View>
    </View>
  );
}

function Log({ name, state, A, nav }) {
  const [text, setText] = useState(''), [n, setN] = useState(20), feed = projectFeed(state, name, n + 1), t0 = todayKey();
  return (
    <>
      <Add multiline value={text} onChange={setText} placeholder="Hva skjedde? Et valg, en samtale, en tanke …" label="Nytt loggnotat" onAdd={() => { if (!text.trim()) return; ease(); A.logProject(name, text); setText(''); }} />
      {feed.slice(0, n).map(d => (
        <View key={d.date} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', paddingHorizontal: 6 }}><Txt w="b" style={{ flex: 1, fontSize: 13.5, color: C.muted }}>{d.date === t0 ? 'I dag' : cap(dateLabel(d.date))}</Txt>{d.min ? <Txt style={{ fontSize: 12.5, color: C.muted }}>{fmtDur(d.min)} ført</Txt> : null}</View>
          {d.items.length ? (
            <View style={[st.glass, { borderRadius: 22, paddingHorizontal: 14 }]}>
              {d.items.map((x, i) => (
                <Press key={x.type + x.k} scale={0.99} disabled={x.type === 'note'} onPress={() => nav.open('task', x.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <RowIcon name={x.type === 'note' ? 'note' : 'check'} size={24} color={C.accent} />
                  <Txt style={{ flex: 1, fontSize: 14.5, lineHeight: 20 }}>{x.text}</Txt>
                  {x.type === 'note' ? <Press onPress={() => { ease(); A.deleteLog(name, x.id); }} hitSlop={10} accessibilityLabel="Slett notatet" style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={13} color={C.muted} stroke={2.3} /></Press> : null}
                </Press>
              ))}
            </View>
          ) : null}
        </View>
      ))}
      {feed.length > n ? <Btn kind="soft" label="Vis eldre" onPress={() => setN(v => v + 30)} /> : null}
      {!feed.length ? <Txt style={{ fontSize: 13.5, lineHeight: 20, color: C.muted, textAlign: 'center', paddingHorizontal: 20 }}>Ferdige oppgaver og økter legger seg her av seg selv, sammen med notatene dine.</Txt> : null}
    </>
  );
}

function Time({ name, state, A, wide, m, s, hc }) {
  const weeks = projectWeeks(state, name, 8), Fc = projectForecast(state, name), bias = projectBias(state, name), b = m.budget || 0, step = b >= 40 ? 10 : b >= 10 ? 5 : 1;
  const share = (from, to) => Share.share({ message: timesheet(state, name, m.rate, from, to) }).catch(() => {});
  return (
    <Columns wide={wide} left={[0, 1]}>
      <View style={card()}>
        <H right={<Txt style={{ fontSize: 12.5, color: C.muted }}>{fmtDur(weeks.reduce((a, w) => a + w.min, 0))} siste 8 uker</Txt>}>Timer per uke</H>
        <WeekBars weeks={weeks} color={hc.c} target={Fc.need && Fc.status !== 'done' && Fc.daysLeft >= 7 ? Fc.need : 0} />
        {Fc.need && Fc.status !== 'done' && Fc.daysLeft >= 7 ? <Txt style={{ fontSize: 12, color: C.muted }}>Stiplet linje: det du trenger per uke for å nå fristen.</Txt> : null}
        {bias && Math.abs(bias.ratio - 1) >= 0.15 ? <Txt style={{ fontSize: 13, lineHeight: 18, color: C.muted }}>Oppgaver her tar vanligvis {Math.round(Math.abs(bias.ratio - 1) * 100)} % {bias.ratio > 1 ? 'lenger' : 'kortere'} enn anslått.</Txt> : null}
      </View>
      <View style={card()}>
        <H right={b ? <Txt w="b" style={{ fontSize: 13, color: s.budgetPct > 100 ? C.imp : C.muted }}>{s.budgetPct} %</Txt> : null}>Timebudsjett</H>
        <Stepper value={b ? b + ' timer' : 'Ikke satt'} sub={fmtDur(s.used) + ' brukt'} onMinus={() => A.setProject(name, { budget: Math.max(0, b - (b > 40 ? 10 : b > 10 ? 5 : 1)) })} onPlus={() => A.setProject(name, { budget: b + step })} labels={['Mindre budsjett', 'Mer budsjett']} />
        {b ? <ProjBar pct={s.budgetPct} color={s.budgetPct > 100 ? C.imp : hc.c} /> : null}
        {b ? <Txt style={{ fontSize: 13, color: C.muted }}>{s.used <= s.budget ? fmtDur(s.budget - s.used) + ' igjen av budsjettet' + (s.left ? ' · oppgavene som står igjen er ' + fmtDur(s.left) : '') : fmtDur(s.used - s.budget) + ' over budsjettet'}</Txt> : null}
      </View>
      <View style={card()}>
        <H>Fakturering</H>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 }}>
          <Txt w="s" style={{ flex: 1 }}>Timepris</Txt>
          <TextInput value={m.rate ? String(m.rate) : ''} onChangeText={v => A.setProject(name, { rate: Number(v.replace(/[^0-9]/g, '')) || 0 })} keyboardType="number-pad" placeholder="0" placeholderTextColor={C.placeholder} accessibilityLabel="Timepris i kroner"
            style={{ width: 96, textAlign: 'right', fontFamily: F.x, fontSize: 17, color: C.text, paddingVertical: 4 }} /><Txt w="b" style={{ color: C.muted }}>kr/t</Txt>
        </View>
        {m.rate ? (
          <>
            <View style={{ padding: 14, borderRadius: 18, backgroundColor: C.ghost, gap: 2 }}><Txt style={{ fontSize: 12.5, color: C.muted }}>Ikke fakturert{m.billedTo ? ' siden ' + shortDate(m.billedTo) : ''}</Txt><Txt w="x" style={{ fontSize: 26, letterSpacing: -0.6 }}>{kr(s.amount)}</Txt><Txt style={{ fontSize: 12.5, color: C.muted }}>{fmtDur(s.unbilled)}</Txt></View>
            <View style={{ flexDirection: 'row', gap: 12 }}><Fact big={kr(s.month / 60 * m.rate)} small={'denne måneden · ' + fmtDur(s.month)} /><Fact big={kr(s.prev / 60 * m.rate)} small={'forrige · ' + fmtDur(s.prev)} /></View>
            <Btn icon="share" label="Del timeliste" disabled={!s.unbilled} style={{ height: 44, borderRadius: 22 }} onPress={() => share(m.billedTo ? addDays(m.billedTo, 1) : '0')} />
            {s.unbilled ? <Btn icon="check" kind="soft" label="Marker som fakturert" style={{ height: 44, borderRadius: 22 }} onPress={() => { ease(); A.billProject(name); }} /> : null}
          </>
        ) : <><Txt style={{ fontSize: 13, color: C.muted }}>Sett en timepris for å se beløp og hva som ikke er fakturert.</Txt><Btn icon="share" kind="soft" label="Del timeliste" disabled={!s.used} onPress={() => share()} /></>}
      </View>
    </Columns>
  );
}

function Edit({ name, state, A, nav, wide, setTab, p, m, hc }) {
  const [title, setTitle] = useState(name), [sure, setSure] = useState(false), clients = Array.from(new Set(Object.keys(state.projects || {}).map(k => state.projects[k].client).filter(c => c && c !== m.client))).slice(0, 6);
  const input = [st.field, { minHeight: 50, paddingHorizontal: 16, fontFamily: F.m, fontSize: 15, color: C.text }];
  const rename = () => { if (!title.trim() || title.trim() === name) return; const n = A.renameProject(name, title); if (n) nav.open('project', n); };
  return (
    <Columns wide={wide} left={[0]}>
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{STATUSES.map(([k, l]) => <Chip key={k} label={l} active={p.status === k} onPress={() => A.setProjectStatus(name, k)} />)}</View>
        <View style={[st.field, { height: 50, paddingLeft: 16, paddingRight: 6, flexDirection: 'row', alignItems: 'center' }]}><TextInput value={title} onChangeText={setTitle} onSubmitEditing={rename} maxLength={40} accessibilityLabel="Navn på prosjektet" style={{ flex: 1, fontFamily: F.x, fontSize: 17, color: C.text, paddingVertical: 0 }} />{title.trim() && title.trim() !== name ? <Chip small active label="Lagre navn" onPress={rename} /> : null}</View>
        <TextInput value={m.client || ''} onChangeText={v => A.setProject(name, { client: v })} placeholder="Kunde eller område, f.eks. Nordlys" placeholderTextColor={C.placeholder} accessibilityLabel="Kunde" style={input} />
        {clients.length && !m.client ? <Strip>{clients.map(c => <Chip key={c} small label={c} onPress={() => A.setProject(name, { client: c })} />)}</Strip> : null}
        <TextInput value={m.goal || ''} onChangeText={v => A.setProject(name, { goal: v })} multiline placeholder="Målet: når er dette ferdig?" placeholderTextColor={C.placeholder} accessibilityLabel="Mål" style={[input, { paddingVertical: 14, lineHeight: 21 }]} />
      </View>
      <View style={card()}>
        <H>Farge og ikon</H>
        <Swatches size={26} colors={HUES.map(x => [x.key, hue(x.key).c])} value={hc.key} onChange={k => { A.setProject(name, { color: k }); haptic('select'); }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PROJ_ICONS.map(k => { const on = (m.icon || 'folder') === k; return <Press key={k} onPress={() => { A.setProject(name, { icon: k }); haptic('select'); }} accessibilityLabel={'Ikon ' + k} accessibilityState={{ selected: on }} style={{ width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: on ? hc.c : 'transparent', backgroundColor: on ? hc.soft : C.ghost }}><Icon name={k} size={19} color={on ? hc.t : C.text} stroke={2.1} /></Press>; })}
        </View>
        {state.settings.zones ? <View style={{ flexDirection: 'row', gap: 8 }}>{[['', 'Jobb'], ['privat', 'Privat']].map(([k, l]) => <Chip key={l} small label={l} active={(m.zone || '') === k} onPress={() => A.setProject(name, { zone: k || null })} />)}</View> : null}
      </View>
      <View style={[st.glass, { borderRadius: 24, paddingHorizontal: 14 }]}>
        <Row icon="list" label="Lagre som mal" hint="Bruk stegene på nytt senere" onPress={() => nav.open('savetpl', name)} />
        <Row icon="folder" label="Lag en kopi" hint="Samme etapper og oppgaver, uten datoer" onPress={() => { const n = A.duplicateProject(name); setTab('over'); nav.open('project', n); }} />
        <Row icon="trash" label="Slett prosjektet" hint="Du velger om oppgavene skal bli igjen" last onPress={() => { ease(); setSure(v => !v); }} />
        {sure ? <View style={{ gap: 8, paddingBottom: 14 }}><Btn kind="soft" icon="inbox" label="Slett, men behold oppgavene" onPress={() => { nav.closeAll(); A.deleteProject(name, true); }} /><Btn kind="danger" icon="trash" label="Slett prosjekt og oppgaver" onPress={() => { nav.closeAll(); A.deleteProject(name); }} /></View> : null}
      </View>
    </Columns>
  );
}
