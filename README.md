# Dagplan · Frost

Elegant dagplanlegger for Android (Expo / React Native) i frostet glass-design.

## Last ned APK
Hver push til `main` bygger appen automatisk med GitHub Actions.
Ferdig fil havner under **Releases** → `Dagplan-<nr>.apk`. Åpne på telefonen, last ned og installer
(første gang: tillat «Installer ukjente apper» for nettleseren).

## Funksjoner
- **Dag**: tidslinje 08–16 med kalenderavtaler, lunsj, pauser og vaner med klokkeslett
- **Hurtiginntasting**: `Tilbud 2T #Salg !`, `Ring Per 15M kl14`, `Trening 45 minutter i morgen`,
  `Rapport 1T hver fre`, `Les 20M hverdager`, `Idé senere`, `Møte på mandag kl 9:30 1T`
- **Dra i klokkeslettet** for å endre rekkefølge – tidene regnes om live. Slipp på *I morgen*, *Innboks* eller *Slett*
- **Sveip** høyre = gjort, venstre = i morgen · **trykk/hold** = detaljer
- **Smart-plan** (viktigst først, fyller hull, energiprofil morgen/kveld), **fyll hullet**, **rullerende dag**, **buffer**, **pauser**
- **Faste tider**, **gjentakende oppgaver**, **deloppgaver**, **notater**, **prosjekter med frist**
- **Tidtaking** per oppgave + **fokus** med ring og varsel → appen lærer hvor godt du anslår tid
- **Uke**: kapasitet per dag, fordel innboks automatisk · **Innboks** · **Prosjekter** (i rute / ligger etter)
- **Vaner**: avkryssing eller teller, ukeprikker, rekker, kan legges i tidslinja
- **Innsikt**: fullført, fokustid, anslag, timer per dag/uke, tid per prosjekt, 5-ukers kart, forslag
- **Dagsavslutning** (16:00) og **Kveldsritual** (20:30) med varsler
- **Varsler**: om 5 min, glemt?, fokus ferdig, kveld og dagsavslutning
- **Widget** på hjemskjermen med dagens oppgaver – trykk for å krysse av
- **Angre** på alle flytt og slettinger · **Del** dagen eller en oppgave

## Utvikling
```bash
npm install --legacy-peer-deps
npx expo install --fix
npx expo run:android      # eller: npx expo prebuild --platform android
```
Widget, varsler og kalender krever en ekte build (ikke Expo Go).

## Struktur
- `src/logic` – parser, planlegger, modell og statistikk (ren JS)
- `src/screens` – Dag, Uke, Fokus, Vaner, Innsikt
- `src/sheets` – oppgave, innstillinger, vane, prosjekt, dagsavslutning, kveldsritual
- `src/native` – varsler, kalender, haptikk · `src/widget` – Android-widget
- `docs/MASTERLISTE.md` – prompts for bilder, ikoner, animasjoner og bakgrunner

## Gester (v2)

| Gest | Hva skjer |
|---|---|
| Trykk på oppgave | Viser mer: notater, deloppgaver, hurtigknapper |
| Dobbelttrykk | Åpner detaljer |
| Hold og dra | Flytter oppgaven – dagen planlegges om med en gang |
| Hold og slipp | Hurtigmeny (fokus, ferdig, i morgen, fast tid, slett …) |
| Sveip → / ← | Gjort / flytt til i morgen |
| Sveip vannrett på tom flate | Neste / forrige fane |
| Dra ark ned | Lukker ark og menyer |
| Sveip vannrett i oppgavearket | Neste / forrige oppgave |

Visning (☰ på Dag): Minimal, Komfort, Detaljert · Skjul fullførte · Bare oppgaver · Del dagsplanen.
Fokus husker gjenstående tid per oppgave – bytt fritt og fortsett der du slapp.

## v3

