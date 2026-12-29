import React from 'react';
import { LayoutAnimation, View } from 'react-native';
import { C } from '../theme';
import Icon from './Icon';
import { Chip, Press, Stepper, Switch, Txt, st } from './ui';
import { addTime, canSplit, isMulti, splitTarget, timesPatch } from '../logic/habits';
import { clock, fmtDur } from '../logic/dates';
import { haptic } from '../native/haptics';

/** Klokkeslettene til en vane: ett, eller flere om dagen. Hvert har sin egen bjelle. */
export default function HabitTimes({ h, A }) {
  const multi = isMulti(h), on = h.at != null, T = multi ? h.times.slice().sort((a, b) => a.at - b.at) : on ? [{ id: 'en', at: h.at, remind: !!h.remind }] : [];
  const save = p => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); A.updateHabit(h.id, p); };
  const edit = (id, p) => { if (multi) save(timesPatch(h, T.map(t => (t.id === id ? Object.assign({}, t, p) : t)))); else A.updateHabit(h.id, p); };
  // Et klokkeslett kan ikke gå oppå et annet: da hopper det over
  const move = (t, d) => { let at = t.at + d; while (T.some(x => x !== t && x.at === at)) at += d; if (at >= 300 && at <= 1425) edit(t.id, { at }); };
  const more = on && T.length < 6 && canSplit(h) ? (multi || (h.target || 1) === 1 ? ['Legg til tidspunkt', () => { const p = addTime(h); if (p) save(p); }] : ['Gi hver av de ' + h.target + ' gangene et klokkeslett', () => save(splitTarget(h))]) : null;
  return (
    <View style={[st.field, { padding: 12, gap: 10 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name="clock" size={18} />
        <View style={{ flex: 1 }}><Txt w="s">Legg i tidslinja</Txt><Txt style={{ fontSize: 12, color: C.muted }}>{multi ? T.length + ' ganger om dagen · ' + fmtDur(h.min || 30) + ' hver' : on ? clock(h.at) + ' · ' + fmtDur(h.min || 30) : 'Vises som fast blokk i dagen'}</Txt></View>
        <Switch label="Legg i tidslinja" value={on} onChange={v => save(v ? { at: 420, min: h.min || 30 } : { at: null, times: null })} />
      </View>
      {T.map(t => (
        <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}><Stepper value={clock(t.at)} labels={['Tidligere enn ' + clock(t.at), 'Senere enn ' + clock(t.at)]} onMinus={() => move(t, -15)} onPlus={() => move(t, 15)} /></View>
          <Press onPress={() => { haptic('select'); edit(t.id, { remind: !t.remind }); }} accessibilityRole="switch" accessibilityState={{ checked: !!t.remind }} accessibilityLabel={'Påminnelse ' + clock(t.at)}
            style={[{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }, t.remind ? st.ink : st.stepBtn]}><Icon name="bell" size={18} color={t.remind ? '#FFFFFF' : C.muted} /></Press>
          {multi ? <Press onPress={() => { haptic('select'); save(timesPatch(h, T.filter(x => x.id !== t.id))); }} accessibilityLabel={'Fjern ' + clock(t.at)} style={{ width: 40, height: 48, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={16} color={C.muted} /></Press> : null}
        </View>
      ))}
      {on ? <Stepper value={fmtDur(h.min || 30)} sub="varighet" labels={['Kortere', 'Lengre']} onMinus={() => A.updateHabit(h.id, { min: Math.max(5, (h.min || 30) - 5) })} onPlus={() => A.updateHabit(h.id, { min: Math.min(240, (h.min || 30) + 5) })} /> : null}
      {more ? <Chip icon="plus" label={more[0]} onPress={() => { haptic('select'); more[1](); }} style={{ alignSelf: 'flex-start' }} /> : null}
      {on ? <Txt style={{ fontSize: 12, color: C.muted }}>Bjella minner deg på det når klokka er der.</Txt> : null}
    </View>
  );
}
