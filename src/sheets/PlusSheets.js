import React, { useEffect, useMemo, useState } from 'react';
import { LayoutAnimation, ScrollView, TextInput, View } from 'react-native';
import { C, F, projHue } from '../theme';
import { actImage } from '../assets';
import Icon from '../components/Icon';
import { MonthPick } from '../components/DatePick';
import { Initial, KINDS, call, lateText, sms } from '../components/FollowUp';
import { Btn, Chip, Press, Sheet, Stepper, Tile, Txt, st } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { searchAll } from '../logic/ahead';
import { suggestTemplates } from '../logic/templates';
import { TemplateHit } from './TemplateSheets';
import { parseMany } from '../logic/capture';
import { followUps } from '../logic/pulse';
import { clock, dateLabel, dayTitle, fmtDur, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';
import { speechAvailable, listen } from '../native/speech';

const EASE = LayoutAnimation.Presets.easeInEaseOut;
const field = () => [st.field, { minHeight: 48, paddingHorizontal: 14, fontFamily: F.m, fontSize: 15, color: C.text }];

/** Treffet i tittelen får aksentfarge, så du ser hvorfor raden er med. */
const mark = (t, q) => { const i = q ? t.toLowerCase().indexOf(q.toLowerCase()) : -1; return i < 0 ? t : <>{t.slice(0, i)}<Txt w="x" style={{ fontSize: 15, color: C.accentText }}>{t.slice(i, i + q.length)}</Txt>{t.slice(i + q.length)}</>; };

/** Søk i alt: oppgaver, prosjekter, folk, vaner og notater. */
export function SearchSheet() {
  const { state, A } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'search';
  const [q, setQ] = useState('');
  useEffect(() => { if (visible) setQ(''); }, [visible]);
  const hits = useMemo(() => (!visible ? [] : q.trim() ? searchAll(state, q, 40) : state.tasks.filter(t => !t.repeat && !t.done).sort((a, b) => (b.upd || b.created || 0) - (a.upd || a.created || 0)).slice(0, 5).map(t => ({ type: 'task', id: t.id, title: t.title, date: t.date }))), [visible, q, state.tasks, state.people]);
  const open = hits.filter(h => !h.done), done = hits.filter(h => h.done);
  const tpls = visible ? suggestTemplates(state, q, 3) : [];
  const Row = h => (
    <Press key={h.type + h.id} scale={0.98} accessibilityLabel={h.title} onPress={() => (h.type === 'habit' ? (nav.close(), nav.setTab('habits')) : nav.open(h.type, h.id))} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 12 }}>
      {h.type === 'person' ? <Initial name={h.title} size={32} /> : <Tile icon={h.type === 'project' ? 'folder' : h.done ? 'check' : 'leaf'} src={h.type === 'task' && !h.done ? actImage(h.title) : null} size={30} color={h.type === 'project' ? projHue(state, h.title).c : C.accent} />}
      <View style={{ flex: 1 }}><Txt w="b" numberOfLines={1} style={{ fontSize: 15, color: h.done ? C.muted : C.text }}>{mark(h.title, C.glass ? q.trim() : '')}</Txt><Txt style={{ fontSize: 12.5, color: C.muted }}>{h.type === 'project' ? 'Prosjekt' : h.type === 'person' ? 'Person' : h.type === 'habit' ? 'Vane' : (h.done ? 'Gjort' + (h.date ? ' · ' : '') : '') + (h.date ? (Math.abs(new Date(h.date) - Date.now()) < 172800000 ? dayTitle(h.date) : dateLabel(h.date)) : h.done ? '' : 'Innboks')}</Txt></View>
      {h.type === 'task' && h.date ? <Chip small label="Vis dagen" onPress={() => { nav.close(); nav.setDate(h.date); nav.setTab('day'); }} /> : null}
    </Press>
  );
  return (
    <Sheet visible={visible} onClose={nav.close} title="Søk">
      <View style={[st.field, { flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, paddingHorizontal: 12, borderRadius: 26 }]}>
        <Tile icon="search" size={30} color={C.accent} />
        <TextInput autoFocus value={q} onChangeText={setQ} placeholder="Oppgave, prosjekt, navn eller notat" placeholderTextColor={C.placeholder} accessibilityLabel="Søk" returnKeyType="search" style={{ flex: 1, fontFamily: F.m, fontSize: 16, color: C.text, paddingVertical: 0 }} />
        {q ? <Press onPress={() => setQ('')} hitSlop={10} accessibilityLabel="Tøm søket"><Icon name="x" size={16} color={C.muted} /></Press> : null}
      </View>
      {tpls.length ? <View style={[st.glass, { borderRadius: 22, overflow: 'hidden', paddingVertical: 4 }]}>{tpls.map(x => <TemplateHit key={x.id} hit={x} onPress={() => nav.open('template', { id: x.id, project: x.project, start: x.start })} />)}</View> : null}
      {!q.trim() && open.length ? <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Sist endret</Txt> : null}
      {open.length ? <View style={[st.glass, { borderRadius: 22, overflow: 'hidden', paddingVertical: 4 }]}>{open.map(Row)}</View> : null}
      {done.length ? <><Txt w="b" style={{ fontSize: 13, color: C.muted }}>Gjort før</Txt><View style={[st.glass, { borderRadius: 22, overflow: 'hidden', paddingVertical: 4 }]}>{done.slice(0, 12).map(Row)}</View></> : null}
      {C.glass && !hits.length ? (
        <View style={{ alignItems: 'center', gap: 4, paddingVertical: 10 }}>
          <Txt w="b" style={{ fontSize: 15, textAlign: 'center' }}>{q.trim() ? 'Ingen treff på «' + q.trim() + '»' : 'Ingenting å søke i ennå'}</Txt>
          <Txt style={{ fontSize: 13, lineHeight: 19, color: C.muted, textAlign: 'center' }}>{q.trim() ? 'Prøv et annet ord, eller lag det som en ny oppgave.' : 'Oppgaver, prosjekter, folk og vaner dukker opp her.'}</Txt>
        </View>
      ) : null}
      {q.trim() && !hits.length ? <Btn icon="plus" label={'Lag oppgaven «' + q.trim() + '»'} onPress={() => { A.addFromText(q, { inbox: true }); nav.close(); }} /> : null}
    </Sheet>
  );
}