- Ark og menyer lukkes ved å dra ned hvor som helst (når innholdet står øverst).
- Fokus starter der du er: raden teller ned live, Fokus-fanen viser ring + tid (hold for pause).
- Alarm når økten er ferdig: Alarm (ringer på alarmvolum, også på lydløs), Lyd, Vibrer eller Stille. Valgfritt «5 min igjen» og halvveis.
- Etter en økt: velg pause, 5 min til eller «oppgaven er ferdig».
- Påminnelse/alarm per oppgave (ved start, 5/15/30/60 min før).
- Aksentfarge (8 valg), egen farge per vane og prosjekt, bakgrunn Auto/Dag/Morgen/Kveld.
- Vaner: kompakte rader – trykk for uke og statistikk, hold for å redigere.
- Innstillinger: arbeidsdag med glidebryter, fargede ikoner, ryddige grupper.

## v4

- Oppdateringer: appen sjekker GitHub Releases og viser «Ny versjon er klar» med endringsliste. Fast lenke til nyeste: `releases/latest/download/Dagplan.apk`. Krever at repoet er offentlig for automatisk sjekk.
- Oppgaver som går over midnatt fortsetter på neste dag («Fortsetter fra i går»), og oppgaver etter midnatt kan flyttes til i morgen med ett trykk.
- Fokus bruker hele oppgavens lengde som standard (4 t-oppgave = 4 t økt), viser t:mm:ss.
- Fokus: bla mellom dagens oppgaver (sveip/piler), «Ferdig med oppgaven» går rett til neste (autostart valgfritt).
- Dag: ny oppsummering, tidslinje med prikker, «Pågår nå»-kort, renere avkrysning, ingen «Etter arbeidstid»-støy.
- Vaner: fargetonet detaljvisning med 15-ukers aktivitetskart, 4 nøkkeltall og sterkeste ukedag.
- Innsikt: fokus siste 7 dager (farget per prosjekt) og vaner med prosent og rekker.

## Utgivelser

Bygget legges i Releases i dette (private) repoet. For at appen skal se oppdateringen kjøres
`scripts/publish-public.sh <build>`, som legger `Dagplan.apk` og `version.json` i det offentlige
repoet `ai2025no/dagplan-releases`. Appen leser `raw.githubusercontent.com/ai2025no/dagplan-releases/main/version.json`.

## v7

- Smartere planlegging: appen lærer faktisk tidsbruk (fokus, «Ta tid», dagsavslutning) og bruker den på nye oppgaver uten varighet. Forslag i oppgavearket, liste i Innsikt.
- Morgengjennomgang med sveipekort (i dag / i morgen / innboks / dropp), inkludert det som henger igjen fra tidligere dager.
- Ukesgjennomgang (søndag kveld / mandag morgen): tall mot forrige uke, arbeid per dag, prosjekter, vaner og «ikke rukket» som kan fordeles videre.
- Uke: tidslinjevisning (7 kolonner etter klokkeslett) i tillegg til kort.
- Prosjekter: prognose mot frist, timer per uke (8 uker), og «Prosjekter over tid» i Innsikt.
- Snarveier på app-ikonet (Ny oppgave, Start fokus, I morgen), «+» i widgeten og ny liten fokus-widget (2×2).
- Tale i appen (norsk) via expo-speech-recognition – trykk mikrofonen i skrivefeltet.
- Oppdatering: appen laster ned ny APK selv og åpner installasjonen. Med `EXPO_TOKEN` som secret i GitHub publiseres i tillegg
  automatiske oppdateringer (Expo Updates) som kommer uten APK så lenge appskallet (runtime) er det samme.
- Forslag fra innboksen når dagen har ledig tid.

### Automatiske oppdateringer

`scripts/ci-stamp.js` regner ut `runtime` (fingeravtrykk av native pakker og native oppsett). `eas update` publiserer koden til
kanalen `production`. Appen henter oppdateringen i bakgrunnen når runtime er lik; ellers tilbys ny APK. `package-lock.json`
bør ligge i repoet slik at runtime er stabil mellom bygg.

## v8

