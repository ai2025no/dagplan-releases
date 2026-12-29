import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { C, projHue } from '../theme';
import Icon from './Icon';
import { MonthPick } from './DatePick';
import { Btn, Chip, Glass, Press, Tile, Txt } from './ui';
import { agenda } from '../logic/ahead';
import { actImage } from '../assets';
import { addDays, cap, clock, dateLabel, diffDays, fmtDur, holiday, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';

const when = n => (n === -1 ? 'i går' : n < -60 ? 'for ' + Math.round(-n / 30) + ' måneder siden' : n < 0 ? 'for ' + -n + ' dager siden' : n === 0 ? 'i dag' : n === 1 ? 'i morgen' : n < 14 ? 'om ' + n + ' dager' : n < 60 ? 'om ' + Math.round(n / 7) + ' uker' : 'om ' + Math.round(n / 30) + ' måneder');

/** Fremover: måneden og alt som ligger lenger frem – oppgaver, avtaler, bursdager og frister. */
export default function AheadView({ state, events, nav, wide }) {
  const t0 = todayKey();
  const [from, setFrom] = useState(t0);
  const [n, setN] = useState(90);
  const list = useMemo(() => agenda(state, events, from, n), [state.tasks, state.projects, events, from, n]);
  const has = useMemo(() => { const o = {}; agenda(state, events, addDays(t0, -31), 400).forEach(d => { o[d.key] = true; }); return o; }, [state.tasks, state.projects, events, t0]);
  const openDay = k => { haptic('select'); nav.setDate(k); nav.setTab('day'); };
  const month = <MonthPick value={from} dot={k => !!has[k]} onPick={k => setFrom(k)} />;
  const days = (
    <View style={{ gap: 10 }}>
      {from !== t0 ? <View style={{ flexDirection: 'row', alignItems: 'center' }}><Txt w="b" style={{ flex: 1, fontSize: 13, color: C.muted }}>Fra {dateLabel(from)}</Txt><Chip small label="Fra i dag" onPress={() => setFrom(t0)} /></View> : null}
      {list.map(d => (
        <Glass key={d.key} style={{ padding: 14, gap: 4 }}>
          <Press scale={0.99} onPress={() => openDay(d.key)} accessibilityLabel={'Åpne ' + dateLabel(d.key)} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, minHeight: 30 }}>
            <Txt w="x" style={{ fontSize: 15.5 }}>{cap(dateLabel(d.key))}</Txt>
            <Txt numberOfLines={1} style={{ flex: 1, fontSize: 12.5, color: C.muted }}>{when(diffDays(t0, d.key))}{holiday(d.key) ? ' · ' + holiday(d.key) : ''}</Txt>
            <Icon name="chevR" size={14} color={C.muted} />
          </Press>
          {d.items.map((x, i) => {
            const isTask = x.type === 'task' || x.type === 'due', img = isTask ? actImage(x.title) : null;
            const ic = x.type === 'allday' ? 'spark' : x.type === 'event' ? 'cal' : x.type === 'project' ? 'folder' : x.type === 'due' ? 'flag' : 'check';
            return (
              <Press key={i} scale={0.98} disabled={x.type === 'event' || x.type === 'allday'} onPress={() => nav.open(x.type === 'project' ? 'project' : 'task', x.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, opacity: x.ghost ? 0.55 : 1 }}>
                <Tile icon={ic} src={img} size={26} color={C.accent} />
                <View style={{ flex: 1 }}>
                  <Txt w="s" numberOfLines={1} style={{ fontSize: 14.5 }}>{x.title}</Txt>
                  {x.type === 'due' || x.type === 'project' ? <Txt w="b" style={{ fontSize: 11.5, color: C.amber }}>{x.type === 'project' ? 'Prosjektfrist' : 'Frist'}</Txt> : x.ghost ? <Txt style={{ fontSize: 11.5, color: C.muted }}>Gjentas</Txt> : null}
                </View>
                {x.project ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: projHue(state, x.project).c }} /> : null}
                <Txt style={{ fontSize: 12.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{x.type === 'allday' ? 'hele dagen' : x.at != null ? clock(x.at) : x.min && x.type === 'task' ? fmtDur(x.min) : ''}</Txt>
              </Press>
            );
          })}
        </Glass>
      ))}
      {!list.length ? <Glass style={{ padding: 24, alignItems: 'center', gap: 6 }}><Txt w="x" style={{ fontSize: 16 }}>Ingenting de neste {n} dagene</Txt><Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>Skriv f.eks. «Tannlege 15. januar kl 9», så dukker det opp her.</Txt></Glass> : null}
      <Btn label="Vis lenger frem" kind="soft" onPress={() => setN(x => x + 180)} />
    </View>
  );
  return wide ? <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}><View style={{ flex: 1 }}>{month}</View><View style={{ flex: 1.15 }}>{days}</View></View> : <View style={{ gap: 12 }}>{month}{days}</View>;
}
