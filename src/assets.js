// Alle bilder i appen samlet ett sted.
export const IMG = {
  bg: {
    default: require('../assets/bg/default.jpg'),
    morning: require('../assets/bg/morning.jpg'),
    evening: require('../assets/bg/evening.jpg'),
    focus: require('../assets/bg/focus.jpg'),
    light: require('../assets/bg/light.jpg'),
    warm: require('../assets/bg/warm.jpg'),
    dusk: require('../assets/bg/dusk.jpg'),
    lavender: require('../assets/bg/lavender.jpg'),
    night: require('../assets/bg/night.jpg')
  },
  // Auroraene til Glass-designet, og tonen de ender i nederst (bak fanelinja)
  glassBg: {
    day: require('../assets/glass/bg-day.jpg'), morning: require('../assets/glass/bg-morning.jpg'), evening: require('../assets/glass/bg-evening.jpg'),
    focus: require('../assets/glass/bg-focus.jpg'), night: require('../assets/glass/bg-night.jpg'), nightFocus: require('../assets/glass/bg-night-focus.jpg')
  },
  fade: require('../assets/glass/fade.png'),
  ill: {
    emptyDay: require('../assets/ill2/empty-day.webp'),
    planned: require('../assets/ill2/planned.webp'),
    allDone: require('../assets/ill2/all-done.webp'),
    focus: require('../assets/ill2/focus.webp'),
    break: require('../assets/ill2/coffee.webp'),
    streak: require('../assets/fx/flames3.webp'),
    evening: require('../assets/ill2/evening.webp'),
    review: require('../assets/ill2/trophy.webp'),
    inboxEmpty: require('../assets/ill2/inbox-empty.webp'),
    projects: require('../assets/ill2/projects.webp'),
    calendar: require('../assets/ill2/calendar.webp'),
    notifications: require('../assets/ill2/notifications.webp'),
    stats: require('../assets/ill2/stats.webp'),
    sync: require('../assets/ill2/sync.webp'),
    shared: require('../assets/ill2/shared.webp'),
    booking: require('../assets/ill2/booking.webp'),
    gift: require('../assets/ill2/gift.webp'),
    habits: require('../assets/ill2/habits.webp'),
    goal: require('../assets/ill2/goal.webp'),
    morning: require('../assets/ill2/morning.webp'),
    widgets: require('../assets/ill2/widgets.webp'),
    focusPhone: require('../assets/ill2/focus-phone.webp'),
    hourglass: require('../assets/ill2/break.webp'),
    inbox: require('../assets/ill2/inbox.webp'),
    timeline: require('../assets/ill2/timeline.webp'),
    trophy: require('../assets/ill2/trophy2.webp'),
    box: require('../assets/ill2/box.webp'),
    calMark: require('../assets/ill2/cal-mark.webp')
  },
  badge: {
    flame3: require('../assets/badge/flame-spark.webp'),
    flame7: require('../assets/badge/flame-ring.webp'),
    flame30: require('../assets/badge/flame-laurel.webp'),
    flame100: require('../assets/badge/flame-star.webp'),
    dayDone: require('../assets/badge/check-rays.webp'),
    weekDone: require('../assets/badge/check-dots.webp'),
    target: require('../assets/badge/target.webp'),
    sprout: require('../assets/badge/sprout.webp'),
    inboxZero: require('../assets/badge/inbox-zero.webp')
  },
  sparkles: require('../assets/fx/sparkles.webp'),
  confetti2: require('../assets/fx/confetti2.webp'),
  onb: [require('../assets/onb/1.jpg'), require('../assets/onb/2.jpg'), require('../assets/onb/3.jpg')],
  check: [require('../assets/fx/check1.webp'), require('../assets/fx/check2.webp'), require('../assets/fx/check3.webp'), require('../assets/fx/check4.webp')],
  flame: [require('../assets/fx/flame1.webp'), require('../assets/fx/flame2.webp'), require('../assets/fx/flame3.webp'), require('../assets/fx/flame4.webp'), require('../assets/fx/flame5.webp')],
  moon: [require('../assets/fx/moon1.webp'), require('../assets/fx/moon2.webp'), require('../assets/fx/moon3.webp'), require('../assets/fx/moon4.webp')],
  ring: require('../assets/fx/ring.webp'),
  sparkle: require('../assets/fx/sparkle.webp'),
  confetti: require('../assets/fx/confetti.webp'),
  appIcon: require('../assets/icon.png')
};

