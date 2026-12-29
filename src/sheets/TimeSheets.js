import React, { useMemo, useState } from 'react';
import { LayoutAnimation, Share, TextInput, View, Image } from 'react-native';
import { MOOD_IMG } from '../assets';
import { C, F, hue, projHue } from '../theme';
import Icon from '../components/Icon';
import { Btn, Chip, DurationPicker, Press, Segmented, Sheet, Stepper, Txt, st, Tile } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { habitDone, habitOn, planDay } from '../logic/plan';
import { habitStreak } from '../logic/model';
import { addDays, clock, dateLabel, dayTitle, dkey, fmtDur, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';

const EASE = { duration: 220, create: { type: 'easeInEaseOut', property: 'opacity' }, update: { type: 'spring', springDamping: 0.85 }, delete: { type: 'easeInEaseOut', property: 'opacity' } };
const KIND = { manual: 'Manuelt', timer: 'Tidtaking', undefined: 'Fokus' };
const minOfDay = at => { const d = new Date(at); return d.getHours() * 60 + d.getMinutes(); };

/** Tidslogg for én dag: alt du har jobbet med, når, og hvor lenge. Rediger, slett eller legg til. */
export function TimeLogSheet() {
  const { state, A, events } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'timelog';
  const [day, setDay] = useState(todayKey());
  const [edit, setEdit] = useState(null);
  const [adding, setAdding] = useState(null);
  React.useEffect(() => { if (visible) setDay(nav.sheet.id || todayKey()); }, [visible]);
  const entries = (state.focusLog || []).filter(f => f.date === day && f.min).slice().sort((a, b) => (a.at || 0) - (b.at || 0));
  const total = entries.reduce((a, f) => a + f.min, 0);
  const byTask = {};
  entries.forEach(f => { byTask[f.taskId || '_'] = (byTask[f.taskId || '_'] || 0) + f.min; });
  const dayTasks = useMemo(() => (visible ? planDay(state, day, { events }).placed : []), [visible, state.tasks, day]);
  const anim = fn => { LayoutAnimation.configureNext(EASE); fn(); };
  const title = id => { const t = state.tasks.find(x => x.id === id); return t ? t.title : 'Slettet oppgave'; };
  const colorOf = id => { const t = state.tasks.find(x => x.id === id); return t && t.project ? projHue(state, t.project).c : C.accent; };
  return (
    <Sheet visible={visible} onClose={() => { setEdit(null); setAdding(null); nav.close(); }} title="Tidslogg">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Press onPress={() => setDay(addDays(day, -1))} accessibilityLabel="Forrige dag" style={[st.chipBg, { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' }]}><Icon name="chevL" size={17} /></Press>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Txt w="x" style={{ fontSize: 16 }}>{dayTitle(day)}</Txt>
          <Txt style={{ fontSize: 12, color: C.muted }}>{dateLabel(day)} · {fmtDur(Math.max(0, total))} logget</Txt>
        </View>
        <Press onPress={() => day < todayKey() && setDay(addDays(day, 1))} accessibilityLabel="Neste dag" style={[st.chipBg, { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', opacity: day < todayKey() ? 1 : 0.35 }]}><Icon name="chevR" size={17} /></Press>
      </View>

      {Object.keys(byTask).length ? (
        <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: C.faint }}>
          {Object.keys(byTask).filter(k => byTask[k] > 0).map(k => <View key={k} style={{ flex: byTask[k], backgroundColor: k === '_' ? C.accent : colorOf(k), marginRight: 2 }} />)}
        </View>
      ) : null}

      {Object.keys(byTask).filter(k => k !== '_').length ? (
        <View style={{ gap: 6 }}>
          <Txt w="b" style={{ fontSize: 12, color: C.muted, letterSpacing: 0.8 }}>PER OPPGAVE · TRYKK FOR Å SETTE TIDEN</Txt>
          <View style={[st.glass, { borderRadius: 20, overflow: 'hidden' }]}>
            {Object.keys(byTask).filter(k => k !== '_' && state.tasks.some(t => t.id === k)).map((k, i) => {
              const t = state.tasks.find(x => x.id === k);
              return (
                <Press key={k} onPress={() => nav.open('logTime', k)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colorOf(k) }} />
                  <Txt w="b" numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>{t.title}</Txt>
                  <Txt style={{ fontSize: 12, color: C.muted }}>{fmtDur(Math.round(t.actual || 0))} av {fmtDur(t.min)}</Txt>
                  <Icon name="chevR" size={15} color={C.muted} />
                </Press>
              );
            })}
          </View>
          <Txt w="b" style={{ fontSize: 12, color: C.muted, letterSpacing: 0.8, marginTop: 4 }}>ALLE ØKTER</Txt>
        </View>
      ) : null}
      <View style={[st.glass, { borderRadius: 20, overflow: 'hidden' }]}>
        {entries.map((f, i) => {
          const open = edit && edit.at === f.at && edit.taskId === f.taskId;
          const end = f.at ? minOfDay(f.at) : null, start = end != null && f.min > 0 ? end - Math.round(f.min) : null;
          return (
            <View key={(f.at || i) + (f.taskId || '')} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <Press onPress={() => anim(() => setEdit(open ? null : { at: f.at, taskId: f.taskId, min: Math.round(f.min) }))} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
                <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: f.min < 0 ? C.imp : colorOf(f.taskId) }} />
                <View style={{ flex: 1 }}>
                  <Txt w="b" numberOfLines={1} style={{ fontSize: 14 }}>{title(f.taskId)}</Txt>
                  <Txt style={{ fontSize: 11.5, color: C.muted, fontVariant: ['tabular-nums'] }}>{start != null ? clock(Math.max(0, start)) + '–' + clock(end) + ' · ' : ''}{f.min < 0 ? 'Rettet ned' : KIND[f.kind] || 'Fokus'}</Txt>
                </View>
                <Txt w="x" style={{ fontSize: 14, color: f.min < 0 ? C.imp : C.text, fontVariant: ['tabular-nums'] }}>{Math.abs(f.min) < 1 ? (f.min < 0 ? '−' : '') + '<1 m' : f.min < 0 ? '−' + fmtDur(-f.min) : fmtDur(f.min)}</Txt>
              </Press>
              {open ? (
                <View style={{ paddingHorizontal: 12, paddingBottom: 12, gap: 8 }}>
                  {edit.min < 0 ? (
                    <Stepper compact value={fmtDur(Math.abs(edit.min)) + ' ned'} onMinus={() => setEdit(e => Object.assign({}, e, { min: e.min - (Math.abs(e.min) <= 20 ? 1 : 5) }))} onPlus={() => setEdit(e => Object.assign({}, e, { min: Math.min(0, e.min + (Math.abs(e.min) < 20 ? 1 : 5)) }))} />
                  ) : <DurationPicker big={34} value={edit.min} onChange={m => setEdit(e => Object.assign({}, e, { min: m }))} max={120} color={colorOf(f.taskId)} chips={[5, 10, 15, 25, 30, 45, 60, 90].map(m => ({ value: m, label: fmtDur(m) }))} />}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Btn label="Lagre" icon="check" style={{ flex: 1, height: 38 }} onPress={() => anim(() => { A.logEdit(f, edit.min); setEdit(null); haptic('success'); })} />
                    <Btn label="Slett" kind="soft" icon="trash" style={{ height: 38 }} onPress={() => anim(() => { A.logDelete(f); setEdit(null); })} />
                  </View>
                </View>
              ) : null}
            </View>
          );
        })}
        {!entries.length ? <Txt style={{ padding: 16, fontSize: 13, color: C.muted, textAlign: 'center' }}>Ingen tid logget denne dagen.</Txt> : null}
      </View>

      {adding ? (
        <View style={[st.glass, { borderRadius: 20, padding: 14, gap: 10 }]}>
          <Txt w="b" style={{ fontSize: 13 }}>Legg til tid</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {dayTasks.slice(0, 12).map(t => <Chip key={t.id} small label={t.title.length > 22 ? t.title.slice(0, 21) + '…' : t.title} active={adding.taskId === t.id} onPress={() => setAdding(a => Object.assign({}, a, { taskId: t.id }))} />)}
            {!dayTasks.length ? <Txt style={{ fontSize: 12.5, color: C.muted }}>Ingen oppgaver denne dagen.</Txt> : null}
          </View>
          <DurationPicker big={34} value={adding.min} onChange={m => setAdding(a => Object.assign({}, a, { min: Math.max(1, m) }))} max={120} color={adding.taskId ? colorOf(adding.taskId) : C.accent} chips={[5, 10, 15, 25, 30, 45, 60, 90].map(m => ({ value: m, label: fmtDur(m) }))} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label="Legg til" icon="plus" style={{ flex: 1, height: 38 }} onPress={() => {
              if (!adding.taskId) return;
              const at = day === todayKey() ? Date.now() : new Date(day + 'T16:00:00').getTime();
              anim(() => { A.logAdd(adding.taskId, adding.min, day, at, 'manual'); setAdding(null); }); haptic('success');
            }} />
            <Btn label="Avbryt" kind="soft" style={{ height: 38 }} onPress={() => setAdding(null)} />
          </View>
        </View>
      ) : <Btn label="Legg til tid manuelt" kind="soft" icon="plus" onPress={() => setAdding({ taskId: dayTasks[0] ? dayTasks[0].id : null, min: 15 })} />}
      <Txt style={{ fontSize: 11.5, color: C.muted, textAlign: 'center' }}>Trykk en oppgave for å sette total tid, eller en økt for å endre eller slette den. Trykk på tallet for å skrive inn.</Txt>
    </Sheet>
  );
}

const MONTHS = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];

/** Månedsrapport: høydepunkter, timer per prosjekt (med beløp der du har timepris), vaner og humør. Kan deles. */
export function MonthReportSheet() {
  const { state } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'month';
  const t = todayKey();
  const [off, setOff] = useState(0);
  const d0 = new Date(t + 'T12:00:00'); d0.setDate(1); d0.setMonth(d0.getMonth() + off);
  const ym = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0');
  const label = MONTHS[d0.getMonth()] + ' ' + d0.getFullYear();
  const R = useMemo(() => monthReport(state, ym), [state.tasks, state.focusLog, state.habits, state.mood, state.projects, ym]);
  const share = () => {
    const lines = ['Dagplan – ' + label, '', R.done + ' oppgaver gjort · ' + fmtDur(R.worked) + ' arbeid · ' + fmtDur(R.focus) + ' fokus'];
    if (R.projects.length) { lines.push('', 'Prosjekter:'); R.projects.forEach(p => lines.push('• ' + (p.name || 'Uten prosjekt') + ': ' + fmtDur(p.min) + (p.amount ? ' · ' + kr(p.amount) : ''))); }
    if (R.billable) lines.push('', 'Fakturerbart: ' + fmtDur(R.billMin) + ' · ' + kr(R.billable));
    if (R.habits.length) { lines.push('', 'Vaner:'); R.habits.forEach(h => lines.push('• ' + h.name + ': ' + h.pct + ' %')); }
    Share.share({ message: lines.join('\n') }).catch(() => {});
  };
  return (
    <Sheet visible={visible} onClose={nav.close} title="Månedsrapport">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Press onPress={() => setOff(o => o - 1)} accessibilityLabel="Forrige måned" style={[st.chipBg, { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' }]}><Icon name="chevL" size={17} /></Press>
        <Txt w="x" style={{ flex: 1, textAlign: 'center', fontSize: 17 }}>{label.charAt(0).toUpperCase() + label.slice(1)}</Txt>
        <Press onPress={() => off < 0 && setOff(o => o + 1)} accessibilityLabel="Neste måned" style={[st.chipBg, { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', opacity: off < 0 ? 1 : 0.35 }]}><Icon name="chevR" size={17} /></Press>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[['check', C.good, String(R.done), 'oppgaver'], ['clock', C.accent, fmtDur(R.worked), 'arbeid'], ['timer', C.plum, fmtDur(R.focus), 'fokus']].map(([ic, c, v, l]) => (
          <View key={l} style={[st.glass, { flex: 1, padding: 12, borderRadius: 18, gap: 3 }]}>
            <Tile icon={ic} color={c} size={24} />
            <Txt w="x" style={{ fontSize: 18 }}>{v}</Txt>
            <Txt style={{ fontSize: 11.5, color: C.muted }}>{l}</Txt>
          </View>
        ))}
      </View>
      {R.best ? <Txt style={{ fontSize: 13, color: C.muted }}>Beste dag: <Txt w="b" style={{ fontSize: 13 }}>{dateLabel(R.best.key)}</Txt> · {R.best.n} oppgaver</Txt> : null}
      {R.projects.length ? (
        <View style={[st.glass, { padding: 14, borderRadius: 20, gap: 9 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt w="b" style={{ fontSize: 13 }}>Prosjekter</Txt>
            {R.billable ? <Txt w="b" style={{ fontSize: 13, color: C.okText }}>{kr(R.billable)} fakturerbart</Txt> : null}
          </View>
          {R.projects.map(p => (
            <Press key={p.name || '_'} disabled={!p.name} onPress={() => nav.open('project', p.name)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: p.name ? projHue(state, p.name).c : C.none }} />
              <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>{p.name || 'Uten prosjekt'}</Txt>
              {p.amount ? <Txt style={{ fontSize: 12, color: C.muted }}>{kr(p.amount)}</Txt> : null}
              <Txt w="b" style={{ width: 64, textAlign: 'right', fontSize: 12.5, fontVariant: ['tabular-nums'] }}>{fmtDur(p.min)}</Txt>
            </Press>
          ))}
        </View>
      ) : null}
      {R.habits.length ? (
        <View style={[st.glass, { padding: 14, borderRadius: 20, gap: 8 }]}>
          <Txt w="b" style={{ fontSize: 13 }}>Vaner</Txt>
          {R.habits.map(h => (
            <View key={h.id} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt w="s" style={{ fontSize: 13 }}>{h.name}</Txt><Txt w="b" style={{ fontSize: 12.5 }}>{h.pct} %</Txt></View>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: C.faint }}><View style={{ width: h.pct + '%', height: 6, borderRadius: 3, backgroundColor: h.c }} /></View>
            </View>
          ))}
        </View>
      ) : null}
      {R.moodAvg && C.glass ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Image source={MOOD_IMG[Math.round(R.moodAvg) - 1]} style={{ width: 24, height: 24 }} /><Txt style={{ fontSize: 13, color: C.muted }}>Snitt-form <Txt w="b" style={{ fontSize: 13 }}>{R.moodAvg.toFixed(1).replace('.', ',')}</Txt> av 5 ({R.moodN} dager)</Txt></View> : R.moodAvg ? <Txt style={{ fontSize: 13, color: C.muted }}>Snitt-form: <Txt w="b" style={{ fontSize: 13 }}>{MOODS[Math.round(R.moodAvg) - 1]} {R.moodAvg.toFixed(1).replace('.', ',')}</Txt> av 5 ({R.moodN} dager)</Txt> : null}
      <Btn label="Del rapporten" icon="share" onPress={share} />
    </Sheet>
  );
}

export const MOODS = ['😣', '😕', '😐', '🙂', '😄'];
export const kr = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' kr';

export function monthReport(state, ym) {
  const inM = k => !!k && k.slice(0, 7) === ym;
  const doneKey = t => (t.doneAt ? dkey(new Date(t.doneAt)) : t.date);
  const done = state.tasks.filter(t => !t.repeat && t.done && inM(doneKey(t)));
  const worked = done.reduce((a, t) => a + (t.actual > 0 ? t.actual : t.min), 0);
  const focus = (state.focusLog || []).filter(f => inM(f.date)).reduce((a, f) => a + f.min, 0);
  const proj = {};
  (state.focusLog || []).filter(f => inM(f.date)).forEach(f => { const t = state.tasks.find(x => x.id === f.taskId); const k = t ? t.project || '' : ''; proj[k] = (proj[k] || 0) + f.min; });
  done.filter(t => !(state.focusLog || []).some(f => f.taskId === t.id)).forEach(t => { const k = t.project || ''; proj[k] = (proj[k] || 0) + (t.actual > 0 ? t.actual : t.min); });
  let billable = 0, billMin = 0;
  const projects = Object.keys(proj).filter(k => proj[k] > 0).map(k => {
    const P = (state.projects || {})[k] || {};
    const amount = P.rate && P.billable !== false ? (proj[k] / 60) * P.rate : 0;
    if (amount) { billable += amount; billMin += proj[k]; }
    return { name: k, min: proj[k], amount };
  }).sort((a, b) => b.min - a.min);
  const byDay = {};
  done.forEach(t => { const k = doneKey(t); byDay[k] = (byDay[k] || 0) + 1; });
  const bk = Object.keys(byDay).sort((a, b) => byDay[b] - byDay[a])[0];
  const habits = (state.habits || []).map(h => {
    let on = 0, dn = 0;
    const [y, m] = ym.split('-').map(Number);
    const days = new Date(y, m, 0).getDate();
    for (let d = 1; d <= days; d++) {
      const k = ym + '-' + String(d).padStart(2, '0');
      if (k > todayKey()) break;
      if (!habitOn(h, k)) continue;
      on++; if (habitDone(h, k)) dn++;
    }
    return { id: h.id, name: h.name, pct: on ? Math.round((dn / on) * 100) : 0, c: hue(h.color || 'korall').c };
  }).filter(h => h.pct > 0 || true);
  const moods = Object.keys(state.mood || {}).filter(inM).map(k => state.mood[k]);
  return { done: done.length, worked, focus, projects, billable, billMin, best: bk ? { key: bk, n: byDay[bk] } : null, habits, moodAvg: moods.length ? moods.reduce((a, x) => a + x, 0) / moods.length : 0, moodN: moods.length, streaks: (state.habits || []).map(h => habitStreak(h)) };
}

/** Tidsblokker: faste blokker i uka som bare fylles med oppgaver fra et bestemt prosjekt (eller viktige). */
export function BlocksSheet() {
  const { state, A } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'blocks';
  const blocks = state.settings.blocks || [];
  const [draft, setDraft] = useState(null);
  const projects = Object.keys(state.projects || {}).concat(state.tasks.map(t => t.project).filter(Boolean)).filter((p, i, a) => p && a.indexOf(p) === i).slice(0, 10);
  const save = list => { LayoutAnimation.configureNext(EASE); A.setSetting('blocks', list); };
  return (
    <Sheet visible={visible} onClose={() => { setDraft(null); nav.close(); }} title="Tidsblokker">
      <Txt style={{ fontSize: 13, color: C.muted, marginTop: -6, lineHeight: 19 }}>Hold av faste tider, f.eks. «Dyp jobb 09–11» for #Nettside. Oppgaver fra prosjektet legges inn i blokka, resten planlegges rundt.</Txt>
      {blocks.map(b => (
        <View key={b.id} style={[st.glass, { padding: 14, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
          <View style={{ width: 6, alignSelf: 'stretch', borderRadius: 3, backgroundColor: b.project === '!' ? C.imp : b.project ? projHue(state, b.project).c : C.checkOff }} />
          <View style={{ flex: 1 }}>
            <Txt w="b" style={{ fontSize: 15 }}>{b.title}</Txt>
            <Txt style={{ fontSize: 12, color: C.muted }}>{clock(b.s)}–{clock(b.e)} · {b.days === 'all' ? 'alle dager' : b.days === 'weekend' ? 'helg' : 'hverdager'} · {b.project === '!' ? 'viktige oppgaver' : b.project ? '#' + b.project : 'holdes ledig'}</Txt>
          </View>
          <Press onPress={() => setDraft(Object.assign({}, b))} hitSlop={8} accessibilityLabel={'Endre ' + b.title}><Icon name="note" size={17} color={C.muted} /></Press>
          <Press onPress={() => save(blocks.filter(x => x.id !== b.id))} hitSlop={8} accessibilityLabel={'Slett ' + b.title}><Icon name="trash" size={17} color={C.muted} /></Press>
        </View>
      ))}
      {draft ? (
        <View style={[st.glass, { padding: 14, borderRadius: 20, gap: 10 }]}>
          <TextInput value={draft.title} onChangeText={v => setDraft(d => Object.assign({}, d, { title: v }))} placeholder="Navn, f.eks. Dyp jobb" placeholderTextColor={C.placeholder}
            style={[st.field, { height: 44, paddingHorizontal: 12, fontFamily: F.m, fontSize: 14, color: C.text }]} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Stepper compact value={clock(draft.s)} sub="fra" onMinus={() => setDraft(d => Object.assign({}, d, { s: Math.max(300, d.s - 15) }))} onPlus={() => setDraft(d => Object.assign({}, d, { s: Math.min(d.e - 15, d.s + 15) }))} /></View>
            <View style={{ flex: 1 }}><Stepper compact value={clock(draft.e)} sub="til" onMinus={() => setDraft(d => Object.assign({}, d, { e: Math.max(d.s + 15, d.e - 15) }))} onPlus={() => setDraft(d => Object.assign({}, d, { e: Math.min(1410, d.e + 15) }))} /></View>
          </View>
          <Segmented small value={draft.days} onChange={v => setDraft(d => Object.assign({}, d, { days: v }))} options={[['weekdays', 'Hverdager'], ['all', 'Alle dager'], ['weekend', 'Helg']]} />
          <Txt w="b" style={{ fontSize: 12.5, color: C.muted }}>Hva skal inn i blokka?</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Chip small label="Hold ledig" active={!draft.project} onPress={() => setDraft(d => Object.assign({}, d, { project: '' }))} />
            <Chip small label="Viktige oppgaver" active={draft.project === '!'} onPress={() => setDraft(d => Object.assign({}, d, { project: '!' }))} />
            {projects.map(p => <Chip key={p} small label={'#' + p} active={draft.project === p} onPress={() => setDraft(d => Object.assign({}, d, { project: p }))} />)}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label="Lagre blokk" icon="check" style={{ flex: 1, height: 40 }} onPress={() => {
              const b = Object.assign({}, draft, { title: (draft.title || '').trim() || 'Blokk' });
              save(blocks.some(x => x.id === b.id) ? blocks.map(x => (x.id === b.id ? b : x)) : blocks.concat([b])); setDraft(null); haptic('success');
            }} />
            <Btn label="Avbryt" kind="soft" style={{ height: 40 }} onPress={() => setDraft(null)} />
          </View>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Btn label="Ny tidsblokk" icon="plus" onPress={() => setDraft({ id: String(Date.now()), title: '', s: 540, e: 660, days: 'weekdays', project: '' })} />
          {!blocks.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {[['Dyp jobb', 540, 660, '!'], ['E-post', 780, 810, ''], ['Admin fredag', 840, 900, '']].map(([n, s0, e0, p]) => (
                <Chip key={n} small icon="plus" label={n + ' ' + clock(s0) + '–' + clock(e0)} onPress={() => save(blocks.concat([{ id: String(Date.now()) + n, title: n, s: s0, e: e0, days: 'weekdays', project: p }]))} />
              ))}
            </View>
          ) : null}
        </View>
      )}
    </Sheet>
  );
}
