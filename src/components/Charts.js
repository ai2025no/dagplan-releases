import React from 'react';
import { View } from 'react-native';
import { C } from '../theme';
import { Txt } from './ui';
import { fmtDur, fromKey, isoWeek } from '../logic/dates';

const hrs = m => (m >= 60 ? (Math.round(m / 6) / 10).toString().replace('.', ',') + ' t' : Math.round(m) + ' m');

/** Søyler per uke (minutter). Verdi over søyla for høyeste og nåværende uke, ukenummer under. */
export function WeekBars({ weeks, color, height = 72, target }) {
  const max = Math.max(30, target || 0, ...weeks.map(w => w.min));
  const peak = weeks.reduce((a, w) => (w.min > a.min ? w : a), weeks[0] || { min: 0 });
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: height + 14 }}>
        {target ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: (target / max) * height, height: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: C.gap }} /> : null}
        {weeks.map(w => (
          <View key={w.ws} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
            <Txt w="b" style={{ fontSize: 9.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{w.min > 0 && (w.cur || w === peak) ? hrs(w.min) : ''}</Txt>
            <View style={{ width: '100%', height: Math.max(3, (w.min / max) * height), borderRadius: 5, backgroundColor: w.min > 0 ? color : C.faint, opacity: w.cur || !w.min ? 1 : 0.55 }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
        {weeks.map(w => <Txt key={w.ws} w={w.cur ? 'x' : 's'} style={{ flex: 1, textAlign: 'center', fontSize: 10, color: w.cur ? C.text : C.muted }}>{w.cur ? 'nå' : 'u' + isoWeek(fromKey(w.ws))}</Txt>)}
      </View>
    </View>
  );
}

/** Stablede søyler per uke – én farge per prosjekt. rows = [{ name, color, weeks:[{ws,min,cur}] }] */
export function StackedWeeks({ rows, height = 96 }) {
  if (!rows.length) return null;
  const n = rows[0].weeks.length;
  const totals = []; for (let i = 0; i < n; i++) totals.push(rows.reduce((a, r) => a + r.weeks[i].min, 0));
  const max = Math.max(60, ...totals);
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: height + 14 }}>
        {totals.map((tot, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
            <Txt w="b" style={{ fontSize: 9.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{tot > 0 ? hrs(tot) : ''}</Txt>
            <View style={{ width: '100%', height: Math.max(3, (tot / max) * height), borderRadius: 6, overflow: 'hidden', backgroundColor: C.faint, justifyContent: 'flex-end' }}>
              {rows.map(r => (r.weeks[i].min > 0 ? <View key={r.name} style={{ height: (r.weeks[i].min / max) * height, backgroundColor: r.color, marginTop: 2 }} /> : null))}
            </View>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        {rows[0].weeks.map(w => <Txt key={w.ws} w={w.cur ? 'x' : 's'} style={{ flex: 1, textAlign: 'center', fontSize: 10, color: w.cur ? C.text : C.muted }}>{w.cur ? 'nå' : 'u' + isoWeek(fromKey(w.ws))}</Txt>)}
      </View>
    </View>
  );
}

export { hrs, fmtDur };
