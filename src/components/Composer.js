import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, LayoutAnimation, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { C, F } from '../theme';
import Icon from './Icon';
import { FadeIn, Press, Txt, st, Sheen } from './ui';
import { parseTask, repeatLabel } from '../logic/parse';
import { addDays, clock, dayTitle, fmtDur, nowMin, todayKey, dateLabel, diffDays, shortDate } from '../logic/dates';
import { estimateFor } from '../logic/learn';
import { projectList } from '../logic/model';
import { buildHistory, clash, slotChips, starters, suggestRows } from '../logic/suggest';
import { useStore } from '../store';
import { useNav } from '../nav';
import { splitMany } from '../logic/capture';
import { SPEECH_ERRORS, listen, speechAvailable } from '../native/speech';
import { haptic } from '../native/haptics';
import { guardSwipe } from '../native/motion';
import { actImage } from '../assets';

const EASE = { duration: 180, create: { type: 'easeOut', property: 'opacity' }, update: { type: 'easeInEaseOut' }, delete: { type: 'easeOut', property: 'opacity' } };
const dayWord = k => { const n = diffDays(todayKey(), k); return n >= 0 && n <= 1 ? dayTitle(k).toLowerCase() : dateLabel(k).slice(0, 3) + '. ' + shortDate(k); };
const KEYS = ['min', 'at', 'date', 'project', 'imp', 'inbox'];

/** Tittelen med det du har skrevet uthevet, så øyet finner fram med en gang. */
function Marked({ title, q }) {
  const i = q ? title.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <Txt w="s" numberOfLines={1} style={{ fontSize: 14.5 }}>{title}</Txt>;
  return <Txt w="m" numberOfLines={1} style={{ fontSize: 14.5, color: C.muted }}>{title.slice(0, i)}<Txt w="x" style={{ color: C.text }}>{title.slice(i, i + q.length)}</Txt>{title.slice(i + q.length)}</Txt>;
}

// Utkastet overlever at du bytter fane
const DRAFT = {};

const ROW_IC = { template: 'list', again: 'repeat', common: 'plus', move: 'move', open: 'check', project: 'folder', person: 'users' };

