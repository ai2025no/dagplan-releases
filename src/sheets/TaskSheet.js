import React, { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Share, TextInput, View } from 'react-native';
import { C, F, HUES, hue, projHue } from '../theme';
import Icon from '../components/Icon';
import { MonthPick, TimePick } from '../components/DatePick';
import { Btn, Chip, Press, Row, RowIcon, Sheet, Stepper, Swatches, Switch, Txt, st, Sheen } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { planDay, zoneOf } from '../logic/plan';
import { addDays, clock, dateLabel, dayTitle, dkey, fmtDur, shortDate, todayKey, weekStart } from '../logic/dates';
import { repeatLabel } from '../logic/parse';
import { openLink, pickImage } from '../native/attach';
import { estimateFor } from '../logic/learn';
import { haptic } from '../native/haptics';
import { GLASS_IC } from '../assets';
import { useCloudStatus } from '../native/useCloud';

const REPEATS = [[null, 'Aldri'], ['daily', 'Hver dag'], ['weekdays', 'Hverdager'], ['weekly', 'Ukentlig'], ['monthly', 'Månedlig']];

export default function TaskSheet() {
  const { state, A, events } = useStore();
  const nav = useNav();
  const cs = useCloudStatus();
  const [sub, setSub] = useState('');
  const visible = !!nav.sheet && nav.sheet.kind === 'task';
  const t = visible ? state.tasks.find(x => x.id === nav.sheet.id) : null;
  const tpl = t && t.tplId ? state.tasks.find(x => x.id === t.tplId) : null;
  const P = t && t.date ? planDay(state, t.date, { events }) : null;
  const pt = P ? P.placed.find(x => x.id === t.id) : null;
  const today = todayKey();
  const close = () => nav.close();
  const timerOn = t && state.timer && state.timer.taskId === t.id;
  const focusOn = t && state.focus.running && state.focus.taskId === t.id;
  const repeat = tpl ? tpl.repeat : null;
  const [viewImg, setViewImg] = React.useState(null);
  const [pick, setPick] = useState(null);
  const [more, setMore] = useState(false);
  const [linkDraft, setLinkDraft] = useState(null);
  const tid = t ? t.id : null;
  React.useEffect(() => { setPick(null); setMore(false); setSub(''); setLinkDraft(null); }, [tid]);
  const sameDay = t && t.date ? state.tasks.filter(x => x.date === t.date && x.id !== t.id && !x.repeat && x.after !== t.id).slice(0, 12) : [];
  const noteLinks = t && t.notes ? (t.notes.match(/https?:\/\/[^\s]+/g) || []).slice(0, 4) : [];
  const est = t && state.settings.learn !== false ? estimateFor(state, t.title, { exceptId: t.id, tplId: t.tplId }) : null;
  const days = []; for (let i = 0; i < 7; i++) days.push(addDays(today, i));

  return (
    <Sheet visible={visible && !!t} onClose={close} onSwipeH={dir => {
      const ids = P ? P.placed.map(x => x.id) : state.tasks.filter(x => !x.date && !x.repeat && !x.done).map(x => x.id);
      const i = ids.indexOf(t.id), j = i + dir;
      if (i >= 0 && j >= 0 && j < ids.length) { haptic('select'); nav.open('task', ids[j]); }
    }} header={P && pt && P.placed.length > 1 ? <Txt style={{ fontSize: 11.5, color: C.muted, textAlign: 'center', marginTop: -4, marginBottom: 6 }}>{P.placed.indexOf(pt) + 1} av {P.placed.length} · sveip for neste</Txt> : null}>
      {t ? (
        <>
          <View>
            <TextInput value={t.title} onChangeText={v => A.patch(t.id, { title: v })} accessibilityLabel="Navn på oppgaven" multiline blurOnSubmit submitBehavior="blurAndSubmit"
              style={{ fontFamily: F.x, fontSize: 21, color: C.text, padding: 0 }} />
            <Txt style={{ fontSize: 12.5, color: C.muted, marginTop: 4, fontVariant: ['tabular-nums'] }}>
              {t.date ? dayTitle(t.date) : 'Innboks'}{pt ? ' · ' + clock(pt.s) + '–' + clock(pt.e) : ''}{t.project ? ' · #' + t.project : ''}{repeat ? ' · ' + repeatLabel(repeat) : ''}{''}
            </Txt>
            <Press onPress={() => nav.open('logTime', t.id)} accessibilityLabel="Juster brukt tid" style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: C.accentSoft }}>
              <Icon name="timer" size={13} color={C.accentText} stroke={2.3} />
              <Txt w="b" style={{ fontSize: 12.5, color: C.accentText }}>{(A.usedNow(t.id) ? 'Brukt ' + fmtDur(A.usedNow(t.id)) + ' av ' + fmtDur(t.min) : 'Ingen tid logget') + ' · juster'}</Txt>
            </Press>
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[
              [focusOn ? 'Pause' : 'Start fokus', focusOn ? 'pause' : 'focus', () => { if (state.settings.focusOpen) nav.focusOn(t.id); else { A.focusTask(t.id); close(); } }, focusOn],
              [timerOn ? 'Stopp tid' : 'Ta tid', 'timer', () => (timerOn ? A.stopTimer() : A.startTimer(t.id)), timerOn],
              [t.imp ? 'Viktig' : 'Merk viktig', 'star', () => A.patch(t.id, { imp: !t.imp }), t.imp],
              [t.done ? 'Angre' : 'Gjort', 'check', () => { A.toggleDone(t.id); if (!t.done) close(); }, t.done]
            ].map(([l, ic, fn, on]) => (
              <Press key={l} onPress={fn} style={[{ flex: 1, height: 68, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 6 }, C.glass && { height: 80, borderRadius: 22, gap: 4 }, on ? st.ink : C.glass ? st.chipBg : st.field]}>
                {on ? <Sheen r={C.glass ? 22 : 18} /> : null}
                {C.glass && GLASS_IC[ic] ? <Image source={GLASS_IC[ic]} style={{ width: 38, height: 38 }} /> : <Icon name={ic} size={20} color={on ? '#FFFFFF' : C.text} />}
                <Txt w="b" style={{ fontSize: 11.5, color: on ? '#FFFFFF' : C.text }}>{l}</Txt>
              </Press>
            ))}
          </View>

          <Stepper big value={fmtDur(t.min)} sub="anslått tid" labels={['15 minutter mindre', '15 minutter mer']}
            onMinus={() => A.patch(t.id, { min: Math.max(5, t.min - 15) })} onPlus={() => A.patch(t.id, { min: Math.min(600, t.min + 15) })} />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {[10, 15, 30, 45, 60, 90, 120, 180].map(m => <Chip key={m} small label={m < 60 ? m + ' min' : String(m / 60).replace('.', ',') + ' t'} active={t.min === m} onPress={() => A.patch(t.id, { min: m })} />)}
          </ScrollView>

          {est && !t.done && Math.abs(est.min - t.min) >= 10 ? (
            <Press scale={0.98} onPress={() => { A.patch(t.id, { min: est.min }); haptic('select'); }} accessibilityLabel={'Bruk lært varighet ' + fmtDur(est.min)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 18, backgroundColor: C.accentSoft }}>
              <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="spark" size={15} color="#FFFFFF" stroke={2.3} /></View>
              <View style={{ flex: 1 }}>
                <Txt w="b" style={{ fontSize: 13.5 }}>Du bruker vanligvis {fmtDur(est.min)} på {est.kind === 'similar' ? 'lignende oppgaver' : 'dette'}</Txt>
                <Txt style={{ fontSize: 12, color: C.muted, marginTop: 1 }}>Målt {est.n} {est.n === 1 ? 'gang' : 'ganger'} · trykk for å bruke</Txt>
              </View>
              <Txt w="x" style={{ fontSize: 13, color: C.accentText }}>Bruk</Txt>
            </Press>
          ) : null}

          <View style={{ gap: 8 }}>
            <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Dag</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              <Chip small label="Innboks" icon="inbox" active={!t.date} onPress={() => A.moveTask(t.id, null)} />
              {days.map(k => <Chip key={k} small label={k === today ? 'I dag' : k === addDays(today, 1) ? 'I morgen' : dayTitle(k).slice(0, 3) + ' ' + shortDate(k).split('.')[0]} active={t.date === k} onPress={() => A.moveTask(t.id, k)} />)}
              <Chip small icon="cal" label={t.date && days.indexOf(t.date) < 0 ? shortDate(t.date) : 'Velg dato'} active={pick === 'day' || (!!t.date && days.indexOf(t.date) < 0)} onPress={() => setPick(pick === 'day' ? null : 'day')} />
            </ScrollView>
            {pick === 'day' ? <MonthPick value={t.date} dot={k => state.tasks.some(x => x.date === k && !x.repeat)} onPick={k => { setPick(null); A.moveTask(t.id, k); }} /> : null}
          </View>

          <View style={[st.field, { padding: 12, gap: 12 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <RowIcon name="lock" />
            <View style={{ flex: 1 }}>
              <Txt w="s">Fast tidspunkt</Txt>
              <Txt style={{ fontSize: 11.5, color: C.muted }}>{t.at != null ? 'Planen bygges rundt ' + clock(t.at) : 'Lås til et klokkeslett'}</Txt>
            </View>
            <Switch label="Fast tidspunkt" value={t.at != null} onChange={v => A.patch(t.id, { at: v ? Math.min(1425, Math.ceil((pt && pt.s < 1440 ? pt.s : 600) / 15) * 15) : null })} />
            </View>
            {t.at != null ? <TimePick value={t.at} onPick={v => A.patch(t.id, { at: v })} /> : null}
          </View>

          <View style={{ gap: 8 }}>
            <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Gjenta {repeat ? '· ' + repeatLabel(repeat) : ''}</Txt>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {REPEATS.map(([kind, l]) => {
                const on = kind === null ? !repeat : !!repeat && repeat.kind === kind;
                const d = new Date((t.date || today) + 'T12:00:00');
                const val = kind === null ? null : kind === 'weekly' ? { kind, dow: d.getDay() } : kind === 'monthly' ? { kind, day: d.getDate() } : { kind };
                return <Chip key={l} small label={l} active={on} onPress={() => { if (!on) A.setRepeat(t.id, val); }} />;
              })}
            </View>
            {tpl && ['title', 'min', 'at', 'project', 'imp', 'remind', 'alarm'].some(k => (t[k] || null) !== (tpl[k] || null)) ? <Btn label="Bruk endringen på alle framtidige" kind="soft" icon="rotate" onPress={() => A.applySeries(t.id)} style={{ alignSelf: 'flex-start', height: 36 }} /> : null}
            {repeat && repeat.kind === 'weekly' ? (
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {[1, 2, 3, 4, 5, 6, 0].map((w, i) => {
                    const ds = repeat.dows || [repeat.dow], on = ds.indexOf(w) >= 0;
                    return (
                      <Press key={w} onPress={() => { const n = on ? ds.filter(x => x !== w) : ds.concat([w]); if (n.length) A.setRepeat(t.id, Object.assign({}, repeat, { dow: n[0], dows: n.length > 1 ? n : undefined })); }}
                        accessibilityLabel={['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'][i]} style={[{ flex: 1, maxWidth: 48, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }, on ? st.ink : st.field]}>
                        {on ? <Sheen r={15} /> : null}
                        <Txt w="b" style={{ fontSize: 13, color: on ? '#FFFFFF' : C.text }}>{'MTOTFLS'[i]}</Txt>
                      </Press>
                    );
                  })}
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Chip small label="Hver uke" active={repeat.every !== 2} onPress={() => A.setRepeat(t.id, Object.assign({}, repeat, { every: undefined, from: undefined }))} />
                  <Chip small label="Annenhver uke" active={repeat.every === 2} onPress={() => A.setRepeat(t.id, Object.assign({}, repeat, { every: 2, from: weekStart(t.date || today) }))} />
                </View>
              </View>
            ) : null}
          </View>

          <View style={{ gap: 8 }}>
            <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Deloppgaver {(t.subs || []).length ? '· ' + t.subs.filter(s => s.done).length + '/' + t.subs.length : ''}</Txt>
            {(t.subs || []).map(s => (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Press onPress={() => A.toggleSub(t.id, s.id)} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: s.done }}
                  style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: s.done ? C.accent : C.checkOff, backgroundColor: s.done ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {s.done ? <Icon name="check" size={12} color="#FFFFFF" stroke={3.2} /> : null}
                </Press>
                <Txt w="s" style={{ flex: 1, fontSize: 14, color: s.done ? C.muted : C.text, textDecorationLine: s.done ? 'line-through' : 'none' }}>{s.t}</Txt>
                <Press onPress={() => A.delSub(t.id, s.id)} hitSlop={8} accessibilityLabel="Fjern"><Icon name="x" size={16} color={C.muted} /></Press>
              </View>
            ))}
            <View style={[st.field, { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 6, height: 44 }]}>
              <TextInput value={sub} onChangeText={setSub} placeholder="Legg til deloppgave" placeholderTextColor={C.placeholder} onSubmitEditing={() => { A.addSub(t.id, sub); setSub(''); }} blurOnSubmit={false}
                style={{ flex: 1, fontFamily: F.m, fontSize: 14, color: C.text, paddingVertical: 0 }} />
              <Press onPress={() => { A.addSub(t.id, sub); setSub(''); }} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={15} color="#FFFFFF" stroke={2.4} /></Press>
            </View>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {(state.checklists || []).map(cl => <Chip key={cl.id} small icon="list" label={cl.name + ' · ' + cl.items.length} onPress={() => A.applyChecklist(t.id, cl.id)} onLongPress={() => { A.deleteChecklist(cl.id); }} />)}
            {(t.subs || []).length ? <Chip small icon="plus" label="Lagre som sjekkliste" onPress={() => A.saveChecklist(t.id, t.title)} /> : null}
            {(state.checklists || []).length ? <Txt style={{ width: '100%', fontSize: 11.5, color: C.muted }}>Hold inne en sjekkliste for å slette den.</Txt> : null}
          </View>

          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Txt w="b" style={{ flex: 1, fontSize: 13, color: C.muted }}>Notater og prosjekt</Txt>{state.settings.zones ? [['jobb', 'Jobb'], ['privat', 'Privat']].map(([k, l]) => <Chip key={k} small label={l} active={zoneOf(state, t) === k} onPress={() => { haptic('select'); A.patch(t.id, { zone: k }); }} />) : null}</View>
            <TextInput value={t.notes} onChangeText={v => A.patch(t.id, { notes: v })} placeholder="Notater, lenker, detaljer …" placeholderTextColor={C.placeholder} multiline
              style={[st.field, { minHeight: 70, padding: 12, fontFamily: F.m, fontSize: 14, color: C.text, textAlignVertical: 'top' }]} />
            <TextInput value={t.project} onChangeText={v => A.patch(t.id, { project: v.replace(/^#/, '') })} placeholder="Prosjekt (f.eks. Nettside)" placeholderTextColor={C.placeholder}
              style={[st.field, { height: 44, paddingHorizontal: 12, fontFamily: F.m, fontSize: 14, color: C.text }]} />
            {t.project ? (
              <View style={{ gap: 6 }}>
                <Txt style={{ fontSize: 12, color: C.muted }}>Farge for #{t.project}</Txt>
                <Swatches size={26} colors={HUES.map(x => [x.key, hue(x.key).c])} value={projHue(state, t.project).key} onChange={k => { A.setProject(t.project, { color: k }); haptic('select'); }} />
              </View>
            ) : null}
          </View>

          <Press scale={0.98} onPress={() => { haptic('select'); setMore(x => !x); }} accessibilityLabel="Flere valg" style={[st.field, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }]}>
            <RowIcon name="list" />
            <View style={{ flex: 1 }}>
              <Txt w="s">Flere valg</Txt>
              <Txt numberOfLines={1} style={{ fontSize: 11.5, color: C.muted }}>{[t.due ? 'frist ' + dueLabel(t.due) : '', t.waiting ? 'venter på svar' : '', t.remind != null ? 'påminnelse' : '', t.after ? 'etter en annen' : '', (t.files || []).length ? t.files.length + ' vedlegg' : ''].filter(Boolean).join(' · ') || 'Frist, påminnelse, venter på svar, vedlegg'}</Txt>
            </View>
            <Icon name={more ? 'up' : 'down'} size={16} color={C.muted} />
          </Press>
          {more ? (
            <>
          <View style={{ gap: 8 }}>
            <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Frist {t.due ? '· ' + dueLabel(t.due) : ''}</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              <Chip small label="Ingen" active={!t.due} onPress={() => A.patch(t.id, { due: null })} />
              {[[today, 'I dag'], [addDays(today, 1), 'I morgen'], [nextDow(today, 5), 'Fredag'], [addDays(today, 7), 'Om 1 uke'], [addDays(today, 14), 'Om 2 uker'], [addDays(today, 30), 'Om 1 mnd']].map(([k, l]) => (
                <Chip key={l} small label={l} active={t.due === k} onPress={() => { A.patch(t.id, { due: k }); haptic('select'); }} />
              ))}
              <Chip small icon="cal" label="Velg dato" active={pick === 'due'} onPress={() => setPick(pick === 'due' ? null : 'due')} />
            </ScrollView>
            {pick === 'due' ? <MonthPick value={t.due} min={today} onPick={k => { setPick(null); A.patch(t.id, { due: k }); }} /> : null}
            {t.due ? <Txt style={{ fontSize: 11.5, color: C.muted }}>{dateLabel(t.due)} · smart-plan tar den først når det er 2 dager igjen</Txt> : null}
          </View>

          <View style={[st.field, { padding: 12, gap: 10 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <RowIcon name="bell" />
              <View style={{ flex: 1 }}>
                <Txt w="s">Påminnelse</Txt>
                <Txt style={{ fontSize: 11.5, color: C.muted }}>{t.remind == null ? 'Ingen egen påminnelse' : (t.alarm ? 'Alarm ' : 'Varsel ') + (t.remind ? t.remind + ' min før start' : 'når den starter') + (pt ? ' · ' + clock((pt.s - t.remind + 1440) % 1440) : '')}</Txt>
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {[[null, 'Av'], [0, 'Ved start'], [5, '5 min før'], [15, '15 min før'], [30, '30 min før'], [60, '1 t før']].map(([m, l]) => (
                <Chip key={l} small label={l} active={t.remind === m || (m === null && t.remind == null)} onPress={() => { A.patch(t.id, { remind: m }); haptic('select'); }} />
              ))}
            </ScrollView>
            {t.remind != null ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Txt w="s" style={{ fontSize: 13.5 }}>Som alarm</Txt>
                  <Txt style={{ fontSize: 11.5, color: C.muted }}>Ringer høyt, også på lydløs</Txt>
                </View>
                <Switch label="Som alarm" value={!!t.alarm} onChange={v => A.patch(t.id, { alarm: v })} />
              </View>
            ) : null}
          </View>

          {t.date && sameDay.length ? (
            <View style={{ gap: 8 }}>
              <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Kan ikke starte før</Txt>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                <Chip small label="Ingen" active={!t.after} onPress={() => A.patch(t.id, { after: null })} />
                {sameDay.map(x => <Chip key={x.id} small icon={t.after === x.id ? 'check' : undefined} label={x.title.length > 24 ? x.title.slice(0, 23) + '…' : x.title} active={t.after === x.id} onPress={() => { A.patch(t.id, { after: x.id }); haptic('select'); }} />)}
              </ScrollView>
            </View>
          ) : null}

          <View style={[st.field, { padding: 12, gap: 10 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <RowIcon name="clock" />
              <View style={{ flex: 1 }}>
                <Txt w="s">Venter på svar</Txt>
                <Txt style={{ fontSize: 11.5, color: C.muted }}>{t.waiting ? 'Siden ' + dateLabel(dkey(new Date(t.waiting.since))).toLowerCase() + ' · påminnelse om å purre etter ' + (state.settings.waitDays || 3) + ' dager' : 'Havner i «Venter» på Uke-fanen'}</Txt>
              </View>
              <Switch label="Venter på svar" value={!!t.waiting} onChange={v => A.setWaiting(t.id, v ? '' : false)} />
            </View>
            {t.waiting ? (
              <TextInput value={t.waiting.who} onChangeText={v => A.patch(t.id, { waiting: Object.assign({}, t.waiting, { who: v }) })} placeholder="Hvem venter du på? (valgfritt)" placeholderTextColor={C.placeholder}
                style={[st.field, { height: 40, paddingHorizontal: 12, fontFamily: F.m, fontSize: 14, color: C.text, backgroundColor: C.ghost }]} />
            ) : null}
          </View>

          {cs.user ? (
            <View style={[st.field, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }]}>
              <Icon name="heart" size={18} color={t.oss ? C.imp : C.text} />
              <View style={{ flex: 1 }}>
                <Txt w="s">Del i Oss</Txt>
                <Txt style={{ fontSize: 11.5, color: C.muted }}>{!cs.ossList ? 'Sett opp «Oss» under Delte lister først' : t.oss ? 'Partneren din ser den i dagen sin' : 'Vises i dagen til partneren din' + (t.date ? '' : ' (når den har en dato)')}</Txt>
              </View>
              {cs.ossList ? <Switch label="Del i Oss" value={!!t.oss} onChange={v => A.setOss(t.id, v)} /> : <Chip small label="Sett opp" onPress={() => nav.open('lists', 'oss')} />}
            </View>
          ) : null}

          <View style={{ gap: 8 }}>
            <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Vedlegg {(t.files || []).length ? '· ' + t.files.length : ''}</Txt>
            {(t.files || []).length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {t.files.map((f, i) => (
                  <View key={f.uri + i}>
                    {f.type === 'image' ? (
                      <Press onPress={() => setViewImg(f.uri)} accessibilityLabel="Vis bilde"><Image source={{ uri: f.uri }} style={{ width: 92, height: 92, borderRadius: 14, backgroundColor: C.ghost }} /></Press>
                    ) : (
                      <Press onPress={() => openLink(f.uri)} style={[st.field, { width: 160, height: 92, padding: 10, justifyContent: 'space-between' }]}>
                        <Icon name="share" size={16} color={C.accent} />
                        <Txt w="s" numberOfLines={2} style={{ fontSize: 12 }}>{f.uri.replace(/^https?:\/\//, '')}</Txt>
                      </Press>
                    )}
                    <Press onPress={() => A.patch(t.id, x => ({ files: (x.files || []).filter((_, j) => j !== i) }))} hitSlop={6} accessibilityLabel="Fjern vedlegg"
                      style={{ position: 'absolute', right: 4, top: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="x" size={11} color="#FFFFFF" stroke={2.6} />
                    </Press>
                  </View>
                ))}
              </ScrollView>
            ) : null}
            {linkDraft != null ? (
              <View style={[st.field, { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 6, height: 44 }]}>
                <TextInput autoFocus value={linkDraft} onChangeText={setLinkDraft} placeholder="Lim inn lenke" placeholderTextColor={C.placeholder} autoCapitalize="none" keyboardType="url"
                  onSubmitEditing={() => { if (linkDraft.trim()) A.patch(t.id, x => ({ files: (x.files || []).concat([{ type: 'link', uri: linkDraft.trim(), at: Date.now() }]) })); setLinkDraft(null); }}
                  style={{ flex: 1, fontFamily: F.m, fontSize: 14, color: C.text, paddingVertical: 0 }} />
                <Press onPress={() => { if (linkDraft.trim()) A.patch(t.id, x => ({ files: (x.files || []).concat([{ type: 'link', uri: linkDraft.trim(), at: Date.now() }]) })); setLinkDraft(null); }} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={15} color="#FFFFFF" stroke={2.4} /></Press>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Chip small icon="plus" label="Bilde" onPress={async () => { const f = await pickImage(false); if (f) A.patch(t.id, x => ({ files: (x.files || []).concat([f]) })); }} />
                <Chip small icon="plus" label="Ta bilde" onPress={async () => { const f = await pickImage(true); if (f) A.patch(t.id, x => ({ files: (x.files || []).concat([f]) })); }} />
                <Chip small icon="plus" label="Lenke" onPress={() => setLinkDraft('')} />
              </View>
            )}
            {noteLinks.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {noteLinks.map(u => <Chip key={u} small icon="share" label={u.replace(/^https?:\/\//, '').slice(0, 28)} onPress={() => openLink(u)} />)}
              </View>
            ) : null}
          </View>
            </>
          ) : null}

          <View>
            {t.date ? <Row icon="up" label="Flytt tidligere" onPress={() => A.moveStep(t.id, t.date, -1)} /> : null}
            {t.date ? <Row icon="down" label="Flytt senere" onPress={() => A.moveStep(t.id, t.date, 1)} /> : null}
            <Row icon="split" label="Del i to økter" hint={fmtDur(Math.max(5, Math.round(t.min / 2 / 5) * 5)) + ' + ' + fmtDur(t.min - Math.max(5, Math.round(t.min / 2 / 5) * 5))} onPress={() => { A.split(t.id); close(); }} />
            {!t.date && !t.done ? <Row icon="moon" label={t.someday ? 'Tilbake til innboksen' : 'Kanskje en dag'} hint={t.someday ? '' : 'Ut av innboksen, men ikke glemt'} onPress={() => { A.setSomeday(t.id, !t.someday); close(); }} /> : null}
            <Row icon="share" label="Send til noen" onPress={() => Share.share({ message: t.title + ' (' + fmtDur(t.min) + ')' + (t.notes ? '\n' + t.notes : '') + ((t.subs || []).length ? '\n' + t.subs.map(s => (s.done ? '✓ ' : '○ ') + s.t).join('\n') : '') }).catch(() => {})} />
            <Row icon="trash" label={t.tplId ? 'Slett denne gangen' : 'Slett oppgave'} color={C.imp} last onPress={() => { A.deleteTask(t.id); close(); }} />
          </View>
        </>
      ) : null}
      <Modal visible={!!viewImg} transparent animationType="fade" onRequestClose={() => setViewImg(null)}>
        <Pressable onPress={() => setViewImg(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' }}>
          {viewImg ? <Image source={{ uri: viewImg }} resizeMode="contain" style={{ width: '100%', height: '80%' }} /> : null}
          <Txt w="b" style={{ color: '#FFFFFF', marginTop: 12 }}>Trykk for å lukke</Txt>
        </Pressable>
      </Modal>
    </Sheet>
  );
}

function nextDow(k, dow) { for (let i = 0; i < 8; i++) { const d = addDays(k, i); if (new Date(d + 'T12:00:00').getDay() === dow) return d; } return k; }
function dueLabel(k) {
  const n = Math.round((new Date(k + 'T12:00:00') - new Date(todayKey() + 'T12:00:00')) / 86400000);
  return n < 0 ? 'gikk ut for ' + -n + (n === -1 ? ' dag' : ' dager') + ' siden' : n === 0 ? 'i dag' : n === 1 ? 'i morgen' : 'om ' + n + ' dager';
}
