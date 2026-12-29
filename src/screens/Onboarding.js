import React, { useRef, useState } from 'react';
import { Animated, useWindowDimensions, Image, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';
import { Background, Btn, Press, Txt, st } from '../components/ui';
import Icon from '../components/Icon';
import { useStore } from '../store';
import { IMG } from '../assets';
import { ONB_DEMOS } from '../components/WhatsNewDemos';
import { initNotifications } from '../native/notify';
import { haptic } from '../native/haptics';


// g/gb: teksten i Glass, skrevet slik appen viser tid (Klassisk er uendret)
const PAGES = [
  { img: 0, t: 'Skriv det som du tenker det', b: '«Tilbud 2T», «Ring Per 15M kl14», «Trening 45M hverdager». Dagplan forstår tid, dag og gjentakelser.',
    g: 'Skriv som du tenker', gb: '«Tilbud 2 t», «Ring Per 15 min kl 14», «Trening 45 min hverdager». Dagplan forstår tid, dag og gjentakelser.' },
  { img: 1, t: 'Dagen legger seg selv', b: 'Trykk ✦ for å planlegge viktigst først. Dra oppgaver for å flytte – resten av dagen oppdateres med en gang.' },
  { img: 2, t: 'Fokus som husker', b: 'Bytt mellom oppgaver uten å miste tiden. Kommer du tilbake, fortsetter du der du slapp.' }
];

export default function Onboarding() {
  const { state, A } = useStore();
  const insets = useSafeAreaInsets();
  const { width: W, height: Hh } = useWindowDimensions(); // følger med når telefonen brettes
  const zoom = C.glass && W >= 700 ? 1.6 : C.glass ? 1.25 : 1;
  const top = C.glass ? Math.min(W * 1.15, Hh * (W >= 700 ? 0.58 : 0.46)) : W * 1.15, box = Math.min(W * 0.86, 460); // brettet ut: hold demoen og teksten på skjermen
  const x = useRef(new Animated.Value(0)).current;
  const ref = useRef(null);
  const [page, setPage] = useState(0);
  const [notif, setNotif] = useState(false);
  const last = PAGES.length;
  const go = i => { ref.current && ref.current.scrollTo({ x: i * W, animated: true }); };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {C.glass ? <Background name="morning" /> : null}
      <Animated.ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: true, listener: e => { const p = Math.round(e.nativeEvent.contentOffset.x / W); if (p !== page) { setPage(p); haptic('select'); } } })}>
        {PAGES.map((p, i) => {
          const r = [(i - 1) * W, i * W, (i + 1) * W];
          return (
            <View key={i} style={{ width: W, flex: 1 }}>
              <View style={{ width: W, height: top, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                {C.glass ? null : <Image source={C.dark ? IMG.bg.night : IMG.bg.light} resizeMode="cover" style={{ position: 'absolute', width: W, height: W * 1.15 }} />}
                <Animated.View style={{ width: C.glass ? box : W * 0.86, height: C.glass ? box * 0.9 : W * 0.78, alignItems: 'center', justifyContent: 'center',
                  transform: [{ translateX: x.interpolate({ inputRange: r, outputRange: [W * 0.45, 0, -W * 0.45], extrapolate: 'clamp' }) }, { scale: x.interpolate({ inputRange: r, outputRange: [0.8, 1, 0.8], extrapolate: 'clamp' }) }, { rotate: x.interpolate({ inputRange: r, outputRange: ['8deg', '0deg', '-8deg'], extrapolate: 'clamp' }) }] }}>
                  <View style={{ transform: [{ scale: zoom }] }}>{React.createElement(ONB_DEMOS[p.img])}</View>
                </Animated.View>
              </View>
              <View style={{ paddingHorizontal: 28, marginTop: C.glass ? 0 : -40, width: '100%', maxWidth: C.glass ? 560 : undefined, alignSelf: 'center' }}>
                <View style={[st.glass, { borderRadius: 28, padding: 22, gap: 10 }]}>
                  <Txt w="x" style={{ fontSize: 25, letterSpacing: -0.6 }}>{(C.glass && p.g) || p.t}</Txt>
                  <Txt style={{ fontSize: 14.5, lineHeight: 22, color: C.muted }}>{(C.glass && p.gb) || p.b}</Txt>
                </View>
              </View>
            </View>
          );
        })}
        <ScrollView style={{ width: W }} contentContainerStyle={{ paddingTop: insets.top + 30, paddingHorizontal: 28, gap: 14, paddingBottom: 140 }}>
          <Txt w="x" style={{ fontSize: 27, letterSpacing: -0.6 }}>To ting før vi starter</Txt>
          <Txt style={{ fontSize: 14, lineHeight: 21, color: C.muted }}>Begge kan endres når som helst i innstillinger.</Txt>
          <Perm img={IMG.ill.notifications} title="Påminnelser" body="Varsel før oppgaver, når fokus er ferdig og når det er tid for å planlegge i morgen." on={notif}
            onPress={async () => { const ok = await initNotifications(); setNotif(ok !== false); haptic(ok === false ? 'light' : 'success'); }} />
          <Perm img={IMG.ill.calendar} title="Kalender" body="Avtaler blir faste blokker, og oppgavene planlegges rundt dem." on={!!state.settings.cal}
            onPress={() => { A.setSetting('cal', !state.settings.cal); haptic('select'); }} />
        </ScrollView>
      </Animated.ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 22, paddingHorizontal: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[0, 1, 2, 3].map(i => (
            <Animated.View key={i} style={{ height: 7, borderRadius: 4, backgroundColor: C.ink,
              width: x.interpolate({ inputRange: [(i - 1) * W, i * W, (i + 1) * W], outputRange: [7, 24, 7], extrapolate: 'clamp' }),
              opacity: x.interpolate({ inputRange: [(i - 1) * W, i * W, (i + 1) * W], outputRange: [0.25, 1, 0.25], extrapolate: 'clamp' }) }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          {page < last ? <Press onPress={() => A.finishOnboarding()}><Txt w="b" style={{ color: C.muted, fontSize: 14, padding: 8 }}>Hopp over</Txt></Press> : null}
          <Btn label={page < last ? 'Neste' : 'Kom i gang'} icon={page < last ? 'chevR' : 'check'} onPress={() => (page < last ? go(page + 1) : A.finishOnboarding())} />
        </View>
      </View>
    </View>
  );
}

function Perm({ img, title, body, on, onPress }) {
  return (
    <Press scale={0.98} onPress={onPress} style={[st.glass, { borderRadius: 24, padding: 16, flexDirection: 'row', gap: 14, alignItems: 'center' }]}>
      <Image source={img} style={{ width: 64, height: 64 }} resizeMode="contain" />
      <View style={{ flex: 1, gap: 3 }}>
        <Txt w="x" style={{ fontSize: 16 }}>{title}</Txt>
        <Txt style={{ fontSize: 12.5, lineHeight: 18, color: C.muted }}>{body}</Txt>
      </View>
      <View style={[{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }, on ? st.ink : st.chipBg]}>
        <Icon name={on ? 'check' : 'plus'} size={15} color={on ? '#FFFFFF' : C.text} stroke={2.6} />
      </View>
    </Press>
  );
}
