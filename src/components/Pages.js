import React, { useEffect, useMemo, useReducer, useRef } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { C } from '../theme';
import { TABS, useNav } from '../nav';
import { haptic } from '../native/haptics';
import { T, still, swipeFree, tabPos } from '../native/motion';

const SHIFT = 48, EDGE = 20, FLICK = 0.35;
const typing = () => { try { return !!TextInput.State.currentlyFocusedInput(); } catch (e) { return false; } };
const out = Easing.out(Easing.cubic);

/**
 * De fem fanene. Vannrett sveip: siden følger fingeren og nabosiden kommer inn ved siden av.
 * Trykk i fanelinja: kort glid i riktig retning. I ro er bare den valgte fanen tegnet.
 * Hver fane har egne posisjonsverdier, så ingenting må nullstilles (og kan blinke) når bevegelsen er ferdig.
 */
export default function Pages({ screens }) {
  const nav = useNav();
  const { width: W } = useWindowDimensions();
  const [, draw] = useReducer(n => n + 1, 0);
  const R = useRef(null);
  if (!R.current) { R.current = { tab: nav.tab, x: {}, o: {}, nb: null, out: null, go: null, cur: null, d: 0 }; TABS.forEach(t => { R.current.x[t] = new Animated.Value(0); R.current.o[t] = new Animated.Value(1); }); }
  const r = R.current;
  r.W = W; r.nav = nav;

  // Fanen er byttet: sett startplassen før den nye siden tegnes første gang
  if (r.tab !== nav.tab) {
    const a = r.tab, b = nav.tab, dir = TABS.indexOf(b) > TABS.indexOf(a) ? 1 : -1, quiet = still();
    const swiped = r.nb === b, seen = swiped || r.out === b;
    if (!seen) { r.x[b].setValue(quiet ? 0 : dir * SHIFT); r.o[b].setValue(quiet ? 1 : 0); }
    r.go = { a, b, dir, swiped, d: r.d };
    r.tab = b; r.nb = null; r.out = quiet ? null : a;
  }

  useEffect(() => {
    const g = r.go; r.go = null;
    if (!g) return;
    if (still()) { r.x[g.b].setValue(0); r.o[g.b].setValue(1); return; }
    const to = (v, toValue, duration, delay) => Animated.timing(v, { toValue, duration, delay: delay || 0, easing: out, useNativeDriver: true });
    const n = Math.max(180, T.page * (1 - Math.min(1, Math.abs(g.d) / r.W)));
    Animated.parallel(g.swiped
      ? [to(r.x[g.b], 0, n), to(r.x[g.a], -g.dir * r.W, n)]
      : [to(r.x[g.b], 0, T.page), to(r.o[g.b], 1, 240, 40), to(r.x[g.a], -g.dir * SHIFT, 160), to(r.o[g.a], 0, 110)]
    ).start(({ finished }) => { if (finished && r.out === g.a && r.tab === g.b) { r.out = null; draw(); } });
  }, [nav.tab]);

  const pan = useMemo(() => {
    const settle = () => {
      const i = TABS.indexOf(r.cur), nb = r.nb, d = r.d;
      r.d = 0;
      if (still() || r.tab !== r.cur) { r.nb = null; draw(); return; }
      const to = (v, toValue) => Animated.timing(v, { toValue, duration: T.out, easing: out, useNativeDriver: true });
      Animated.parallel([to(r.x[r.cur], 0), to(tabPos, i)].concat(nb ? [to(r.x[nb], (d < 0 ? 1 : -1) * r.W)] : []))
        .start(({ finished }) => { if (finished && r.nb === nb) { r.nb = null; draw(); } });
    };
    return PanResponder.create({
      // Fangstfasen kommer først: her nullstilles sperren før en vannrett liste eventuelt setter den
      onStartShouldSetPanResponderCapture: () => { swipeFree(true); return false; },
      onMoveShouldSetPanResponder: (e, g) => Math.abs(g.dx) > 16 && Math.abs(g.dx) > Math.abs(g.dy) * 1.8 && g.numberActiveTouches === 1
        && swipeFree() && !r.nav.sheet && g.x0 > EDGE && g.x0 < r.W - EDGE && !typing(), // kantene er Androids tilbake-gest
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e, g) => {
        r.cur = r.tab; r.s0 = Math.sign(g.dx) * Math.min(Math.abs(g.dx), 16); r.base = 0; r.d = 0;
        r.x[r.cur].stopAnimation(v => { r.base = v || 0; });
        r.o[r.cur].stopAnimation(); r.o[r.cur].setValue(1);
        if (r.out) { r.nb = r.out; r.out = null; r.x[r.nb].stopAnimation(); r.o[r.nb].stopAnimation(); r.o[r.nb].setValue(1); }
      },
      onPanResponderMove: (e, g) => {
        if (r.tab !== r.cur) return;
        const i = TABS.indexOf(r.cur); let d = r.base + g.dx - r.s0;
        const side = d < 0 ? 1 : -1, nb = d ? TABS[i + side] || null : r.nb;
        if (!nb) d *= 0.22; // ytterst: litt motstand
        r.d = d; r.side = side;
        if (still()) { r.nb = null; return; }
        if (nb && nb !== r.nb) { r.x[nb].setValue(side * r.W + d); r.o[nb].setValue(1); }
        if (nb !== r.nb) { r.nb = nb; draw(); }
        r.x[r.cur].setValue(d); if (nb) r.x[nb].setValue(side * r.W + d);
        tabPos.setValue(i - d / r.W);
      },
      onPanResponderRelease: (e, g) => {
        if (r.tab !== r.cur) { settle(); return; }
        const nb = TABS[TABS.indexOf(r.cur) + r.side], a = Math.abs(r.d), same = g.vx * r.d > 0, quick = Math.abs(g.vx) > FLICK;
        if (nb && a > 20 && (quick ? same : a > Math.min(120, r.W * 0.28))) { haptic('select'); r.nav.setTab(nb); } else settle();
      },
      onPanResponderTerminate: settle
    });
  }, []);

  const wide = C.glass && W >= 760;
  return (
    <View {...pan.panHandlers} style={{ flex: 1 }}>
      {TABS.filter(t => t === nav.tab || t === r.nb || t === r.out).map(t => {
        const S = screens[t], on = t === nav.tab;
        return (
          <Animated.View key={t} pointerEvents={on ? 'auto' : 'none'} importantForAccessibility={on ? 'auto' : 'no-hide-descendants'}
            style={[StyleSheet.absoluteFill, { opacity: r.o[t], transform: [{ translateX: r.x[t] }] }]}>
            <View style={{ flex: 1, width: '100%', maxWidth: t === 'day' || wide ? 1180 : 760, alignSelf: 'center' }}><S /></View>
          </Animated.View>
        );
      })}
    </View>
  );
}
