import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, AppState, Easing, Linking, PanResponder, Platform, Pressable, Share, Text as RNText, UIManager, Vibration, View, useColorScheme, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { StoreProvider, useStore } from './src/store';
import { NavProvider, useNav } from './src/nav';
import { Background, BottomFade } from './src/components/ui';
import TabBar from './src/components/TabBar';
import Toast from './src/components/Toast';
import DayScreen from './src/screens/DayScreen';
import WeekScreen from './src/screens/WeekScreen';
import FocusScreen from './src/screens/FocusScreen';
import HabitsScreen from './src/screens/HabitsScreen';
import StatsScreen from './src/screens/StatsScreen';
import TaskSheet from './src/sheets/TaskSheet';
import { EveningSheet, HabitSheet, ProjectSheet, ReviewSheet, SettingsSheet } from './src/sheets/OtherSheets';
import { FocusDoneSheet, LogTimeSheet, QuickSheet, UpdateSheet, ViewSheet, WhatsNewSheet } from './src/sheets/QuickSheets';
import { MorningSheet, WeekReviewSheet } from './src/sheets/ReviewSheets';
import { BlocksSheet, MonthReportSheet, TimeLogSheet } from './src/sheets/TimeSheets';
import { AccountSheet, BookingSheet, ListsSheet, MailSheet } from './src/sheets/CloudSheets';
import { InboxSheet, PickSheet, ResetSheet } from './src/sheets/PickSheets';
import { useCloud } from './src/native/useCloud';
import { getInitialShare, onShare } from './modules/dagplan-share';
import { hideLive, liveAvailable, showLive } from './modules/dagplan-share/live';
import { fmtClock as mmssApp } from './src/logic/focus';
import { CURRENT, checkUpdate, fetchOta } from './src/native/update';
import { still } from './src/native/motion';
import { pauseSound, playSfx, playSound, setVolume } from './src/native/sound';
import { scopeTasks } from './src/logic/week';
import { ContactSheet, DumpSheet, GotoSheet, PersonSheet, SearchSheet } from './src/sheets/PlusSheets';
import { CleanSheet, NewDaySheet, PauseSheet } from './src/sheets/NewDaySheets';
import { cancelNudge, hideOngoing, scheduleNudge, showOngoing } from './src/native/notify';
import { C, applyAccent, applyTheme, paletteOf, projHue } from './src/theme';
import { rememberInsets, syncStyles } from './src/components/ui';
import Onboarding from './src/screens/Onboarding';
import Celebrate from './src/components/Celebrate';
import { TABS } from './src/nav';
import { bgFor } from './src/assets';
import { initNotifications, onNotificationOpen, rescheduleAll } from './src/native/notify';
import { loadEvents } from './src/native/calendar';
import { updateWidget } from './src/widget/update';
import { setHaptics } from './src/native/haptics';
import { addDays, clock, diffDays, fmtDur, todayKey } from './src/logic/dates';

try { SplashScreen.preventAutoHideAsync(); } catch (e) {}
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  try { UIManager.setLayoutAnimationEnabledExperimental(true); } catch (e) {}
}

const SCREENS = { day: DayScreen, week: WeekScreen, focus: FocusScreen, habits: HabitsScreen, stats: StatsScreen };

