// Vaner med flere faste tidspunkt om dagen (f.eks. tur morgen og kveld). Ren JS.
// h.times: [{ id, at, remind }] (to eller flere). h.log[dag] er fortsatt antallet, så rekker, widget og statistikk virker som før.
// h.hit[dag]: hvilke tidspunkt som er gjort. Mangler den eller stemmer ikke med antallet (krysset av fra en eldre versjon), regnes de første som gjort.
import { addDays, clock, uid } from './dates';
import { habitOn, habitSlots, isMulti } from './plan';

export { habitSlots, isMulti };
const byAt = l => l.slice().sort((a, b) => a.at - b.at);
const put = (h, key, ids) => Object.assign({}, h, { log: Object.assign({}, h.log, { [key]: ids.length }), hit: Object.assign({}, h.hit, { [key]: ids }) });

/** Kryss av (eller fjern krysset på) ett tidspunkt. */
export function setSlot(h, key, id, on) {
  const now = habitSlots(h, key).filter(x => x.done && x.id !== id).map(x => x.id);
  return put(h, key, on ? now.concat([id]) : now);
}
/** Neste som passer nå: det siste ugjorte tidspunktet som er kommet (eller kommer innen en time), ellers det første ugjorte. */
export function nextSlot(h, key, now) {
  const o = habitSlots(h, key).filter(x => !x.done);
  return (now != null && o.filter(x => x.at <= now + 60).pop()) || o[0] || null;
}
/** Setter antallet. Med tidspunkt krysses det riktige av, ellers er det en teller som før. */
export function setCount(h, key, n, now) {
  if (!isMulti(h)) return Object.assign({}, h, { log: Object.assign({}, h.log, { [key]: n }) });
  const want = Math.max(0, Math.min(h.times.length, n));
  if (want === 0) return put(h, key, []);
  let x = h;
  for (let i = 0; i < 24; i++) {
    const s = habitSlots(x, key), done = s.filter(y => y.done);
    if (done.length === want) return x === h && ((h.log || {})[key] || 0) === want ? h : put(x, key, done.map(y => y.id));
    x = done.length < want ? setSlot(x, key, nextSlot(x, key, now).id, true) : setSlot(x, key, done[done.length - 1].id, false);
  }
  return x;
}
/** Ett trykk på vanen: ett steg til, eller nullstill når alt er gjort. */
export function tickHabit(h, key, target, now) {
  const n = (h.log || {})[key] || 0, tg = target || h.target || 1, step = tg === 1 || isMulti(h) ? 1 : h.step || (tg >= 50 ? Math.round(tg / 10) : 1);
  return setCount(h, key, n >= tg ? 0 : Math.min(tg, n + step), now);
}

/** Endringen som gir vanen disse tidspunktene. Ett igjen: en vanlig vane med klokkeslett. «at» følger det første, så alt som ikke kjenner «times» fortsatt virker. */
export function timesPatch(h, times) {
  const seen = {}, T = byAt(times).filter(t => (seen[t.at] ? false : (seen[t.at] = true)));
  if (T.length < 2) return { times: null, at: T.length ? T[0].at : null, remind: T.length ? !!T[0].remind : false, target: 1, min: h.min || 30 };
  return { times: T.map(t => ({ id: t.id || uid(), at: t.at, remind: !!t.remind })), at: T[0].at, target: T.length, unit: '', step: null, min: h.min || 30 };
}
/** Kan denne vanen få flere klokkeslett? Glass, skritt og minutter er tellere, ikke avtaler med klokka. */
export const canSplit = h => isMulti(h) || (h.target || 1) === 1 || ((h.target || 1) <= 6 && (!h.unit || h.unit === 'ganger'));
const SPOTS = [480, 1200, 840, 660, 1020, 1320, 360, 540, 720, 960, 1080, 1260];
/** Et nytt tidspunkt som ikke ligger oppå et som finnes. */
export function addTime(h) {
  const T = isMulti(h) ? h.times : h.at != null ? [{ id: uid(), at: h.at, remind: !!h.remind }] : [], at = [180, 60].map(d => SPOTS.find(x => T.every(t => Math.abs(t.at - x) >= d))).find(x => x != null);
  if (at == null) return null;
  return timesPatch(h, T.concat([{ id: uid(), at, remind: T.length ? !!T[T.length - 1].remind : true }]));
}
/** «3 ganger» → tre klokkeslett. */
export function splitTarget(h) {
  const n = Math.max(2, Math.min(6, h.target || 1)), at = { 2: [480, 1200], 3: [480, 840, 1200], 4: [480, 720, 960, 1200], 5: [480, 660, 840, 1020, 1200], 6: [420, 600, 780, 960, 1140, 1320] }[n];
  return timesPatch(h, at.map(a => ({ id: uid(), at: a, remind: true })));
}

const PART = { morgen: 420, morgenen: 420, formiddag: 600, formiddagen: 600, middag: 720, ettermiddag: 900, ettermiddagen: 900, kveld: 1200, kvelden: 1200 };
/** «Tur med Kiara kl 7 og 20» og «Vitaminer morgen og kveld» → { times: [420, 1200], text: resten }, ellers null. */
export function parseTimes(text) {
  const src = ' ' + String(text || '').replace(/\s+/g, ' ').trim() + ' ', H = '\\d{1,2}(?:[:.]\\d{2})?', P = Object.keys(PART).sort((a, b) => b.length - a.length).join('|');
  const J = '(?:\\s*,\\s*(?:og\\s+)?|\\s+og\\s+)(?:kl\\.?\\s*)?';
  const m = src.match(new RegExp('\\s(?:kl\\.?|klokka|klokken)\\s*(' + H + '(?:' + J + H + ')+)(?!\\s*(?:min|minutter|minutt|t|time|timer|m|km|sider|ganger|stk)\\s)(?=\\s)', 'i'));
  const p = m ? null : src.match(new RegExp('\\s(?:om\\s+|på\\s+)?((?:' + P + ')(?:(?:\\s*,\\s*|\\s+og\\s+)(?:om\\s+)?(?:' + P + '))+)(?=\\s)', 'i'));
  if (!m && !p) return null;
  const at = m ? m[1].match(new RegExp(H, 'g')).map(x => { const [a, b] = x.split(/[:.]/); return +a * 60 + (+b || 0); }) : p[1].toLowerCase().split(/\s*,\s*|\s+og\s+/).map(x => PART[x.replace(/^om\s+/, '')]);
  const T = at.filter((x, i) => x != null && x < 1440 && at.indexOf(x) === i).sort((a, b) => a - b);
  return T.length < 2 || T.length > 6 ? null : { times: T, text: src.replace((m || p)[0], ' ').replace(/\s+/g, ' ').trim() };
}

/** Påminnelser for vaner som har bjella på, `days` dager fram: [{ key, at, id, title, body }]. Gjort og fri gir ingen. */
export function habitReminders(state, from, days) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const key = addDays(from, i);
    (state.habits || []).forEach(h => {
      if (!habitOn(h, key)) return;
      habitSlots(h, key).forEach(s => { if (s.remind && !s.done) out.push({ key, at: s.at, id: h.id, title: h.name, body: 'Kl. ' + clock(s.at) + (s.of > 1 ? ' · ' + s.n + ' av ' + s.of + ' i dag' : '') }); });
    });
  }
  return out;
}
