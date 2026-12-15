// Gjør Dagplan til et mål i Android-delemenyen (tekst og lenker), og legger «Legg i Dagplan»
// i menyen som dukker opp når du markerer tekst i en hvilken som helst app.
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

const SEND = {
  action: [{ $: { 'android:name': 'android.intent.action.SEND' } }],
  category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
  data: [{ $: { 'android:mimeType': 'text/plain' } }]
};
const PROCESS = {
  $: { 'android:label': 'Legg i Dagplan' },
  action: [{ $: { 'android:name': 'android.intent.action.PROCESS_TEXT' } }],
  category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
  data: [{ $: { 'android:mimeType': 'text/plain' } }]
};

module.exports = function withShareIntent(config) {
  return withAndroidManifest(config, cfg => {
    const act = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    act['intent-filter'] = act['intent-filter'] || [];
    const has = name => act['intent-filter'].some(f => (f.action || []).some(a => a.$['android:name'] === name));
    if (!has('android.intent.action.SEND')) act['intent-filter'].push(SEND);
    if (!has('android.intent.action.PROCESS_TEXT')) act['intent-filter'].push(PROCESS);
    return cfg;
  });
};
