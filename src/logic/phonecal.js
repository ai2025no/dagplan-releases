// Telefonkalenderen på PC. Av til man slår den på (settings.calPC: 'off' | 'busy' | 'titles').
// Telefonen legger de neste 14 dagene i planen: phoneCal { at, items: [{ d, s, e, t? , a? }] }. Den nyeste vinner i synken.
import { addDays, todayKey } from './dates';

export const CAL_DAYS = 14;
export const calMode = S => ((S || {}).calPC === 'busy' || (S || {}).calPC === 'titles' ? S.calPC : 'off');

/** Det som får lov til å ligge der med dette valget. Av: ingenting. Bare opptatt: ingen titler, og ikke heldagsavtaler (de holder ingen tid). */
export function scrubCal(cal, mode) {
  if (!cal) return cal;
  const L = cal.items || [];
  if (mode === 'titles' || !L.length) return cal;
  return Object.assign({}, cal, { items: mode === 'busy' ? L.filter(x => !x.a).map(x => ({ d: x.d, s: x.s, e: x.e })) : [] });
}

/** Telefonens avtaler → det som lagres. Bare dag, klokkeslett og (hvis valgt) tittel. Kalendernavn, sted og notater tas aldri med. */
export function packEvents(events, mode, today) {
  if (mode === 'off') return [];
  const a = today || todayKey(), z = addDays(a, CAL_DAYS - 1);
  return (events || []).filter(e => e.date >= a && e.date <= z).filter(e => mode === 'titles' || !e.allDay)
    .map(e => Object.assign({ d: e.date, s: e.s, e: e.e }, mode === 'titles' ? { t: String(e.title || 'Avtale').slice(0, 80) } : {}, e.allDay ? { a: 1 } : {}))
    .sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : x.s - y.s || x.e - y.e || ((x.t || '') < (y.t || '') ? -1 : 1))).slice(0, 300);
}
/** Ny tilstand med telefonens avtaler, eller den samme hvis ingenting er endret (så det ikke lastes opp i ett sett). */
export function withPhoneCal(state, events, now) {
  const items = packEvents(state.settings.cal ? events : [], calMode(state.settings)), old = (state.phoneCal || {}).items || [];
  if (JSON.stringify(old) === JSON.stringify(items) && (state.phoneCal || !items.length)) return state;
  return Object.assign({}, state, { phoneCal: { at: now || Date.now(), items } });
}
/** Slår valget av eller på. Det som ikke lenger er lov, fjernes med en gang, og tidspunktet gjør at fjerningen vinner i skyen. */
export function setCalShare(state, mode, now) {
  const settings = Object.assign({}, state.settings, { calPC: mode }), cal = state.phoneCal;
  return Object.assign({}, state, { settings }, cal ? { phoneCal: Object.assign({}, scrubCal(cal, mode), { at: now || Date.now() }) } : {});
}
/** Avtalene slik planDay vil ha dem (PC). */
export function calEvents(state) {
  if (calMode(state.settings) === 'off') return [];
  return ((state.phoneCal || {}).items || []).map(x => Object.assign({ date: x.d, s: x.s, e: x.e, title: x.t || 'Opptatt', src: 'Telefonen' }, x.a ? { allDay: true } : {}));
}
/** I synken: den nyeste av de to, tilpasset valget som gjelder nå. */
export const mergeCal = (a, b, settings) => scrubCal(!a ? b : !b ? a : (b.at || 0) > (a.at || 0) ? b : a, calMode(settings));
