# Dagplan – notater for Claude Code

- Expo/React Native i ren JavaScript. Ingen TypeScript, ingen react-navigation (egen fanelinje i `src/components/TabBar.js`).
- All planleggingslogikk ligger i `src/logic/plan.js` (`planDay`, `buildRows`) og er ren JS – test den uten app.
- Tilstand: `src/store.js` (context + AsyncStorage `dagplan:v1`). Alle endringer går via `A.*`-handlinger.
- Design-tokens: `src/theme.js` (Frost). Bruk `Glass`, `Chip`, `Btn`, `Sheet` fra `src/components/ui.js`.
- Animasjoner med RN `Animated` + `LayoutAnimation`. Gester med `PanResponder` (ingen Reanimated).
- APK bygges av `.github/workflows/android.yml` (npm install → expo install --fix → prebuild → gradlew assembleRelease) og publiseres under Releases.
- Språk i appen: norsk bokmål.