function Shell() {
  const { state, events, setEvents, A } = useStore();
  const insets = useSafeAreaInsets(); rememberInsets(insets);
  const winW = useWindowDimensions().width;
  const nav = useNav();
  const scheme = useColorScheme();
  if (state) {
    const tm = state.settings.theme || 'light';
    if (applyTheme(tm === 'dark' || (tm === 'auto' && scheme === 'dark'), state.settings.palette, state.settings.design)) syncStyles();
    applyAccent(state.settings.accent);
  }

  // Ny versjon installert → vis «Hva er nytt». Deretter: se etter nyere versjon (ved start og når appen åpnes igjen).
  const navRef0 = useRef(nav); navRef0.current = nav;
  const stRef0 = useRef(state); stRef0.current = state;
  useEffect(() => {
    if (!state || !state.onboarded) return;
    const S0 = state.settings;
    if (CURRENT.build && S0.lastBuild !== CURRENT.build) {
      if (S0.lastBuild && (CURRENT.notes || []).length) setTimeout(() => navRef0.current.open('whatsnew'), 900);
      A.setSetting('lastBuild', CURRENT.build);
    }
    const run = async () => {
      const st0 = stRef0.current;
      if (!st0 || st0.settings.autoUpdate === false) return;
      const u = await checkUpdate(false);
      // Automatisk oppdatering: hentes i bakgrunnen og tas i bruk ved neste start (eller med ett trykk nå)
      const o = await fetchOta(false);
      if (navRef0.current.sheet) return;
      if (o.ready) { navRef0.current.open('update'); return; }
      if (u && u.ok && u.newer && u.kind === 'apk' && u.build !== st0.settings.updateSkip) navRef0.current.open('update');
    };
    const tm = setTimeout(run, 2500);
    const sub = AppState.addEventListener('change', x => { if (x === 'active') run(); });
    return () => { clearTimeout(tm); sub.remove(); };
  }, [state && state.onboarded]);

  // Ny dag: ugjorte oppgaver fra tidligere flyttes til i dag, øverst
  useEffect(() => {
    if (!state || !state.onboarded) return undefined;
    A.autoCarry();
    const sub = AppState.addEventListener('change', x => { if (x === 'active') A.autoCarry(); });
    const iv = setInterval(() => A.autoCarry(), 60000);
    return () => { sub.remove(); clearInterval(iv); };
  }, [state && state.onboarded]);

  // Første gang du åpner appen en ny dag med noe ugjort: spør én gang, så er det gjort
  const note = state && state.onboarded ? state.carryNote : null;
  useEffect(() => {
    if (!note || note.mode !== 'ask' || note.date !== todayKey() || note.asked) return undefined;
    const tm = setTimeout(() => { if (navRef0.current.sheet) return; A.askedCarry(); navRef0.current.open('newday'); }, 700);
    return () => clearTimeout(tm);
  }, [note, nav.sheet]);

  // Synk med skyen (bare når du er logget inn)
  useCloud(state, events, A);

  // «Del til Dagplan»: tekst/lenker fra andre apper havner i innboksen
  useEffect(() => {
    if (!state || !state.onboarded) return undefined;
    const t0 = getInitialShare();
    // Flere linjer blir flere oppgaver, og du ser over før de legges inn
    const take = t => { if (/\S\s*\n\s*\S/.test(t) && !/https?:\/\//.test(t)) navRef0.current.open('dump', t); else A.addShared(t); };
    if (t0) setTimeout(() => take(t0), 400);
    return onShare(t => { if (t) take(t); });
  }, [state && state.onboarded]);

  // Snarveier (hold på app-ikonet) og widgeten åpner appen med dagplan://-lenker
  useEffect(() => {
    if (!state || !state.onboarded) return;
    const handle = url => {
      const m = String(url || '').match(/^dagplan:\/\/([a-z]+)(?:\/([a-z]+))?/i);
      if (!m) return;
      const n = navRef0.current, what = m[1].toLowerCase(), sub = (m[2] || '').toLowerCase();
      if (what === 'new') n.newTask();
      else if (what === 'focus' && sub === 'toggle') { A.focusToggle(); n.close(); n.setTab('focus'); }
      else if (what === 'focus' && sub === 'done') { A.focusCompleteTask(null, false); n.close(); n.setTab('focus'); }
      else if (what === 'focus') { n.close(); n.setTab('focus'); }
      else if (what === 'tomorrow') { n.close(); n.setDate(addDays(todayKey(), 1)); n.setTab('day'); }
      else if (what === 'week') { n.close(); n.setTab('week'); }
      else if (what === 'habits') { n.close(); n.setTab('habits'); }
      else if (what === 'lists') n.open('lists');
      else if (what === 'booking') n.open('booking');
      else if (what === 'account') n.open('account');
      else if (what === 'mail') n.open('mail');
      else if (what === 'inbox') n.open('inbox');
    };
    Linking.getInitialURL().then(handle).catch(() => {});
    const sub = Linking.addEventListener('url', e => handle(e && e.url));
    return () => sub.remove();
  }, [state && state.onboarded]);

  // Bakgrunnslyd mens fokus går (regn, hav, hvit støy)
  const snd = (state && state.settings.focusSound) || 'off';
  const vol = state && state.settings.focusVolume != null ? state.settings.focusVolume : 0.6;
  const soundOn = !!(state && state.focus.running && state.focus.mode === 'focus' && snd !== 'off');
  useEffect(() => { if (soundOn) playSound(snd, vol); else pauseSound(); }, [soundOn, snd]);
  useEffect(() => { if (soundOn) setVolume(vol); }, [vol]);

  // Låseskjermvarsel mens fokus går, og «Fortsette?»-påminnelse når fokus står på pause
  const fx = state ? state.focus : null;
  const fkey = fx ? [fx.running, fx.taskId, fx.mode, fx.endAt, fx.remain].join('|') : '';
  useEffect(() => {
    if (!fx) return;
    const S0 = state.settings;
    const tk = fx.taskId ? state.tasks.find(t => t.id === fx.taskId) : null;
    const started = fx.remain < fx.len * 60 || fx.running;
    if (S0.lockNotice !== false && (fx.running || (started && fx.mode === 'focus' && tk && fx.remain > 0))) {
      const remain = fx.running ? Math.max(0, Math.round((fx.endAt - Date.now()) / 1000)) : fx.remain;
      const end = new Date(Date.now() + remain * 1000);
      const title = fx.mode === 'break' ? 'Pause' : (tk ? tk.title : 'Fokus');
      const body = fx.running ? 'Ferdig ' + clock(end.getHours() * 60 + end.getMinutes()) + ' · ' + fmtDur(fx.len) + ' økt' : 'På pause · ' + mmssApp(remain) + ' igjen';
      const col = tk && tk.project ? projHue(state, tk.project).c : '#5E69EC';
      if (liveAvailable) {
        hideOngoing();
        showLive({ title, body, running: !!fx.running, endAt: fx.running ? fx.endAt : 0, total: fx.len * 60, done: fx.len * 60 - remain, short: Math.ceil(remain / 60) + ' min', color: col });
      } else if (fx.running) showOngoing('● ' + title, body + ' · trykk for å åpne');
      else hideOngoing();
    } else { hideOngoing(); hideLive(); }
    if (!fx.running && tk && fx.mode === 'focus' && fx.remain < fx.len * 60 && S0.pauseNudge !== false) scheduleNudge(tk.title, 15);
    else cancelNudge();
  }, [fkey]);

  // Ferdig fokusøkt: vibrer (alarm i appen) og vis hva som skjer videre
  const doneAt = state && state.focus && state.focus.done ? state.focus.done.at : null;
  useEffect(() => {
    if (!doneAt) return;
    const mode = state.settings.focusAlarm || 'alarm';
    if (mode !== 'silent' && AppState.currentState === 'active' && Date.now() - doneAt < 15000) Vibration.vibrate(mode === 'alarm' ? [0, 500, 250, 500, 250, 900] : [0, 300, 150, 300]);
    if (state.settings.sfx !== false && Date.now() - doneAt < 15000) playSfx('gong', 0.8);
    nav.open('focusDone');
  }, [doneAt]);
  const a = useRef(new Animated.Value(1)).current;

  // Fokus kjører videre selv om du er på en annen fane – fullfør når tiden er ute
  const running = state && state.focus && state.focus.running;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => A.focusCheck(), 1000);
    return () => clearInterval(id);
  }, [running]);

  // Sveip mellom faner (vannrett sveip utenfor oppgavekort og vannrette lister)
  const navRef = useRef(nav); navRef.current = nav;
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (e, g) => !navRef.current.sheet && Math.abs(g.dx) > 30 && Math.abs(g.dx) > Math.abs(g.dy) * 2.2,
    onPanResponderRelease: (e, g) => {
      const n = navRef.current, i = TABS.indexOf(n.tab);
      if (Math.abs(g.dx) < 60 && Math.abs(g.vx) < 0.5) return;
      const j = g.dx < 0 ? i + 1 : i - 1;
      if (j >= 0 && j < TABS.length) n.setTab(TABS[j]);
    }
  }), []);

  useEffect(() => {
    if (still()) { a.setValue(1); return; }
    a.setValue(0);
    Animated.timing(a, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [nav.tab]);

  const onb = state && state.onboarded;
  useEffect(() => { if (onb) initNotifications(); }, [onb]);
  useEffect(() => onNotificationOpen(d => {
    if (d.kind === 'evening') nav.open('evening');
    else if (d.kind === 'review') nav.open('review');
    else if (d.kind === 'morning') { nav.setDate(todayKey()); nav.setTab('day'); nav.open(scopeTasks(state, 'late').length ? 'newday' : 'morning'); }
    else if (d.kind === 'weekReview') nav.open('weekReview');
    else if (d.kind === 'booking') { if (d.date) nav.setDate(d.date); nav.setTab('day'); }
    else if (d.kind === 'oss') { if (d.date) nav.setDate(d.date); nav.setTab('day'); }
    else if (d.kind === 'inbox') { nav.setTab('week'); }
    else if (d.kind === 'task' || d.kind === 'alarm') { if (d.date) nav.setDate(d.date); nav.setTab('day'); }
    else if (d.kind === 'focus') nav.setTab('focus');
  }), [nav, state]);

  useEffect(() => { if (state) setHaptics(state.settings.haptics !== false); }, [state && state.settings.haptics]);

  const calOn = state && state.settings.cal;
  useEffect(() => {
    let alive = true;
    if (!calOn) { setEvents([]); return; }
    loadEvents(90).then(ev => { if (alive && ev) setEvents(ev); });
    return () => { alive = false; };
  }, [calOn, nav.tick]);

  const t = useRef(null);
  useEffect(() => {
    if (!state) return;
    clearTimeout(t.current);
    t.current = setTimeout(() => { rescheduleAll(state, events); updateWidget(state, events); }, 1500);
  }, [state, events]);

  // Ny dato, eller tilbake etter en halvtime: begynn på i dag, ikke der du slapp i går
  const last = useRef({ day: todayKey(), at: Date.now() });
  const fresh = () => {
    const t = todayKey(), away = Date.now() - last.current.at > 1800000;
    if (t !== last.current.day || away) { nav.setDate(t); nav.refresh(); }
    last.current = { day: t, at: Date.now() };
  };
  const freshRef = useRef(fresh); freshRef.current = fresh;
  useEffect(() => { if (todayKey() !== last.current.day) freshRef.current(); else last.current.at = AppState.currentState === 'active' ? Date.now() : last.current.at; }, [nav.tick]);
  useEffect(() => { const sub = AppState.addEventListener('change', x => { if (x === 'active') freshRef.current(); else last.current.at = Date.now(); }); return () => sub.remove(); }, []);

  // Rutiner lages 14 dager fram. Blar du lenger, lages de fram til dagen du ser på
  useEffect(() => { const n = diffDays(todayKey(), nav.date); if (state && n >= 14) A.fillRepeats(Math.min(n, 370) + 1); }, [nav.date]);

  const Screen = SCREENS[nav.tab] || DayScreen;
  if (!state.onboarded) return <View style={{ flex: 1 }}><StatusBar style={C.dark ? 'light' : 'dark'} /><Onboarding /></View>;
  const bgImg = paletteOf(state.settings.palette).img, bgName = (state.settings.bgMode || 'auto') === 'auto' ? bgFor(nav.tab) : state.settings.bgMode;
  return (
    <View style={{ flex: 1 }} {...swipe.panHandlers}>
      {bgImg ? <Background name={bgName} drift={nav.tab === 'focus' && state.focus.running} /> : <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.bg }} />}
      <StatusBar style={C.dark ? 'light' : 'dark'} />
      <Animated.View style={{ flex: 1, width: '100%', maxWidth: nav.tab === 'day' || (C.glass && winW >= 760) ? 1180 : 760, alignSelf: 'center', opacity: a, transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [nav.dir * 22, 0] }) }].concat(C.glass ? [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) }] : []) }}>
        <Screen />
      </Animated.View>
      <BottomFade name={bgName} flat={!bgImg} height={Math.max(insets.bottom, 10) + 64 + 40} />
      <TabBar />
      <Toast />
      <TaskSheet />
      <SettingsSheet />
      <HabitSheet />
      <ProjectSheet />
      <ReviewSheet />
      <EveningSheet />
      <QuickSheet />
      <LogTimeSheet />
      <TimeLogSheet />
      <MonthReportSheet />
      <BlocksSheet />
      <ViewSheet />
      <FocusDoneSheet />
      <UpdateSheet />
      <WhatsNewSheet />
      <MorningSheet />
      <NewDaySheet />
      <SearchSheet />
      <GotoSheet />
      <DumpSheet />
      <PersonSheet />
      <ContactSheet />
      <CleanSheet />
      <PauseSheet />
      <WeekReviewSheet />
      <AccountSheet />
      <ListsSheet />
      <BookingSheet />
      <MailSheet />
      <InboxSheet />
      <PickSheet />
      <ResetSheet />
      <Celebrate />
    </View>
  );
}