/** Hopp til hvilken som helst dag. */
export function GotoSheet() {
  const { state } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'goto';
  const go = k => { nav.setDate(k); nav.setTab('day'); nav.close(); };
  return (
    <Sheet visible={visible} onClose={nav.close} title="Gå til dag">
      <Btn label="Søk i alt" kind="soft" icon="search" onPress={() => nav.open('search')} />
      {visible ? <MonthPick value={nav.date} dot={k => state.tasks.some(t => t.date === k && !t.repeat)} onPick={go} /> : null}
      <Btn label="I dag" kind="soft" icon="sun" onPress={() => go(todayKey())} />
    </Sheet>
  );
}

/** Flytt én oppgave til hvilken som helst dato (slipp på kalenderen i datoraden, eller «Annen dato»). */
export function MoveToSheet() {
  const { state, A } = useStore();
  const nav = useNav();
  const on = !!nav.sheet && nav.sheet.kind === 'moveto', t = on ? state.tasks.find(x => x.id === nav.sheet.id) : null;
  const go = k => { A.moveTask(t.id, k); nav.close(); };
  return (
    <Sheet visible={!!t} onClose={nav.close} title={t ? 'Flytt «' + t.title + '»' : ''}>
      {t ? <MonthPick value={t.date || null} min={todayKey()} dot={k => state.tasks.some(x => x.date === k && !x.repeat)} onPick={go} /> : null}
      <Btn label="Til innboksen, uten dato" kind="soft" icon="inbox" onPress={() => go(null)} />
    </Sheet>
  );
}

