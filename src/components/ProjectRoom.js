import React, { useState } from 'react';
import { LayoutAnimation, TextInput, View } from 'react-native';
import { C, F } from '../theme';
import { actImage } from '../assets';
import Icon from './Icon';
import { Btn, Chip, Press, Sheen, Tile, Txt, st } from './ui';
import { openLink } from '../native/attach';
import { projectPulse } from '../logic/pulse';
import { dateLabel, dayTitle, fmtDur, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';
import { LAY as EASE } from '../native/motion';

export const STATUSES = [['aktiv', 'Aktivt'], ['pause', 'På pause'], ['ide', 'Idé'], ['ferdig', 'Ferdig']];

/** Toppen av prosjektet: status, neste steg, oppgaver, notat og lenker. */
export default function ProjectRoom({ name, state, A, nav }) {
  const m = (state.projects || {})[name] || {}, p = projectPulse(state).find(x => x.name === name);
  const [text, setText] = useState(''), [link, setLink] = useState(''), [all, setAll] = useState(false), [title, setTitle] = useState(null);
  if (!p) return null;
  const ts = state.tasks.filter(t => t.project === name && !t.repeat), open = ts.filter(t => !t.done).sort((a, b) => ((a.date || '9') < (b.date || '9') ? -1 : (a.date || '9') > (b.date || '9') ? 1 : (a.order || 0) - (b.order || 0)));
  const done = ts.length - open.length, show = all ? open : open.slice(0, 6);
  const add = () => { if (!text.trim()) return; LayoutAnimation.configureNext(EASE); A.addFromText(text, { inbox: true, project: name }); setText(''); };
  const input = { flex: 1, fontFamily: F.m, fontSize: 15, color: C.text, paddingVertical: 0 };
  return (
    <>
      {title != null ? (
        <View style={[st.field, { flexDirection: 'row', alignItems: 'center', height: 50, paddingLeft: 14, paddingRight: 6 }]}>
          <TextInput autoFocus value={title} onChangeText={setTitle} style={[input, { fontFamily: F.x, fontSize: 18 }]} accessibilityLabel="Nytt navn" onSubmitEditing={() => { const n = A.renameProject(name, title); setTitle(null); if (n) nav.open('project', n); }} />
          <Chip small label="Lagre" active onPress={() => { const n = A.renameProject(name, title); setTitle(null); if (n) nav.open('project', n); }} />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {STATUSES.map(([k, l]) => <Chip key={k} small label={l} active={p.status === k} onPress={() => A.setProjectStatus(name, k)} />)}
        {title == null ? <Chip small icon="note" label="Endre navn" onPress={() => setTitle(name)} /> : null}
        {title == null && ts.some(t => !t.tplId) ? <Chip small icon="list" label="Lagre som mal" onPress={() => nav.open('savetpl', name)} /> : null}
      </View>
      <View style={[st.pearl, { borderRadius: 24, padding: 14, gap: 10, overflow: 'hidden' }]}>
        <Sheen pearl r={24} />
        <Txt w="b" style={{ fontSize: 12.5, color: '#4448A8' }}>Neste steg</Txt>
        {p.next ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Tile icon="check" src={actImage(p.next.title)} size={36} color={C.accent} />
            <Press style={{ flex: 1 }} onPress={() => nav.open('task', p.next.id)}><Txt w="x" numberOfLines={2} style={{ fontSize: 17, color: '#1B1C3A' }}>{p.next.title}</Txt><Txt style={{ fontSize: 12.5, color: '#4A4E6E' }}>{fmtDur(p.next.min)} · {p.next.date ? dayTitle(p.next.date).toLowerCase() : 'uten dag'}</Txt></Press>
            {p.next.date !== todayKey() ? <Chip label="I dag" onPress={() => A.moveTask(p.next.id, todayKey())} /> : null}
            <Press onPress={() => { haptic('medium'); A.focusTask(p.next.id); nav.close(); }} accessibilityLabel="Start fokus" style={[st.ink, { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }]}><Sheen r={22} /><Icon name="play" size={16} color="#FFFFFF" fill /></Press>
          </View>
        ) : <Txt style={{ fontSize: 14, color: '#4A4E6E' }}>Hva er det neste lille steget? Skriv det under.</Txt>}
      </View>
      <View style={[st.field, { flexDirection: 'row', alignItems: 'center', height: 50, paddingLeft: 14, paddingRight: 6, borderRadius: 25 }]}>
        <TextInput value={text} onChangeText={setText} onSubmitEditing={add} blurOnSubmit={false} placeholder={'Ny oppgave i ' + name} placeholderTextColor={C.placeholder} style={input} accessibilityLabel="Ny oppgave i prosjektet" />
        <Press onPress={add} accessibilityLabel="Legg til i prosjektet" style={[st.ink, { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' }]}><Sheen r={19} /><Icon name="plus" size={16} color="#FFFFFF" stroke={2.4} /></Press>
      </View>
      {open.length ? (
        <View style={[st.glass, { borderRadius: 22, overflow: 'hidden' }]}>
          {show.map((t, i) => (
            <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <Press onPress={() => { LayoutAnimation.configureNext(EASE); A.toggleDone(t.id); }} hitSlop={8} accessibilityRole="checkbox" accessibilityLabel={'Merk som gjort: ' + t.title}><Tile icon="check" src={actImage(t.title)} size={26} color={C.accent} /></Press>
              <Press style={{ flex: 1 }} onPress={() => nav.open('task', t.id)}><Txt w="s" numberOfLines={1} style={{ fontSize: 14.5 }}>{t.title}</Txt><Txt style={{ fontSize: 12, color: C.muted }}>{t.waiting ? 'venter på ' + (t.waiting.who || 'svar') : t.date ? dateLabel(t.date) : 'uten dag'} · {fmtDur(t.min)}</Txt></Press>
              {p.next && p.next.id === t.id ? <Txt w="b" style={{ fontSize: 12, color: C.accentText }}>neste</Txt> : <Chip small label="Gjør til neste" onPress={() => { haptic('select'); A.setProject(name, { nextId: t.id }); }} />}
            </View>
          ))}
          {open.length > 6 ? <Press onPress={() => { LayoutAnimation.configureNext(EASE); setAll(v => !v); }} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Txt w="b" style={{ fontSize: 13, color: C.accentText }}>{all ? 'Vis færre' : 'Vis alle ' + open.length}</Txt></Press> : null}
        </View>
      ) : null}
      {done ? <Txt style={{ fontSize: 12.5, color: C.muted, marginTop: -4 }}>{done} gjort</Txt> : null}
      <TextInput value={m.notes || ''} onChangeText={v => A.setProject(name, { notes: v })} multiline placeholder="Notat: hvor er vi, hva er avtalt?" placeholderTextColor={C.placeholder} accessibilityLabel="Notat for prosjektet"
        style={[st.field, { minHeight: 76, padding: 14, fontFamily: F.m, fontSize: 14.5, lineHeight: 21, color: C.text, textAlignVertical: 'top' }]} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(m.links || []).map((u, i) => <Chip key={u + i} icon="share" label={u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 32)} onPress={() => openLink(u)} onLongPress={() => { haptic('medium'); A.setProject(name, { links: m.links.filter((_, j) => j !== i) }); }} />)}
      </View>
      <View style={[st.field, { flexDirection: 'row', alignItems: 'center', height: 46, paddingLeft: 14, paddingRight: 6 }]}>
        <TextInput value={link} onChangeText={setLink} autoCapitalize="none" keyboardType="url" placeholder="Lim inn lenke (Vercel, GitHub, kundens side)" placeholderTextColor={C.placeholder} style={[input, { fontSize: 14 }]} />
        {link.trim() ? <Chip small active label="Legg til" onPress={() => { const u = link.trim(); A.setProject(name, { links: (m.links || []).concat([/^https?:/.test(u) ? u : 'https://' + u]) }); setLink(''); }} /> : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {state.settings.zones ? [['', 'Jobb'], ['privat', 'Privat']].map(([k, l]) => <Chip key={l} small label={l} active={(m.zone || '') === k} onPress={() => A.setProject(name, { zone: k || null })} />) : null}
      </View>
    </>
  );
}
