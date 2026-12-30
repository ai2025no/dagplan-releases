// Kjøres i GitHub Actions før prebuild.
// Stempler build-nummer og endringsliste inn i appen, og regner ut «runtime»: et fingeravtrykk av alt som ligger
// i selve APK-en (native pakker og native oppsett). Automatiske oppdateringer sendes bare til APK-er med samme runtime,
// så ny kode aldri havner på et appskall den ikke passer til.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const b = Number(process.env.BUILD || 0);
const notes = (process.env.MSG || '').split('\n').filter(l => /^\s*-\s+/.test(l)).map(l => l.replace(/^\s*-\s+/, '').trim()).slice(0, 12);
const app = JSON.parse(fs.readFileSync('app.json', 'utf8'));

const h = crypto.createHash('sha1');
const pk = [];
const NATIVE = /^(react|react-native|expo|expo-[\w-]+|react-native-[\w-]+|@expo\/[\w.-]+|@react-native\/[\w.-]+|@react-native-[\w-]+\/[\w.-]+)$/;
for (const d of fs.readdirSync('node_modules')) {
  const names = d.startsWith('@') ? fs.readdirSync(path.join('node_modules', d)).map(x => d + '/' + x) : [d];
  for (const name of names) {
    if (!NATIVE.test(name)) continue;
    try { pk.push(name + '@' + JSON.parse(fs.readFileSync(path.join('node_modules', name, 'package.json'), 'utf8')).version); } catch (e) {}
  }
}
pk.sort();
h.update(pk.join('\n'));
const native = JSON.parse(JSON.stringify(app.expo));
['version', 'extra', 'updates', 'runtimeVersion', 'owner'].forEach(k => delete native[k]);
if (native.android) delete native.android.versionCode;
delete native.ios; // iPhone-bygget lages for seg
h.update(JSON.stringify(native));
if (fs.existsSync('plugins')) for (const f of fs.readdirSync('plugins').sort()) h.update(fs.readFileSync(path.join('plugins', f)));
for (const f of ['icon.png', 'adaptive-icon.png', 'adaptive-bg.png', 'monochrome-icon.png', 'splash-icon.png', 'notification-icon.png', 'widget-preview.png', 'widget-focus-preview.png']) {
  try { h.update(fs.readFileSync(path.join('assets', f))); } catch (e) {}
}
const runtime = 'r' + h.digest('hex').slice(0, 12);

const pid = app.expo.extra && app.expo.extra.eas && app.expo.extra.eas.projectId;
app.expo.version = '1.' + b + '.0';
app.expo.android.versionCode = b;
if (app.expo.ios) app.expo.ios.buildNumber = String(b);
app.expo.runtimeVersion = runtime;
app.expo.updates = pid
  ? { url: 'https://u.expo.dev/' + pid, requestHeaders: { 'expo-channel-name': 'production' }, checkAutomatically: 'ON_LOAD', fallbackToCacheTimeout: 0 }
  : { enabled: false };
fs.writeFileSync('app.json', JSON.stringify(app, null, 2));

const info = { build: b, sha: (process.env.SHA || '').slice(0, 7), date: new Date().toISOString().slice(0, 10), notes, runtime, ota: !!pid };
fs.writeFileSync('src/build.json', JSON.stringify(info, null, 2));
console.log(JSON.stringify(info, null, 2));
console.log(pk.length + ' native pakker i fingeravtrykket · Expo-prosjekt: ' + (pid || 'ikke koblet (ingen EXPO_TOKEN)'));