// Glass-ikoner per ikonnavn i Icon.js, tegnet for 22–44 px: ett perlemorfat, én lyskilde og én mettet figur.
// Myk firkant = kategori, runding = status/handling (hake, pluss, start), varm figur = varsel, rekke, hjerte og viktig.
// Kildefilene i assets/ic (stor størrelse) er urørt.
const ic = {
  done: require('../assets/icg/done.webp'), plus: require('../assets/icg/plus.webp'), inbox: require('../assets/icg/inbox.webp'), focus: require('../assets/icg/focus.webp'),
  stopwatch: require('../assets/icg/stopwatch.webp'), clock: require('../assets/icg/clock.webp'), calendar: require('../assets/icg/calendar.webp'), calcheck: require('../assets/icg/calcheck.webp'),
  wand: require('../assets/icg/wand.webp'), list: require('../assets/icg/list.webp'), settings: require('../assets/icg/settings.webp'), bell: require('../assets/icg/bell.webp'),
  chart: require('../assets/icg/chart.webp'), moon: require('../assets/icg/moon.webp'), flame: require('../assets/icg/flame.webp'), lunch: require('../assets/icg/lunch.webp'),
  sun: require('../assets/icg/sun.webp'), coffee: require('../assets/icg/coffee.webp'), carry: require('../assets/icg/carry.webp'), trash: require('../assets/icg/trash.webp'),
  users: require('../assets/icg/users.webp'), heart: require('../assets/icg/heart.webp'), sync: require('../assets/icg/sync.webp'), sparkle: require('../assets/icg/sparkle.webp'),
  lock: require('../assets/icg/lock.webp'), doc: require('../assets/icg/doc.webp'), flag: require('../assets/icg/flag.webp'), folder: require('../assets/icg/folder.webp'),
  leaf: require('../assets/icg/leaf.webp'), mail: require('../assets/icg/mail.webp'), drop: require('../assets/icg/drop.webp'), shoe: require('../assets/icg/shoe.webp'),
  play: require('../assets/icg/play.webp'), pause: require('../assets/icg/pause.webp'), alert: require('../assets/icg/alert.webp'), star: require('../assets/icg/star.webp'),
  split: require('../assets/icg/split.webp'), mic: require('../assets/icg/mic.webp'), hourglass: require('../assets/icg/hourglass.webp'), rain: require('../assets/icg/rain.webp'),
  wave: require('../assets/icg/wave.webp'), noise: require('../assets/icg/noise.webp'), mute: require('../assets/icg/mute.webp'), book: require('../assets/icg/book.webp'),
  phone: require('../assets/icg/phone.webp'), ball: require('../assets/icg/ball.webp'), paw: require('../assets/icg/paw.webp'), car: require('../assets/icg/car.webp'),
  home: require('../assets/icg/home.webp'), card: require('../assets/icg/card.webp'), gift: require('../assets/icg/gift.webp'), dumbbell: require('../assets/icg/dumbbell.webp'),
  bag: require('../assets/icg/bag.webp'), laptop: require('../assets/icg/laptop.webp'), plane: require('../assets/icg/plane.webp'), camera: require('../assets/icg/camera.webp'),
  music: require('../assets/icg/music.webp'), health: require('../assets/icg/health.webp'), cake: require('../assets/icg/cake.webp'), chat: require('../assets/icg/chat.webp'),
  bike: require('../assets/icg/bike.webp'), game: require('../assets/icg/game.webp'), bed: require('../assets/icg/bed.webp'),
  archive: require('../assets/icg/archive.webp'), pin: require('../assets/icg/pin.webp'), search: require('../assets/icg/search.webp'), undo: require('../assets/icg/undo.webp')
};
export const GLASS_IC = {
  alert: ic.alert, archive: ic.archive, hourglass: ic.hourglass, mic: ic.mic, mute: ic.mute, noise: ic.noise, pause: ic.pause, pin: ic.pin, play: ic.play, rain: ic.rain, search: ic.search, split: ic.split, undo: ic.undo, wave: ic.wave,
  check: ic.done, plus: ic.plus, inbox: ic.inbox, focus: ic.focus, timer: ic.stopwatch, clock: ic.clock,
  cal: ic.calendar, week: ic.calcheck, habit: ic.calcheck, wand: ic.wand, list: ic.list, settings: ic.settings,
  bell: ic.bell, chart: ic.chart, moon: ic.moon, moonStar: ic.moon, flame: ic.flame, lunch: ic.lunch, sun: ic.sun,
  coffee: ic.coffee, move: ic.carry, rotate: ic.carry, repeat: ic.sync, trash: ic.trash, users: ic.users, heart: ic.heart,
  spark: ic.sparkle, star: ic.star, lock: ic.lock, note: ic.doc, book: ic.book, flag: ic.flag, folder: ic.folder,
  leaf: ic.leaf, share: ic.mail, drop: ic.drop, run: ic.shoe, play: ic.play, pause: ic.pause, alert: ic.alert, split: ic.split,
  mic: ic.mic, hourglass: ic.hourglass, rain: ic.rain, wave: ic.wave, noise: ic.noise, mute: ic.mute
};
/** Formen i dag, 1–5, som små glasskuler (kjølig → varm). Klassisk beholder emojiene. */
export const MOOD_IMG = [require('../assets/mood/1.webp'), require('../assets/mood/2.webp'), require('../assets/mood/3.webp'), require('../assets/mood/4.webp'), require('../assets/mood/5.webp')];

