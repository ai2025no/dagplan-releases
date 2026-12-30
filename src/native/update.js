/* global fetch, AbortController */
// Oppdateringer, på to måter:
//  1) Automatisk (OTA): endringer i design og funksjoner lastes ned i bakgrunnen via Expo Updates og tas i bruk
//     ved neste start – uten ny APK. Krever at bygget er koblet til et Expo-prosjekt (EXPO_TOKEN i GitHub).
//  2) Ny APK: trengs når selve appskallet endres (nye systemdeler). Appen laster ned filen selv og åpner
//     Androids installasjonsdialog – Android krever fortsatt ett trykk på «Oppdater» utenfor Play Butikk.
import { Linking, Platform } from 'react-native';
import BUILD from '../build.json';

let Updates = null, FS = null, IL = null;
try { Updates = require('expo-updates'); } catch (e) { Updates = null; }
try { FS = require('expo-file-system/legacy'); } catch (e) { FS = null; }
try { IL = require('expo-intent-launcher'); } catch (e) { IL = null; }

// Kildekoden er privat – ferdige APK-er legges i et eget offentlig repo som appen kan lese uten innlogging.
export const REPO = 'ai2025no/dagplan-releases';
export const LATEST_APK = 'https://github.com/' + REPO + '/raw/main/Dagplan.apk';
export const RELEASES = 'https://github.com/' + REPO;
export const CURRENT = BUILD;

export const otaEnabled = () => { try { return !!(Updates && Updates.isEnabled); } catch (e) { return false; } };
export const runtimeNow = () => { try { return (Updates && Updates.runtimeVersion) || BUILD.runtime || null; } catch (e) { return BUILD.runtime || null; } };
export const canInstallInApp = () => !!(FS && IL && FS.cacheDirectory && FS.createDownloadResumable);

let info = null;
const subs = new Set();
export const getUpdate = () => info;
export function onUpdate(fn) { subs.add(fn); return () => subs.delete(fn); }
function emit(v) { info = v; subs.forEach(fn => fn(v)); }

let lastCheck = 0, lastOta = 0;
const MANIFEST = 'https://raw.githubusercontent.com/' + REPO + '/main/version.json';

/**
 * Ser etter nyere versjon. Returnerer { ok, newer, build, url, notes, kind } der kind er
 * 'ota' (kommer av seg selv) eller 'apk' (må installeres), eller { ok:false, reason }.
 */
export async function checkUpdate(force) {
  // På iPhone legges nye versjoner inn utenfra, appen kan ikke installere seg selv
  if (Platform.OS === 'ios') { const v = { ok: true, newer: false, build: CURRENT.build || 0, notes: [] }; emit(v); return v; }
  if (!force && Date.now() - lastCheck < 3 * 3600 * 1000 && info) return info;
  lastCheck = Date.now();
  const keep = info && info.otaReady ? { otaReady: true } : {};
  try {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tm = setTimeout(() => ctl && ctl.abort(), 9000);
    const r = await fetch(MANIFEST + '?t=' + Date.now(), { headers: { 'Cache-Control': 'no-cache' }, signal: ctl ? ctl.signal : undefined });
    clearTimeout(tm);
    if (r.status === 404) { const v = Object.assign({ ok: false, reason: 'private' }, keep); emit(v); return v; }
    if (!r.ok) { const v = Object.assign({ ok: false, reason: 'net' }, keep); emit(v); return v; }
    const j = await r.json();
    const n = Number(j.build) || 0;
    const newer = n > (CURRENT.build || 0);
    const viaOta = !!(j.ota && j.runtime && otaEnabled() && j.runtime === runtimeNow());
    const v = Object.assign({ ok: true, build: n, newer, kind: viaOta ? 'ota' : 'apk', url: j.apk || LATEST_APK, notes: (j.notes || []).slice(0, 12), date: j.date || '' }, keep);
    emit(v);
    return v;
  } catch (e) {
    const v = Object.assign({ ok: false, reason: 'net' }, keep); emit(v); return v;
  }
}

/** Henter en automatisk oppdatering hvis det finnes en. { ok, ready } – ready betyr at den er lastet ned og klar. */
export async function fetchOta(force) {
  if (!otaEnabled()) return { ok: false, ready: false };
  if (info && info.otaReady) return { ok: true, ready: true };
  if (!force && Date.now() - lastOta < 20 * 60 * 1000) return { ok: true, ready: false };
  lastOta = Date.now();
  try {
    const c = await Updates.checkForUpdateAsync();
    if (!c || !c.isAvailable) return { ok: true, ready: false };
    await Updates.fetchUpdateAsync();
    emit(Object.assign({ ok: true, newer: true, kind: 'ota', notes: [] }, info || {}, { otaReady: true }));
    return { ok: true, ready: true };
  } catch (e) { return { ok: false, ready: false }; }
}

/** Starter appen på nytt med den nedlastede oppdateringen. */
export async function restartApp() {
  try { await Updates.reloadAsync(); } catch (e) {}
}

/** Åpner APK-nedlastingen i nettleseren (reserve). */
export function openDownload(url) {
  Linking.openURL(url || LATEST_APK).catch(() => Linking.openURL(RELEASES).catch(() => {}));
}

/**
 * Laster ned APK-en i appen (med fremdrift) og åpner Androids installasjonsdialog.
 * Faller tilbake til nettleseren hvis noe ikke går.
 */
export async function downloadAndInstall(url, build, onProgress) {
  const src = url || LATEST_APK;
  if (!canInstallInApp()) { openDownload(src); return { ok: false, via: 'browser' }; }
  const dest = FS.cacheDirectory + 'Dagplan-' + (build || 'ny') + '.apk';
  try {
    try { await FS.deleteAsync(dest, { idempotent: true }); } catch (e) {}
    const dl = FS.createDownloadResumable(src, dest, {}, p => {
      if (onProgress && p && p.totalBytesExpectedToWrite > 0) onProgress(Math.min(1, p.totalBytesWritten / p.totalBytesExpectedToWrite));
    });
    const res = await dl.downloadAsync();
    if (!res || !res.uri || (res.status && res.status >= 400)) throw new Error('nedlasting');
    const info0 = await FS.getInfoAsync(res.uri);
    if (!info0.exists || (info0.size || 0) < 5 * 1024 * 1024) throw new Error('ufullstendig');
    if (onProgress) onProgress(1);
    const contentUri = await FS.getContentUriAsync(res.uri);
    await IL.startActivityAsync('android.intent.action.INSTALL_PACKAGE', { data: contentUri, flags: 1 });
    return { ok: true, via: 'app' };
  } catch (e) {
    openDownload(src);
    return { ok: false, via: 'browser' };
  }
}
