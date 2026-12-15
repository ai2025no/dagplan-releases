# Masterliste – bilder, ikoner, animasjoner og bakgrunner (Frost)

Kopier promptene rett inn i Midjourney, Ideogram, Flux eller ChatGPT-bilder. De er på engelsk fordi det gir best resultat.
Lagre filene med navnet som står i parentes, i mappen som står under hver del. Da kan Claude Code koble dem rett inn.

**Felles stil (lim inn bak hver illustrasjon):**
```
, made of frosted translucent glass, soft iridescent pastel refractions in peach #FFB8A3, lilac #B7A4FF and sky blue #8ED6FF, gentle studio lighting, minimal 3D render, centered, lots of empty space, transparent background, no text
```

---

## 1. Bakgrunner → `assets/backgrounds/`
1. **Standard** (`frost-default.png`, 1290×2796)
```
Soft abstract wallpaper, three large out-of-focus color orbs in peach #FFB8A3, lilac #B7A4FF and sky blue #8ED6FF floating on pale blue-grey #E6E8F1, silky smooth gradients, very fine film grain, calm and premium, iOS aesthetic, no objects, no text, portrait 9:19.5
```
2. **Morgen** (`frost-morning.png`) – brukes før kl. 10
```
Soft abstract wallpaper, warm sunrise palette, large blurred orbs of apricot, pale gold and blush pink on warm off-white, silky gradients, fine grain, airy and hopeful, no objects, no text, portrait 9:19.5
```
3. **Kveld** (`frost-evening.png`) – brukes etter kl. 19 og i kveldsritualet
```
Soft abstract wallpaper, dusk palette, large blurred orbs of deep lavender, indigo #4F5BEA and muted rose on soft grey-violet, silky gradients, fine grain, calm and sleepy, no objects, no text, portrait 9:19.5
```
4. **Fokus** (`frost-focus.png`) – bak fokusringen
```
Minimal abstract wallpaper, one single large soft glowing orb of periwinkle blue in the center on pale grey, extremely smooth gradient, meditative, lots of negative space, no text, portrait 9:19.5
```
5. **Widget** (`widget-bg.png`, 1000×700, avrundede hjørner)
```
Frosted glass panel texture, very subtle pastel peach and lilac glow in one corner, mostly near-white #F4F5FB, clean and minimal, no objects, no text, 10:7
```

## 2. Illustrasjoner til øyeblikk → `assets/illustrations/` (1024×1024 PNG, gjennomsiktig)
Lim **felles stil** bak hver linje.
| Fil | Når | Motiv |
|---|---|---|
| `empty-day.png` | Dag uten oppgaver | `A small sun rising over a calm, empty horizon line` |
| `planned.png` | Etter «Planlegg dagen» | `Neatly stacked rounded blocks of different heights forming a gentle staircase like a day timeline, one block glowing softly` |
| `all-done.png` | Alt krysset av | `A single bold checkmark resting on a soft round pedestal, quiet sense of accomplishment` |
| `focus.png` | Fokus-skjermen | `A minimal hourglass with fine luminous sand falling, perfectly symmetrical, still and meditative` |
| `break.png` | Pause | `A steaming cup of tea on a small saucer, soft curling steam` |
| `streak.png` | 7 dager på rad med en vane | `Seven small sprouts in a row, each slightly taller than the last, the seventh with a tiny flower` |
| `evening.png` | Kveldsritual | `A crescent moon above a folded paper note with three short lines on it, cozy evening calm` |
| `review.png` | Dagsavslutning | `A small flag planted on top of a gentle rounded hill, sense of arrival` |
| `inbox-empty.png` | Tom innboks | `An open empty tray with a single feather resting in it, light and calm` |
| `projects.png` | Ingen prosjekter | `Three nested folders slightly fanned out, one with a small glowing tab` |
| `calendar.png` | Spør om kalendertilgang | `A minimal calendar page with two soft rounded blocks marked on it` |
| `notifications.png` | Spør om varsler | `A small bell with a soft ring of light around it` |