/** Skrivefelt nederst: forstår teksten mens du skriver, foreslår det du pleier, og lar deg endre alt med et trykk. */
export default function Composer({ onSubmit, mode = 'task', dateKey, inbox, placeholder, onMic, focusTick, events }) {
  const { state, A, say } = useStore();
  const nav = useNav();
  const d0 = DRAFT[mode] || {};
  const [text, setTextRaw] = useState(d0.text || '');
  const [ov0, setOv] = useState(d0.ov || {});      // det du har valgt med trykk
  // Valgte du «i dag» før midnatt, er den dagen nå forbi: da gjelder dagen du står på
  const ov = useMemo(() => { if (!ov0.date || ov0.date >= todayKey() || ov0.date === dateKey) return ov0; const o = Object.assign({}, ov0); delete o.date; return o; }, [ov0, dateKey, todayKey()]);
  const who = useRef(null); // personen du valgte: { name, project }
  const [edit, setEdit] = useState(null); // hvilken brikke som er åpen
  const [focused, setFocused] = useState(false);
  const [hearing, setHearing] = useState(false);
  const ref = useRef(null);
  const boxRef = useRef(null);
  const stopRef = useRef(null);
  const pulse = useRef(new Animated.Value(0)).current;
  const task = mode === 'task';
  DRAFT[mode] = { text, ov };
  const short = useWindowDimensions().height < 640;
  const S = state.settings, sug = task && S.suggest !== false;

  // Skriver du noe nytt om varighet, dag eller tid, vinner det over det du trykket på
  const setText = v => {
    if (task && Object.keys(ov).length) {
      if (!v.trim()) setOv({});
      else {
        const a = parseTask(text), b = parseTask(v), n = Object.assign({}, ov); let hit = false;
        KEYS.concat(['repeat', 'due', 'zone']).forEach(k => { if (k in n && JSON.stringify(a[k]) !== JSON.stringify(b[k]) && b[k] != null && b[k] !== '' && b[k] !== false) { delete n[k]; hit = true; } });
        // Er navnet byttet ut, hører oppgaven ikke lenger til den personen
        if (n.pid && who.current && v.indexOf(who.current.name) < 0) { delete n.pid; if (n.project === who.current.project) delete n.project; hit = true; }
        if (hit) setOv(n);
      }
    }
    if (!v.trim()) setEdit(null);
    setTextRaw(v);
  };

  // Snarvei / widget ba om «Ny oppgave»: sett markøren i feltet
  useEffect(() => { if (focusTick) setTimeout(() => ref.current && ref.current.focus(), 350); }, [focusTick]);
  useEffect(() => () => { if (stopRef.current) stopRef.current(); }, []);
  useEffect(() => {
    if (!hearing) { pulse.setValue(0); return; }
    const a = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    a.start(); return () => a.stop();
  }, [hearing]);

  const live = focused || !!text;
  useEffect(() => { nav.setTyping(live); return () => nav.setTyping(false); }, [live]);
  const history = useMemo(() => (sug && live ? buildHistory(state) : []), [sug, live, state.tasks, S.noSuggestFor]);
  const typed = text.trim() && task ? parseTask(text) : null;
  const p = typed ? Object.assign({}, typed, ov) : null;
  if (p && 'date' in ov) p.inbox = ov.date === null;
  const parts = p && text.length > 14 ? splitMany(text).length : 0, many = parts > 1 ? parts : 0;
  const est = p && p.title && p.min == null && S.learn !== false ? estimateFor(state, p.title) : null;
  const sure = est && est.kind !== 'similar' ? est.min : null;
  const here = p && p.inbox ? null : (p && p.date) || (inbox ? null : dateKey || todayKey());
  const min = p ? p.min || sure || 15 : 15;
  const opts = { events };
  const rows = useMemo(() => (sug && typed && !many && !hearing ? suggestRows(state, text, { date: here || todayKey(), history, p, max: short ? 2 : 3 }) : []), [sug, text, many, hearing, history, here, short, state.people, p && p.project, p && p.min]);
  const start = useMemo(() => (sug && focused && !text && !hearing && !inbox ? starters(state, history, dateKey || todayKey(), nowMin(), 4) : []), [sug, focused, !text, hearing, history, dateKey, inbox]);
  const hit = p && p.at != null && here && !p.repeat ? clash(state, here, p.at, min, opts) : null;
  const slots = useMemo(() => (p && !p.repeat && (edit === 'at' || hit) ? slotChips(state, here || todayKey(), min, opts) : []), [edit, !!hit, here, min, state.tasks, !p || p.repeat]);

  const pick = (k, v) => { haptic('select'); LayoutAnimation.configureNext(EASE); setOv(o => Object.assign({}, o, typeof k === 'object' ? k : { [k]: v })); setEdit(null); };
  const toggle = k => { haptic('select'); LayoutAnimation.configureNext(EASE); setEdit(e => (e === k ? null : k)); };

  // Brikkene: det som er forstått er fylt, resten er stille valg. Alle kan trykkes.
  const chips = !p ? [] : [
    ['min', p.min ? fmtDur(p.min) : est ? fmtDur(est.min) + (est.kind === 'similar' ? '?' : ' · som sist') : '15 m', !!(p.min || sure), 'Varighet'],
    p.repeat ? null : ['date', here ? dayWord(here) : 'innboks', !!(p.date || p.inbox || 'date' in ov), 'Dag'],
    ['at', p.at != null ? 'kl ' + clock(p.at) : 'tid', p.at != null, 'Klokkeslett'],
    p.repeat ? ['repeat', repeatLabel(p.repeat), true, 'Gjentakelse'] : null,
    p.due ? ['due', 'frist ' + dateLabel(p.due).slice(0, 3) + '. ' + shortDate(p.due), true, 'Frist'] : null,
    ['project', p.project ? '#' + p.project : '# prosjekt', !!p.project, 'Prosjekt'],
    p.zone ? ['zone', 'etter jobb', true, 'Etter jobb'] : null,
    ['imp', 'viktig', !!p.imp, 'Viktig']
  ].filter(Boolean);
  const press = k => { if (k === 'imp') pick('imp', !p.imp); else if (k === 'zone') pick('zone', undefined); else if (k === 'due') pick({ due: null, date: p.due }); else toggle(k); };
  const t0 = todayKey();
  const choices = !p || !edit ? [] : edit === 'min' ? [5, 10, 15, 30, 45, 60, 90, 120, 180, 240].map(m => [fmtDur(m), () => pick('min', m), min === m])
    : edit === 'date' ? [0, 1, 2, 3, 4, 5, 6, 7].map(i => addDays(t0, i)).map(k => [dayWord(k), () => pick('date', k), here === k]).concat([['innboks', () => pick('date', null), !here]])
      : edit === 'at' ? slots.map(s => [s.label, () => pick({ at: s.at, date: s.date }), false]).concat(p.at != null ? [['uten tid', () => pick('at', null), false]] : [], [480, 540, 600, 720, 780, 840, 900, 960, 1080, 1140].map(m => [clock(m), () => pick('at', m), p.at === m]))
        : edit === 'project' ? (p.project ? [['uten prosjekt', () => pick('project', ''), false]] : []).concat(projectList(state).filter(x => x.name).slice(0, 12).map(x => [x.name, () => pick('project', x.name), p.project === x.name]))
          : edit === 'repeat' ? [['bare én gang', () => pick({ repeat: null, date: here || t0 }), false], ['hver dag', () => pick('repeat', { kind: 'daily' }), false], ['hverdager', () => pick('repeat', { kind: 'weekdays' }), false]] : [];

  const send = (txt, over) => {
    if (stopRef.current) { stopRef.current(); stopRef.current = null; }
    const go = from => { onSubmit(txt, over, from); };
    setTextRaw(''); setOv({}); setEdit(null);
    if (task && boxRef.current && boxRef.current.measureInWindow) { let sent = false; const once = f => { if (!sent) { sent = true; go(f); } }; boxRef.current.measureInWindow((x, y, w, h) => once({ x, y, w, h })); setTimeout(() => once(null), 60); } else go(null);
  };
  // Er det flere oppgaver i teksten, ser du over dem først
  const review = () => { haptic('light'); nav.open('dump', { text, to: here || 'inbox' }); setText(''); };
  const submit = () => { if (!text.trim()) return; if (many > 1) { review(); return; } send(text.trim(), Object.keys(ov).length ? ov : undefined); };
  // Forslaget pluss det du alt har skrevet om dag, tid og varighet
  const overFrom = r => Object.assign({ title: r.title }, r.min && !(p && p.min) ? { min: r.min } : {}, r.project && !(p && p.project) ? { project: r.project } : {}, ov);
  const take = r => {
    if (r.kind === 'project' || r.kind === 'person') { haptic('select'); if (r.pid) who.current = { name: r.title, project: r.project }; setTextRaw(r.fill); setOv(o => Object.assign({}, o, r.project ? { project: r.project } : {}, r.pid ? { pid: r.pid } : {})); return; }
    if (r.kind === 'template') { haptic('light'); setText(''); nav.open('template', { id: r.id, project: r.project, start: r.start }); return; }
    if (r.kind === 'open') { haptic('light'); setText(''); nav.open('task', r.id); return; }
    if (r.kind === 'move') { haptic('light'); setText(''); A.place(r.id, here, more(p)); say('Flyttet ' + (here ? (here === dateKey ? 'hit' : 'til ' + dayWord(here)) : 'til innboksen') + ': ' + r.title, true); return; }
    send(text.trim() || r.title, overFrom(r));
  };
  // Tid, varighet, frist og viktig du har skrevet, følger med oppgaven som flyttes
  const more = x => Object.assign({}, x.at != null && here ? { at: x.at } : {}, x.min ? { min: x.min } : {}, x.due ? { due: x.due } : {}, x.imp ? { imp: true } : {});
  const fill = r => { haptic('select'); setTextRaw(r.title + ' '); setOv(o => Object.assign({}, p ? KEYS.concat(['repeat', 'due', 'zone']).reduce((a, k) => (typed[k] != null && typed[k] !== '' && typed[k] !== false ? Object.assign(a, { [k]: typed[k] }) : a), {}) : {}, r.min && !(p && p.min) ? { min: r.min } : {}, r.project && !(p && p.project) ? { project: r.project } : {}, o)); if (ref.current) ref.current.focus(); };
  const hide = r => { if (!r.key) return; haptic('medium'); LayoutAnimation.configureNext(EASE); A.setSetting('noSuggestFor', Object.assign({}, S.noSuggestFor || {}, { [r.key]: true })); say('Foreslår ikke «' + r.title + '» mer'); };

  const mic = async () => {
    if (hearing) { if (stopRef.current) stopRef.current(); return; }
    if (!speechAvailable()) { if (ref.current) ref.current.focus(); if (onMic) onMic(); return; }
    haptic('medium');
    setHearing(true);
    stopRef.current = await listen({
      onText: t => { if (t) setText(t.charAt(0).toUpperCase() + t.slice(1)); },
      onEnd: () => { setHearing(false); stopRef.current = null; haptic('light'); },
      onError: code => { setHearing(false); stopRef.current = null; if (code !== 'aborted') say(SPEECH_ERRORS[code] || 'Fikk ikke med meg det – prøv igjen'); }
    });
  };

  const showMic = task && (onMic || speechAvailable()) && (!text || hearing);
  const pill = (key, label, on, onPress, a11y, strong) => (
    <Press key={key} onPress={onPress} accessibilityLabel={a11y || label} accessibilityState={{ selected: !!on }} hitSlop={{ top: 6, bottom: 6 }}
      style={[{ height: 34, paddingHorizontal: 13, borderRadius: 17, justifyContent: 'center', backgroundColor: strong ? C.accent : on ? C.accentSoft : C.cardStrong, borderWidth: 1, borderColor: strong ? C.accent : on ? 'transparent' : C.line || C.ghost }]}>
      <Txt w={on || strong ? 'b' : 's'} style={{ fontSize: 12.5, color: strong ? '#FFFFFF' : on ? C.accentText : C.muted }}>{label}</Txt>
    </Press>
  );
  const strip = children => <ScrollView {...guardSwipe} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>{children}</ScrollView>;

  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 8, gap: 8 }}>
      {hearing && !text ? (
        <View style={[st.chipBg, { alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16 }]}>
          <Txt w="b" style={{ fontSize: 12, color: C.accent }}>Lytter … si f.eks. «Ring Per i morgen klokka 14, et kvarter»</Txt>
        </View>
      ) : null}
      {many > 1 ? (
        <Press scale={0.98} onPress={review} accessibilityLabel={many + ' oppgaver. Se over'} style={[st.ink, { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 16, borderRadius: 20 }]}><Sheen r={20} /><Icon name="spark" size={14} color="#FFFFFF" /><Txt w="b" style={{ fontSize: 13.5, color: '#FFFFFF' }}>{many} oppgaver · se over</Txt></Press>
      ) : null}
      {rows.length && !edit ? (
        <View style={[st.glass, { backgroundColor: C.solid, borderRadius: 24, paddingVertical: 4, overflow: 'hidden' }]}>
          {rows.map((r, i) => { const im = actImage(r.title), act = { template: 'Se malen', again: 'Legg til', common: 'Legg til', move: 'Flytt hit', open: 'Åpne', project: 'Bruk', person: 'Bruk' }[r.kind]; return (
            <FadeIn key={r.k} delay={i * 28} from={6}>
              <View style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: i ? 1 : 0, borderColor: C.line || C.ghost, marginHorizontal: 14 }}>
                <Press scale={0.985} onPress={() => take(r)} onLongPress={() => hide(r)} accessibilityLabel={act + ': ' + r.title + (r.sub ? ', ' + r.sub : '')} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 50, paddingVertical: 6 }}>
                  {im ? <Image source={im} style={{ width: 30, height: 30 }} /> : <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={ROW_IC[r.kind]} size={15} color={C.accentText} /></View>}
                  <View style={{ flex: 1 }}><Marked title={r.title} q={r.kind === 'project' || r.kind === 'person' ? '' : (typed.title || '')} />{r.sub ? <Txt numberOfLines={1} style={{ fontSize: 12, color: C.muted, marginTop: 1 }}>{r.sub}</Txt> : null}</View>
                  {r.kind === 'move' || r.kind === 'open' || r.kind === 'template' ? <Txt w="b" style={{ fontSize: 12.5, color: C.accentText }}>{act}</Txt> : null}
                </Press>
                {r.kind === 'again' || r.kind === 'common' ? <Press onPress={() => fill(r)} accessibilityLabel={'Sett inn «' + r.title + '» og endre'} style={{ width: 42, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 }}><Icon name="fill" size={17} color={C.muted} /></Press> : null}
              </View>
            </FadeIn>); })}
        </View>
      ) : null}
      {hit && !edit ? strip([<View key="t" style={{ height: 34, justifyContent: 'center' }}><Txt w="b" style={{ fontSize: 12.5, color: C.warnText || C.imp }}>{hit.title} {clock(hit.s)}–{clock(hit.e)} da</Txt></View>].concat(slots.map(s => pill(s.label, s.label, true, () => pick({ at: s.at, date: s.date }), 'Bytt til ' + s.label)))) : null}
      {edit ? strip(choices.map(([l, fn, on], i) => pill(edit + i, l, edit === 'at' && i < slots.length, fn, l, on))) : null}
      {p && many < 2 ? strip(chips.map(([k, l, on, name]) => pill(k, l, on, () => press(k), name + ': ' + l, edit === k))) : null}
      {!p && start.length ? strip(start.map(r => { const im = actImage(r.title); return (
        <Press key={r.k} onPress={() => take(r)} onLongPress={() => hide(r)} accessibilityLabel={'Legg til: ' + r.title} style={[st.chipBg, { flexDirection: 'row', alignItems: 'center', gap: 7, height: 38, paddingLeft: im ? 6 : 13, paddingRight: 14, borderRadius: 19, maxWidth: 240 }]}>
          {im ? <Image source={im} style={{ width: 26, height: 26 }} /> : null}<Txt w="b" numberOfLines={1} style={{ fontSize: 12.5, flexShrink: 1 }}>{r.title}</Txt><Txt style={{ fontSize: 12, color: C.muted }}>{fmtDur(r.min)}</Txt>
        </Press>); })) : null}
      <View ref={boxRef} collapsable={false} style={[st.chipBg, { flexDirection: 'row', alignItems: 'center', height: 52, borderRadius: 26, paddingLeft: 18, paddingRight: 6, gap: 6, backgroundColor: C.cardStrong }, C.glass && { height: 56, borderRadius: 28, paddingRight: 7, backgroundColor: C.dark ? 'rgba(44,46,80,0.96)' : 'rgba(255,255,255,0.90)', boxShadow: C.shadow }, C.glass && focused && { borderColor: C.accent, borderWidth: 1.5 }, hearing && { borderColor: C.accent }]}>
        <TextInput ref={ref} value={text} onChangeText={setText} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onSubmitEditing={submit} blurOnSubmit={false} returnKeyType="done"
          placeholder={hearing ? 'Lytter …' : placeholder} placeholderTextColor={C.placeholder} accessibilityLabel={placeholder}
          style={{ flex: 1, fontFamily: F.m, fontSize: 15, color: C.text, paddingVertical: 0 }} />
        {showMic ? (
          <Press onPress={mic} accessibilityLabel={hearing ? 'Stopp lytting' : 'Si oppgaven'} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}>
            {hearing ? <Animated.View pointerEvents="none" style={{ position: 'absolute', width: 40, height: 40, borderRadius: 20, backgroundColor: C.accent, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.7] }) }] }} /> : null}
            <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: hearing ? C.accent : 'transparent' }}>
              <Icon name="mic" size={19} color={hearing ? '#FFFFFF' : C.muted} />
            </View>
          </Press>
        ) : null}
        <Press onPress={submit} accessibilityLabel="Legg til" style={[st.ink, { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', transform: [{ scale: text.trim() ? 1.06 : 1 }] }, C.glass && !text.trim() && { backgroundColor: C.accentSoft, borderColor: 'transparent', boxShadow: undefined }]}>
          {!C.glass || text.trim() ? <Sheen r={20} /> : null}
          <Icon name="plus" size={18} color={C.glass && !text.trim() ? C.accentText : '#FFFFFF'} stroke={2.4} />
        </Press>
      </View>
      {!task && focused && !text ? strip([['Gå tur 30 min'], ['Meditere 10 min kl 7'], ['Ingen skjerm etter 22'], ['Strekk ut hverdager']].map(([l]) => pill(l, l, false, () => setTextRaw(l + ' ')))) : null}
    </View>
  );
}
