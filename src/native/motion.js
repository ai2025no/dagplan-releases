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
