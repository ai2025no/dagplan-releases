import React from 'react';
import { Image, LayoutAnimation, View } from 'react-native';
import { IMG } from '../assets';
import { C, projHue } from '../theme';
import Icon from './Icon';
import { Press, Txt, st } from './ui';
import { addDays, fmtDur, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';

const EASE = { duration: 220, create: { type: 'easeInEaseOut', property: 'opacity' }, update: { type: 'spring', springDamping: 0.85 }, delete: { type: 'easeInEaseOut', property: 'opacity' } };

/** Kompakt innboks: én linje per oppgave med «I dag», «I morgen» og «Neste ledige» rett på raden. */
export default function InboxList({ state, A, nav, tasks, nextFree, onLongPress, say }) {
  const anim = () => LayoutAnimation.configureNext(EASE);
  const move = (t, k, label) => { anim(); haptic('light'); A.moveTask(t.id, k); if (say) say(t.title + ' → ' + label); };
  if (!tasks.length) {
    return (
      <View style={[st.glass, { padding: 22, borderRadius: 22, alignItems: 'center', gap: 6 }]}>
        <Image source={IMG.badge.inboxZero} style={{ width: 84, height: 84 }} resizeMode="contain" />
        <Txt w="b" style={{ fontSize: 15 }}>Innboksen er tom</Txt>
        <Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center', lineHeight: 19 }}>Ting du vil gjøre en gang, men ikke har bestemt dag for. Skriv «inn» eller «innboks» bak en oppgave, eller velg «Til innboksen» på en oppgave.</Txt>
      </View>
    );
  }
  return (
    <View style={[st.glass, { borderRadius: 22, overflow: 'hidden' }]}>
      {tasks.map((t, i) => {
        const h = t.project ? projHue(state, t.project) : null;
        return (
          <View key={t.id} style={{ paddingHorizontal: 14, paddingVertical: 11, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <Press scale={0.99} onPress={() => nav.open('task', t.id)} onLongPress={onLongPress ? () => onLongPress(t) : undefined} delayLongPress={280}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {h ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: h.c }} /> : null}
              <View style={{ flex: 1 }}>
                <Txt w="b" numberOfLines={2} style={{ fontSize: 14.5 }}>{t.imp ? '! ' : ''}{t.title}</Txt>
                <Txt style={{ fontSize: 11.5, color: C.muted, marginTop: 1 }}>{fmtDur(t.min)}{t.project ? ' · #' + t.project : ''}{t.src ? ' · fra ' + t.src : ''}</Txt>
              </View>
            </Press>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[['I dag', todayKey()], ['I morgen', addDays(todayKey(), 1)], ['Ledig dag', nextFree ? nextFree(t) : addDays(todayKey(), 2)]].map(([l, k]) => (
                <Press key={l} onPress={() => move(t, k, l.toLowerCase())} style={[st.chipBg, { height: 30, paddingHorizontal: 12, borderRadius: 15, justifyContent: 'center' }]}>
                  <Txt w="b" style={{ fontSize: 12 }}>{l}</Txt>
                </Press>
              ))}
              <View style={{ flex: 1 }} />
              <Press onPress={() => { anim(); haptic('medium'); A.deleteTask(t.id); }} hitSlop={8} accessibilityLabel={'Slett ' + t.title} style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="trash" size={15} color={C.muted} />
              </Press>
            </View>
          </View>
        );
      })}
    </View>
  );
}
