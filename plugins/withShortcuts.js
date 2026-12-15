// Snarveier når du holder på app-ikonet: Ny oppgave, Start fokus, I morgen.
// Hver snarvei åpner appen med en dagplan://-lenke som App.js tar imot.
const { withAndroidManifest, withDangerousMod, withStringsXml, AndroidConfig } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const SHORTCUTS = [
  { id: 'ny', short: 'Ny oppgave', long: 'Legg til ny oppgave', uri: 'dagplan://new', icon: 'sc_add', d: 'M19,13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z' },
  { id: 'fokus', short: 'Start fokus', long: 'Åpne fokus', uri: 'dagplan://focus', icon: 'sc_focus', d: 'M8,5v14l11,-7z' },
  { id: 'imorgen', short: 'I morgen', long: 'Planlegg i morgen', uri: 'dagplan://tomorrow', icon: 'sc_tomorrow', d: 'M19,4h-1V2h-2v2H8V2H6v2H5C3.9,4 3,4.9 3,6v14c0,1.1 0.9,2 2,2h14c1.1,0 2,-0.9 2,-2V6C21,4.9 20.1,4 19,4zM19,20H5V9h14V20z' }
];

const vector = d => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="48dp" android:height="48dp" android:viewportWidth="48" android:viewportHeight="48">
  <path android:fillColor="#E6E8F1" android:pathData="M24,24m-22,0a22,22 0,1 1,44 0a22,22 0,1 1,-44 0" />
  <group android:translateX="12" android:translateY="12">
    <path android:fillColor="#4F5BEA" android:pathData="${d}" />
  </group>
</vector>
`;

module.exports = function withShortcuts(config) {
  const pkg = (config.android && config.android.package) || 'no.ai2025.dagplan';

  config = withStringsXml(config, c => {
    SHORTCUTS.forEach(s => {
      c.modResults = AndroidConfig.Strings.setStringItem([{ $: { name: 'sc_' + s.id + '_short', translatable: 'false' }, _: s.short }], c.modResults);
      c.modResults = AndroidConfig.Strings.setStringItem([{ $: { name: 'sc_' + s.id + '_long', translatable: 'false' }, _: s.long }], c.modResults);
    });
    return c;
  });

  config = withDangerousMod(config, ['android', async c => {
    const res = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res');
    fs.mkdirSync(path.join(res, 'xml'), { recursive: true });
    fs.mkdirSync(path.join(res, 'drawable'), { recursive: true });
    SHORTCUTS.forEach(s => fs.writeFileSync(path.join(res, 'drawable', s.icon + '.xml'), vector(s.d)));
    const xml = `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
${SHORTCUTS.map(s => `  <shortcut android:shortcutId="${s.id}" android:enabled="true" android:icon="@drawable/${s.icon}"
    android:shortcutShortLabel="@string/sc_${s.id}_short" android:shortcutLongLabel="@string/sc_${s.id}_long">
    <intent android:action="android.intent.action.VIEW" android:targetPackage="${pkg}" android:targetClass="${pkg}.MainActivity" android:data="${s.uri}" />
  </shortcut>`).join('\n')}
</shortcuts>
`;
    fs.writeFileSync(path.join(res, 'xml', 'shortcuts.xml'), xml);
    return c;
  }]);

  return withAndroidManifest(config, c => {
    const act = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults);
    act['meta-data'] = (act['meta-data'] || []).filter(m => m.$['android:name'] !== 'android.app.shortcuts')
      .concat([{ $: { 'android:name': 'android.app.shortcuts', 'android:resource': '@xml/shortcuts' } }]);
    return c;
  });
};
