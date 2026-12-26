import React, { useMemo, useRef, useState } from 'react';
import { Animated, Image, LayoutAnimation, PanResponder, ScrollView, Share, TextInput, View } from 'react-native';
import { ACCENTS, C, F, HUES, hue, PALETTES, habitHue, projHue, solidShadow } from '../theme';
import { exportBackup, pickBackup } from '../native/backup';
import { playSfx } from '../native/sound';
import { WeekBars } from '../components/Charts';
import { projectBias } from '../logic/learn';
import { carryMode } from '../logic/week';
import { CARRY } from './NewDaySheets';
import ProjectRoom from '../components/ProjectRoom';
import { MonthPick } from '../components/DatePick';
import { projectForecast, projectWeeks } from '../logic/week';
import { kr } from './TimeSheets';
import Icon from '../components/Icon';
import { Btn, Chip, Press, RangeSlider, Row, Segmented, Sheet, Stepper, Swatches, Switch, Tile, Txt, st, RowIcon } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import { useCloudStatus } from '../native/useCloud';
import { planDay } from '../logic/plan';
import { addDays, clock, dateLabel, dkey, fmtDur, shortDate, todayKey } from '../logic/dates';
import { testFocusAlarm, testNotification } from '../native/notify';
import { CURRENT, checkUpdate, fetchOta, getUpdate, openDownload, otaEnabled } from '../native/update';
import { pinWidget } from '../widget/update';
import { FOCUS_WIDGET, HABITS_WIDGET, WIDGET_NAME } from '../keys';
import { haptic, setHaptics } from '../native/haptics';
import { IMG, glassBg } from '../assets';

/** Månen går gjennom fasene sine i kveldsritualet. */
function MoonPhase() {
  const [i, setI] = useState(0);
  const a = useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    Animated.loop(Animated.sequence([Animated.timing(a, { toValue: 1, duration: 2400, useNativeDriver: true }), Animated.timing(a, { toValue: 0, duration: 2400, useNativeDriver: true })])).start();
    const id = setInterval(() => setI(x => (x + 1) % IMG.moon.length), 900);
    return () => clearInterval(id);
  }, []);
  return (
    <Animated.Image source={IMG.moon[i]} resizeMode="contain" style={{ width: 96, height: 96, alignSelf: 'center', marginBottom: 2,
      transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [3, -5] }) }] }} />
  );
}

function Toggle({ label, sub, value, onChange, icon, tint }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 6 }}>
      {icon ? <Tile icon={icon} color={tint || C.accent} size={32} /> : null}
      <View style={{ flex: 1 }}>
        <Txt w="s" style={{ fontSize: 14.5 }}>{label}</Txt>
        {sub ? <Txt style={{ fontSize: 12, color: C.muted, marginTop: 2, lineHeight: 16 }}>{sub}</Txt> : null}
      </View>
      <Switch label={label} value={!!value} onChange={onChange} />
    </View>
  );
}
function Group({ title, children, hint }) {
  return (
    <View style={{ gap: 6 }}>
      {title ? <Txt w="b" style={{ fontSize: 11.5, letterSpacing: 1.2, color: C.muted, textTransform: 'uppercase', marginLeft: 4 }}>{title}</Txt> : null}
      <View style={[st.glass, { backgroundColor: C.cardStrong, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 22 }]}>{children}</View>
      {hint ? <Txt style={{ fontSize: 11.5, color: C.muted, marginLeft: 4, lineHeight: 16 }}>{hint}</Txt> : null}
    </View>
  );
}
const Sep = () => <View style={{ height: 1, backgroundColor: C.line, marginLeft: 44 }} />;
/** Levende forhåndsvisning av utseendet – endrer seg med en gang du trykker på et tema eller en farge. */
function ThemePreview() {
  const row = (title, meta, done, c) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder }}>
      <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: done ? C.accent : C.checkOff, backgroundColor: done ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {done ? <Icon name="check" size={11} color="#FFFFFF" stroke={3} /> : null}
      </View>
      <Txt w="s" style={{ flex: 1, fontSize: 13, color: done ? C.muted : C.text, textDecorationLine: done ? 'line-through' : 'none' }}>{title}</Txt>
      {c ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c }} /> : null}
      <Txt style={{ fontSize: 11.5, color: C.muted }}>{meta}</Txt>
    </View>
  );
  return (
    <View style={{ marginTop: 10, marginBottom: 4, borderRadius: 22, overflow: 'hidden', backgroundColor: C.bg, padding: 14, gap: 8, borderWidth: 1, borderColor: C.line }}>
      {C.glass ? <Image source={glassBg('default', C.dark)[0]} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, width: '100%', height: '120%' }} /> : null}
      <View style={{ position: 'absolute', width: 180, height: 180, borderRadius: 90, right: -50, top: -70, backgroundColor: C.accent, opacity: 0.16 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <Txt w="b" style={{ fontSize: 9.5, letterSpacing: 1.2, color: C.muted }}>FORHÅNDSVISNING</Txt>
          <Txt w="x" style={{ fontSize: 22, letterSpacing: -0.8 }}>I dag</Txt>
        </View>
        <View style={{ paddingHorizontal: 10, height: 26, borderRadius: 13, backgroundColor: C.accent, justifyContent: 'center' }}><Txt w="b" style={{ fontSize: 11.5, color: '#FFFFFF' }}>▶ 24:10</Txt></View>
      </View>
      {row('Svare på e-poster', '09:00 · 30 m', true, null)}
      {row('Skrive tilbud', '09:30 · 1 t', false, hue('korall').c)}
      {row('Gå tur', '12:00 · 45 m', false, hue('hav').c)}
    </View>
  );
}

const T = { hav: '#1D88BF', indigo: '#4F5BEA', rav: '#CF8217', salvie: '#2E9670', plomme: '#8A50D6', korall: '#E0604B', rose: '#D4457A', skifer: '#66708A' };