Tid: «Brukt tid»-ark, tidslogg per dag (rediger/legg til/slett), «Glemt å starte?», påminnelse etter 15 min pause, timepris og timeliste per prosjekt.
Planlegging: frister, «kan ikke starte før», tidsblokker, buffer-fredag, energikurve («Lær av meg»), realitetssjekk.
Oppgaver: sjekklistemaler, vedlegg (bilde/lenke), «Venter på» med purring, «Kanskje en dag», utsettelsesteller.
Fokus: dagsmål med rekke, rolig skjerm (holder skjermen på), notat til innboksen, snarvei til Ikke forstyrr, varsel på låseskjermen.
Vaner/innsikt: tallvaner med graf, humørlogg, fri-dager, månedsrapport, plan mot faktisk, energikurve, «skyves stadig på».
System/design: vane-widget, sikkerhetskopi (eksport/import), temaene Rød/Papir/Lin/Natt, lyder, feiring ved milepæler.

## v9 – synk, delte lister, booking-side, PC-versjon, «Del til Dagplan»

**Server (Supabase, gratis):**
1. Lag et prosjekt på supabase.com.
2. SQL Editor → lim inn `supabase/schema.sql` → Run.
3. Authentication → Providers → Email: slå på (kode på e-post). Under *Email Templates → Magic Link* kan du bytte `{{ .ConfirmationURL }}` med `{{ .Token }}` så e-posten viser 6-sifret kode.
4. Project Settings → API: kopier *Project URL* og *anon public*-nøkkelen. Legg dem i `src/cloud.config.js` (og `config.js` i dagplan-releases) – eller lim dem inn i appen under Innstillinger → Konto og synk → Server.

**Hva som er med:**
- **Synk telefon ↔ PC:** logg inn med kode på e-post. Hver oppgave/vane flettes for seg (nyeste endring vinner, slettinger huskes), så du kan jobbe på begge samtidig. Lyd, vibrering og fokus som går, blir på enheten.
- **Delte lister:** Uke → Lister. Lag en liste, del koden med partneren din, kryss av sammen, «Jeg tar den», kopier et punkt inn i din egen plan.
- **Booking-side:** `…/book/#ditt-navn`. Ledige tider regnes ut fra planen (kalender, faste oppgaver, tidsblokker og lunsj holdes av, med luft). Bookinger dukker opp som faste oppgaver og blir opptatt med en gang. Avlys fra appen.
- **PC-versjon:** `…/app/` – samme planleggingsmotor som appen: dagens tidslinje, ukestripe, innboks, dra oppgaver mellom dager, delte lister, tastatur (N, ←/→, T). Kan installeres som app fra nettleseren.
- **Del til Dagplan:** del en lenke eller tekst fra hvilken som helst app, eller marker tekst → «Legg i Dagplan». Havner i innboksen.

Nettsidene bygges med `scripts/build-web.sh` til dagplan-releases og publiseres med GitHub Pages (Settings → Pages → main / root).

## v10 – varsler, Oss, fokus på PC, e-post inn, ukesoppsummering

- **Varsel ved ny booking** – «Ny booking: Ola · onsdag kl. 09:45». Trykk → rett til dagen.
- **Oss – felles dag for to:** Delte lister → «Lag Oss» (partneren blir med med koden). Slå på «Del i Oss» på en oppgave, så vises den i Oss-kortet på Dag-skjermen hos partneren. Avkrysning går begge veier, og du får varsel når partneren legger inn noe nytt.
- **Fokus-timer på PC:** ▶ på en oppgave (eller tast F). Nedtelling i fanen, pause (mellomrom), +5, Ferdig logger tiden og krysser av. Lyd og nettleservarsel når tiden er ute. Overlever at siden lastes på nytt.
- **E-post → oppgaver:** Innstillinger → E-post til Dagplan → kopier skriptet til script.google.com og kjør «oppsett». Videresend til `din+dagplan@gmail.com` eller gi e-posten merket «Dagplan». Andre verktøy kan bruke `rpc/add_inbox` med nøkkelen.
- **Ukesoppsummering søndag kl. 19** på e-post fra samme skript: gjort/totalt, arbeid, fokus, vaner, prosjekter, det som ikke ble gjort, neste uke og frister.

Kjør `supabase/schema.sql` på nytt i SQL Editor (trygt å kjøre flere ganger).
