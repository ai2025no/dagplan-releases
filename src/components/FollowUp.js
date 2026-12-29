import React from 'react';
import { Image, LayoutAnimation, Linking, View } from 'react-native';
import { C } from '../theme';
import { IMG } from '../assets';
import { Btn, Chip, FadeIn, Glass, Press, Sheen, Txt, st } from './ui';
import { followUps } from '../logic/pulse';
import { addDays, dateLabel, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';
import { LAY as EASE } from '../native/motion';

export const KINDS = [['kunde', 'Kunde'], ['familie', 'Familie'], ['venn', 'Venn'], ['annet', 'Annet']];
export const lateText = n => (n == null ? 'ingen plan' : n > 0 ? n + (n === 1 ? ' dag over' : ' dager over') : n === 0 ? 'i dag' : n === -1 ? 'i morgen' : 'om ' + -n + ' dager');
export const call = p => Linking.openURL('tel:' + String(p.phone).replace(/\s/g, '')).catch(() => {});
export const sms = p => Linking.openURL('sms:' + String(p.phone).replace(/\s/g, '')).catch(() => {});
export const Initial = ({ name, size = 42 }) => (
  <View style={[st.pearl, { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }]}><Sheen pearl r={size / 2} /><Txt w="x" style={{ fontSize: size * 0.4, color: '#4448A8' }}>{(name || '?').trim().charAt(0).toUpperCase()}</Txt></View>
);

/** Oppfølging: folk du bør ta kontakt med, og svar du venter på – den som haster mest øverst. */
export default function FollowUp({ state, A, nav }) {
  const list = followUps(state), byId = {}; (state.people || []).forEach(p => { byId[p.id] = p; });
  const go = fn => { LayoutAnimation.configureNext(EASE); fn(); };
  return (
    <View style={{ gap: 10 }}>
      {list.map((x, i) => {
        const hot = x.late != null && x.late >= 0;
        if (x.type === 'wait') {
          const t = state.tasks.find(q => q.id === x.id); if (!t) return null;
          return (
            <FadeIn key={'w' + x.id} delay={i * 25}><Glass style={{ padding: 14, gap: 10 }}>
              <Press grow scale={0.99} onPress={() => nav.open('task', x.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Image source={IMG.ill.hourglass} style={{ width: 42, height: 42 }} resizeMode="contain" />
                <View style={{ flex: 1 }}><Txt w="b" numberOfLines={2} style={{ fontSize: 15 }}>{x.title}</Txt><Txt style={{ fontSize: 12.5, color: hot ? C.amber : C.muted, marginTop: 1 }}>Venter på {x.name || 'svar'}{hot ? ' · på tide å purre' : ' · purr ' + lateText(x.late)}</Txt></View>
              </Press>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <Chip icon="check" label="Fikk svar" onPress={() => go(() => A.setWaiting(t.id, false))} />
                <Chip icon="rotate" label="Har purret" onPress={() => go(() => A.patch(t.id, { waiting: Object.assign({}, t.waiting, { since: Date.now() }) }))} />
                <Chip label="Ferdig" onPress={() => go(() => A.toggleDone(t.id))} />
              </View>
            </Glass></FadeIn>
          );
        }
        const p = byId[x.id];
        return (
          <FadeIn key={'p' + x.id} delay={i * 25}><Glass style={{ padding: 14, gap: 10 }}>
            <Press scale={0.99} onPress={() => nav.open('person', x.id)} accessibilityLabel={p.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Initial name={p.name} />
              <View style={{ flex: 1 }}><Txt w="b" numberOfLines={1} style={{ fontSize: 15.5 }}>{p.name}{p.org ? <Txt style={{ fontSize: 13, color: C.muted }}>  {p.org}</Txt> : null}</Txt>
                <Txt numberOfLines={1} style={{ fontSize: 12.5, color: C.muted, marginTop: 1 }}>{(p.log || [])[0] && p.log[0].text ? p.log[0].text : p.why || (p.last ? 'Sist ' + dateLabel(p.last) : 'Ikke snakket ennå')}</Txt></View>
              <View style={{ paddingHorizontal: 10, height: 28, borderRadius: 14, justifyContent: 'center', backgroundColor: hot ? C.warnBg : C.okBg }}><Txt w="b" style={{ fontSize: 12, color: hot ? C.imp : C.okText }}>{lateText(x.late)}</Txt></View>
            </Press>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip icon="check" label="Snakket med" onPress={() => nav.open('contact', p.id)} />
              {p.phone ? <Chip label="Ring" onPress={() => call(p)} /> : null}
              {p.phone ? <Chip label="Melding" onPress={() => sms(p)} /> : null}
              {hot ? <Chip label="Om 3 dager" onPress={() => go(() => A.savePerson(p.id, { next: addDays(todayKey(), 3) }))} /> : null}
              {hot ? <Chip icon="plus" label="Legg i dag" onPress={() => { haptic('light'); A.addFromText('Ringe ' + p.name + ' 10 min', { date: todayKey(), pid: p.id }); }} /> : null}
            </View>
          </Glass></FadeIn>
        );
      })}
      {!list.length ? (
        <Glass style={{ padding: 26, alignItems: 'center', gap: 8 }}>
          <Image source={IMG.ill.hourglass} style={{ width: 120, height: 120 }} resizeMode="contain" />
          <Txt w="x" style={{ fontSize: 16 }}>Ingen å følge opp</Txt>
          <Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center', lineHeight: 19 }}>Legg inn kunder, familie eller venner du vil holde kontakten med. Oppgaver du venter svar på havner også her.</Txt>
        </Glass>
      ) : null}
      <Btn icon="plus" label="Ny person" kind="soft" onPress={() => nav.open('person', 'ny')} />
    </View>
  );
}
