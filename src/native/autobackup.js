// Automatiske kopier på telefonen. De ligger som filer i appens egen mappe, ikke i AsyncStorage:
// der er det bare plass til noen få MB til sammen, og planen selv trenger den plassen.
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { todayKey } from '../logic/dates';
import { beforeName, dayName, readName, strip, summary, toDelete, valid, worthSaving } from '../logic/backups';

let FS = null;
try { FS = require('expo-file-system/legacy'); } catch (e) { FS = null; }
const dir = () => FS.documentDirectory + 'kopier/';
const ready = () => !!(FS && FS.documentDirectory);
const INDEX = 'innhold.json';

// Én om gangen, så to skrivinger ikke går i beina på hverandre
let chain = Promise.resolve();
const queued = fn => (...a) => { const r = chain.then(() => fn(...a)); chain = r.catch(() => {}); return r; };

async function names() {
  await FS.makeDirectoryAsync(dir(), { intermediates: true }).catch(() => {});
  return (await FS.readDirectoryAsync(dir())).filter(n => readName(n));
}
async function index() { try { return JSON.parse(await FS.readAsStringAsync(dir() + INDEX)) || {}; } catch (e) { return {}; } }

async function write_(state, name) {
  if (!ready() || !worthSaving(state)) return false;
  try {
    const all = await names(), json = JSON.stringify(strip(state)), tmp = dir() + 'ny.tmp';
    // Skriv ferdig først, bytt så navn: blir appen stoppet midt i, er den gamle kopien fortsatt hel
    await FS.writeAsStringAsync(tmp, json);
    await FS.deleteAsync(dir() + name, { idempotent: true });
    await FS.moveAsync({ from: tmp, to: dir() + name });
    const old = toDelete(all.filter(n => n !== name).concat([name]), todayKey());
    for (const n of old) await FS.deleteAsync(dir() + n, { idempotent: true });
    const ix = await index(), keep = {};
    all.concat([name]).forEach(n => { if (old.indexOf(n) < 0 && ix[n]) keep[n] = ix[n]; });
    keep[name] = Object.assign(summary(state), { size: json.length });
    await FS.writeAsStringAsync(dir() + INDEX, JSON.stringify(keep));
    return true;
  } catch (e) { return false; }
}
/** Dagens kopi: tas første gang appen er åpen en ny dag. Finnes den, gjøres ingenting. */
export const copyToday = queued(async state => {
  if (!ready()) return false;
  try { const n = dayName(todayKey()); if ((await names()).indexOf(n) >= 0) return false; return write_(state, n); } catch (e) { return false; }
});
/** Rett før noe som bytter ut alt (gjenoppretting, tøm appen). */
export const copyBefore = queued(state => write_(state, beforeName(Date.now())));

/** Kopiene som finnes, nyeste først: [{ name, kind, key, at, tasks, open, habits, projects }] */
export const listCopies = queued(async () => {
  if (!ready()) return [];
  try {
    const all = await names(), ix = await index(), out = [];
    for (const n of all) {
      let m = ix[n];
      if (!m) { try { m = summary(JSON.parse(await FS.readAsStringAsync(dir() + n))); m.at = 0; } catch (e) { continue; } }
      out.push(Object.assign({ name: n }, m, readName(n)));
    }
    return out.sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : (b.at || b.ts) - (a.at || a.ts)));
  } catch (e) { return []; }
});
/** Innholdet i en kopi, eller null hvis den ikke kan leses. */
export const readCopy = queued(async name => {
  try { const d = JSON.parse(await FS.readAsStringAsync(dir() + name)); return valid(d) ? d : null; } catch (e) { return null; }
});
/** Den nyeste kopien som lar seg lese. Brukes når planen selv ikke kan leses. */
export async function latestCopy() {
  for (const c of await listCopies()) { const d = await readCopy(c.name); if (d) return d; }
  return null;
}

/** Tar dagens kopi litt etter at appen er åpnet, og når det blir ny dag mens den står åpen. */
export function useAutoBackup(state) {
  const ref = useRef(state); ref.current = state;
  const on = !!(state && state.onboarded);
  useEffect(() => {
    if (!on || !ready()) return undefined;
    let day = null;
    const run = async () => { const t = todayKey(); if (day === t || !worthSaving(ref.current)) return; day = t; await copyToday(ref.current); };
    const tm = setTimeout(run, 3000), iv = setInterval(run, 600000);
    const sub = AppState.addEventListener('change', x => { if (x === 'active') setTimeout(run, 1500); });
    return () => { clearTimeout(tm); clearInterval(iv); sub.remove(); };
  }, [on]);
}
