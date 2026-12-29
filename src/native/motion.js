import * as RN from 'react-native';
import { useEffect, useState } from 'react';

// Følger Androids «Fjern animasjoner» (Innstillinger → Tilgjengelighet). Da står alt stille: ingen glid, sprett,
// pust eller konfetti – bare innholdet. Lyttes på hele tiden, så det virker uten å starte appen på nytt.
let off = false;
const subs = new Set();
const LA = RN.LayoutAnimation, layoutNext = LA && LA.configureNext;

function set(v) {
  v = !!v;
  if (v === off) return;
  off = v;
  // LayoutAnimation kalles mange steder i appen; her slås den av og på ett sted
  try { if (layoutNext) LA.configureNext = v ? () => {} : layoutNext; } catch (e) {}
  subs.forEach(f => f(v));
}
const AI = RN.AccessibilityInfo; // finnes ikke i nettleserriggen
if (AI) {
  try {
    AI.isReduceMotionEnabled().then(set).catch(() => {});
    AI.addEventListener('reduceMotionChanged', set);
  } catch (e) {}
}

/** Er bevegelse slått av akkurat nå? Leses når en animasjon skal starte. */
export const still = () => off;
/** Samme, men tegner på nytt når innstillingen endres. */
export function useStill() {
  const [v, setV] = useState(off);
  useEffect(() => { setV(off); subs.add(setV); return () => { subs.delete(setV); }; }, []);
  return v;
}
/** Varighet som blir 0 når bevegelse er slått av. */
export const ms = n => (off ? 0 : n);

// ---- Ett sett bevegelsesverdier for hele appen ----
/** Varigheter i ms. list = rader som flytter seg, out = noe som forsvinner, sheet = ark inn, page = fanebytte. */
export const T = { out: 200, list: 260, sheet: 300, page: 320, pop: 500 };
/** Felles LayoutAnimation for lister og kort som endrer plass. */
export const LAY = { duration: T.list, create: { type: 'easeInEaseOut', property: 'opacity' }, update: { type: 'spring', springDamping: 0.85 }, delete: { type: 'easeInEaseOut', property: 'opacity' } };
/** Fanens plass som desimaltall (0 = Dag … 4 = Innsikt). Deles av sidene og fanelinja, så pillen følger fingeren. */
export const tabPos = new RN.Animated.Value(0);

/** Vannrette lister setter denne når fingeren lander på dem, så fanesveipet holder seg unna. */
let blocked = false;
export const guardSwipe = { onTouchStart: () => { blocked = true; } };
export const swipeFree = v => { if (v) blocked = false; return !blocked; };

/** Raden et ark skal vokse ut fra. Måles idet man trykker; kan den ikke måles, åpnes arket som vanlig nedenfra. */
let from = null;
export function measureNode(node, cb, wait = 50) {
  let done = false;
  const go = r => { if (done) return; done = true; clearTimeout(tm); cb(r && r.w > 0 && r.h > 0 ? r : null); };
  const tm = setTimeout(() => go(null), wait);
  try { if (node && node.measureInWindow) node.measureInWindow((x, y, w, h) => go({ x, y, w, h })); else go(null); } catch (e) { go(null); }
}
export function openFrom(ref, fn) {
  if (off) { fn(); return; }
  measureNode(ref.current, r => { from = r ? { rect: r, node: ref.current, at: Date.now() } : null; fn(); });
}
export const takeFrom = () => { const f = from; from = null; return f && Date.now() - f.at < 500 ? f : null; };

/** Etterslep: når planen endrer seg, kommer radene litt etter hverandre ovenfra. */
const wave = { until: 0, at: 0, n: 0 };
export const armWave = () => { wave.until = Date.now() + 400; };
export function waveStep() { const t = Date.now(); if (off || t > wave.until) return 0; if (t - wave.at > 120) wave.n = 0; wave.at = t; return Math.min(6, wave.n++); }