export function badgeForStreak(n) {
  if (n >= 100) return IMG.badge.flame100;
  if (n >= 30) return IMG.badge.flame30;
  if (n >= 7) return IMG.badge.flame7;
  if (n >= 3) return IMG.badge.flame3;
  return null;
}

export function bgFor(tab) {
  if (tab === 'focus') return 'focus';
  const h = new Date().getHours();
  if (h >= 5 && h < 10) return 'morning';
  if (h >= 19 || h < 5) return 'evening';
  return 'default';
}

/** Glass-bakgrunn for et bakgrunnsnavn: [bilde, tonen nederst]. Valgte bakgrunner (varm, lavendel, lys) beholdes som de er. */
export function glassBg(name, dark) {
  const G = IMG.glassBg;
  if (dark) return name === 'focus' ? [G.nightFocus, '#10142A'] : [G.night, '#10142A'];
  const m = { default: [G.day, '#ECEFFB'], morning: [G.morning, '#F1EFFB'], evening: [G.evening, '#E2E3F8'], dusk: [G.evening, '#E2E3F8'], focus: [G.focus, '#E8EBFB'], night: [G.night, '#ECEFFB'] }[name];
  return m || [IMG.bg[name] || G.day, '#EEEBF8'];
}

export function flameFor(streak) {
  if (streak >= 30) return IMG.flame[4];
  if (streak >= 14) return IMG.flame[3];
  if (streak >= 7) return IMG.flame[2];
  if (streak >= 3) return IMG.flame[1];
  return IMG.flame[0];
}