## 3. Onboarding (3 skjermer) → `assets/onboarding/` (1290×1600)
```
1) Hero image: a phone-sized frosted glass card floating with a short list of tasks and time labels, a hand-drawn sparkle above it, pastel orbs behind, premium product render, no readable text
2) Hero image: frosted glass timeline blocks rearranging themselves, motion trails suggesting drag and drop, pastel orbs behind, no readable text
3) Hero image: a frosted glass home-screen widget and a soft notification bubble floating side by side, pastel orbs behind, no readable text
```
Tekst til skjermene: «Skriv det kort – 2T, 15M, kl14» · «Dra, og dagen planlegger seg selv» · «Alltid på hjemskjermen».

## 4. App-ikon → `assets/` (1024×1024)
Det ligger allerede et ikon i appen. Vil du ha et sterkere:
```
iOS app icon, a frosted glass rounded square floating over soft peach, lilac and sky-blue blurred orbs, a bold dark checkmark inside with a small periwinkle dot at its foot, glossy edge highlight, centered, no text, 1024x1024
```
Varianter: **mørk** (`icon-dark.png`, samme motiv på nesten svart #07080B), **tonet** (`icon-mono.png`, kun hvit hake på gjennomsiktig).
Android adaptive: lag forgrunnen (hake + glassflis) på gjennomsiktig bakgrunn, innenfor midterste 66 %.

## 5. Ikoner
Appen har egne strek-ikoner (`src/components/Icon.js`, strek 1.9, runde ender). Vil du bytte til et ferdig sett:
installer `lucide-react-native` og bruk disse: sun, calendar-days, target, repeat, bar-chart-3, check, play, pause, plus, sliders-horizontal,
share, inbox, folder, mic, timer, sticky-note, list-checks, lock, rotate-ccw, flag, wand-sparkles, sparkles, bell, trash-2, arrow-right, star, coffee, droplet, dumbbell, book-open, moon.

## 6. Animasjoner → `assets/lottie/` (Lottie JSON, bruk `lottie-react-native`)
Gi disse til en motion-designer eller LottieFiles AI:
```
check-burst.json – Checkmark draws itself inside a circle that fills from the center, four tiny sparks burst outward, 700 ms, periwinkle #4F5BEA, no loop
plan-sparkle.json – Sparkle icon bursts into four small stars that settle back into one, 800 ms, for the plan-my-day button
streak-flame.json – Flame grows from small to tall in three steps with a gentle flicker loop, for habit streaks
evening-moon.json – Moon rises and a paper note unfolds, 1.2 s, for the evening ritual
focus-breath.json – Soft circle that expands and contracts slowly like breathing, 4 s loop, for breaks
all-done.json – Subtle confetti of small frosted glass shapes falling and fading, 1.5 s, no loop
```

## 7. Lyder (valgfritt) → `assets/sounds/`
Korte, myke lyder (under 300 ms): `check.mp3` (lett «tikk»), `done.mp3` (to toner opp), `focus-end.mp3` (myk klokke).
Kilder: Pixabay eller Freesound (sjekk lisens).

## 8. Prompt til Claude Code når filene er lagt inn
```
Jeg har lagt bilder i assets/backgrounds, assets/illustrations, assets/onboarding og assets/lottie (se docs/MASTERLISTE.md).
Koble dem inn i Dagplan:
- Background i src/components/ui.js: bruk frost-morning/default/evening etter klokkeslett, frost-focus på Fokus-skjermen.
- Tomme tilstander og bannere: vis riktig illustrasjon (empty-day, all-done, inbox-empty, projects, evening, review, streak, break).
- Lag en onboarding på 3 skjermer første gang appen åpnes, med tillatelse til varsler og kalender på slutten.
- Bruk lottie-react-native for check-burst når en oppgave krysses av, plan-sparkle på «Planlegg dagen», streak-flame på vaner, all-done når alt er gjort.
- Hold Frost-tokens i src/theme.js og eksisterende animasjoner. Ikke endre logikken i src/logic.
```
