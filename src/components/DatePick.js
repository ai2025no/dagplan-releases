import React, { useState } from 'react';
import { View } from 'react-native';
import { C } from '../theme';
import { addDays, cap, clock, dateLabel, dkey, fromKey, MON, monIdx, pad, todayKey } from '../logic/dates';
import Icon from './Icon';
import { Chip, Press, Sheen, Txt, st, Strip } from './ui';
import { haptic } from '../native/haptics';

/** Månedskalender: velg hvilken som helst dato med ett trykk. `dot(k)` gir prikk på dager som har noe. */
export function MonthPick({ value, onPick, dot, min }) {
  const t = todayKey();
  const [ym, setYm] = useState((value || t).slice(0, 7));
  const [y, m] = ym.split('-').map(Number);
  const first = dkey(new Date(y, m - 1, 1)), n = new Date(y, m, 0).getDate();
  const go = d => { haptic('select'); setYm(dkey(new Date(y, m - 1 + d, 1)).slice(0, 7)); };
  const cells = []; for (let i = 0; i < monIdx(first); i++) cells.push(null);
  for (let i = 0; i < n; i++) cells.push(addDays(first, i));
  while (cells.length % 7) cells.push(null);
  const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return (
    <View style={[st.field, { padding: 12, gap: 4 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Press onPress={() => go(-1)} accessibilityLabel="Forrige måned" style={{ width: 44, height: 40, alignItems: 'center', justifyContent: 'center' }}><Icon name="chevL" size={17} color={C.text} /></Press>
        <Txt w="x" style={{ flex: 1, textAlign: 'center', fontSize: 15 }}>{cap(MON[m - 1])} {y}</Txt>
        <Press onPress={() => go(1)} accessibilityLabel="Neste måned" style={{ width: 44, height: 40, alignItems: 'center', justifyContent: 'center' }}><Icon name="chevR" size={17} color={C.text} /></Press>
      </View>
      <View style={{ flexDirection: 'row' }}>{['Ma', 'Ti', 'On', 'To', 'Fr', 'Lø', 'Sø'].map(x => <Txt key={x} w="b" style={{ flex: 1, textAlign: 'center', fontSize: 11, color: C.muted }}>{x}</Txt>)}</View>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {r.map((k, j) => {
            if (!k) return <View key={j} style={{ flex: 1, height: 42 }} />;
            const on = k === value, off = min && k < min;
            return (
              <Press key={k} disabled={!!off} onPress={() => { haptic('select'); onPick(k); }} accessibilityLabel={dateLabel(k)} style={{ flex: 1, height: 42, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}>
                  {/* Eget lag som tegnes på nytt: Android mister hjørnene når kant og skygge legges på en flate som alt er tegnet */}
                  {on || k === t ? <View key={on ? 'on' : 'today'} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 13, overflow: 'hidden', backgroundColor: on ? C.ink : C.accentSoft }}>{on ? <Sheen r={13} /> : null}</View> : null}
                  <Txt w={on || k === t ? 'x' : 's'} style={{ fontSize: 14, color: on ? '#FFFFFF' : off ? C.placeholder : k === t ? C.accentText : C.text }}>{fromKey(k).getDate()}</Txt>
                  {dot && dot(k) ? <View style={{ position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: on ? '#FFFFFF' : C.accent }} /> : null}
                </View>
              </Press>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** Klokkeslett med to trykk: time, så minutt. */
export function TimePick({ value, onPick, from = 0 }) {
  const h = Math.floor((value || 0) / 60), m = (value || 0) % 60;
  const hours = []; for (let i = from; i < 24; i++) hours.push(i);
  return (
    <View style={{ gap: 8 }}>
      <Strip bleed={12} contentOffset={{ x: Math.max(0, (h - from - 2) * 48), y: 0 }}>
        {hours.map(i => <Chip key={i} small label={pad(i)} active={i === h} onPress={() => { haptic('select'); onPick(i * 60 + m); }} />)}
      </Strip>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {[0, 10, 15, 20, 30, 40, 45, 50].map(i => <Chip key={i} small label={':' + pad(i)} active={i === m} onPress={() => { haptic('select'); onPick(h * 60 + i); }} />)}
      </View>
      <Txt style={{ fontSize: 11.5, color: C.muted }}>Starter {clock(value || 0)}</Txt>
    </View>
  );
}
