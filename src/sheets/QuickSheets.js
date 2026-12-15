import React from 'react';
import { Image, LayoutAnimation, PanResponder, ScrollView, Share, TextInput, View } from 'react-native';
import { exportDay } from '../native/calendar';
import { C, projHue } from '../theme';
import Icon from '../components/Icon';
import { Btn, Chip, Press, Sheet, st, Switch, Txt } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { planDay } from '../logic/plan';
import { addDays, clock, dateLabel, dayTitle, fmtDur, todayKey } from '../logic/dates';
import { haptic } from '../native/haptics';
import { IMG } from '../assets';
import { BREAK, F } from '../theme';
import { CURRENT, canInstallInApp, downloadAndInstall, getUpdate, onUpdate, restartApp } from '../native/update';

const EASE = { duration: 240, create: { type: 'easeInEaseOut', property: 'opacity' }, update: { type: 'spring', springDamping: 0.85 }, delete: { type: 'easeInEaseOut', property: 'opacity' } };

/** Hurtigmeny – åpnes ved å holde på en oppgave og slippe uten å dra. */
export function QuickSheet() {
  const { state, A, events } = useStore();
  const nav = useNav();
  const on = nav.sheet && nav.sheet.kind === 'quick';
  const t = on ? state.tasks.find(x => x.id === nav.sheet.id) : null;
  const close = nav.close;
  const today = todayKey(), tomorrow = addDays(today, 1);
  const go = fn => () => { haptic('light'); LayoutAnimation.configureNext(EASE); fn(); };
  const items = !t ? [] : [
    ['note', 'Åpne detaljer', () => nav.open('task', t.id)],
    !t.done && [state.focus.running && state.focus.taskId === t.id ? 'pause' : 'play', state.focus.running && state.focus.taskId === t.id ? 'Pause fokus' : 'Start fokus her', () => { A.focusTask(t.id); close(); }],
    !t.done && ['focus', 'Åpne i Fokus', () => nav.focusOn(t.id)],
    ['check', t.done ? 'Merk som ikke gjort' : 'Ferdig', () => { A.toggleDone(t.id); close(); }],
    ['timer', t.done ? 'Endre brukt tid' : 'Ferdig – juster brukt tid', () => nav.open('logTime', t.id)],
    ['move', t.date === tomorrow ? 'Flytt til i dag' : 'Flytt til i morgen', () => { A.moveTask(t.id, t.date === tomorrow ? today : tomorrow); close(); }],
    ['inbox', 'Til innboksen', () => { A.moveTask(t.id, null); close(); }],
    ['flag', t.imp ? 'Ikke viktig' : 'Merk som viktig', () => { A.patch(t.id, { imp: !t.imp }); close(); }],
    t.date && ['lock', t.at != null ? 'Løs fast tid' : 'Lås til planlagt tid', () => {
      if (t.at != null) A.patch(t.id, { at: null });
      else { const pt = planDay(state, t.date, { events }).placed.find(x => x.id === t.id); A.patch(t.id, { at: Math.round((pt ? pt.s : 600) / 15) * 15 }); }
      close();
    }],
    ['trash', 'Slett', () => { A.deleteTask(t.id); close(); }, true]
  ].filter(Boolean);
  return (
    <Sheet visible={!!t} onClose={close} header={t ? (
      <View style={{ marginBottom: 4 }}>
        <Txt w="x" numberOfLines={2} style={{ fontSize: 19 }}>{t.title}</Txt>
        <Txt style={{ fontSize: 12.5, color: C.muted, marginTop: 3 }}>{fmtDur(t.min)}{t.project ? ' · #' + t.project : ''}{t.date ? ' · ' + dateLabel(t.date) : ' · Innboks'}</Txt>
      </View>
    ) : null}>
      <View style={[st.glass, { borderRadius: 22, overflow: 'hidden' }]}>
        {items.map(([ic, label, fn, danger], i) => (
          <Press key={label} scale={0.98} onPress={go(fn)} accessibilityLabel={label}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <Icon name={ic} size={18} color={danger ? C.imp : C.text} stroke={2.1} />
            <Txt w="b" style={{ fontSize: 15, color: danger ? C.imp : C.text }}>{label}</Txt>
          </Press>
        ))}
      </View>
      <Txt style={{ fontSize: 11.5, color: C.muted, textAlign: 'center' }}>Dra ned for å lukke</Txt>
    </Sheet>
  );
}