// Aktivitetsikoner valgt fra tekst (src/logic/activity.js). Til egne 3D-bilder finnes, brukes nærmeste glassikon.
import { ACT_FALLBACK, activityFor } from './logic/activity';
const ACT_IMG = {
  art: require('../assets/act/art.webp'), basketball: require('../assets/act/basketball.webp'), beach: require('../assets/act/beach.webp'), bible: require('../assets/act/bible.webp'),
  bike: require('../assets/act/bike.webp'), birthday: require('../assets/act/birthday.webp'), bizztrip: require('../assets/act/bizztrip.webp'), boardgame: require('../assets/act/boardgame.webp'),
  book: require('../assets/act/book.webp'), breathe: require('../assets/act/breathe.webp'), cabin: require('../assets/act/cabin.webp'), call: require('../assets/act/call.webp'),
  camera: require('../assets/act/camera.webp'), camping: require('../assets/act/camping.webp'), canoe: require('../assets/act/canoe.webp'), car: require('../assets/act/car.webp'),
  cat: require('../assets/act/cat.webp'), chat: require('../assets/act/chat.webp'), church: require('../assets/act/church.webp'), cinema: require('../assets/act/cinema.webp'),
  clean: require('../assets/act/clean.webp'), code: require('../assets/act/code.webp'), concert: require('../assets/act/concert.webp'), cook: require('../assets/act/cook.webp'),
  dentist: require('../assets/act/dentist.webp'), doctor: require('../assets/act/doctor.webp'), dog: require('../assets/act/dog.webp'), email: require('../assets/act/email.webp'),
  family: require('../assets/act/family.webp'), fishing: require('../assets/act/fishing.webp'), floorball: require('../assets/act/floorball.webp'), football: require('../assets/act/football.webp'),
  friends: require('../assets/act/friends.webp'), gaming: require('../assets/act/gaming.webp'), garden: require('../assets/act/garden.webp'), gift: require('../assets/act/gift.webp'),
  golf: require('../assets/act/golf.webp'), groceries: require('../assets/act/groceries.webp'), gym: require('../assets/act/gym.webp'), haircut: require('../assets/act/haircut.webp'),
  handball: require('../assets/act/handball.webp'), hike: require('../assets/act/hike.webp'), hockey: require('../assets/act/hockey.webp'), holiday: require('../assets/act/holiday.webp'),
  home: require('../assets/act/home.webp'), invoice: require('../assets/act/invoice.webp'), journal: require('../assets/act/journal.webp'), kids: require('../assets/act/kids.webp'),
  laptop: require('../assets/act/laptop.webp'), laundry: require('../assets/act/laundry.webp'), letter: require('../assets/act/letter.webp'), meal: require('../assets/act/meal.webp'),
  meditate: require('../assets/act/meditate.webp'), meeting: require('../assets/act/meeting.webp'), money: require('../assets/act/money.webp'), music: require('../assets/act/music.webp'),
  package: require('../assets/act/package.webp'), padel: require('../assets/act/padel.webp'), partner: require('../assets/act/partner.webp'), party: require('../assets/act/party.webp'),
  paw: require('../assets/act/paw.webp'), pill: require('../assets/act/pill.webp'), plant: require('../assets/act/plant.webp'), podcast: require('../assets/act/podcast.webp'),
  pray: require('../assets/act/pray.webp'), presentation: require('../assets/act/presentation.webp'), restaurant: require('../assets/act/restaurant.webp'), run: require('../assets/act/run.webp'),
  shopping: require('../assets/act/shopping.webp'), shower: require('../assets/act/shower.webp'), ski: require('../assets/act/ski.webp'), sleep: require('../assets/act/sleep.webp'),
  snow: require('../assets/act/snow.webp'), study: require('../assets/act/study.webp'), swim: require('../assets/act/swim.webp'), tennis: require('../assets/act/tennis.webp'),
  theater: require('../assets/act/theater.webp'), tools: require('../assets/act/tools.webp'), train: require('../assets/act/train.webp'), travel: require('../assets/act/travel.webp'),
  trip: require('../assets/act/trip.webp'), vaccine: require('../assets/act/vaccine.webp'), video: require('../assets/act/video.webp'), videocall: require('../assets/act/videocall.webp'),
  visit: require('../assets/act/visit.webp'), volleyball: require('../assets/act/volleyball.webp'), website: require('../assets/act/website.webp'), wedding: require('../assets/act/wedding.webp'),
  work: require('../assets/act/work.webp'), write: require('../assets/act/write.webp'), xmas: require('../assets/act/xmas.webp'), yoga: require('../assets/act/yoga.webp')
};
/** Glassbilde for en tekst, eller null når ingen aktivitet kjennes igjen. */
export function actImage(text) {
  const k = activityFor(text);
  if (!k) return null;
  return ACT_IMG[k] || ic[ACT_FALLBACK[k]] || null;
}