export function SettingsSheet() {
  const { state, A, say } = useStore();
  const [upd, setUpd] = useState(getUpdate());
  const [checking, setChecking] = useState(false);
  const [restore, setRestore] = useState(null);
  // Det som sletter mye krever to trykk
  const [ask, setAsk] = useState(null);
  const sure = (k, fn) => { if (ask === k) { setAsk(null); fn(); } else { setAsk(k); haptic('medium'); } };
  const nav = useNav();
  const S = state.settings;
  const cs = useCloudStatus();
  const set = (k, v) => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); A.setSetting(k, v); if (k === 'haptics') setHaptics(v); haptic('select'); };
  const work = S.end - S.start, taskTime = work - (S.lunch && S.lunchAt >= S.start && S.lunchAt < S.end ? 30 : 0);
  const acc = ACCENTS.find(x => x.key === (S.accent || 'indigo')) || ACCENTS[0];
  const open = !!nav.sheet && nav.sheet.kind === 'settings';
  const [page, setPage] = useState(null);
  React.useEffect(() => { if (open) setPage(nav.sheet.id || null); }, [open]);
  const go = k => { haptic('select'); LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setPage(k); };
  const back = () => go(null);
  const pal = PALETTES.find(p => p.key === (S.palette || 'frost')) || PALETTES[0];
  const MENU = [
    { key: 'account', title: 'Konto og synk', icon: 'users', tint: T.indigo, sub: cs.user ? 'Synk, delte lister, booking, e-post' : 'Ikke logget inn' },
    { key: 'work', title: 'Arbeidsdag', icon: 'clock', tint: T.rav, sub: clock(S.start) + '–' + clock(S.end) + (S.lunch ? ' · lunsj ' + clock(S.lunchAt) : ' · uten lunsj') },
    { key: 'look', title: 'Utseende', icon: 'sun', tint: T.rose, sub: pal.name + ' · ' + acc.name + ' · ' + ({ light: 'lys', dark: 'mørk', auto: 'auto' }[S.theme || 'light']) },
    { key: 'plan', title: 'Planlegging', icon: 'wand', tint: T.plomme, sub: [S.cal ? 'kalender' : null, S.learn !== false ? 'lærer tid' : null, (S.blocks || []).length ? (S.blocks || []).length + ' tidsblokker' : null, S.autoCarry !== false ? 'flytter ugjort' : null].filter(Boolean).join(' · ') || 'Smart-plan og regler' },
    { key: 'focus', title: 'Fokus og alarm', icon: 'focus', tint: T.korall, sub: 'Mål ' + fmtDur(S.focusGoal || 240) + ' · ' + ({ alarm: 'alarm', sound: 'lyd', vibrate: 'vibrasjon', silent: 'stille' }[S.focusAlarm || 'alarm']) + (S.lockNotice !== false ? ' · låseskjerm' : '') },
    { key: 'notif', title: 'Varsler', icon: 'bell', tint: T.hav, sub: [S.morning !== false ? 'morgen' : null, S.weekReview !== false ? 'uke' : null, S.evening ? 'kveld' : null, S.review ? 'avslutning' : null].filter(Boolean).join(' · ') || 'Av' },
    { key: 'widgets', title: 'Widgeter og snarveier', icon: 'spark', tint: T.salvie, sub: 'Dag, fokus og vaner på startskjermen' },
    { key: 'backup', title: 'Sikkerhetskopi', icon: 'inbox', tint: T.skifer, sub: 'Eksporter eller gjenopprett' },
    { key: 'other', title: 'Lyd, vibrasjon og mer', icon: 'drop', tint: T.hav, sub: (S.sfx !== false ? 'lyder' : 'stille') + ' · ' + (S.haptics ? 'vibrasjon' : 'uten vibrasjon') },
    { key: 'about', title: 'Om Dagplan', icon: 'note', tint: T.indigo, sub: 'Versjon og oppdateringer' }
  ];
  return (
    <Sheet visible={open} onClose={() => { setPage(null); nav.close(); }} title={page ? null : 'Innstillinger'} onSwipeH={page ? dx => { if (dx > 0) back(); } : undefined}
      header={page ? (
        <Press onPress={back} accessibilityLabel="Tilbake til innstillinger" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
          <Icon name="chevL" size={20} color={C.accent} />
          <Txt w="b" style={{ fontSize: 14, color: C.accent }}>Innstillinger</Txt>
        </Press>
      ) : null}>
      {page ? <Txt w="x" style={{ fontSize: 26, letterSpacing: -0.8, marginTop: -4 }}>{(MENU.find(m => m.key === page) || {}).title}</Txt> : (
        <>
          <Press scale={0.98} onPress={() => nav.open('account')} style={[st.glass, { backgroundColor: C.cardStrong, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 22 }]}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.glass && !cs.user ? 'transparent' : C.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              {cs.user ? <Txt w="x" style={{ fontSize: 18, color: C.accent }}>{(cs.user.email || '?')[0].toUpperCase()}</Txt> : C.glass ? <Tile icon="sync" src={IMG.ill.sync} color={C.accent} size={46} /> : <Icon name="users" size={20} color={C.accent} />}
            </View>
            <View style={{ flex: 1 }}>
              <Txt w="b" numberOfLines={1} style={{ fontSize: 15 }}>{cs.user ? cs.user.email : 'Logg inn for synk'}</Txt>
              <Txt style={{ fontSize: 12, color: cs.error ? C.imp : C.muted }}>{cs.user ? (cs.error ? 'Synk-feil – trykk for detaljer' : 'Synket mellom telefon og PC') : 'Samme plan på telefon og PC, delte lister og booking'}</Txt>
            </View>
            <Icon name="chevR" size={18} color={C.muted} />
          </Press>
          <View style={[st.glass, { backgroundColor: C.cardStrong, borderRadius: 22, overflow: 'hidden' }]}>
            {MENU.map((m, i) => (
              <Press key={m.key} scale={0.99} onPress={() => go(m.key)} accessibilityLabel={m.title}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <Tile icon={m.icon} color={m.tint} size={34} />
                <View style={{ flex: 1 }}>
                  <Txt w="s" style={{ fontSize: 15 }}>{m.title}</Txt>
                  <Txt numberOfLines={1} style={{ fontSize: 12, color: C.muted, marginTop: 1 }}>{m.sub}</Txt>
                </View>
                <Icon name="chevR" size={17} color={C.muted} />
              </Press>
            ))}
          </View>
          <Txt style={{ fontSize: 11.5, color: C.muted, textAlign: 'center' }}>Dagplan build {CURRENT.build || 'dev'}</Txt>
        </>
      )}
      {page === 'account' ? (
      <Group>
        <Row icon="users" label={cs.user ? cs.user.email : 'Logg inn'} hint={cs.user ? (cs.error ? 'Synk-feil – trykk for detaljer' : 'Synket mellom telefon og PC') : 'Samme plan på telefon og PC, delte lister og booking-side'} onPress={() => nav.open('account')} />
        <Sep />
        <Row icon="list" label="Delte lister" hint="Handleliste, husarbeid – sammen med partneren din" onPress={() => nav.open('lists')} />
        <Sep />
        <Row icon="cal" label="Booking-side" hint="La andre booke en ledig tid hos deg" onPress={() => nav.open('booking')} />
        <Sep />
        <Row icon="inbox" label="E-post til Dagplan" hint="Videresend e-post → oppgave · ukesoppsummering søndag" onPress={() => nav.open('mail')} />
      </Group>
      ) : null}

      {page === 'work' ? (
      <Group hint="Dra i håndtakene. Alt planlegges på nytt med en gang.">
        <View style={{ paddingTop: 10, paddingBottom: 6, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <Txt w="x" style={{ fontSize: 26, letterSpacing: -0.8, fontVariant: ['tabular-nums'] }}>{clock(S.start)} – {clock(S.end)}</Txt>
            <Txt w="b" style={{ fontSize: 12.5, color: C.muted }}>{fmtDur(taskTime)} til oppgaver</Txt>
          </View>
          <RangeSlider min={300} max={1380} step={15} low={S.start} high={S.end} minGap={120} fmt={clock}
            marks={S.lunch ? [[S.lunchAt, S.lunchAt + 30]] : []}
            onChange={(lo, hi) => { if (lo !== S.start) A.setSetting('start', lo); if (hi !== S.end) A.setSetting('end', hi); }} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
            <View style={{ flex: 1 }}><Stepper compact value={clock(S.start)} sub="start" labels={['Start tidligere', 'Start senere']} onMinus={() => set('start', Math.max(300, S.start - 15))} onPlus={() => set('start', Math.min(S.end - 120, S.start + 15))} /></View>
            <View style={{ flex: 1 }}><Stepper compact value={clock(S.end)} sub="slutt" labels={['Slutt tidligere', 'Slutt senere']} onMinus={() => set('end', Math.max(S.start + 120, S.end - 15))} onPlus={() => set('end', Math.min(1380, S.end + 15))} /></View>
          </View>
        </View>
        <Sep />
        <Toggle icon="lunch" tint={T.rav} label="Lunsj" sub={clock(S.lunchAt) + '–' + clock(S.lunchAt + 30) + ' holdes fri'} value={S.lunch} onChange={v => set('lunch', v)} />
        {S.lunch ? <View style={{ flexDirection: 'row', gap: 6, paddingBottom: 10, paddingLeft: 44 }}>{[660, 690, 720, 750].map(m => <Chip key={m} small label={clock(m)} active={S.lunchAt === m} onPress={() => set('lunchAt', m)} />)}</View> : null}
        <Sep />
        <View style={{ paddingVertical: 12, gap: 10 }}>
          <View><Txt w="s">Arbeidsdager</Txt><Txt style={{ fontSize: 12, color: C.muted }}>På andre dager finnes ingen lunsj, slutt-tid eller «for mye»</Txt></View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[1, 2, 3, 4, 5, 6, 0].map((w, i) => {
              const wd = S.workDays || [1, 2, 3, 4, 5], on = wd.indexOf(w) >= 0;
              return <Press key={w} onPress={() => set('workDays', on ? wd.filter(x => x !== w) : wd.concat([w]))} accessibilityLabel={['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'][i]} accessibilityState={{ selected: on }} style={[{ flex: 1, maxWidth: 48, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }, on ? st.ink : st.field]}><Txt w="b" style={{ color: on ? '#FFFFFF' : C.text }}>{'MTOTFLS'[i]}</Txt></Press>;
            })}
          </View>
        </View>
        <Sep />
        <Toggle icon="heart" tint={T.rose} label="Skill jobb og privat" sub="Middag, trening og familie legges etter jobb, og gjør aldri arbeidsdagen full" value={!!S.zones} onChange={v => set('zones', v)} />
        {S.zones ? <View style={{ paddingBottom: 12, paddingLeft: 44, gap: 8 }}><Txt style={{ fontSize: 12.5, color: C.muted }}>Privat tid starter</Txt><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{[930, 960, 990, 1020, 1050, 1080].map(m => <Chip key={m} small label={clock(m)} active={(S.privFrom || 1020) === m} onPress={() => set('privFrom', m)} />)}</View></View> : null}
        <Sep />
        <Toggle icon="sun" tint={T.rav} label="Røde dager er fri" sub="Norske helligdager" value={S.holidays !== false} onChange={v => set('holidays', v)} />
      </Group>
      ) : null}

      {page === 'look' ? (
      <Group>
        <ThemePreview S={S} />
        <View style={{ paddingTop: 12, gap: 8 }}>
          <Txt w="s" style={{ fontSize: 14.5 }}>Design</Txt>
          <Segmented small value={S.design || 'glass'} onChange={v => set('design', v)} options={[['glass', 'Glass (3D)'], ['classic', 'Klassisk']]} />
          <Txt style={{ fontSize: 12, color: C.muted }}>{(S.design || 'glass') === 'glass' ? 'Frostet glass, 3D-ikoner og gradienter i hele appen.' : 'Det enkle, flate designet fra før.'}</Txt>
        </View>
        <View style={{ paddingVertical: 12, gap: 10 }}>
          <Txt w="s" style={{ fontSize: 14.5 }}>Fargetema</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {PALETTES.map(p => {
              const on = (S.palette || 'frost') === p.key;
              return (
                <Press key={p.key} onPress={() => { set('palette', p.key); if (p.accent && S.accent === 'indigo') A.setSetting('accent', p.accent); }} accessibilityLabel={'Tema ' + p.name} accessibilityState={{ selected: on }}
                  style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <View style={{ width: '100%', aspectRatio: 0.8, borderRadius: 14, overflow: 'hidden', backgroundColor: C.glass && p.key === 'frost' ? '#EFEAFB' : p.sw[0], borderWidth: on ? 2.5 : 1, borderColor: on ? C.accent : C.cardBorder, padding: 6, gap: 4, justifyContent: 'flex-end' }}>
                    <View style={{ height: 6, width: '70%', borderRadius: 3, backgroundColor: p.sw[1] }} />
                    <View style={{ height: 6, width: '45%', borderRadius: 3, backgroundColor: p.sw[2] }} />
                    <View style={{ height: 10, borderRadius: 4, backgroundColor: p.dark ? '#22263A' : 'rgba(255,255,255,0.85)' }} />
                  </View>
                  <Txt w={on ? 'x' : 's'} style={{ fontSize: 11.5 }}>{p.name}</Txt>
                </Press>
              );
            })}
          </View>
        </View>
        <Sep />
        <View style={{ paddingVertical: 12, gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt w="s" style={{ fontSize: 14.5 }}>Aksentfarge</Txt>
            <Txt w="b" style={{ fontSize: 13, color: acc.c }}>{acc.name}</Txt>
          </View>
          <Swatches size={30} colors={ACCENTS.map(a => [a.key, a.c, a.name])} value={acc.key} onChange={k => set('accent', k)} />
        </View>
        <Sep />
        <View style={{ paddingVertical: 12, gap: 8 }}>
          <Txt w="s" style={{ fontSize: 14.5 }}>Tema</Txt>
          <Segmented small value={S.theme || 'light'} onChange={v => set('theme', v)} options={[['light', 'Lys', 'sun'], ['dark', 'Mørk', 'moon'], ['auto', 'Auto']]} />
          <Txt style={{ fontSize: 11.5, color: C.muted }}>Auto følger telefonens innstilling for mørk modus.</Txt>
        </View>
        <Sep />
        <View style={{ paddingVertical: 12, gap: 8 }}>
          <Txt w="s" style={{ fontSize: 14.5 }}>Bakgrunn</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {[['auto', 'Auto'], ['default', 'Dag'], ['morning', 'Morgen'], ['evening', 'Kveld'], ['light', 'Lys'], ['warm', 'Varm'], ['lavender', 'Lavendel'], ['dusk', 'Skumring'], ['night', 'Natt']].map(([k, l]) => (
              <Chip key={k} small label={l} active={(S.bgMode || 'auto') === k} onPress={() => set('bgMode', k)} />
            ))}
          </View>
          <Txt style={{ fontSize: 11.5, color: C.muted }}>Auto følger tiden på døgnet, og fokus får sin egen.</Txt>
        </View>
        <Sep />
        <View style={{ paddingVertical: 12, gap: 8 }}>
          <Txt w="s" style={{ fontSize: 14.5 }}>Dagvisning</Txt>
          <Segmented small value={S.density || 'compact'} onChange={v => set('density', v)} options={[['compact', 'Minimal'], ['comfort', 'Komfort'], ['detail', 'Detaljert']]} />
        </View>
      </Group>
      ) : null}

      {page === 'plan' ? (
      <Group>
        <View style={{ paddingVertical: 12, gap: 10 }}>
          <View><Txt w="s">Når en ny dag starter</Txt><Txt style={{ fontSize: 12, color: C.muted }}>Hva skjer med det du ikke rakk?</Txt></View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{CARRY.map(([k, l]) => <Chip key={k} small label={l} active={carryMode(S) === k} onPress={() => set('carryMode', k)} />)}</View>
        </View>
        <Sep />
        <Toggle icon="cal" tint={T.hav} label="Hent fra kalender" sub="Avtaler blir faste blokker i dagen" value={S.cal} onChange={v => set('cal', v)} />
        <Sep />
        <Sep />
        <Toggle icon="clock" tint={T.rav} label="Luft etter store oppgaver" sub="10 min etter alt over 1 time" value={S.buffer} onChange={v => set('buffer', v)} />
        <Sep />
        <Toggle icon="timer" tint={T.korall} label="Spør om brukt tid når jeg krysser av" sub="Juster tiden (f.eks. 10 i stedet for 15 min) før oppgaven merkes ferdig" value={!!S.askTime} onChange={v => set('askTime', v)} />
        <Sep />
        <Toggle icon="spark" tint={T.plomme} label="Lær av tidsbruken min" sub="Nye oppgaver uten varighet får tiden du faktisk pleier å bruke" value={S.learn !== false} onChange={v => set('learn', v)} />
        <Sep />
        <Toggle icon="inbox" tint={T.hav} label="Forslag fra innboksen" sub="Vis oppgaver som får plass når dagen har ledig tid" value={!S.noSuggest} onChange={v => set('noSuggest', !v)} />
        <Sep />
        <Toggle icon="flag" tint={T.rose} label="Si fra når planen er for optimistisk" sub="Si fra når planen er for optimistisk ut fra hvor lang tid ting faktisk tar" value={S.realityCheck !== false} onChange={v => set('realityCheck', v)} />
        <Sep />
        <Toggle icon="cal" tint={T.rav} label="Ledig fredag ettermiddag" sub={S.fridayBuffer ? 'Fredag slutter ' + clock(Math.max(S.start + 120, S.end - (S.fridayBufferMin || 120))) + ' – resten holdes til det som sklir' : 'Hold fredag ettermiddag ledig til det som sklir'} value={!!S.fridayBuffer} onChange={v => set('fridayBuffer', v)} />
        {S.fridayBuffer ? <View style={{ flexDirection: 'row', gap: 6, paddingBottom: 10, paddingLeft: 44 }}>{[60, 120, 180].map(m => <Chip key={m} small label={fmtDur(m)} active={(S.fridayBufferMin || 120) === m} onPress={() => set('fridayBufferMin', m)} />)}</View> : null}
        <Sep />
        <Row icon="list" label={'Tidsblokker' + ((S.blocks || []).length ? ' · ' + S.blocks.length : '')} hint="F.eks. «Dyp jobb 09–11» for ett prosjekt" onPress={() => nav.open('blocks')} />
        <Sep />
        <Toggle icon="coffee" tint={T.salvie} label="Pauser" sub="10 min etter 90 min sammenhengende arbeid" value={S.breaks} onChange={v => set('breaks', v)} />
        <Sep />
        <View style={{ paddingVertical: 12, gap: 8 }}>
          <Txt w="s" style={{ fontSize: 14.5 }}>Energiprofil</Txt>
          <Segmented small value={S.energy} onChange={v => set('energy', v)} options={[['morning', 'Morgen', 'sun'], ['evening', 'Kveld', 'moon'], ['auto', 'Lær av meg', 'spark']]} />
          <Txt style={{ fontSize: 11.5, color: C.muted }}>Smart-plan legger tunge oppgaver når du er skarpest.</Txt>
        </View>
      </Group>
      ) : null}

      {page === 'focus' ? (
      <Group>
        <View style={{ paddingVertical: 12, gap: 8 }}>
          <Txt w="s" style={{ fontSize: 14.5 }}>Standard øktlengde</Txt>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>{[['task', 'Hele oppgaven'], [25, '25 min'], [45, '45 min'], [50, '50 min'], [60, '60 min'], [90, '90 min']].map(([m, l]) => <Chip key={l} small label={l} active={(S.focusLen || 'task') === m} onPress={() => set('focusLen', m)} />)}</View>
          <Txt style={{ fontSize: 11.5, color: C.muted }}>«Hele oppgaven»: en oppgave på 4 t gir en økt på 4 t (minus tid du allerede har logget).</Txt>
        </View>
        <Sep />
        <View style={{ paddingVertical: 12, gap: 8 }}>
          <Txt w="s" style={{ fontSize: 14.5 }}>Når økten er ferdig</Txt>
          <Segmented small value={S.focusAlarm || 'alarm'} onChange={v => set('focusAlarm', v)} options={[['alarm', 'Alarm'], ['sound', 'Lyd'], ['vibrate', 'Vibrer'], ['silent', 'Stille']]} />
          <Btn label="Test (3 sek)" kind="soft" icon="bell" onPress={() => testFocusAlarm(S.focusAlarm || 'alarm')} style={{ alignSelf: 'flex-start', height: 34 }} />
        </View>
        <Sep />
        <Toggle icon="bell" tint={T.korall} label="5 minutter igjen" sub="Et lite varsel før slutt" value={S.focusFive} onChange={v => set('focusFive', v)} />
        <Sep />
        <Toggle icon="timer" tint={T.plomme} label="Signal halvveis" value={S.focusHalf} onChange={v => set('focusHalf', v)} />
        <Sep />
        <View style={{ paddingVertical: 12, gap: 8 }}>
          <Txt w="s" style={{ fontSize: 14.5 }}>Dagsmål for fokus</Txt>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>{[60, 120, 180, 240, 300, 360].map(m => <Chip key={m} small label={fmtDur(m)} active={(S.focusGoal || 240) === m} onPress={() => set('focusGoal', m)} />)}</View>
        </View>
        <Sep />
        <Toggle icon="bell" tint={T.hav} label="Påminnelse ved pause" sub="«Fortsette?» hvis fokus står på pause i 15 min" value={S.pauseNudge !== false} onChange={v => set('pauseNudge', v)} />
        <Sep />
        <Toggle icon="timer" tint={T.indigo} label="Vis fokus på låseskjermen" sub="Nedtelling på låseskjermen og i varsellinja, med Pause og Ferdig" value={S.lockNotice !== false} onChange={v => set('lockNotice', v)} />
        <Sep />
        <Toggle icon="focus" tint={T.indigo} label="Hopp til Fokus ved start" sub="Av: fokus starter der du er og teller ned i raden" value={S.focusOpen} onChange={v => set('focusOpen', v)} />
      </Group>
      ) : null}

      {page === 'notif' ? (
      <Group>
        <Toggle icon="sun" tint={T.rav} label="Morgengjennomgang" sub={'Kl. ' + clock(Math.max(300, S.start - 15)) + ': sveip gjennom dagen og det som henger igjen'} value={S.morning !== false} onChange={v => set('morning', v)} />
        <Sep />
        <Toggle icon="chart" tint={T.salvie} label="Ukesgjennomgang" sub={'Søndag kl. ' + clock(S.weekReviewAt || 1080) + ': uka som gikk og veien videre'} value={S.weekReview !== false} onChange={v => set('weekReview', v)} />
        {S.weekReview !== false ? <View style={{ flexDirection: 'row', gap: 6, paddingBottom: 10, paddingLeft: 44 }}>{[1020, 1080, 1140, 1200].map(m => <Chip key={m} small label={clock(m)} active={(S.weekReviewAt || 1080) === m} onPress={() => set('weekReviewAt', m)} />)}</View> : null}
        <Sep />
        <Toggle icon="moonStar" tint={T.plomme} label="Kveldsritual" sub={'Kl. ' + clock(S.eveningAt) + ': gå gjennom morgendagen'} value={S.evening} onChange={v => set('evening', v)} />
        {S.evening ? <View style={{ flexDirection: 'row', gap: 6, paddingBottom: 10, paddingLeft: 44 }}>{[1200, 1230, 1260, 1290].map(m => <Chip key={m} small label={clock(m)} active={S.eveningAt === m} onPress={() => set('eveningAt', m)} />)}</View> : null}
        <Sep />
        <Toggle icon="flag" tint={T.korall} label="Dagsavslutning" sub={'Kl. ' + clock(S.reviewAt) + ': hva rakk du?'} value={S.review} onChange={v => set('review', v)} />
        {S.review ? <View style={{ flexDirection: 'row', gap: 6, paddingBottom: 10, paddingLeft: 44 }}>{[900, 960, 1020, 1080].map(m => <Chip key={m} small label={clock(m)} active={S.reviewAt === m} onPress={() => set('reviewAt', m)} />)}</View> : null}
        <Sep />
        <Toggle icon="clock" tint={T.rav} label="Om 5 minutter" sub="Varsel før hver oppgave starter" value={S.soon} onChange={v => set('soon', v)} />
        <Sep />
        <Toggle icon="alert" tint={T.rose} label="Glemt noe?" sub="5 min etter planlagt slutt" value={S.forgot} onChange={v => set('forgot', v)} />
        <View style={{ paddingVertical: 10 }}><Btn label="Send testvarsel" kind="soft" icon="bell" onPress={testNotification} style={{ alignSelf: 'flex-start', height: 34 }} /></View>
      </Group>
      ) : null}

      {page === 'about' ? (
      <Group>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
          <Image source={IMG.appIcon} style={{ width: 44, height: 44, borderRadius: 12 }} />
          <View style={{ flex: 1 }}>
            <Txt w="x" style={{ fontSize: 15 }}>Dagplan {CURRENT.build ? '1.' + CURRENT.build : 'dev'}</Txt>
            <Txt style={{ fontSize: 12, color: C.muted }}>Build {CURRENT.build || 'dev'}{CURRENT.date ? ' · ' + CURRENT.date : ''}{upd ? (upd.ok ? (upd.newer ? ' · build ' + upd.build + ' er klar' : ' · nyeste') : upd.reason === 'private' ? ' · kan ikke sjekke automatisk' : ' · ingen nett') : ''}</Txt>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 10 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: otaEnabled() ? C.good : C.amber }} />
          <Txt style={{ flex: 1, fontSize: 12.5, color: C.muted, lineHeight: 17 }}>{otaEnabled() ? 'Oppdateres automatisk i bakgrunnen. Ny APK trengs bare en sjelden gang.' : 'Oppdateres med ett trykk: appen laster ned og åpner installasjonen selv.'}</Txt>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, paddingBottom: 12, flexWrap: 'wrap' }}>
          <Btn label={checking ? 'Sjekker …' : 'Se etter oppdatering'} kind="ink" icon="rotate" style={{ height: 36 }} onPress={async () => {
            setChecking(true);
            const u = await checkUpdate(true);
            const o = await fetchOta(true);
            setChecking(false); setUpd(getUpdate() || u);
            if (o.ready || (u.ok && u.newer)) nav.open('update'); else if (u.ok) say('Du har nyeste versjon'); else if (u.reason === 'private') say('Fant ikke versjonslista – prøv «Last ned nyeste»'); else say('Fikk ikke kontakt – prøv igjen');
          }} />
          <Btn label="Last ned nyeste" kind="soft" icon="down" style={{ height: 36 }} onPress={() => openDownload()} />
        </View>
        <Sep />
        <Toggle icon="bell" tint={T.salvie} label="Sjekk automatisk" sub="Si fra når en ny versjon er klar" value={S.autoUpdate !== false} onChange={v => set('autoUpdate', v)} />
        {(CURRENT.notes || []).length ? <><Sep /><Row icon="spark" label="Hva er nytt i denne versjonen" last onPress={() => nav.open('whatsnew')} /></> : null}
      </Group>
      ) : null}

      {page === 'widgets' ? (
      <Group hint="Hold på Dagplan-ikonet for snarveiene Ny oppgave, Start fokus og I morgen.">
        <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 12, flexWrap: 'wrap' }}>
          {[[WIDGET_NAME, 'Dagens plan'], [FOCUS_WIDGET, 'Liten fokus'], [HABITS_WIDGET, 'Vaner']].map(([w, l]) => (
            <Btn key={w} label={'Legg til «' + l + '»'} kind="soft" icon="plus" style={{ height: 36 }} onPress={async () => {
              const ok = await pinWidget(w);
              if (!ok) say('Hold på en tom plass på hjemskjermen → Widgeter → Dagplan');
            }} />
          ))}
        </View>
      </Group>
      ) : null}

      {page === 'backup' ? (
      <Group hint="Alt lagres bare på telefonen. Ta en kopi av og til – f.eks. til Google Disk – så mister du ingenting om du bytter telefon.">
        <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 12, flexWrap: 'wrap' }}>
          <Btn label="Lag sikkerhetskopi" kind="ink" icon="share" style={{ height: 36 }} onPress={async () => { const r = await exportBackup(state); if (r.ok) A.setSetting('lastBackup', todayKey()); else say('Fikk ikke laget kopien'); }} />
          <Btn label="Gjenopprett" kind="soft" icon="down" style={{ height: 36 }} onPress={async () => {
            const r = await pickBackup();
            if (!r.ok) { if (r.reason !== 'avbrutt') say(r.reason === 'ugyldig' ? 'Det er ikke en Dagplan-sikkerhetskopi' : 'Gjenoppretting er ikke tilgjengelig her'); return; }
            setRestore(r);
          }} />
        </View>
        {restore ? (
          <View style={{ paddingBottom: 12, gap: 8 }}>
            <Txt style={{ fontSize: 13, lineHeight: 19 }}>Erstatte alt i appen med kopien{restore.exported ? ' fra ' + restore.exported.slice(0, 10) : ''}? ({restore.tasks} oppgaver, {restore.habits} vaner)</Txt>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label="Ja, gjenopprett" icon="check" style={{ height: 36 }} onPress={() => { A.restore(restore.data); setRestore(null); nav.close(); }} />
              <Btn label="Avbryt" kind="soft" style={{ height: 36 }} onPress={() => setRestore(null)} />
            </View>
          </View>
        ) : null}
        <Txt style={{ fontSize: 12, color: C.muted, paddingBottom: 12 }}>{S.lastBackup ? 'Siste kopi: ' + dateLabel(S.lastBackup).toLowerCase() : 'Ingen kopi tatt ennå'}</Txt>
        <Sep />
        <Row icon="trash" label="Rydd" hint="Slett eller flytt alt i et område" onPress={() => nav.open('clean')} />
        <Row icon="rotate" label="Last inn demodata" onPress={() => sure('demo', () => { A.resetDemo(); nav.close(); })} hint={ask === 'demo' ? 'Trykk en gang til. Alt du har lagt inn byttes ut.' : undefined} />
        <Row icon="trash" label="Tøm hele appen" color={C.imp} last onPress={() => sure('all', () => { A.clearAll(); nav.close(); })} hint={ask === 'all' ? 'Trykk en gang til. ' + (cs.user ? 'Slettes også i skyen og på PC.' : 'Alt slettes.') : undefined} />
      </Group>
      ) : null}

      {page === 'other' ? (
      <Group>
        <Toggle icon="bell" tint={T.korall} label="Lyder" sub="Lite «tikk» når du krysser av, og en gong når fokus er ferdig" value={S.sfx !== false} onChange={v => { set('sfx', v); if (v) playSfx('tick'); }} />
        <Sep />
        <Row icon="clock" label="Tidslogg" hint="Se og rett tiden for hver dag" onPress={() => nav.open('timelog', todayKey())} />
        <Sep />
        <Toggle icon="spark" tint={T.skifer} label="Vibrasjon" sub="Lett vibrasjon på trykk og bevegelser" value={S.haptics} onChange={v => set('haptics', v)} />
        <Sep />
        <Row icon="star" label="Vis introduksjon igjen" last onPress={() => { nav.close(); A.showOnboarding(); }} />
      </Group>
      ) : null}
      <Txt style={{ fontSize: 12, color: C.muted, textAlign: 'center' }}>{cs.user ? 'Dagplan · synket med ' + cs.user.email : 'Dagplan · lagres bare på telefonen din'}</Txt>
    </Sheet>
  );
}