const DENS = [
  ['compact', 'Minimal', 'Én linje per oppgave. Trykk for mer.'],
  ['comfort', 'Komfort', 'Tid til venstre, prosjekt og status.'],
  ['detail', 'Detaljert', 'Høyde etter varighet, alle varsler og snarveier.']
];

/** Visning – tetthet, skjul fullførte, bare oppgaver, del dagen. */
export function ViewSheet() {
  const { state, A, events, say } = useStore();
  const nav = useNav();
  const on = nav.sheet && nav.sheet.kind === 'view';
  const S = state.settings;
  const set = (k, v) => { LayoutAnimation.configureNext(EASE); A.setSetting(k, v); haptic('select'); };
  const [naming, setNaming] = React.useState(false);
  const [tplName, setTplName] = React.useState('');
  const [calBusy, setCalBusy] = React.useState(false);
  const saveTpl = () => { A.saveTemplate(tplName, nav.date); setTplName(''); setNaming(false); };
  const toCal = async () => {
    setCalBusy(true);
    const P = planDay(state, nav.date, { events });
    const r = await exportDay(nav.date, P.placed);
    setCalBusy(false);
    say(r.ok ? r.n + ' oppgaver lagt i kalenderen «Dagplan»' : r.reason === 'perm' ? 'Gi Dagplan tilgang til kalenderen først' : 'Fikk ikke lagt inn i kalenderen');
    if (r.ok) haptic('success');
  };
  const share = () => {
    const key = nav.date;
    const P = planDay(state, key, { events });
    const lines = P.placed.map(t => (t.done ? '✓ ' : '○ ') + clock(t.s) + ' ' + t.title + ' (' + fmtDur(t.min) + ')');
    Share.share({ message: dayTitle(key) + ' – ' + dateLabel(key) + '\n\n' + lines.join('\n') + '\n\nFerdig ca ' + clock(P.end) }).catch(() => {});
  };
  return (
    <Sheet visible={on} onClose={nav.close} title="Visning og maler">
      <View style={{ gap: 8 }}>
        {DENS.map(([k, l, d]) => {
          const sel = (S.density || 'compact') === k;
          return (
            <Press key={k} scale={0.98} onPress={() => set('density', k)} accessibilityRole="radio" accessibilityState={{ selected: sel }}
              style={[{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 20 }, sel ? st.ink : st.glass]}>
              <Preview kind={k} light={sel} />
              <View style={{ flex: 1 }}>
                <Txt w="x" style={{ fontSize: 15, color: sel ? '#FFFFFF' : C.text }}>{l}</Txt>
                <Txt style={{ fontSize: 12.5, color: sel ? 'rgba(255,255,255,0.75)' : C.muted, marginTop: 2 }}>{d}</Txt>
              </View>
              {sel ? <Icon name="check" size={18} color="#FFFFFF" stroke={2.6} /> : null}
            </Press>
          );
        })}
      </View>
      <View style={[st.glass, { borderRadius: 22, paddingHorizontal: 16, paddingVertical: 4 }]}>
        {[['hideDone', 'Skjul fullførte', 'Bare det som gjenstår', !!S.hideDone, v => set('hideDone', v)],
          ['tasksOnly', 'Bare oppgaver', 'Skjul lunsj, avtaler og pauser', !!S.tasksOnly, v => set('tasksOnly', v)],
          ['hints', 'Vis gest-hint', 'Liten hjelpetekst nederst i lista', !S.hintsSeen, v => set('hintsSeen', !v)]].map(([k, l, sub, v, fn], i) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <View style={{ flex: 1 }}>
              <Txt w="s" style={{ fontSize: 14.5 }}>{l}</Txt>
              <Txt style={{ fontSize: 12, color: C.muted, marginTop: 1 }}>{sub}</Txt>
            </View>
            <Switch label={l} value={v} onChange={fn} />
          </View>
        ))}
      </View>

      <View style={{ gap: 8 }}>
        <Txt w="b" style={{ fontSize: 11.5, letterSpacing: 1.2, color: C.muted, marginLeft: 4 }}>MALER</Txt>
        <View style={[st.glass, { borderRadius: 22, padding: 6 }]}>
          {(state.templates || []).map(tp => (
            <View key={tp.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 }}>
              <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="list" size={16} color={C.accentText} /></View>
              <View style={{ flex: 1 }}>
                <Txt w="b" numberOfLines={1} style={{ fontSize: 14.5 }}>{tp.name}</Txt>
                <Txt numberOfLines={1} style={{ fontSize: 12, color: C.muted }}>{tp.tasks.length} oppgaver · {fmtDur(tp.tasks.reduce((a, x) => a + (x.min || 0), 0))}</Txt>
              </View>
              <Press onPress={() => { LayoutAnimation.configureNext(EASE); A.applyTemplate(tp.id, nav.date); nav.close(); }} style={[st.ink, { height: 32, paddingHorizontal: 14, borderRadius: 16, justifyContent: 'center' }]}><Txt w="b" style={{ fontSize: 12.5, color: '#FFFFFF' }}>Bruk</Txt></Press>
              <Press onPress={() => A.deleteTemplate(tp.id)} hitSlop={8} accessibilityLabel={'Slett mal ' + tp.name} style={{ padding: 6 }}><Icon name="trash" size={16} color={C.muted} /></Press>
            </View>
          ))}
          {naming ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8 }}>
              <TextInput autoFocus value={tplName} onChangeText={setTplName} placeholder="Navn, f.eks. «Mandag på kontoret»" placeholderTextColor={C.placeholder} onSubmitEditing={saveTpl}
                style={[st.field, { flex: 1, height: 42, paddingHorizontal: 12, fontFamily: F.m, fontSize: 14, color: C.text }]} />
              <Press onPress={saveTpl} style={[st.ink, { height: 42, paddingHorizontal: 16, borderRadius: 14, justifyContent: 'center' }]}><Txt w="b" style={{ color: '#FFFFFF' }}>Lagre</Txt></Press>
            </View>
          ) : (
            <Press onPress={() => setNaming(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
              <Icon name="plus" size={16} color={C.accent} stroke={2.4} />
              <Txt w="b" style={{ fontSize: 14, color: C.accent }}>Lagre denne dagen som mal</Txt>
            </Press>
          )}
        </View>
        <Txt style={{ fontSize: 11.5, color: C.muted, marginLeft: 4 }}>En mal legger inn de samme oppgavene, med varighet, prosjekt og faste tider, på dagen du står på.</Txt>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[['sun', 'Gå gjennom dagen', 'Sveipekort', 'morning'], ['clock', 'Tidslogg', 'Rett tiden', 'timelog'], ['chart', 'Ukesgjennomgang', 'Uka i tall', 'weekReview']].map(([ic, l, sub, kind]) => (
          <Press key={kind} scale={0.98} onPress={() => { haptic('select'); nav.open(kind, kind === 'timelog' ? nav.date : undefined); }} accessibilityLabel={l} style={[st.glass, { flex: 1, padding: 14, borderRadius: 20, gap: 6 }]}>
            <Icon name={ic} size={18} color={C.accent} stroke={2.1} />
            <Txt w="b" style={{ fontSize: 13.5 }}>{l}</Txt>
            <Txt style={{ fontSize: 11.5, color: C.muted }}>{sub}</Txt>
          </Press>
        ))}
      </View>

      <View style={[st.glass, { borderRadius: 22, overflow: 'hidden' }]}>
        <Press onPress={toCal} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
          <Icon name="cal" size={18} color={C.text} />
          <View style={{ flex: 1 }}>
            <Txt w="b" style={{ fontSize: 15 }}>{calBusy ? 'Legger inn …' : 'Legg dagen i telefonkalenderen'}</Txt>
            <Txt style={{ fontSize: 12, color: C.muted, marginTop: 1 }}>I en egen «Dagplan»-kalender – oppdateres hver gang du trykker</Txt>
          </View>
        </Press>
        <View style={{ height: 1, backgroundColor: C.line, marginLeft: 46 }} />
        <Press onPress={share} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
          <Icon name="share" size={18} color={C.text} />
          <Txt w="b" style={{ fontSize: 15 }}>Del dagsplanen</Txt>
        </Press>
      </View>
    </Sheet>
  );
}

