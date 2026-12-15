// Tale til tekst rett i appen (norsk). Bruker telefonens talegjenkjenning via expo-speech-recognition.
// Modulen hentes forsiktig, så appen virker som før hvis den ikke finnes på enheten.
let M = null;
try { M = require('expo-speech-recognition').ExpoSpeechRecognitionModule; } catch (e) { M = null; }

export function speechAvailable() {
  try { return !!M && M.isRecognitionAvailable(); } catch (e) { return false; }
}

/**
 * Starter lytting. cb = { onText(tekst, ferdig), onEnd(), onError(kode) }.
 * Returnerer en funksjon som stopper lyttingen.
 */
export async function listen(cb) {
  if (!M) { cb.onError('unavailable'); return () => {}; }
  try {
    const perm = await M.requestPermissionsAsync();
    if (!perm || !perm.granted) { cb.onError('not-allowed'); return () => {}; }
  } catch (e) { cb.onError('not-allowed'); return () => {}; }
  let subs = [];
  const clear = () => { subs.forEach(s => { try { s.remove(); } catch (e) {} }); subs = []; };
  try {
    subs = [
      M.addListener('result', e => { const r = e && e.results && e.results[0]; cb.onText(r ? r.transcript || '' : '', !!(e && e.isFinal)); }),
      M.addListener('error', e => { cb.onError((e && e.error) || 'error'); }),
      M.addListener('end', () => { clear(); cb.onEnd(); })
    ];
    M.start({ lang: 'nb-NO', interimResults: true, continuous: false, maxAlternatives: 1 });
  } catch (e) { clear(); cb.onError('unavailable'); return () => {}; }
  return () => { try { M.stop(); } catch (e) {} };
}

export const SPEECH_ERRORS = {
  'not-allowed': 'Gi Dagplan tilgang til mikrofonen for å bruke tale',
  'no-speech': 'Hørte ingenting – prøv igjen',
  'speech-timeout': 'Hørte ingenting – prøv igjen',
  'language-not-supported': 'Norsk tale er ikke installert på telefonen',
  'service-not-allowed': 'Talegjenkjenning er slått av på telefonen',
  network: 'Tale trenger nett akkurat nå',
  unavailable: 'Tale er ikke tilgjengelig her – bruk mikrofonen på tastaturet'
};
