import React, { useState } from 'react';
import { Image, LayoutAnimation, ScrollView, TextInput, View } from 'react-native';
import { C, F, projHue } from '../theme';
import { IMG, actImage } from '../assets';
import Icon from './Icon';
import { ProjBar, ProjIcon, Pill } from './ProjectBits';
import { Btn, Chip, FadeIn, Glass, Press, Segmented, Strip, Tile, Txt, st } from './ui';
import { projectPulse } from '../logic/pulse';
import { projectWeeks } from '../logic/week';
import { metaOf, projectStats, stagesOf, timelineRows } from '../logic/projects';
import { addDays, diffDays, dow, fmtDur, shortDate, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';
import { LAY as EASE, guardSwipe } from '../native/motion';

const badge = p => {
  if (p.need === 'frist') { const n = diffDays(todayKey(), p.deadline); return n < 0 ? 'fristen er forbi' : n === 0 ? 'frist i dag' : 'frist om ' + n + (n === 1 ? ' dag' : ' dager'); }
  return { mangler: 'mangler neste steg', stille: 'stille i ' + p.quiet + ' dager', venter: 'venter på svar' }[p.need] || null;
};
const SORT = [['need', 'Trenger deg'], ['due', 'Frist'], ['pct', 'Fremdrift'], ['name', 'Navn']];
const COLS = [['ide', 'Idé'], ['aktiv', 'Aktivt'], ['pause', 'På pause'], ['ferdig', 'Ferdig']];
const ease = () => LayoutAnimation.configureNext(EASE);

/** Prosjekter: liste, tavle eller tidslinje. De som trenger deg ligger øverst. */
export default function ProjectsView({ state, A, nav, wide }) {
  const S = state.settings, view = S.projView || 'list', sort = S.projSort || 'need', [q, setQ] = useState(''), [who, setWho] = useState(null), [open, setOpen] = useState({});
  const base = projectPulse(state).map(p => ({ ...p, meta: metaOf(state, p.name), st: projectStats(state, p.name) })), clients = Array.from(new Set(base.map(p => p.meta.client).filter(Boolean)));
  if (!base.length) return (
    <Glass style={{ padding: 28, alignItems: 'center', gap: 10 }}><Image source={IMG.ill.projects} style={{ width: 150, height: 150 }} resizeMode="contain" /><Txt w="x" style={{ fontSize: 17 }}>Samle det som hører sammen</Txt><Txt style={{ fontSize: 13.5, lineHeight: 20, color: C.muted, textAlign: 'center' }}>Etapper, frist, timer og notater på ett sted. Du kan også skrive #navn bak en oppgave.</Txt>
      <Btn icon="plus" label="Nytt prosjekt" onPress={() => nav.open('newproject')} style={{ height: 46, borderRadius: 23, paddingHorizontal: 22 }} /><Btn icon="list" kind="soft" label="Start fra en mal" onPress={() => nav.open('templates')} /></Glass>
  );
  const low = q.trim().toLowerCase();
  let all = base.filter(p => (!who || (who === '!' ? !!p.need : p.meta.client === who)) && (!low || (p.name + ' ' + (p.meta.client || '')).toLowerCase().indexOf(low) >= 0));
  if (sort === 'due') all = all.slice().sort((a, b) => ((a.deadline || '9') < (b.deadline || '9') ? -1 : 1)); if (sort === 'pct') all = all.slice().sort((a, b) => b.st.pct - a.st.pct); if (sort === 'name') all = all.slice().sort((a, b) => a.name.localeCompare(b.name, 'nb'));
  const act = all.filter(p => p.status === 'aktiv'), need = act.filter(p => p.need), ok = act.filter(p => !p.need), A0 = base.filter(p => p.status === 'aktiv');
  const week = A0.reduce((a, p) => a + projectWeeks(state, p.name, 1).reduce((x, w) => x + w.min, 0), 0), left = A0.reduce((a, p) => a + p.st.left, 0), due = A0.filter(p => p.deadline && p.deadline >= todayKey()).sort((a, b) => (a.deadline < b.deadline ? -1 : 1))[0];

  const Card = p => {
    const h = projHue(state, p.name), b = badge(p), cur = stagesOf(state, p.name).find(x => x.id && x.current);
    return (
      <Glass key={p.name} style={{ padding: 14, gap: 11 }}>
        <Press scale={0.99} onPress={() => nav.open('project', p.name)} accessibilityLabel={'Åpne prosjektet ' + p.name} style={{ gap: 11 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <ProjIcon state={state} name={p.name} size={42} />
            <View style={{ flex: 1 }}><Txt w="x" numberOfLines={1} style={{ fontSize: 16.5 }}>{p.name}</Txt><Txt numberOfLines={1} style={{ fontSize: 12.5, color: C.muted }}>{[p.meta.client, cur && cur.name, p.open ? p.open + (p.open === 1 ? ' åpen' : ' åpne') : 'ingen åpne oppgaver'].filter(Boolean).join(' · ')}</Txt></View>
            {b ? <Pill text={b} tone={p.need === 'frist' ? 'warn' : null} /> : <Txt w="b" style={{ fontSize: 13, color: C.muted }}>{p.st.pct} %</Txt>}
          </View>
          <ProjBar pct={p.st.pct} color={h.c} height={6} />
        </Press>
        {p.next && p.status === 'aktiv' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Press onPress={() => { ease(); A.toggleDone(p.next.id); }} hitSlop={8} accessibilityRole="checkbox" accessibilityLabel={'Merk som gjort: ' + p.next.title}><Tile icon="check" src={actImage(p.next.title)} size={28} color={C.accent} /></Press>
            <Press onPress={() => nav.open('task', p.next.id)} style={{ flex: 1, minHeight: 34, justifyContent: 'center' }}><Txt w="s" numberOfLines={1} style={{ fontSize: 14 }}>{p.next.title}</Txt></Press>
            <Txt style={{ fontSize: 12.5, color: C.muted }}>{p.next.date ? (p.next.date === todayKey() ? 'i dag' : shortDate(p.next.date)) : fmtDur(p.next.min)}</Txt>
            <Press onPress={() => { haptic('medium'); A.focusTask(p.next.id); }} accessibilityLabel={'Start fokus på ' + p.next.title} hitSlop={6} style={[st.chipBg, { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }]}><Icon name="play" size={13} color={C.accent} fill /></Press>
          </View>
        ) : null}
      </Glass>
    );
  };
  const grid = list => (wide ? <View style={{ flexDirection: 'row', gap: 14 }}>{[0, 1].map(c => <View key={c} style={{ flex: 1, gap: 12 }}>{list.filter((p, i) => i % 2 === c).map(Card)}</View>)}</View> : list.map(Card));
  const Group = ({ title, list, fold }) => (!list.length ? null : (
    <View style={{ gap: 10 }}>
      {title ? (
        <Press disabled={!fold} onPress={() => { ease(); setOpen(o => ({ ...o, [title]: !o[title] })); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: fold ? 44 : 26, paddingHorizontal: 6 }}>
          <Txt w="b" style={{ flex: 1, fontSize: 13.5, color: C.muted }}>{title}{fold ? ' · ' + list.length : ''}</Txt>{fold ? <Icon name={open[title] || low ? 'up' : 'down'} size={15} color={C.muted} /> : null}
        </Press>
      ) : null}
      {!fold || open[title] || low ? grid(list) : null}
    </View>
  ));
  const pick = <Segmented small value={view} onChange={v => { ease(); haptic('select'); A.setSetting('projView', v); }} options={[['list', 'Liste', 'list'], ['board', 'Tavle', 'week'], ['time', 'Tidslinje', 'chart']]} />;
  return (
    <FadeIn><View style={{ gap: 14 }}>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 10, alignItems: wide ? 'center' : 'stretch' }}>
        <View style={wide ? { flex: 1 } : null}>{pick}</View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn icon="plus" label="Nytt prosjekt" onPress={() => nav.open('newproject')} style={{ flex: wide ? undefined : 1, height: 42, borderRadius: 21, paddingHorizontal: 18 }} />
          <Btn icon="list" kind="soft" label="Fra mal" onPress={() => nav.open('templates')} style={{ height: 42, borderRadius: 21, paddingHorizontal: 18 }} />
        </View>
      </View>
      <Glass style={{ flexDirection: 'row', paddingVertical: 14, paddingHorizontal: 16, gap: 12 }}>
        {[[String(A0.length), A0.length === 1 ? 'aktivt' : 'aktive'], [fmtDur(left) || '0 m', 'igjen i alt'], [fmtDur(week) || '0 m', 'denne uka'], [due ? shortDate(due.deadline) : '–', due ? due.name : 'neste frist']].map(([b, l], i) => <View key={i} style={{ flex: i ? 1.2 : 0.8, minWidth: 0 }}><Txt w="x" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 17 }}>{b}</Txt><Txt numberOfLines={1} style={{ fontSize: 12, color: C.muted }}>{l}</Txt></View>)}
      </Glass>
      {base.length > 6 ? <View style={[st.field, { flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingHorizontal: 14, borderRadius: 22 }]}><Icon name="search" size={15} color={C.muted} /><TextInput value={q} onChangeText={setQ} placeholder="Finn prosjekt eller kunde" placeholderTextColor={C.placeholder} accessibilityLabel="Finn prosjekt" style={{ flex: 1, fontFamily: F.m, fontSize: 14.5, color: C.text, paddingVertical: 0 }} /></View> : null}
      {view !== 'time' && base.length > 2 ? (
        <Strip bleed={C.glass ? 8 : 0} {...guardSwipe}>
          <Chip small icon="list" label={'Etter: ' + (SORT.find(x => x[0] === sort) || SORT[0])[1].toLowerCase()} onPress={() => { ease(); haptic('select'); A.setSetting('projSort', SORT[(SORT.findIndex(x => x[0] === sort) + 1) % SORT.length][0]); }} />
          {base.some(p => p.need) ? <Chip small label="Trenger deg" active={who === '!'} onPress={() => { ease(); setWho(who === '!' ? null : '!'); }} /> : null}
          {clients.map(c => <Chip key={c} small label={c} active={who === c} onPress={() => { ease(); setWho(who === c ? null : c); }} />)}
        </Strip>
      ) : null}
      {view === 'list' ? (
        <>
          {sort === 'need' ? <><Group title={need.length ? need.length + ' trenger deg' : null} list={need} /><Group title={need.length && ok.length ? 'I rute' : null} list={ok} /></> : <Group list={act} />}
          <Group fold title="På pause" list={all.filter(p => p.status === 'pause')} />
          <Group fold title="Ideer" list={all.filter(p => p.status === 'ide')} />
          <Group fold title="Ferdige" list={all.filter(p => p.status === 'ferdig')} />
        </>
      ) : view === 'board' ? <Board all={all} state={state} A={A} nav={nav} wide={wide} /> : <Timeline state={state} nav={nav} wide={wide} />}
      {!all.length ? <Txt style={{ fontSize: 13.5, color: C.muted, textAlign: 'center', paddingVertical: 16 }}>Ingen prosjekter passer.</Txt> : null}
    </View></FadeIn>
  );
}