function Preview({ kind, light }) {
  const c = light ? 'rgba(255,255,255,0.85)' : C.faint;
  const rows = kind === 'compact' ? [8, 8, 8, 8] : kind === 'comfort' ? [11, 11, 11] : [16, 9];
  return (
    <View style={{ width: 40, gap: 3 }}>
      {rows.map((h, i) => <View key={i} style={{ height: h, borderRadius: 3, backgroundColor: c }} />)}
    </View>
  );
}

/** Vises når en fokusøkt eller pause er ferdig – med valg for hva som skjer videre. */
export function FocusDoneSheet() {
  const { state, A, events } = useStore();
  const nav = useNav();
  const on = nav.sheet && nav.sheet.kind === 'focusDone';
  const d = state.focus.done;
  const t = d && d.taskId ? state.tasks.find(x => x.id === d.taskId) : null;
  const close = () => { A.focusAck(); nav.close(); };
  const act = fn => () => { haptic('light'); fn(); nav.close(); };
  const today = todayKey();
  const next = on && d && !d.wasBreak ? planDay(state, today, { events }).placed.find(x => !x.done && x.id !== (d && d.taskId)) : null;
  const todayMin = (state.focusLog || []).filter(x => x.date === today).reduce((a, x) => a + x.min, 0);
  return (
    <Sheet visible={!!on && !!d} onClose={close}>
      {d ? (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Image source={d.wasBreak ? IMG.ill.focus : d.breakMin ? IMG.ill.break : IMG.ill.allDone} style={{ width: 150, height: 150 }} resizeMode="contain" />
          <Txt w="x" style={{ fontSize: 24, letterSpacing: -0.5, textAlign: 'center' }}>{d.wasBreak ? 'Pausen er over' : 'Økt ferdig'}</Txt>
          <Txt style={{ fontSize: 14, color: C.muted, textAlign: 'center', lineHeight: 20 }}>
            {d.wasBreak ? 'Klar for neste runde?' : d.min + ' min på ' + (t ? t.title : 'oppgaven') + ' · ' + fmtDur(todayMin) + ' fokus i dag'}
          </Txt>
        </View>
      ) : null}
      {d ? (
        <View style={{ gap: 8 }}>
          {d.wasBreak ? (
            <Big icon="play" label="Start neste økt" sub={t ? t.title : ''} color={C.accent} onPress={act(() => A.focusStart())} />
          ) : (
            <>
              {d.breakMin ? <Big icon="coffee" label={'Start pause · ' + d.breakMin + ' min'} sub="Du har jobbet lenge – kroppen takker deg" color={BREAK} onPress={act(() => A.focusStart())} />
                : <Big icon="coffee" label="Ta 5 min pause" sub="Strekk på deg og drikk vann" color={BREAK} onPress={act(() => A.focusBreak(5))} />}
              <Big icon="plus" label="5 min til" sub="Rett på igjen, samme oppgave" color={C.accent} onPress={act(() => A.focusExtend(5))} />
              {t && !t.done ? <Big icon="check" label={next ? 'Ferdig – start neste' : 'Oppgaven er ferdig'} sub={next ? next.title + ' · ' + fmtDur(next.min) : 'Kryss av – det var den siste i dag'} color={C.ink} onPress={act(() => A.focusCompleteTask(next ? next.id : null, !!next))} /> : null}
            </>
          )}
          <Press onPress={close} style={{ alignItems: 'center', padding: 10 }}><Txt w="b" style={{ color: C.muted }}>Lukk</Txt></Press>
        </View>
      ) : null}
    </Sheet>
  );
}

