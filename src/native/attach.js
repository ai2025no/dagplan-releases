// Vedlegg på oppgaver: bilder (fra kamera eller galleri) og lenker.
import { Linking } from 'react-native';
let IP = null, FS = null;
try { IP = require('expo-image-picker'); } catch (e) { IP = null; }
try { FS = require('expo-file-system/legacy'); } catch (e) { FS = null; }

/** Velg eller ta et bilde. Kopieres til appens egen mappe så det ikke forsvinner. */
export async function pickImage(camera) {
  if (!IP) return null;
  try {
    if (camera) { const p = await IP.requestCameraPermissionsAsync(); if (!p.granted) return null; }
    const opts = { mediaTypes: ['images'], quality: 0.7, allowsEditing: false };
    const r = camera ? await IP.launchCameraAsync(opts) : await IP.launchImageLibraryAsync(opts);
    if (!r || r.canceled || !r.assets || !r.assets[0]) return null;
    let uri = r.assets[0].uri;
    if (FS && FS.documentDirectory) {
      const dir = FS.documentDirectory + 'vedlegg/';
      try { await FS.makeDirectoryAsync(dir, { intermediates: true }); } catch (e) {}
      const dest = dir + Date.now() + '.jpg';
      try { await FS.copyAsync({ from: uri, to: dest }); uri = dest; } catch (e) {}
    }
    return { type: 'image', uri, w: r.assets[0].width, h: r.assets[0].height, at: Date.now() };
  } catch (e) { return null; }
}

export function openLink(url) {
  const u = /^[a-z]+:\/\//i.test(url) ? url : 'https://' + url;
  Linking.openURL(u).catch(() => {});
}