/** Tavle: kolonner etter status. Pilene flytter kortet ett hakk. */
function Board({ all, state, A, nav, wide }) {
  const cols = COLS.map(([k, l], ci) => {
    const list = all.filter(p => p.status === k);
    return (
      <View key={k} style={[{ gap: 10, padding: 10, borderRadius: 24, backgroundColor: C.ghost }, wide ? { flex: 1, minWidth: 0 } : { width: 252 }]}>
        <View style={{ flexDirection: 'row', paddingHorizontal: 6, minHeight: 26, alignItems: 'center' }}><Txt w="x" style={{ flex: 1, fontSize: 14 }}>{l}</Txt><Txt style={{ fontSize: 12.5, color: C.muted }}>{list.length}</Txt></View>
        {list.map(p => (
          <Glass key={p.name} style={{ padding: 12, gap: 9, borderRadius: 20 }}>
            <Press scale={0.98} onPress={() => nav.open('project', p.name)} accessibilityLabel={'Åpne prosjektet ' + p.name} style={{ gap: 9 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}><ProjIcon state={state} name={p.name} size={30} /><Txt w="x" numberOfLines={2} style={{ flex: 1, fontSize: 14 }}>{p.name}</Txt></View>
              <ProjBar pct={p.st.pct} color={projHue(state, p.name).c} height={5} />
            </Press>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Txt numberOfLines={1} style={{ flex: 1, fontSize: 12, color: p.need === 'frist' ? C.imp : C.muted }}>{badge(p) || (p.deadline ? 'frist ' + shortDate(p.deadline) : p.open + ' åpne')}</Txt>
              {[[-1, 'chevL'], [1, 'chevR']].map(([d, ic]) => (COLS[ci + d] ? <Press key={d} hitSlop={5} onPress={() => { ease(); A.setProjectStatus(p.name, COLS[ci + d][0]); }} accessibilityLabel={'Flytt ' + p.name + ' til ' + COLS[ci + d][1]} style={{ width: 34, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ghost, marginLeft: 5 }}><Icon name={ic} size={13} color={C.text} stroke={2.2} /></Press> : null))}
            </View>
          </Glass>
        ))}
        {!list.length ? <View style={{ height: 60, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.gap }} /> : null}
      </View>
    );
  });
  return wide ? <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>{cols}</View>
    : <ScrollView {...guardSwipe} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -8 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 8, alignItems: 'flex-start' }}>{cols}</ScrollView>;
}