function Big({ icon, label, sub, color, onPress }) {
  return (
    <Press scale={0.98} onPress={onPress} accessibilityLabel={label} style={[st.glass, { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22 }]}>
      <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} color="#FFFFFF" stroke={2.3} fill={icon === 'play'} /></View>
      <View style={{ flex: 1 }}>
        <Txt w="x" style={{ fontSize: 15.5 }}>{label}</Txt>
        {sub ? <Txt numberOfLines={1} style={{ fontSize: 12.5, color: C.muted, marginTop: 2 }}>{sub}</Txt> : null}
      </View>
      <Icon name="chevR" size={16} color={C.muted} />
    </Press>
  );
}

/** Ny versjon tilgjengelig – med endringsliste og nedlasting. */
export function UpdateSheet() {
  const { A, say } = useStore();
  const nav = useNav();
  const [u, setU] = React.useState(getUpdate());
  const [phase, setPhase] = React.useState('idle'); // idle | loading | installing | browser
  const [pct, setPct] = React.useState(0);
  React.useEffect(() => onUpdate(setU), []);
  const on = nav.sheet && nav.sheet.kind === 'update' && u && (u.ok || u.otaReady);
  React.useEffect(() => { if (!on) { setPhase('idle'); setPct(0); } }, [on]);
  const ota = !!(u && u.otaReady);
  const newer = !!(u && (u.newer || ota));
  const install = async () => {
    haptic('medium');
    setPhase('loading'); setPct(0);
    const r = await downloadAndInstall(u.url, u.build, setPct);
    setPhase(r.ok ? 'installing' : 'browser');
    if (!r.ok) say('Åpnet nedlastingen i nettleseren i stedet');
  };
  return (
    <Sheet visible={!!on} onClose={nav.close}>
      {u ? (
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Image source={IMG.ill.planned} style={{ width: 130, height: 130 }} resizeMode="contain" />
          <Txt w="x" style={{ fontSize: 23, letterSpacing: -0.5 }}>{ota ? 'Oppdateringen er klar' : newer ? 'Ny versjon er klar' : 'Du har nyeste versjon'}</Txt>
          <Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>
            {ota ? 'Lastet ned i bakgrunnen – ingenting å installere' : 'Build ' + u.build + (u.date ? ' · ' + u.date : '') + ' · du har build ' + (CURRENT.build || 'dev')}
          </Txt>
        </View>
      ) : null}
      {u && u.notes && u.notes.length && newer ? (
        <View style={[st.glass, { padding: 14, borderRadius: 20, gap: 9 }]}>
          <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Nytt i denne versjonen</Txt>
          {u.notes.map((n, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}><Icon name="check" size={10} color="#FFFFFF" stroke={3} /></View>
              <Txt style={{ flex: 1, fontSize: 13.5, lineHeight: 19 }}>{n}</Txt>
            </View>
          ))}
        </View>
      ) : null}
      {ota ? (
        <View style={{ gap: 8 }}>
          <Big icon="rotate" label="Start på nytt og oppdater" sub="Tar et par sekunder · dataene dine beholdes" color={C.accent} onPress={() => { haptic('medium'); restartApp(); }} />
          <Press onPress={nav.close} style={{ alignItems: 'center', padding: 10 }}><Txt w="b" style={{ color: C.muted }}>Senere – tas i bruk neste gang appen åpnes</Txt></Press>
        </View>
      ) : newer && u.kind === 'ota' ? (
        <View style={{ gap: 8, alignItems: 'center' }}>
          <Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center', lineHeight: 19 }}>Denne kommer av seg selv. Den lastes ned i bakgrunnen og er på plass neste gang du åpner appen.</Txt>
          <Press onPress={nav.close} style={{ padding: 10 }}><Txt w="b" style={{ color: C.muted }}>OK</Txt></Press>
        </View>
      ) : newer ? (
        <View style={{ gap: 8 }}>
          {phase === 'loading' ? (
            <View style={[st.glass, { padding: 16, borderRadius: 22, gap: 10 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt w="x" style={{ fontSize: 15 }}>Laster ned …</Txt>
                <Txt w="x" style={{ fontSize: 15, fontVariant: ['tabular-nums'] }}>{Math.round(pct * 100)} %</Txt>
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: C.faint, overflow: 'hidden' }}><View style={{ width: Math.round(pct * 100) + '%', height: 8, borderRadius: 4, backgroundColor: C.accent }} /></View>
              <Txt style={{ fontSize: 12, color: C.muted }}>Du kan bruke appen imens. Installasjonen åpnes av seg selv.</Txt>
            </View>
          ) : phase === 'installing' ? (
            <View style={[st.glass, { padding: 16, borderRadius: 22, gap: 8 }]}>
              <Txt w="x" style={{ fontSize: 15 }}>Trykk «Oppdater» i dialogen</Txt>
              <Txt style={{ fontSize: 12.5, color: C.muted, lineHeight: 18 }}>Første gang spør Android om Dagplan får installere apper – slå på «Tillat fra denne kilden» og gå tilbake.</Txt>
              <Btn label="Åpne installasjonen igjen" kind="soft" icon="rotate" onPress={install} style={{ alignSelf: 'flex-start', height: 36 }} />
            </View>
          ) : (
            <Big icon="down" label={phase === 'browser' ? 'Prøv igjen i appen' : 'Oppdater nå'} sub={canInstallInApp() ? 'Lastes ned her og installeres med ett trykk · dataene beholdes' : 'Åpnes i nettleseren · dataene dine beholdes'} color={C.accent} onPress={install} />
          )}
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18 }}>
            <Press onPress={nav.close} style={{ padding: 10 }}><Txt w="b" style={{ color: C.muted }}>Senere</Txt></Press>
            <Press onPress={() => { A.setSetting('updateSkip', u.build); nav.close(); }} style={{ padding: 10 }}><Txt w="b" style={{ color: C.muted }}>Hopp over denne</Txt></Press>
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

/** Vises første gang en ny versjon åpnes. */
export function WhatsNewSheet() {
  const nav = useNav();
  const on = nav.sheet && nav.sheet.kind === 'whatsnew';
  const notes = CURRENT.notes || [];
  return (
    <Sheet visible={!!on && notes.length > 0} onClose={nav.close}>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Image source={IMG.sparkle} style={{ width: 110, height: 110 }} resizeMode="contain" />
        <Txt w="x" style={{ fontSize: 23, letterSpacing: -0.5 }}>Oppdatert!</Txt>
        <Txt style={{ fontSize: 13, color: C.muted }}>Dagplan build {CURRENT.build} · dette er nytt</Txt>
      </View>
      <View style={[st.glass, { padding: 14, borderRadius: 20, gap: 9 }]}>
        {notes.map((n, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}><Icon name="spark" size={10} color="#FFFFFF" stroke={2.4} /></View>
            <Txt style={{ flex: 1, fontSize: 13.5, lineHeight: 19 }}>{n}</Txt>
          </View>
        ))}
      </View>
      <Press onPress={nav.close} style={[st.ink, { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' }]}><Txt w="b" style={{ color: '#FFFFFF' }}>Flott</Txt></Press>
    </Sheet>
  );
}

/** Én verdi du drar fingeren over – grovt over hele bredden, finjuster med −/+. */
function Scrub({ value, max, onChange, color }) {
  const [w, setW] = React.useState(0);
  const ref = React.useRef({ w: 0, max, cb: onChange, last: value });
  ref.current.w = w; ref.current.max = max; ref.current.cb = onChange;
  const snapM = m => (m < 20 ? Math.round(m) : Math.round(m / 5) * 5);
  const at = x => snapM(Math.max(0, Math.min(1, x / Math.max(1, ref.current.w))) * ref.current.max);
  const pan = React.useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: e => { const v = at(e.nativeEvent.locationX); ref.current.x0 = e.nativeEvent.pageX - e.nativeEvent.locationX; ref.current.last = v; ref.current.cb(v); haptic('select'); },
    onPanResponderMove: e => { const v = at(e.nativeEvent.pageX - ref.current.x0); if (v !== ref.current.last) { ref.current.last = v; ref.current.cb(v); haptic('select'); } }
  }), []);
  const x = w * Math.min(1, value / Math.max(1, max));
  const ticks = []; for (let m = 0; m <= max; m += max > 240 ? 60 : max > 90 ? 30 : 15) ticks.push(m);
  return (
    <View>
      <View {...pan.panHandlers} onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height: 52, justifyContent: 'center' }} accessibilityRole="adjustable" accessibilityLabel={'Brukt tid ' + fmtDur(value)}>
        <View pointerEvents="none" style={{ height: 12, borderRadius: 6, backgroundColor: C.faint, overflow: 'hidden' }}>
          <View style={{ width: x, height: 12, backgroundColor: color }} />
        </View>
        {w ? <View pointerEvents="none" style={{ position: 'absolute', left: x - 16, width: 32, height: 32, borderRadius: 16, backgroundColor: C.solid, borderWidth: 4, borderColor: color, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4 }} /> : null}
      </View>
      <View style={{ height: 14 }}>
        {w ? ticks.map(m => <Txt key={m} style={{ position: 'absolute', left: (m / max) * w - 15, width: 30, textAlign: 'center', fontSize: 10.5, color: C.muted }}>{m >= 60 ? m / 60 + 't' : m}</Txt>) : null}
      </View>
    </View>
  );
}

