// Sikkerhetskopi: hele Dagplan som én .json-fil du kan lagre i Google Disk, sende til deg selv osv.
let FS = null, Sharing = null, Picker = null;
try { FS = require('expo-file-system/legacy'); } catch (e) { FS = null; }
try { Sharing = require('expo-sharing'); } catch (e) { Sharing = null; }
try { Picker = require('expo-document-picker'); } catch (e) { Picker = null; }
import { Share } from 'react-native';
import { todayKey } from '../logic/dates';
import { strip } from '../logic/backups';

/** `key`: dagen kopien er fra (en eldre kopi beholder sin egen dato i navnet). */
export async function exportBackup(state, key) {
  const json = JSON.stringify(Object.assign({ app: 'dagplan', exported: new Date().toISOString() }, strip(state)), null, 1);
  const name = 'Dagplan-' + (key || todayKey()) + '.json';
  try {
    if (!FS || !Sharing) throw new Error('mangler');
    const uri = FS.cacheDirectory + name;
    await FS.writeAsStringAsync(uri, json);
    await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'Lagre sikkerhetskopi', UTI: 'public.json' });
    return { ok: true };
  } catch (e) {
    try { await Share.share({ title: name, message: json }); return { ok: true, text: true }; } catch (e2) { return { ok: false }; }
  }
}

/** Velg en sikkerhetskopi og returner innholdet (eller null). */
export async function pickBackup() {
  if (!Picker || !FS) return { ok: false, reason: 'mangler' };
  try {
    const r = await Picker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
    if (!r || r.canceled || !r.assets || !r.assets[0]) return { ok: false, reason: 'avbrutt' };
    const txt = await FS.readAsStringAsync(r.assets[0].uri);
    const data = JSON.parse(txt);
    if (!data || !Array.isArray(data.tasks) || !data.settings) return { ok: false, reason: 'ugyldig' };
    return { ok: true, data, tasks: data.tasks.length, habits: (data.habits || []).length, exported: data.exported || '' };
  } catch (e) { return { ok: false, reason: 'ugyldig' }; }
}