/** Tøm hodet: skriv, lim inn eller si alt på én gang. Appen deler det opp, og du ser over før det legges inn. */
export function DumpSheet() {
  const { A, say } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'dump';
  const [text, setText] = useState(''), [drop, setDrop] = useState({}), [to, setTo] = useState('inbox'), [mic, setMic] = useState(false);
  useEffect(() => { if (visible) { const o = nav.sheet.id; setText(typeof o === 'string' ? o : (o && o.text) || ''); setDrop({}); setTo((o && o.to) || 'inbox'); } }, [visible]);
  const items = useMemo(() => (visible && text.trim() ? parseMany(text) : []), [visible, text]);
  const keep = items.filter((p, i) => !drop[i + p.line]);
  const talk = async () => {
    if (!speechAvailable()) { say('Trykk mikrofonen på tastaturet og snakk i vei'); return; }
    if (mic) return; setMic(true); haptic('medium'); const before = text ? text.trim() + '\n' : '';
    await listen({ onText: t => setText(before + t), onEnd: () => setMic(false), onError: () => setMic(false) });
  };
  return (
    <Sheet visible={visible} onClose={nav.close} title="Tøm hodet">
      <Txt style={{ fontSize: 13.5, lineHeight: 20, color: C.muted, marginTop: -6 }}>Skriv eller si alt du har i hodet. Det blir én oppgave per ting.</Txt>
      <TextInput value={text} onChangeText={setText} multiline autoFocus={visible && !(nav.sheet && nav.sheet.id)} placeholder={'Ringe Per i morgen, sende faktura til Nordlys 20 min og kjøpe hundemat'} placeholderTextColor={C.placeholder} accessibilityLabel="Alt du har i hodet"
        style={[st.field, { minHeight: 120, padding: 14, fontFamily: F.m, fontSize: 16, lineHeight: 23, color: C.text, textAlignVertical: 'top' }]} />
      <View style={{ flexDirection: 'row' }}><Chip icon="mic" label={mic ? 'Lytter …' : 'Snakk'} active={mic} onPress={talk} /></View>
      {items.length ? (
        <View style={[st.glass, { borderRadius: 22, overflow: 'hidden' }]}>
          {items.map((p, i) => {
            const k = i + p.line, off = drop[k];
            return (
              <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: off ? 0.4 : 1 }}>
                <Tile icon="check" src={actImage(p.title)} size={28} color={C.accent} />
                <View style={{ flex: 1 }}><Txt w="b" numberOfLines={2} style={{ fontSize: 15, textDecorationLine: off ? 'line-through' : 'none' }}>{p.title}</Txt>
                  <Txt style={{ fontSize: 12.5, color: C.muted }}>{[p.min ? fmtDur(p.min) : null, p.date ? dayTitle(p.date).toLowerCase() : null, p.at != null ? 'kl. ' + clock(p.at) : null, p.due ? 'frist ' + dateLabel(p.due) : null, p.project ? '#' + p.project : null, p.imp ? 'viktig' : null].filter(Boolean).join(' · ') || 'uten dag'}</Txt></View>
                <Press onPress={() => { haptic('select'); setDrop(d => Object.assign({}, d, { [k]: !off })); }} hitSlop={10} accessibilityLabel={off ? 'Ta med' : 'Fjern'}><Icon name={off ? 'plus' : 'x'} size={17} color={C.muted} /></Press>
              </View>
            );
          })}
        </View>
      ) : null}
      {keep.some(p => !p.date && !p.repeat) ? (
        <View style={{ gap: 8 }}>
          <Txt w="b" style={{ fontSize: 13, color: C.muted }}>De uten dag</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{[['inbox', 'Innboksen'], [todayKey(), 'I dag']].concat(to !== 'inbox' && to !== 'spread' && to !== todayKey() ? [[to, dayTitle(to)]] : [], [['spread', 'Finn dager']]).map(([k, l]) => <Chip key={k} label={l} active={to === k} onPress={() => { haptic('select'); setTo(k); }} />)}</View>
        </View>
      ) : null}
      <Btn disabled={!keep.length} icon="check" label={keep.length ? 'Legg inn ' + keep.length : 'Legg inn'} onPress={() => { LayoutAnimation.configureNext(EASE); A.addMany(keep, to); nav.close(); }} />
    </Sheet>
  );
}

const EVERY = [[7, 'Hver uke'], [14, '2 uker'], [30, 'Måned'], [90, 'Kvartal'], [null, 'Ingen']];

