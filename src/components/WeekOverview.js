import React, { useState } from 'react';
import { LayoutAnimation, View } from 'react-native';
import { C, projHue } from '../theme';
import Icon from './Icon';
import { Press, Txt, st } from './ui';
import { GlassStack } from './Charts';
import { LET, clock, dayTitle, fmtDur, fromKey, monIdx } from '../logic/dates';
import { haptic } from '../native/haptics';

const EASE = { duration: 220, create: { type: 'easeInEaseOut', property: 'opacity' }, update: { type: 'spring', springDamping: 0.85 }, delete: { type: 'easeInEaseOut', property: 'opacity' } };
const H = 132;

/**
 * Ukeoversikt: én søyle per dag som viser hvor full dagen er (fargene er prosjektene, rødt = for mye),
 * og listen for dagen du trykker på under. Hold på en oppgave for å dra den til en annen dag.
 */
export default function WeekOverview({ days, plans, state, onTask, onLong, onOpenDay }) {
  const [sel, setSel] = useState(0);
  const P = plans[sel];
  const maxAvail = Math.max(60, ...plans.map(p => Math.max(p.avail, p.total)));
  return (
    <View style={{ gap: 10 }}>
      <View style={[st.glass, { borderRadius: 24, padding: 12, paddingBottom: 10 }]}>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-end' }}>
          {days.map((k, i) => {
            const p = plans[i], on = i === sel, over = p.free < 0;
            const capH = (Math.max(p.avail, 0) / maxAvail) * H;
            // Segmenter per prosjekt (gjort = blekere)
            const seg = {};
            p.placed.forEach(t => { const key = (t.project || '') + (t.done ? '|d' : ''); seg[key] = (seg[key] || 0) + t.min; });
            const parts = Object.keys(seg).sort((a, b) => (a.endsWith('|d') ? -1 : 1) - (b.endsWith('|d') ? -1 : 1));
            return (
              <Press key={k} scale={0.96} onPress={() => { haptic('select'); LayoutAnimation.configureNext(EASE); setSel(i); }} accessibilityLabel={dayTitle(k) + ', ' + fmtDur(p.total) + ' planlagt'}
                style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 6, borderRadius: 16, backgroundColor: on ? C.accentSoft : 'transparent' }}>
                <Txt w="b" style={{ fontSize: 11, color: over ? C.imp : C.muted }}>{p.total ? fmtDur(p.total).replace(' ', '') : '–'}</Txt>
                <View style={{ width: '62%', height: H, justifyContent: 'flex-end' }}>
                  {/* kapasiteten (arbeidsdagen) som en svak bakgrunn */}
                  <View style={[{ position: 'absolute', bottom: 0, left: 0, right: 0, height: capH, borderRadius: C.glass ? 12 : 8, backgroundColor: C.faint }, C.glass && { left: '50%', marginLeft: -18, right: undefined, width: 36, borderRadius: 14, backgroundColor: C.groove }]} />
                  {C.glass ? <View style={{ alignItems: 'center' }}><GlassStack max={maxAvail} height={H} width={30} delay={i * 40} parts={parts.slice().reverse().map(key => { const [pr, d] = key.split('|'); return { k: key, min: seg[key], c: pr ? projHue(state, pr).c : d ? '#C9CDE2' : C.none }; })} /></View> : <View style={[{ borderRadius: 8, overflow: 'hidden' }, C.glass && { borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' }]}>
                    {parts.map(key => {
                      const [proj, d] = key.split('|');
                      const c = proj ? projHue(state, proj).c : C.accent;
                      return <View key={key} style={{ height: Math.max(3, (seg[key] / maxAvail) * H), backgroundColor: c, opacity: d ? 0.35 : C.glass ? 0.82 : 1, borderTopWidth: C.glass ? 1 : 1.5, borderTopColor: C.glass ? 'rgba(255,255,255,0.75)' : C.solid }} />;
                    })}
                    {C.glass ? <View pointerEvents="none" style={{ position: 'absolute', left: 3, top: 3, bottom: 3, width: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.5)' }} /> : null}
                  </View>}
                  {over ? <View style={{ position: 'absolute', bottom: capH - 1, left: -3, right: -3, height: C.glass ? 3 : 2, backgroundColor: C.imp, borderRadius: 2, opacity: C.glass ? 0.7 : 1, ...(C.glass ? { left: '50%', right: undefined, marginLeft: -22, width: 44 } : null) }} /> : null}
                </View>
                <View style={{ alignItems: 'center' }}>
                  <Txt w="b" style={{ fontSize: 10.5, color: on ? C.accent : C.muted }}>{i === 0 ? 'I DAG' : LET[monIdx(k)]}</Txt>
                  <Txt w="x" style={{ fontSize: 16, color: on ? C.accent : C.text }}>{fromKey(k).getDate()}</Txt>
                </View>
              </Press>
            );
          })}
        </View>
      </View>

      <View style={[st.glass, { borderRadius: 22, overflow: 'hidden' }]}>
        <Press onPress={() => onOpenDay(days[sel])} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, paddingBottom: 10 }}>
          <View style={{ flex: 1 }}>
            <Txt w="x" style={{ fontSize: 17 }}>{dayTitle(days[sel])}</Txt>
            <Txt style={{ fontSize: 12, color: P.free < 0 ? C.imp : C.muted }}>{P.placed.length} oppgaver · {fmtDur(P.total)} · {P.free < 0 ? fmtDur(-P.free) + ' for mye' : fmtDur(P.free) + ' ledig'}</Txt>
          </View>
          <Txt w="b" style={{ fontSize: 12.5, color: C.accent }}>Åpne</Txt>
          <Icon name="chevR" size={16} color={C.accent} />
        </Press>
        {P.placed.map(t => {
          const c = t.project ? projHue(state, t.project).c : C.accent;
          return (
            <Press key={t.id} onPress={() => onTask(t.id)} onLongPress={() => onLong(t, days[sel])} delayLongPress={280}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line }}>
              <View style={{ width: 4, height: 26, borderRadius: 2, backgroundColor: c, opacity: t.done ? 0.35 : 1 }} />
              <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 14, color: t.done ? C.muted : C.text, textDecorationLine: t.done ? 'line-through' : 'none' }}>{t.title}</Txt>
              <Txt style={{ fontSize: 12, color: t.over && !t.done ? C.imp : C.muted, fontVariant: ['tabular-nums'] }}>{clock(t.s)} · {fmtDur(t.min)}</Txt>
            </Press>
          );
        })}
        {!P.placed.length ? <Txt style={{ paddingHorizontal: 14, paddingBottom: 14, fontSize: 13, color: C.muted }}>Ingenting planlagt – hent noe fra innboksen eller trykk «Fordel».</Txt> : null}
        {P.placed.length ? <Txt style={{ paddingHorizontal: 14, paddingVertical: 8, fontSize: 11.5, color: C.muted, borderTopWidth: 1, borderTopColor: C.line }}>Hold på en oppgave for å dra den til en annen dag</Txt> : null}
      </View>
    </View>
  );
}
