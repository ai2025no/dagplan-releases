import React from 'react';
import { Pressable, View } from 'react-native';
import { C, projHue, rgba } from '../theme';
import { Txt } from './ui';
import { LET, clock, fmtDur, fromKey, monIdx, todayKey } from '../logic/dates';

const PPM = 0.82;      // piksler per minutt
const GUTTER = 30;     // bredde på klokkeslett-kolonnen

/**
 * Hele uka i ett bilde: én kolonne per dag, blokker plassert etter klokkeslett.
 * Trykk på en blokk for detaljer, hold for å flytte den til en annen dag, trykk på dagen for å åpne den.
 */
export default function WeekTimeline({ days, plans, state, onTask, onDay, onLong, dragId, nowMin }) {
  const today = todayKey();
  // Felles tidsrom for alle dagene, rundet til hele timer
  let lo = 24 * 60, hi = 0;
  plans.forEach(P => {
    lo = Math.min(lo, P.D.s); hi = Math.max(hi, P.D.e);
    P.placed.forEach(t => { lo = Math.min(lo, t.s); hi = Math.max(hi, Math.min(t.e, 1440)); });
    P.fixed.forEach(f => { if (f.type !== 'break') { lo = Math.min(lo, f.s); hi = Math.max(hi, Math.min(f.e, 1440)); } });
  });
  lo = Math.floor(lo / 60) * 60; hi = Math.min(1440, Math.ceil(hi / 60) * 60);
  const H = (hi - lo) * PPM;
  const hours = []; for (let m = lo; m <= hi; m += 60) hours.push(m);
  const y = m => (Math.max(lo, Math.min(hi, m)) - lo) * PPM;

  return (
    <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 22, paddingTop: 10, paddingBottom: 12, paddingRight: 6 }}>
      <View style={{ flexDirection: 'row', paddingLeft: GUTTER, marginBottom: 8 }}>
        {days.map((k, i) => {
          const P = plans[i], isT = k === today, over = P.free < 0;
          const pct = Math.max(0, Math.min(1, P.total / Math.max(1, P.avail)));
          return (
            <Pressable key={k} onPress={() => onDay(k)} style={{ flex: 1, alignItems: 'center', gap: 3 }} accessibilityLabel={'Åpne ' + k}>
              <Txt w="b" style={{ fontSize: 10, color: isT ? C.accent : C.muted }}>{LET[monIdx(k)]}</Txt>
              <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: isT ? C.accent : 'transparent' }}>
                <Txt w="x" style={{ fontSize: 13, color: isT ? '#FFFFFF' : C.text }}>{fromKey(k).getDate()}</Txt>
              </View>
              <View style={{ width: '70%', height: 3, borderRadius: 2, backgroundColor: C.faint, overflow: 'hidden' }}>
                <View style={{ width: pct * 100 + '%', height: 3, backgroundColor: over ? C.imp : C.accent }} />
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', height: H + 8 }}>
        <View style={{ width: GUTTER }}>
          {hours.map(m => <Txt key={m} style={{ position: 'absolute', top: y(m) - 6, right: 5, fontSize: 9.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{clock(m).slice(0, 2)}</Txt>)}
        </View>
        <View style={{ flex: 1 }}>
          {hours.map(m => <View key={m} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: y(m), height: 1, backgroundColor: C.line }} />)}
          <View style={{ flexDirection: 'row', height: H }}>
            {days.map((k, i) => {
              const P = plans[i], isT = k === today;
              return (
                <View key={k} style={{ flex: 1, marginHorizontal: 1.5 }}>
                  {/* Arbeidsdagen som svak bakgrunn */}
                  <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: y(P.D.s), height: Math.max(0, y(P.D.e) - y(P.D.s)), borderRadius: 8, backgroundColor: isT ? C.accentSoft : C.ghost }} />
                  {P.fixed.filter(f => f.type !== 'break' && f.s < hi).map((f, j) => (
                    <View key={'f' + j} pointerEvents="none" style={{ position: 'absolute', left: 1, right: 1, top: y(f.s) + 1, height: Math.max(6, y(f.e) - y(f.s) - 2), borderRadius: 5, backgroundColor: C.faint, borderWidth: 1, borderStyle: 'dashed', borderColor: C.gap }} />
                  ))}
                  {P.placed.filter(t => t.s < hi).map(t => {
                    const col = t.project ? projHue(state, t.project).c : C.accent;
                    const h = Math.max(13, y(t.e) - y(t.s) - 2);
                    const lines = Math.max(1, Math.floor((h - 4) / 11));
                    return (
                      <Pressable key={t.id} onPress={() => onTask(t.id)} onLongPress={() => onLong(t, k)} delayLongPress={280} accessibilityLabel={t.title + ', ' + clock(t.s) + ', ' + fmtDur(t.min)}
                        style={{ position: 'absolute', left: 1, right: 1, top: y(t.s) + 1, height: h, borderRadius: 6, overflow: 'hidden', paddingHorizontal: 3, paddingVertical: 2,
                          backgroundColor: t.done ? C.faint : rgba(col, C.dark ? 0.42 : 0.26), borderLeftWidth: 3, borderLeftColor: t.done ? C.checkOff : t.imp ? C.imp : col, opacity: dragId === t.id ? 0.35 : 1 }}>
                        <Txt w="b" numberOfLines={lines} style={{ fontSize: 9.5, lineHeight: 11, color: t.done ? C.muted : C.text, textDecorationLine: t.done ? 'line-through' : 'none' }}>{t.title}</Txt>
                      </Pressable>
                    );
                  })}
                  {isT && nowMin != null && nowMin >= lo && nowMin <= hi ? (
                    <View pointerEvents="none" style={{ position: 'absolute', left: -2, right: -2, top: y(nowMin) - 1, height: 2, borderRadius: 1, backgroundColor: C.imp }}>
                      <View style={{ position: 'absolute', left: -2, top: -3, width: 8, height: 8, borderRadius: 4, backgroundColor: C.imp }} />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      </View>
      <Txt style={{ fontSize: 11, color: C.muted, textAlign: 'center', marginTop: 6 }}>Trykk for detaljer · hold for å flytte · trykk på datoen for å åpne dagen</Txt>
    </View>
  );
}
