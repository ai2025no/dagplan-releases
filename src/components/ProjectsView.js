import React, { useState } from 'react';
import { Image, LayoutAnimation, View } from 'react-native';
import { C, projHue } from '../theme';
import { IMG, actImage } from '../assets';
import Icon from './Icon';
import { GlassFill } from './Charts';
import { Btn, FadeIn, Glass, Press, Tile, Txt } from './ui';
import { projectPulse } from '../logic/pulse';
import { projectList } from '../logic/model';
import { diffDays, todayKey } from '../logic/dates';

const badge = p => {
  if (p.need === 'frist') { const n = diffDays(todayKey(), p.deadline); return n < 0 ? 'fristen er forbi' : n === 0 ? 'frist i dag' : 'frist om ' + n + (n === 1 ? ' dag' : ' dager'); }
  return { mangler: 'mangler neste steg', stille: 'stille i ' + p.quiet + ' dager', venter: 'venter på svar' }[p.need] || null;
};

/** Prosjekter: de som trenger deg øverst, med neste steg rett på raden. */
export default function ProjectsView({ state, nav, wide }) {
  const all = projectPulse(state), pct = {}; projectList(state).forEach(p => { pct[p.name] = p.total ? Math.round(p.doneM / p.total * 100) : 0; });
  const [open, setOpen] = useState({});
  const act = all.filter(p => p.status === 'aktiv'), need = act.filter(p => p.need), ok = act.filter(p => !p.need);
  const Card = p => {
    const h = projHue(state, p.name), b = badge(p);
    return (
      <Glass key={p.name} style={{ padding: 14 }}>
        <Press scale={0.99} onPress={() => nav.open('project', p.name)} accessibilityLabel={'Åpne prosjektet ' + p.name} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: h.c, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>{C.glass ? <GlassFill c={h.c} /> : null}<Icon name="folder" size={18} color={C.glass ? h.t : '#FFFFFF'} stroke={2.2} /></View>
            <View style={{ flex: 1 }}><Txt w="x" numberOfLines={1} style={{ fontSize: 16.5 }}>{p.name}</Txt><Txt style={{ fontSize: 12.5, color: C.muted }}>{p.open ? p.open + (p.open === 1 ? ' åpen oppgave' : ' åpne oppgaver') : 'Ingen åpne oppgaver'} · {pct[p.name] || 0} %</Txt></View>
            {b ? <View style={{ paddingHorizontal: 10, height: 28, borderRadius: 14, justifyContent: 'center', backgroundColor: p.need === 'frist' ? C.warnBg : C.accentSoft }}><Txt w="b" style={{ fontSize: 12, color: p.need === 'frist' ? C.imp : C.accentText }}>{b}</Txt></View> : <Icon name="chevR" size={15} color={C.muted} />}
          </View>
          {p.next ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 4 }}><Tile icon="check" src={actImage(p.next.title)} size={24} color={C.accent} /><Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>{p.next.title}</Txt></View> : null}
        </Press>
      </Glass>
    );
  };
  const Group = ({ title, list, fold }) => (!list.length ? null : (
    <View style={{ gap: 10 }}>
      {title ? (
        <Press disabled={!fold} onPress={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setOpen(o => Object.assign({}, o, { [title]: !o[title] })); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: fold ? 44 : 26, paddingHorizontal: 6 }}>
          <Txt w="b" style={{ flex: 1, fontSize: 13.5, color: C.muted }}>{title}{fold ? ' · ' + list.length : ''}</Txt>{fold ? <Icon name={open[title] ? 'up' : 'down'} size={15} color={C.muted} /> : null}
        </Press>
      ) : null}
      {!fold || open[title] ? (wide ? <View style={{ flexDirection: 'row', gap: 14 }}>{[0, 1].map(c => <View key={c} style={{ flex: 1, gap: 12 }}>{list.filter((p, i) => i % 2 === c).map(Card)}</View>)}</View> : list.map(Card)) : null}
    </View>
  ));
  if (!all.length) return (
    <Glass style={{ padding: 28, alignItems: 'center', gap: 8 }}><Image source={IMG.ill.projects} style={{ width: 150, height: 150 }} resizeMode="contain" /><Txt w="x" style={{ fontSize: 16 }}>Ingen prosjekter ennå</Txt><Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>Skriv #prosjektnavn bak en oppgave, f.eks. «Logo 2 t #Nettside», eller start med en ferdig mal.</Txt><Btn icon="list" label="Start fra en mal" onPress={() => nav.open('templates')} style={{ marginTop: 6 }} /></Glass>
  );
  return (
    <FadeIn><View style={{ gap: 12 }}>
      <Press scale={0.98} onPress={() => nav.open('templates')} accessibilityLabel="Start et prosjekt fra en mal" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 6 }}>
        <Tile icon="list" size={28} color={C.accent} /><Txt w="b" style={{ flex: 1, fontSize: 14 }}>Start fra en mal</Txt><Txt style={{ fontSize: 12.5, color: C.muted }}>Ny kunde, ny nettside …</Txt><Icon name="chevR" size={15} color={C.muted} />
      </Press>
      <Group title={need.length ? need.length + ' trenger deg' : null} list={need} />
      <Group title={need.length && ok.length ? 'I rute' : null} list={ok} />
      <Group fold title="På pause" list={all.filter(p => p.status === 'pause')} />
      <Group fold title="Ideer" list={all.filter(p => p.status === 'ide')} />
      <Group fold title="Ferdige" list={all.filter(p => p.status === 'ferdig')} />
    </View></FadeIn>
  );
}