const ICONS = ['leaf', 'drop', 'run', 'book', 'moon', 'heart', 'sun', 'flame', 'coffee', 'users'];

export function HabitSheet() {
  const { state, A } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'habit';
  const h = visible ? state.habits.find(x => x.id === nav.sheet.id) : null;
  return (
    <Sheet visible={visible && !!h} onClose={nav.close}>
      {h ? (
        <>
          <TextInput value={h.name} onChangeText={v => A.updateHabit(h.id, { name: v })} style={{ fontFamily: F.x, fontSize: 21, color: C.text, padding: 0 }} accessibilityLabel="Navn på vanen" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {ICONS.map(ic => (
              <Press key={ic} onPress={() => A.updateHabit(h.id, { icon: ic })} style={[{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, h.icon === ic ? (C.glass ? [st.field, { borderWidth: 2, borderColor: C.accent }] : { backgroundColor: habitHue(h).c }) : st.field]}>
                {C.glass ? <RowIcon name={ic} size={30} /> : <Icon name={ic} size={19} color={h.icon === ic ? '#FFFFFF' : C.text} />}
              </Press>
            ))}
          </View>
          <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Farge</Txt>
          <Swatches size={30} colors={HUES.map(x => [x.key, hue(x.key).c])} value={habitHue(h).key} onChange={k => { A.updateHabit(h.id, { color: k }); haptic('select'); }} />
          <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Mål per dag</Txt>
          <Stepper value={String(h.target).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (h.unit ? ' ' + h.unit : h.target > 1 ? ' ganger' : ' gang')}
            onMinus={() => A.updateHabit(h.id, { target: Math.max(1, h.target - (h.target > 1000 ? 500 : h.target > 100 ? 50 : h.target > 20 ? 5 : 1)) })}
            onPlus={() => A.updateHabit(h.id, { target: Math.min(100000, h.target + (h.target >= 1000 ? 500 : h.target >= 100 ? 50 : h.target >= 20 ? 5 : 1)) })} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {[[1, '', 'Én gang'], [8, 'glass', '8 glass'], [2, 'liter', '2 liter'], [10000, 'skritt', '10 000 skritt'], [30, 'min', '30 min'], [20, 'sider', '20 sider']].map(([v, u, l]) => (
              <Chip key={l} small label={l} active={h.target === v && (h.unit || '') === u} onPress={() => { A.updateHabit(h.id, { target: v, unit: u, step: null }); haptic('select'); }} />
            ))}
          </ScrollView>
          <View style={[st.field, { padding: 12, gap: 10 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Icon name="clock" size={18} />
              <View style={{ flex: 1 }}><Txt w="s">Legg i tidslinja</Txt><Txt style={{ fontSize: 12, color: C.muted }}>{h.at != null ? clock(h.at) + ' · ' + fmtDur(h.min || 30) : 'Vises som fast blokk i dagen'}</Txt></View>
              <Switch label="Legg i tidslinja" value={h.at != null} onChange={v => A.updateHabit(h.id, v ? { at: 420, min: h.min || 30 } : { at: null })} />
            </View>
            {h.at != null ? (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}><Stepper value={clock(h.at)} onMinus={() => A.updateHabit(h.id, { at: Math.max(300, h.at - 15) })} onPlus={() => A.updateHabit(h.id, { at: Math.min(1380, h.at + 15) })} /></View>
                <View style={{ flex: 1 }}><Stepper value={fmtDur(h.min || 30)} onMinus={() => A.updateHabit(h.id, { min: Math.max(5, (h.min || 30) - 5) })} onPlus={() => A.updateHabit(h.id, { min: Math.min(240, (h.min || 30) + 5) })} /></View>
              </View>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[[null, 'Hver dag'], [{ kind: 'weekdays' }, 'Hverdager']].map(([r, l]) => <Chip key={l} small label={l} active={r ? h.repeat && h.repeat.kind === 'weekdays' : !h.repeat} onPress={() => A.updateHabit(h.id, { repeat: r })} />)}
          </View>
          <Row icon="trash" label="Slett vane" color={C.imp} last onPress={() => { A.deleteHabit(h.id); nav.close(); }} />
        </>
      ) : null}
    </Sheet>
  );
}

const STATUS = {
  get ok() { return ['I rute', C.good]; }, get tight() { return ['Knapt', C.amber]; }, get late() { return ['Ligger etter', C.imp]; }, get done() { return ['Ferdig', C.good]; }, get none() { return ['Uten frist', C.glass ? '#6A74A8' : '#66708A']; }
};

/** Prosjekt: prognose mot frist, timer per uke, frist og farge. */
export function ProjectSheet() {
  const { state, A } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'project';
  const name = visible ? nav.sheet.id : null;
  const dl = name ? ((state.projects || {})[name] || {}).deadline : null;
  const t = todayKey();
  const P0 = name ? (state.projects || {})[name] || {} : {};
  const [pickDl, setPickDl] = useState(false);
  const bill = useMemo(() => {
    if (!name) return { cur: 0, prev: 0 };
    const pm = new Date(t + 'T12:00:00'); pm.setDate(1); pm.setMonth(pm.getMonth() - 1);
    const ymPrev = dkey(pm).slice(0, 7);
    const sum = ym => projMinutes(state, name).filter(e => e.date.slice(0, 7) === ym).reduce((a, e) => a + e.min, 0);
    return { cur: sum(t.slice(0, 7)), prev: sum(ymPrev) };
  }, [state.focusLog, state.tasks, name, t]);
  const F0 = useMemo(() => (name ? projectForecast(state, name, t) : null), [state.tasks, state.projects, state.focusLog, name, t]);
  const weeks = useMemo(() => (name ? projectWeeks(state, name, 8, t) : []), [state.tasks, state.focusLog, name, t]);
  const hc = name ? projHue(state, name) : null;
  const st0 = F0 ? STATUS[F0.status] : STATUS.none;
  const bias = name ? projectBias(state, name) : null;
  return (
    <Sheet visible={visible} onClose={nav.close} title={name || ''}>
      {name ? <ProjectRoom key={name} name={name} state={state} A={A} nav={nav} /> : null}
      {F0 ? (
        <View style={[st.glass, { padding: 14, borderRadius: 20, gap: 10 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ paddingHorizontal: 10, height: 26, borderRadius: 13, justifyContent: 'center', backgroundColor: st0[1] }}><Txt w="x" style={{ fontSize: 12, color: '#FFFFFF' }}>{st0[0]}</Txt></View>
            <Txt w="x" style={{ flex: 1, fontSize: 16 }}>{F0.left ? fmtDur(F0.left) + ' igjen' : 'Ingenting gjenstår'}</Txt>
            <Txt w="b" style={{ fontSize: 13, color: C.muted }}>{F0.total ? Math.round((F0.doneMin / F0.total) * 100) : 0} %</Txt>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: C.faint, overflow: 'hidden' }}>
            <View style={{ width: (F0.total ? (F0.doneMin / F0.total) * 100 : 0) + '%', height: 8, borderRadius: 4, backgroundColor: hc.c }} />
          </View>
          <Txt style={{ fontSize: 12.5, lineHeight: 18, color: C.muted }}>
            {F0.status === 'done' ? 'Alle oppgavene i prosjektet er gjort.'
              : F0.deadline && F0.daysLeft < 0 ? 'Fristen gikk ut ' + shortDate(F0.deadline) + '. ' + F0.open + ' oppgaver står igjen.'
              : F0.deadline ? 'Frist ' + shortDate(F0.deadline) + ' om ' + F0.daysLeft + (F0.daysLeft === 1 ? ' dag' : ' dager') + '. Du trenger ca. ' + fmtDur(F0.need) + ' i uka' + (F0.pace > 0 ? ' – de siste fire ukene har du snittet ' + fmtDur(F0.pace) + '.' : '.')
              : F0.eta ? 'Med tempoet de siste fire ukene (' + fmtDur(F0.pace) + ' i uka) er du ferdig rundt ' + shortDate(F0.eta) + '.'
              : F0.open ? F0.open + ' åpne oppgaver. Sett en frist for å få prognose.' : 'Ingen oppgaver ennå.'}
            {F0.unplanned ? ' ' + F0.unplanned + ' uten dato.' : ''}
          </Txt>
          {bias && Math.abs(bias.ratio - 1) >= 0.15 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="spark" size={13} color={C.accent} stroke={2.4} />
              <Txt style={{ flex: 1, fontSize: 12.5, color: C.muted }}>Oppgaver her tar vanligvis {Math.round(Math.abs(bias.ratio - 1) * 100)} % {bias.ratio > 1 ? 'lenger' : 'kortere'} enn anslått.</Txt>
            </View>
          ) : null}
        </View>
      ) : null}

      {weeks.length ? (
        <View style={[st.glass, { padding: 14, borderRadius: 20, gap: 10 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt w="b" style={{ fontSize: 13 }}>Timer per uke</Txt>
            <Txt style={{ fontSize: 12, color: C.muted }}>{fmtDur(weeks.reduce((a, w) => a + w.min, 0))} siste 8 uker</Txt>
          </View>
          <WeekBars weeks={weeks} color={hc.c} target={F0 && F0.need && F0.status !== 'done' ? F0.need : 0} />
          {F0 && F0.need && F0.status !== 'done' ? <Txt style={{ fontSize: 11.5, color: C.muted }}>Stiplet linje: det du trenger per uke for å nå fristen.</Txt> : null}
        </View>
      ) : null}

      <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Frist</Txt>
      {dl ? <Txt w="x" style={{ fontSize: 17, marginTop: -6 }}>{dateLabel(dl)}</Txt> : null}
      {pickDl ? <MonthPick value={dl} min={t} onPick={k => { setPickDl(false); A.setProject(name, { deadline: k }); }} /> : null}
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        {[['Om 1 uke', 7], ['Om 2 uker', 14], ['Om 1 måned', 30]].map(([l, n]) => <Chip key={l} small label={l} onPress={() => A.setProject(name, { deadline: addDays(t, n) })} />)}
        <Chip small icon="cal" label="Velg dato" active={pickDl} onPress={() => setPickDl(x => !x)} />
        <Chip small label="Fjern frist" onPress={() => A.setProject(name, { deadline: null })} />
      </View>
      <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Fakturerbar tid</Txt>
      <View style={[st.field, { padding: 12, gap: 10 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Txt w="s" style={{ flex: 1 }}>Timepris</Txt>
          <TextInput value={P0.rate ? String(P0.rate) : ''} onChangeText={v => A.setProject(name, { rate: Number(v.replace(/[^0-9]/g, '')) || 0 })} keyboardType="number-pad" placeholder="0" placeholderTextColor={C.placeholder}
            style={{ minWidth: 80, textAlign: 'right', fontFamily: F.x, fontSize: 17, color: C.text, paddingVertical: 4 }} />
          <Txt w="b" style={{ color: C.muted }}>kr/t</Txt>
        </View>
        {P0.rate ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[['Denne mnd', bill.cur], ['Forrige mnd', bill.prev]].map(([l, b]) => (
                <View key={l} style={{ flex: 1, padding: 10, borderRadius: 14, backgroundColor: C.ghost }}>
                  <Txt style={{ fontSize: 11.5, color: C.muted }}>{l}</Txt>
                  <Txt w="x" style={{ fontSize: 17 }}>{kr((b / 60) * P0.rate)}</Txt>
                  <Txt style={{ fontSize: 11.5, color: C.muted }}>{fmtDur(b)}</Txt>
                </View>
              ))}
            </View>
            <Btn label="Eksporter timeliste" kind="soft" icon="share" style={{ height: 36 }} onPress={() => Share.share({ message: timesheet(state, name, P0.rate) }).catch(() => {})} />
          </>
        ) : <Txt style={{ fontSize: 12, color: C.muted }}>Sett en timepris for å se beløp per måned og eksportere timeliste.</Txt>}
      </View>

      <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Farge</Txt>
      {name ? <Swatches size={28} colors={HUES.map(x => [x.key, hue(x.key).c])} value={hc.key} onChange={k => { A.setProject(name, { color: k }); haptic('select'); }} /> : null}
    </Sheet>
  );
}

/** Dagsavslutning: hva rakk du, logg tid, flytt resten. */
export function ReviewSheet() {
  const { state, A, events } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'review';
  const t = todayKey(), tm = addDays(t, 1);
  const P = visible ? planDay(state, t, { events }) : null;
  const done = P ? P.placed.filter(x => x.done) : [];
  const later = P ? P.placed.filter(x => !x.done && x.pinned && x.e > P.now) : [];
  const open = P ? P.placed.filter(x => !x.done && later.indexOf(x) < 0) : [];
  return (
    <Sheet visible={visible} onClose={nav.close} title="Dagsavslutning" header={<Image source={IMG.ill.review} style={{ width: 120, height: 120, alignSelf: 'center' }} resizeMode="contain" />}>
      {P ? (
        <>
          <Txt style={{ fontSize: 13, color: C.muted, marginTop: -8 }}>{done.length} gjort · {fmtDur(done.reduce((a, x) => a + (x.actual || x.min), 0))} arbeid{open.length ? ' · ' + open.length + ' igjen' : ''}</Txt>
          {done.length ? <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Gjort – hvor lang tid tok det?</Txt> : null}
          {done.map(x => (
            <View key={x.id} style={[st.field, { padding: 12, gap: 8 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt w="s" style={{ flex: 1 }} numberOfLines={1}>{x.title}</Txt>
                <Txt style={{ fontSize: 12, color: C.muted }}>anslått {fmtDur(x.min)}{x.actual ? ' · logget ' + fmtDur(x.actual) : ''}</Txt>
              </View>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                {[['Som anslått', x.min], ['Raskere', Math.round(x.min * 0.75)], ['+15 m', x.min + 15], ['+30 m', x.min + 30], ['Dobbelt', x.min * 2]].map(([l, v]) => (
                  <Chip key={l} small label={l} active={x.actual === v} onPress={() => { A.setActual(x.id, v, x.date); haptic('select'); }} />
                ))}
              </View>
            </View>
          ))}
          {open.length ? <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Ikke rukket</Txt> : null}
          {open.map(x => (
            <View key={x.id} style={[st.field, { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
              <Txt w="s" style={{ flex: 1 }} numberOfLines={1}>{x.title}</Txt>
              <Chip small label="Gjort" onPress={() => A.toggleDone(x.id)} />
              <Chip small label="I morgen" onPress={() => A.moveTask(x.id, tm)} />
              <Chip small icon="inbox" onPress={() => A.moveTask(x.id, null)} accessibilityLabel="Til innboksen" />
            </View>
          ))}
          {open.length ? <Btn label={open.length === 1 ? 'Flytt den til i morgen' : 'Flytt alle ' + open.length + ' til i morgen'} icon="move" onPress={() => A.moveOpen(t, tm)} /> : null}
          {open.length ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label="Finn dager" kind="soft" icon="spark" style={{ flex: 1 }} onPress={() => A.spread(open.map(x => x.id), tm)} />
              <Btn label="Innboks" kind="soft" icon="inbox" style={{ flex: 1 }} onPress={() => A.moveMany(open.map(x => x.id), null)} />
              <Btn label="Slett" kind="soft" icon="trash" style={{ flex: 1 }} onPress={() => A.deleteMany(open.map(x => x.id))} />
            </View>
          ) : null}
          {later.length ? <Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>Blir i kveld: {later.map(x => x.title + ' ' + clock(x.s)).join(', ')}</Txt> : null}
          {!open.length ? <Txt w="b" style={{ textAlign: 'center', marginTop: 6 }}>{later.length ? 'Resten er i orden.' : 'Alt er i orden. God kveld!'}</Txt> : null}
          <Btn label="Se morgendagen" kind="soft" icon="chevR" onPress={() => { nav.setDate(tm); nav.setTab('day'); nav.close(); }} />
        </>
      ) : null}
    </Sheet>
  );
}

/** Kveldsritual: sveip gjennom morgendagens oppgaver. Høyre = beholde, venstre = innboks. */
export function EveningSheet() {
  const { state, A, events, say } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'evening';
  const tm = addDays(todayKey(), 1);
  const [seen, setSeen] = useState([]);
  const P = visible ? planDay(state, tm, { events }) : null;
  const queue = P ? P.placed.filter(x => !x.done && seen.indexOf(x.id) < 0) : [];
  const card = queue[0];
  const x = useRef(new Animated.Value(0)).current;
  const cardRef = useRef(card); cardRef.current = card;
  const act = (keep) => {
    const c = cardRef.current; if (!c) return;
    Animated.timing(x, { toValue: keep ? 420 : -420, duration: 200, useNativeDriver: true }).start(() => {
      x.setValue(0);
      if (!keep) A.moveTask(c.id, null);
      setSeen(s => s.concat([c.id]));
      haptic(keep ? 'light' : 'medium');
    });
  };
  const actRef = useRef(act); actRef.current = act;
  const pr = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (e, g) => Math.abs(g.dx) > 10,
    onPanResponderMove: (e, g) => x.setValue(g.dx),
    onPanResponderRelease: (e, g) => { if (g.dx > 100) actRef.current(true); else if (g.dx < -100) actRef.current(false); else Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(); }
  }), []);
  const close = () => { setSeen([]); nav.close(); };
  return (
    <Sheet visible={visible} onClose={close} title="Kveldsritual" header={<MoonPhase />}>
      {P ? (
        <>
          <Txt style={{ fontSize: 13, color: C.muted, marginTop: -8 }}>I morgen: {P.placed.length} oppgaver · {fmtDur(P.total)} · {P.free >= 0 ? fmtDur(P.free) + ' ledig' : fmtDur(-P.free) + ' for mye'}</Txt>
          {card ? (
            <>
              <View style={{ height: 210, justifyContent: 'center' }}>
                {queue[1] ? <View style={[st.field, { position: 'absolute', left: 14, right: 14, height: 170, top: 30, opacity: 0.6 }]} /> : null}
                <Animated.View {...pr.panHandlers} style={[{ height: 180, borderRadius: 26, backgroundColor: C.solid, padding: 20, justifyContent: 'space-between', ...solidShadow, shadowOpacity: 0.15 },
                  { transform: [{ translateX: x }, { rotate: x.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-8deg', '0deg', '8deg'] }) }] }]}>
                  <View>
                    <Txt style={{ fontSize: 12, color: C.muted }}>{clock(card.s)} · {fmtDur(card.min)}{card.project ? ' · #' + card.project : ''}</Txt>
                    <Txt w="x" style={{ fontSize: 22, marginTop: 6 }}>{card.title}</Txt>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Txt w="b" style={{ fontSize: 12, color: C.muted }}>← Innboks</Txt>
                    <Txt w="b" style={{ fontSize: 12, color: C.muted }}>{queue.length} igjen</Txt>
                    <Txt w="b" style={{ fontSize: 12, color: C.accent }}>Behold →</Txt>
                  </View>
                </Animated.View>
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Btn label="Til innboks" kind="soft" icon="inbox" onPress={() => act(false)} style={{ flex: 1 }} />
                <Btn label="Behold" icon="check" onPress={() => act(true)} style={{ flex: 1 }} />
              </View>
              <Btn label={card.imp ? 'Fjern viktig' : 'Merk som viktig'} kind="ghost" icon="star" onPress={() => A.patch(card.id, { imp: !card.imp })} />
            </>
          ) : (
            <View style={{ alignItems: 'center', gap: 10, paddingVertical: 10 }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="moonStar" size={28} color={C.accent} /></View>
              <Txt w="x" style={{ fontSize: 17 }}>Morgendagen er klar</Txt>
              <Txt style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>La meg legge opp dagen, så kan du sove godt.</Txt>
              <Btn label="Planlegg i morgen" icon="spark" onPress={() => { A.setDay(tm, { smart: true }); say('Morgendagen er lagt opp'); nav.setDate(tm); nav.setTab('day'); close(); }} />
            </View>
          )}
        </>
      ) : null}
    </Sheet>
  );
}

/** Alle tidsposter i et prosjekt: tidslogg, pluss ferdige oppgaver uten logg (anslått tid). */
function projMinutes(state, name) {
  const ids = {};
  state.tasks.forEach(t => { if ((t.project || '') === name) ids[t.id] = t; });
  const out = (state.focusLog || []).filter(f => ids[f.taskId]).map(f => ({ date: f.date, min: f.min, title: ids[f.taskId].title }));
  const logged = {}; (state.focusLog || []).forEach(f => { logged[f.taskId] = true; });
  Object.keys(ids).forEach(id => { const t = ids[id]; if (t.done && !logged[id] && !t.repeat) out.push({ date: t.doneAt ? dkey(new Date(t.doneAt)) : t.date || '', min: t.actual > 0 ? t.actual : t.min, title: t.title }); });
  return out.filter(e => e.date);
}

/** Timeliste for inneværende og forrige måned, klar til å lime inn i en faktura eller e-post. */
function timesheet(state, name, rate) {
  const rows = projMinutes(state, name).sort((a, b) => (a.date < b.date ? -1 : 1));
  const cut = new Date(); cut.setDate(1); cut.setMonth(cut.getMonth() - 1);
  const from = dkey(cut);
  const by = {};
  rows.filter(r => r.date >= from).forEach(r => { const k = r.date + '|' + r.title; by[k] = (by[k] || 0) + r.min; });
  const lines = Object.keys(by).map(k => { const [d, ti] = k.split('|'); return d + '  ' + ti + '  ' + (Math.round(by[k] / 6) / 10).toString().replace('.', ',') + ' t'; });
  const total = Object.keys(by).reduce((a, k) => a + by[k], 0);
  return 'Timeliste – ' + name + '\n\n' + lines.join('\n') + '\n\nTotalt: ' + (Math.round(total / 6) / 10).toString().replace('.', ',') + ' t × ' + rate + ' kr = ' + kr((total / 60) * rate);
}
