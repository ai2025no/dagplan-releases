import { dropDemo } from '../logic/model';
// Holder telefonen i synk med skyen: henter og fletter når appen åpnes, laster opp kort tid etter endringer,
// publiserer ledige tider til booking-siden og henter inn nye bookinger som oppgaver.
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Cloud from './cloud';
import { forCloud, merge } from '../logic/merge';
import { BOOK_DEFAULTS, bookingTasks, freeWindows } from '../logic/booking';
import { makeDigest } from '../logic/digest';
import { notifyNow } from './notify';
import { DAYN, clock, fromKey, todayKey } from '../logic/dates';

const seenOss = new Set();
let ossSeeded = false;
const dayWord = k => (k === todayKey() ? 'i dag' : DAYN[fromKey(k).getDay()]);

let status = { busy: false, last: 0, error: null, user: null, oss: [], ossList: null };
const subs = new Set();
const setStatus = p => { status = Object.assign({}, status, p); subs.forEach(f => f(status)); };
export function useCloudStatus() {
  const [s, set] = useState(status);
  useEffect(() => { subs.add(set); return () => { subs.delete(set); }; }, []);
  return s;
}
let runner = null;
/** Synk nå (fra knapper i appen). */
export const syncNow = () => (runner ? runner(true) : Promise.resolve());

export function useCloud(state, events, A) {
  const ref = useRef({ state, events }); ref.current = { state, events };
  const pushed = useRef(0);
  const lastBook = useRef(0);
  const S = state ? state.settings : {};

  useEffect(() => {
    Cloud.configure(S.cloudUrl, S.cloudKey);
    Cloud.loadSession().then(u => { setStatus({ user: u }); if (u) run(true); });
    return Cloud.onAuth(u => setStatus({ user: u }));
  }, [S.cloudUrl, S.cloudKey]);

  async function run(force) {
    const st = ref.current.state;
    if (!st || !Cloud.configured() || !Cloud.currentUser() || status.busy) return;
    if (!force && st.updatedAt <= pushed.current) return;
    setStatus({ busy: true, error: null });
    try {
      const remote = await Cloud.pullState();
      let local = dropDemo(ref.current.state);
      let merged = remote && remote.data ? merge(local, remote.data) : local;
      if ((remote && remote.data) || local !== ref.current.state) {
        const marker = Date.now();
        A.cloudApply(merged, marker);
        merged = Object.assign({}, merged, { updatedAt: marker });
      }
      // E-post / snarveier → innboksen
      const inbox = await Cloud.pullInbox().catch(() => []);
      if (inbox && inbox.length) {
        A.addInboxItems(inbox);
        await Cloud.clearInbox(inbox.map(i => i.id)).catch(() => {});
        if (AppState.currentState !== 'active') notifyNow(inbox.length === 1 ? 'Lagt i innboksen' : inbox.length + ' nye i innboksen', inbox.map(i => i.title).slice(0, 3).join(' · '), { kind: 'inbox' });
      }
      // «Oss»: delte oppgaver begge veier
      await syncOss(A, ref);
      const data = forCloud(merged);
      data.digest = makeDigest(ref.current.state);
      await Cloud.pushState(data, 'telefon');
      pushed.current = Math.max(merged.updatedAt || 0, local.updatedAt || 0);
      // Booking: hent nye bookinger og publiser ledige tider (maks hvert 10. min, eller når du ber om det)
      if (force || Date.now() - lastBook.current > 600000) {
        lastBook.current = Date.now();
        const page = await Cloud.getBookingPage().catch(() => null);
        if (page && page.enabled) {
          const list = await Cloud.myBookings().catch(() => []);
          const fresh = bookingTasks(ref.current.state, (list || []).filter(b => b.status === 'ny' || b.status === 'bekreftet'));
          if (fresh.length) {
            A.importBookings(fresh);
            fresh.forEach(b => Cloud.setBooking(b.bookingId, 'hentet').catch(() => {}));
            fresh.forEach(b => notifyNow('Ny booking: ' + b.title.replace('Møte: ', ''), dayWord(b.date) + ' kl. ' + clock(b.at) + ' · ' + b.min + ' min' + (b.notes ? ' · ' + b.notes.split('\n')[0] : ''), { kind: 'booking', date: b.date }));
          }
          const cfg = Object.assign({}, BOOK_DEFAULTS, ref.current.state.settings.booking || {}, { minutes: page.minutes });
          await Cloud.saveBookingPage({ slug: page.slug, free: freeWindows(ref.current.state, ref.current.events, cfg) });
        }
      }
      setStatus({ busy: false, last: Date.now() });
    } catch (e) {
      setStatus({ busy: false, error: e.message || 'Synk feilet' });
    }
  }
  runner = run;

  // Etter endringer: vent til det roer seg, så last opp
  useEffect(() => {
    if (!state || !status.user) return undefined;
    const t = setTimeout(() => run(false), 4000);
    return () => clearTimeout(t);
  }, [state && state.updatedAt, status.user]);

  // Når appen åpnes igjen, og hvert 5. minutt mens den er åpen
  useEffect(() => {
    const sub = AppState.addEventListener('change', x => { if (x === 'active') run(true); });
    const iv = setInterval(() => { if (AppState.currentState === 'active') run(true); }, 300000);
    return () => { sub.remove(); clearInterval(iv); };
  }, []);
}