function Gate({ fontsReady }) {
  const { state } = useStore();
  const ready = !!state && fontsReady;
  useEffect(() => { if (ready) { try { SplashScreen.hideAsync(); } catch (e) {} } }, [ready]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: '#E6E8F1' }} />;
  return <NavProvider><Shell /></NavProvider>;
}

// Sikkerhetsnett: krasjer noe, vises feilen i stedet for en evig splash-skjerm – med «Prøv igjen» og «Del feilen».
class Guard extends React.Component {
  constructor(p) { super(p); this.state = { err: null, n: 0 }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err, info) {
    try { SplashScreen.hideAsync(); } catch (e) {}
    this.stack = ((info && info.componentStack) || '').split('\n').filter(Boolean).slice(0, 8).join('\n');
  }
  render() {
    const { err } = this.state;
    if (!err) return <React.Fragment key={this.state.n}>{this.props.children}</React.Fragment>;
    const msg = String((err && err.message) || err);
    const build = (() => { try { return require('./src/build.json').build; } catch (e) { return '?'; } })();
    return (
      <View style={{ flex: 1, backgroundColor: '#E6E8F1', padding: 28, paddingTop: 90, gap: 14 }}>
        <RNText style={{ fontSize: 26, fontWeight: '800', color: '#1C2033' }}>Oi, noe gikk galt</RNText>
        <RNText style={{ fontSize: 15, color: '#4A5068', lineHeight: 22 }}>Planen din er trygg – den ligger lagret på telefonen. Trykk «Prøv igjen», eller send feilen til den som lager appen.</RNText>
        <View style={{ backgroundColor: 'rgba(255,255,255,0.7)', borderRadius: 16, padding: 14 }}>
          <RNText selectable style={{ fontSize: 12.5, color: '#C0392B', fontFamily: 'monospace' }}>{msg}</RNText>
          <RNText selectable style={{ fontSize: 10.5, color: '#6B7287', fontFamily: 'monospace', marginTop: 8 }}>{(this.stack || '').slice(0, 600)}</RNText>
        </View>
        <Pressable onPress={() => this.setState(s => ({ err: null, n: s.n + 1 }))} style={{ height: 50, borderRadius: 25, backgroundColor: '#1C2033', alignItems: 'center', justifyContent: 'center' }}>
          <RNText style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Prøv igjen</RNText>
        </Pressable>
        <Pressable onPress={() => Share.share({ message: 'Dagplan build ' + build + ' feil:\n' + msg + '\n' + (this.stack || '') })} style={{ height: 50, borderRadius: 25, backgroundColor: 'rgba(94,105,236,0.14)', alignItems: 'center', justifyContent: 'center' }}>
          <RNText style={{ color: '#5E69EC', fontSize: 16, fontWeight: '700' }}>Del feilen</RNText>
        </Pressable>
      </View>
    );
  }
}

export default function App() {
  const [loaded, error] = useFonts({ Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold });
  // Splash-skjermen skal aldri bli hengende, uansett hva som skjer
  useEffect(() => { const t = setTimeout(() => { try { SplashScreen.hideAsync(); } catch (e) {} }, 8000); return () => clearTimeout(t); }, []);
  return (
    <SafeAreaProvider>
      <Guard>
        <StoreProvider>
          <Gate fontsReady={loaded || !!error} />
        </StoreProvider>
      </Guard>
    </SafeAreaProvider>
  );
}
