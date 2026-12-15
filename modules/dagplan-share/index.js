// Tekst og lenker som deles til Dagplan fra andre apper (delemenyen, eller «Legg i Dagplan» når du markerer tekst).
import { requireOptionalNativeModule } from 'expo-modules-core';

const M = requireOptionalNativeModule('DagplanShare');

/** Teksten appen ble åpnet med (én gang), eller null. */
export function getInitialShare() {
  try { return M ? M.getInitial() : null; } catch (e) { return null; }
}
/** Kalles når noe deles mens appen allerede er åpen. */
export function onShare(fn) {
  if (!M || !M.addListener) return () => {};
  const sub = M.addListener('onShare', e => fn(e && e.text));
  return () => sub.remove();
}
