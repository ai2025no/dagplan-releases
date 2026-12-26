import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, TextInput, View } from 'react-native';
import { C, F } from '../theme';
import Icon from './Icon';
import { Press, Txt, st, Sheen } from './ui';
import { parseTask, repeatLabel } from '../logic/parse';
import { addDays, clock, dayTitle, fmtDur, todayKey, dateLabel, diffDays, shortDate } from '../logic/dates';
import { estimateFor } from '../logic/learn';
import { useStore } from '../store';
import { useNav } from '../nav';
import { splitMany } from '../logic/capture';
import { SPEECH_ERRORS, listen, speechAvailable } from '../native/speech';
import { haptic } from '../native/haptics';

/** Skrivefelt nederst: tolker teksten mens du skriver, foreslår lært varighet, og tar imot tale. */
export default function Composer({ onSubmit, mode = 'task', dateKey, placeholder, onMic, focusTick }) {
  const { state, say } = useStore();
  const nav = useNav();
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [hearing, setHearing] = useState(false);
  const ref = useRef(null);
  const stopRef = useRef(null);
  const pulse = useRef(new Animated.Value(0)).current;

  // Snarvei / widget ba om «Ny oppgave»: sett markøren i feltet
  useEffect(() => { if (focusTick) setTimeout(() => ref.current && ref.current.focus(), 350); }, [focusTick]);
  useEffect(() => () => { if (stopRef.current) stopRef.current(); }, []);
  useEffect(() => {
    if (!hearing) { pulse.setValue(0); return; }
    const a = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    a.start(); return () => a.stop();
  }, [hearing]);

  const p = text.trim() && mode === 'task' ? parseTask(text) : null;
  const many = p && text.length > 14 ? splitMany(text).length : 0;
  const est = p && p.title && p.min == null && state.settings.learn !== false ? estimateFor(state, p.title) : null;
  const chips = [];
  if (p) {
    if (est) chips.push([fmtDur(est.min) + ' · som sist', true]);
    else chips.push([fmtDur(p.min || 15) + (p.min ? '' : ' (vanlig)')]);
    if (p.at != null) chips.push(['kl ' + clock(p.at)]);
    if (p.inbox) chips.push(['innboks']);
    else if (p.date) { const n = diffDays(todayKey(), p.date); chips.push([n >= 0 && n <= 1 ? dayTitle(p.date).toLowerCase() : dateLabel(p.date).slice(0, 3) + '. ' + shortDate(p.date)]); }
    if (p.due) chips.push(['frist ' + dateLabel(p.due).slice(0, 3) + '. ' + shortDate(p.due), true]);
    if (p.repeat) chips.push([repeatLabel(p.repeat)]);
    if (p.zone) chips.push(['etter jobb']);
    if (p.project) chips.push(['#' + p.project]);
    if (p.imp) chips.push(['viktig']);
  }
  const tomorrow = dateKey === addDays(todayKey(), 1);
  const quick = mode === 'habit'
    ? [['Gå tur 30 min', 'Gå tur 30 min'], ['Meditere 10 min kl 7', 'Meditere 10 min kl 7'], ['Ingen skjerm etter 22', 'Ingen skjerm etter 22'], ['Strekk ut hverdager', 'Strekk ut hverdager']]
    : [['10 min', '10 min'], ['30 min', '30 min'], ['1 t', '1 t'], ['2 t', '2 t'], ['kl 14', 'kl14'], [tomorrow ? 'i dag' : 'i morgen', tomorrow ? 'i dag' : 'i morgen'], ['hver dag', 'hver dag'], ['#prosjekt', '#'], ['! viktig', '!'], ['senere', 'senere']];
  const submit = () => {
    if (stopRef.current) { stopRef.current(); stopRef.current = null; }
    if (!text.trim()) return;
    onSubmit(text.trim()); setText('');
  };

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

  const showMic = mode === 'task' && (onMic || speechAvailable()) && (!text || hearing);
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 8, gap: 8 }}>
      {hearing && !text ? (
        <View style={[st.chipBg, { alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16 }]}>
          <Txt w="b" style={{ fontSize: 12, color: C.accent }}>Lytter … si f.eks. «Ring Per i morgen klokka 14, et kvarter»</Txt>
        </View>
      ) : null}
      {many > 1 ? (
        <Press scale={0.98} onPress={() => { nav.open('dump', text); setText(''); }} accessibilityLabel={many + ' oppgaver. Se over'} style={[st.ink, { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 16, borderRadius: 20 }]}><Sheen r={20} /><Icon name="spark" size={14} color="#FFFFFF" stroke={2.4} /><Txt w="b" style={{ fontSize: 13.5, color: '#FFFFFF' }}>{many} oppgaver · se over</Txt></Press>
      ) : p ? (
        <View style={[st.chipBg, { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingVertical: 6, paddingLeft: 12, paddingRight: 8, borderRadius: 16 }]}>
          <Txt w="x" style={{ fontSize: 12 }}>{p.title || 'Ny oppgave'}</Txt>
          {chips.map(([c, hot], i) => (
            <View key={i} style={{ backgroundColor: hot ? C.accentSoft : C.ghost, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9 }}>
              <Txt w="b" style={{ fontSize: 11.5, color: hot ? C.accentText : C.text }}>{c}</Txt>
            </View>
          ))}
        </View>
      ) : null}
      <View style={[st.chipBg, { flexDirection: 'row', alignItems: 'center', height: 52, borderRadius: 26, paddingLeft: 18, paddingRight: 6, gap: 6, backgroundColor: C.cardStrong }, C.glass && { height: 56, borderRadius: 28, paddingRight: 7, backgroundColor: C.dark ? 'rgba(44,46,80,0.96)' : 'rgba(255,255,255,0.90)', boxShadow: C.shadow }, C.glass && focused && { borderColor: C.accent, borderWidth: 1.5 }, hearing && { borderColor: C.accent }]}>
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
      {focused || (text && !hearing) ? <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6 }}>
        {quick.map(([l, tok]) => (
          <Press key={l} onPress={() => setText(mode === 'habit' ? tok : (text.trim() + ' ' + tok).trim() + ' ')} style={[st.chipBg, { height: 30, paddingHorizontal: 12, borderRadius: 15, justifyContent: 'center' }]}>
            <Txt w="b" style={{ fontSize: 12 }}>{l}</Txt>
          </Press>
        ))}
      </ScrollView> : null}
    </View>
  );
}