/** Personkort: hvem, hvor ofte, hva dere snakket om, og åpne oppgaver. */
export function PersonSheet() {
  const { state, A } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'person';
  const id = visible ? nav.sheet.id : null, isNew = id === 'ny';
  const p = isNew ? null : (state.people || []).find(x => x.id === id);
  const [d, setD] = useState({});
  useEffect(() => { if (visible) setD(isNew ? { name: '', kind: 'kunde', every: 14, phone: '' } : {}); }, [visible, id]);
  const v = Object.assign({}, p || {}, d), put = x => { if (isNew) setD(o => Object.assign({}, o, x)); else A.savePerson(id, x); };
  const f = p ? followUps(state).find(x => x.type === 'person' && x.id === id) : null;
  const tasks = p ? state.tasks.filter(t => t.pid === id && !t.done && !t.repeat) : [];
  return (
    <Sheet visible={visible && (isNew || !!p)} onClose={nav.close} title={isNew ? 'Ny person' : null}>
      {p ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Initial name={v.name} size={56} />
          <View style={{ flex: 1 }}><Txt w="x" style={{ fontSize: 22, letterSpacing: -0.4 }}>{v.name}</Txt><Txt style={{ fontSize: 13, color: C.muted }}>{[v.org, f && f.due ? 'neste ' + lateText(f.late) : null, v.last ? 'sist ' + dateLabel(v.last) : null].filter(Boolean).join(' · ')}</Txt></View>
        </View>
      ) : null}
      {p ? <View style={{ flexDirection: 'row', gap: 8 }}><Btn icon="check" label="Snakket med" style={{ flex: 1.4 }} onPress={() => nav.open('contact', id)} />{v.phone ? <Btn kind="soft" label="Ring" style={{ flex: 1 }} onPress={() => call(v)} /> : null}{v.phone ? <Btn kind="soft" label="Melding" style={{ flex: 1 }} onPress={() => sms(v)} /> : null}</View> : null}
      <TextInput value={v.name || ''} onChangeText={x => put({ name: x })} placeholder="Navn" placeholderTextColor={C.placeholder} accessibilityLabel="Navn" style={field()} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput value={v.phone || ''} onChangeText={x => put({ phone: x })} placeholder="Telefon" keyboardType="phone-pad" placeholderTextColor={C.placeholder} accessibilityLabel="Telefon" style={[field(), { flex: 1 }]} />
        <TextInput value={v.org || ''} onChangeText={x => put({ org: x })} placeholder="Firma" placeholderTextColor={C.placeholder} accessibilityLabel="Firma" style={[field(), { flex: 1 }]} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{KINDS.map(([k, l]) => <Chip key={k} label={l} active={v.kind === k} onPress={() => put({ kind: k })} />)}</View>
      <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Hold kontakten</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{EVERY.map(([n, l]) => <Chip key={l} label={l} active={(v.every || null) === n} onPress={() => put({ every: n, next: null })} />)}</View>
      <TextInput value={v.notes || ''} onChangeText={x => put({ notes: x })} multiline placeholder="Notat" placeholderTextColor={C.placeholder} accessibilityLabel="Notat" style={[field(), { minHeight: 70, paddingVertical: 12, textAlignVertical: 'top' }]} />
      {isNew ? <Btn icon="plus" label="Legg til" disabled={!(v.name || '').trim()} onPress={() => { A.savePerson(null, Object.assign({}, d, { name: d.name.trim() })); haptic('success'); nav.close(); }} /> : null}
      {tasks.length ? <View style={{ gap: 6 }}><Txt w="b" style={{ fontSize: 13, color: C.muted }}>Oppgaver</Txt>{tasks.map(t => <Press key={t.id} onPress={() => nav.open('task', t.id)} style={[st.field, { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }]}><Txt w="s">{t.title}</Txt></Press>)}</View> : null}
      {p && (p.log || []).length ? (
        <View style={{ gap: 6 }}><Txt w="b" style={{ fontSize: 13, color: C.muted }}>Sist snakket</Txt>
          {p.log.slice(0, 8).map(l => <View key={l.id} style={[st.field, { padding: 12, gap: 2 }]}><Txt w="b" style={{ fontSize: 12.5, color: C.muted }}>{dateLabel(l.date)}</Txt><Txt style={{ fontSize: 14, lineHeight: 20 }}>{l.text || 'Uten notat'}</Txt></View>)}</View>
      ) : null}
      {p ? <Btn kind="soft" icon="trash" label="Fjern personen" onPress={() => { A.deletePerson(id); nav.close(); }} /> : null}
    </Sheet>
  );
}

/** «Snakket med»: ett notat og neste gang – så er det gjort. */
export function ContactSheet() {
  const { state, A } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'contact';
  const p = visible ? (state.people || []).find(x => x.id === nav.sheet.id) : null;
  const [text, setText] = useState(''), [make, setMake] = useState(false);
  useEffect(() => { if (visible) { setText(''); setMake(false); } }, [visible]);
  const found = make && text.trim() ? parseMany(text) : [];
  const save = days => { if (found.length) A.addMany(found.map(x => Object.assign({ }, x, { project: x.project || p.project || '' })), 'inbox'); A.logContact(p.id, 'ring', text, days); nav.close(); };
  return (
    <Sheet visible={!!p} onClose={nav.close} title={p ? 'Snakket med ' + p.name : ''}>
      <TextInput value={text} onChangeText={setText} multiline autoFocus placeholder="Hva ble dere enige om? (valgfritt)" placeholderTextColor={C.placeholder} accessibilityLabel="Hva ble dere enige om?" style={[field(), { minHeight: 96, paddingVertical: 12, lineHeight: 22, textAlignVertical: 'top' }]} />
      <View style={{ flexDirection: 'row' }}><Chip icon="check" active={make} label={found.length ? 'Lager ' + found.length + (found.length === 1 ? ' oppgave' : ' oppgaver') : 'Lag oppgaver av dette'} onPress={() => { haptic('select'); setMake(x => !x); }} /></View>
      <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Ta kontakt igjen</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[[3, 'Om 3 dager'], [7, 'Om 1 uke'], [14, 'Om 2 uker'], [30, 'Om 1 måned'], [null, 'Trengs ikke']].map(([n, l]) => <Btn key={l} label={l} kind={n === (p && p.every) ? 'ink' : 'soft'} onPress={() => save(n)} />)}</View>
    </Sheet>
  );
}
