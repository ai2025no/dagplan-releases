import * as RN from 'react-native';
import { useEffect, useState } from 'react';

/**
 * Hvor mye av appen dekker skjermtastaturet? Android krymper ikke vinduet når appen tegner bak systemlinjene,
 * så vi regner det ut selv: tastaturhøyden pluss navigasjonslinja, minus det vinduet eventuelt har krympet av seg selv.
 */
const K = { up: false, h: 0, y: 0, nav: 0, root: 0, rest: 0, w: 0, subs: new Set() };
const calc = () => {
  if (!K.up) return 0;
  // Høyden kommer med eller uten navigasjonslinja, alt etter Android-versjon. Overkanten av tastaturet avgjør når den stemmer.
  const a = K.h > 0 ? K.h + K.nav : 0, b = K.y > 0 ? K.rest - K.y : 0;
  const cover = a && b >= K.h - 3 && b <= a + 3 ? b : a;
  return Math.max(1, Math.round(cover - Math.max(0, K.rest - K.root)));
};
const tell = () => { const v = calc(); K.subs.forEach(f => f(v)); };

/** Kalles fra roten av appen: høyden akkurat nå, og navigasjonslinja. */
export function rootLayout(w, h, nav) {
  if (w !== K.w) { K.w = w; K.rest = h; }
  K.root = h;
  if (!K.up) { K.rest = h; K.nav = nav; }
  tell();
}
let on = false;
function listen() {
  if (on) return; const B = RN.Keyboard; if (!B || !B.addListener) return; on = true;
  B.addListener('keyboardDidShow', e => { K.up = true; const c = (e && e.endCoordinates) || {}; K.h = c.height || 0; K.y = c.screenY || 0; tell(); });
  B.addListener('keyboardDidHide', () => { K.up = false; K.h = 0; K.y = 0; tell(); });
}
/** 0 når tastaturet er nede, ellers hvor mange punkter nederst det dekker (minst 1). */
export function useKeyboard() {
  const [v, set] = useState(calc);
  useEffect(() => { listen(); K.subs.add(set); set(calc()); return () => { K.subs.delete(set); }; }, []);
  return v;
}