/** Brukt tid: dra/juster hvor lenge du faktisk jobbet, og fullfør. Åpnes fra oppgaver, Fokus og hurtigmenyen. */
export function LogTimeSheet() {
  const { state, A, events } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'logTime';
  const t = visible ? state.tasks.find(x => x.id === nav.sheet.id) : null;
  const [val, setVal] = React.useState(0);
  const [startNext, setStartNext] = React.useState(true);
  const keep = React.useRef(null);
  if (t) keep.current = t;
  const tt = keep.current;
  const fromFocus = !!t && state.focus.taskId === t.id;
  const used = t ? A.usedNow(t.id) : 0;
  React.useEffect(() => {
    if (!visible || !t) return;
    setVal(used > 0 ? used : t.min);
    setStartNext(state.settings.focusAutoNext !== false && state.focus.running);
  }, [visible, t && t.id]);
  const next = visible && t && fromFocus ? planDay(state, todayKey(), { events }).placed.find(x => !x.done && x.id !== t.id) : null;
  if (!tt) return null;
  const max = Math.max(60, Math.ceil(Math.max(tt.min * 2, used + 30, val + 15) / 30) * 30);
  const pc = tt.project ? projHue(state, tt.project).c : C.accent;
  const diff = val - tt.min;
  const save = done => {
    A.setUsed(tt.id, val, done);
    if (done && next && startNext) A.focusSelect(next.id, true);
    nav.close();
  };
  const chips = [[used, 'Telt: ' + fmtDur(used)], [tt.min, 'Som planlagt']].filter(([m], i) => i === 1 || m > 0)
    .concat([5, 10, 15, 30, 45, 60, 90].filter(m => m !== tt.min && m !== used).map(m => [m, fmtDur(m)]));
  return (
    <Sheet visible={!!t} onClose={nav.close} header={
      <View style={{ marginBottom: 2 }}>
        <Txt w="b" style={{ fontSize: 12, color: C.muted, letterSpacing: 1 }}>BRUKT TID</Txt>
        <Txt w="x" numberOfLines={2} style={{ fontSize: 20, marginTop: 2 }}>{tt.title}</Txt>
      </View>
    }>
      <View style={{ alignItems: 'center', gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
          <Press onPress={() => { setVal(v => Math.max(0, v - (v <= 20 ? 1 : 5))); haptic('select'); }} accessibilityLabel="Mindre" style={[st.stepBtn, { width: 50, height: 50, borderRadius: 25 }]}><Txt w="x" style={{ fontSize: 24 }}>−</Txt></Press>
          <Txt w="x" style={{ minWidth: 150, textAlign: 'center', fontSize: 44, letterSpacing: -1.5, fontVariant: ['tabular-nums'] }}>{val ? fmtDur(val) : '0 m'}</Txt>
          <Press onPress={() => { setVal(v => v + (v < 20 ? 1 : 5)); haptic('select'); }} accessibilityLabel="Mer" style={[st.stepBtn, { width: 50, height: 50, borderRadius: 25 }]}><Txt w="x" style={{ fontSize: 24 }}>+</Txt></Press>
        </View>
        <Txt w="b" style={{ fontSize: 12.5, color: Math.abs(diff) < 5 ? C.muted : diff > 0 ? C.imp : C.okText }}>
          {Math.abs(diff) < 5 ? 'Omtrent som planlagt (' + fmtDur(tt.min) + ')' : fmtDur(Math.abs(diff)) + (diff > 0 ? ' mer' : ' mindre') + ' enn planlagt (' + fmtDur(tt.min) + ')'}
        </Txt>
      </View>
      <Scrub value={val} max={max} onChange={setVal} color={pc} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {chips.map(([m, l]) => <Chip key={l} small label={l} active={val === m} onPress={() => { setVal(m); haptic('select'); }} />)}
      </ScrollView>
      {fromFocus ? <Txt style={{ fontSize: 12, color: C.muted }}>Fokus på oppgaven stoppes – tiden du velger her er det som lagres.</Txt> : null}
      {next && !tt.done ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Txt w="s" numberOfLines={1} style={{ flex: 1, fontSize: 13.5 }}>Start fokus på neste: {next.title}</Txt>
          <Switch label="Start neste" value={startNext} onChange={setStartNext} />
        </View>
      ) : null}
      {tt.done ? (
        <Btn label="Lagre brukt tid" icon="check" onPress={() => save(false)} />
      ) : (
        <View style={{ gap: 8 }}>
          <Btn label={'Ferdig · ' + fmtDur(val)} icon="check" onPress={() => save(true)} />
          <Btn label="Bare lagre tiden" kind="soft" onPress={() => save(false)} />
        </View>
      )}
    </Sheet>
  );
}