/** Oss: mine delte oppgaver lastes opp, partnerens hentes ned. Avkrysning går begge veier. */
async function syncOss(A, ref) {
  const lists = await Cloud.ossLists().catch(() => null);
  if (!lists) return;
  const L = lists[0] || null;
  if (!L) { setStatus({ oss: [], ossList: null }); return; }
  const me = Cloud.currentUser();
  const st = ref.current.state;
  const myName = st.settings.cloudName || (me.email || '').split('@')[0];
  let items = (await Cloud.ossItems([L.id]).catch(() => [])) || [];
  // Partneren har krysset av (eller av) en av mine → oppdater oppgaven min
  const byId = {};
  st.tasks.forEach(t => { byId[t.id] = t; });
  const flips = [];
  items.forEach(i => {
    const t = i.created_by === me.id && i.src ? byId[i.src] : null;
    if (t && t.oss && !!i.done !== !!t.done && new Date(i.updated_at).getTime() > (t.upd || 0)) flips.push({ id: t.id, done: !!i.done });
  });
  if (flips.length) A.ossFlips(flips);
  const after = flips.length ? Object.assign({}, st, { tasks: st.tasks.map(t => { const f = flips.find(x => x.id === t.id); return f ? Object.assign({}, t, { done: f.done }) : t; }) }) : st;
  // Last opp mine delte, fjern de som ikke er delt lenger
  const mine = after.tasks.filter(t => t.oss && !t.repeat && t.date);
  const rows = mine.map(t => ({ list_id: L.id, src: t.id, title: t.title, date: t.date, at: t.at, min: t.min, done: !!t.done, by_name: myName, updated_at: new Date(t.upd || Date.now()).toISOString() }));
  const old = items.filter(i => i.created_by === me.id && i.src && !mine.some(t => t.id === i.src));
  const changed = rows.filter(r => { const i = items.find(x => x.src === r.src && x.created_by === me.id); return !i || i.title !== r.title || i.date !== r.date || i.at !== r.at || i.min !== r.min || !!i.done !== r.done; });
  await Cloud.upsertOss(changed).catch(() => {});
  await Cloud.deleteItems(old.map(i => i.id)).catch(() => {});
  if (changed.length || old.length) items = (await Cloud.ossItems([L.id]).catch(() => items)) || items;
  // Varsle om nye ting partneren har lagt inn for i dag eller i morgen
  const theirs = items.filter(i => i.created_by !== me.id);
  if (ossSeeded) {
    theirs.filter(i => !seenOss.has(i.id) && !i.done && i.date && i.date >= todayKey()).slice(0, 3).forEach(i =>
      notifyNow((i.by_name || 'Partneren din') + ' la til i Oss', i.title + ' · ' + dayWord(i.date) + (i.at != null ? ' kl. ' + clock(i.at) : ''), { kind: 'oss', date: i.date }));
  }
  theirs.forEach(i => seenOss.add(i.id)); ossSeeded = true;
  setStatus({ oss: items, ossList: L, me: me.id });
}

/** Kryss av et punkt i Oss (fra Dag-skjermen). */
export async function ossToggle(item) {
  const next = !item.done;
  setStatus({ oss: status.oss.map(i => (i.id === item.id ? Object.assign({}, i, { done: next }) : i)) });
  try { await Cloud.updateItem(item.id, { done: next }); } catch (e) { setStatus({ oss: status.oss.map(i => (i.id === item.id ? item : i)) }); }
}
