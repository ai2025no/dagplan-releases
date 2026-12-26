import React from 'react';
import { View } from 'react-native';
import { C, habitHue } from '../theme';
import { actImage } from '../assets';
import { habitDone, habitOn } from '../logic/plan';
import { clock, fmtDur, todayKey } from '../logic/dates';
import { fmtClock, progressOf } from '../logic/focus';
import { haptic } from '../native/haptics';
import Icon from './Icon';
import { GlassRing } from './Charts';
import { Press, Sheen, Tile, Txt, st } from './ui';

/** Brettet ut (Glass): «Nå»-kort øverst i sidepanelet – neste oppgave og en stor startknapp. */
export function NowCard({ P, state, A, nav }) {
  const f = state.focus;
  const active = f.taskId && P.placed.find(t => t.id === f.taskId && !t.done && progressOf(f, t.id, Date.now()));
  const t = active || P.placed.find(x => !x.done && x.s <= P.now && P.now < x.e) || P.placed.find(x => !x.done && x.s >= P.now) || P.placed.find(x => !x.done);
  if (!t) return null;
  const pr = progressOf(f, t.id, Date.now());
  const run = !!(pr && pr.running);
  const pct = pr ? 1 - pr.remain / Math.max(1, pr.len * 60) : 0;
  return (
    <Press scale={0.985} onPress={() => { nav.focusOn ? nav.setTab('focus') : null; }} accessibilityLabel={'Neste: ' + t.title}
      style={[st.glass, { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }]}>
      <GlassRing value={pct} size={76} stroke={8}>
        <Press onPress={() => { haptic('medium'); A.focusTask(t.id); }} accessibilityLabel={run ? 'Pause' : 'Start fokus'}
          style={[st.pearl, { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' }]}>
          <Sheen pearl r={25} />
          <Icon name={run ? 'pause' : 'play'} size={18} color="#4448A8" fill />
        </Press>
      </GlassRing>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt w="b" style={{ fontSize: 12.5, color: C.accentText, fontVariant: ['tabular-nums'] }}>{run ? 'Pågår · ' + fmtClock(pr.remain) : active ? 'Fortsett · ' + fmtClock(pr.remain) + ' igjen' : t.s <= P.now && P.now < t.e ? 'Nå' : 'Neste · ' + clock(t.s)}</Txt>
        <Txt w="x" numberOfLines={2} style={{ fontSize: 18, lineHeight: 23, letterSpacing: -0.4, marginTop: 3 }}>{t.title}</Txt>
        <Txt style={{ fontSize: 13, color: C.muted, marginTop: 3 }}>{fmtDur(t.len || t.min)}{t.project ? ' · ' + t.project : ''}</Txt>
      </View>
    </Press>
  );
}

/** Dagens vaner som fliser du kan trykke på direkte fra Dag. */
export function HabitStrip({ state, A, nav }) {
  const k = todayKey(), hs = state.habits.filter(h => habitOn(h, k)).slice(0, 6);
  if (!hs.length) return null;
  const n = hs.filter(h => habitDone(h, k)).length;
  return (
    <View style={[st.glass, { padding: 16, gap: 10 }]}>
      <Press onPress={() => nav.setTab('habits')} style={{ flexDirection: 'row', alignItems: 'center' }} accessibilityLabel="Åpne vaner">
        <Txt w="x" style={{ flex: 1, fontSize: 15 }}>Vaner i dag</Txt>
        <Txt w="b" style={{ fontSize: 12.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{n} av {hs.length}</Txt>
      </Press>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {hs.map(h => {
          const v = (h.log || {})[k] || 0, tg = h.target || 1, done = habitDone(h, k);
          return (
            <Press key={h.id} onPress={() => { A.habitSet(h.id, k, done ? 0 : Math.min(tg, v + (h.step || (tg >= 50 ? Math.round(tg / 10) : 1)))); haptic(done ? 'light' : 'success'); }}
              accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={h.name} style={{ width: '31.5%', alignItems: 'center', gap: 5, paddingVertical: 6 }}>
              <GlassRing value={Math.min(1, v / tg)} size={54} stroke={4.5}>
                <Tile icon={done ? 'check' : h.icon || 'leaf'} src={done ? null : actImage(h.name)} color={habitHue(h).c} size={28} />
              </GlassRing>
              <Txt w="s" numberOfLines={1} style={{ fontSize: 12, color: done ? C.muted : C.text, maxWidth: '100%' }}>{h.name}</Txt>
            </Press>
          );
        })}
      </View>
    </View>
  );
}