/** Tidslinje: alle aktive prosjekter mot samme kalender, med etapper og frist. */
function Timeline({ state, nav, wide }) {
  const rows = timelineRows(state), t0 = todayKey(); if (!rows.length) return <Txt style={{ fontSize: 13.5, color: C.muted, textAlign: 'center', paddingVertical: 16 }}>Ingen aktive prosjekter.</Txt>;
  const a = addDays(t0, -10), far = rows.map(r => r.to).sort().pop(), n = Math.max(28, Math.min(150, diffDays(a, far) + 5)), at = k => Math.max(0, Math.min(100, diffDays(a, k) / n * 100));
  const step = n > 90 ? 28 : n > 45 ? 14 : 7, ticks = []; for (let i = 0; i <= n; i++) { const k = addDays(a, i); if (dow(k) === 1) { if (!ticks.length || diffDays(ticks[ticks.length - 1], k) >= step) ticks.push(k); } }
  return (
    <Glass style={{ padding: 16, gap: 4 }}>
      <View style={{ height: 22 }}>{ticks.filter(k => at(k) < 90).map(k => <Txt key={k} w="b" style={{ position: 'absolute', left: at(k) + '%', fontSize: 11.5, color: C.muted }}>{shortDate(k)}</Txt>)}</View>
      <View>
        {ticks.map(k => <View key={k} pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: at(k) + '%', width: 1, backgroundColor: C.line }} />)}
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: at(t0) + '%', width: 2.5, borderRadius: 2, backgroundColor: C.accent, opacity: 0.75 }} />
        {rows.map(r => {
          const h = projHue(state, r.name), x = at(r.from), w = Math.max(3, at(r.to) - x);
          return (
            <Press key={r.name} scale={0.99} onPress={() => nav.open('project', r.name)} accessibilityLabel={'Åpne prosjektet ' + r.name + (r.deadline ? ', frist ' + shortDate(r.deadline) : '')} style={{ paddingVertical: 9, gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><ProjIcon state={state} name={r.name} size={22} /><Txt w="b" numberOfLines={1} style={{ flexShrink: 1, fontSize: 14 }}>{r.name}</Txt><Txt style={{ fontSize: 12.5, color: r.deadline && r.deadline < t0 ? C.imp : C.muted }}>{r.deadline ? 'frist ' + shortDate(r.deadline) : 'ingen frist'}</Txt></View>
              <View style={{ height: 16, justifyContent: 'center' }}>
                <View style={{ position: 'absolute', left: x + '%', width: w + '%', height: 14, borderRadius: 7, backgroundColor: h.mid, overflow: 'hidden' }}><View style={{ width: r.pct + '%', height: 14, backgroundColor: h.c }} /></View>
                {r.stages.map((s, i) => <View key={i} style={{ position: 'absolute', left: at(s.due) + '%', marginLeft: -5, width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: h.t, backgroundColor: s.ready ? h.t : C.sheet }} />)}
                {r.deadline ? <View style={{ position: 'absolute', left: at(r.deadline) + '%', marginLeft: -9 }}><Icon name="flag" size={16} color={r.deadline < t0 ? C.imp : h.t} stroke={2.4} /></View> : null}
              </View>
            </Press>
          );
        })}
      </View>
      <Txt style={{ fontSize: 12.5, color: C.muted, marginTop: 6 }}>Den lilla streken er i dag. Prikkene er etapper, flagget er fristen.</Txt>
    </Glass>
  );
}
