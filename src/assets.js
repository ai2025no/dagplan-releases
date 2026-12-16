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

// Glass-ikoner (3D) per ikonnavn i Icon.js. Brukes av Tile når det finnes et bilde.
const ic = {
  done: require('../assets/ic/done.webp'), plus: require('../assets/ic/plus.webp'), inbox: require('../assets/ic/inbox.webp'),
  focus: require('../assets/ic/focus.webp'), stopwatch: require('../assets/ic/stopwatch.webp'), clock: require('../assets/ic/clock.webp'),
  calendar: require('../assets/ic/calendar.webp'), wand: require('../assets/ic/wand.webp'), list: require('../assets/ic/list.webp'),
  settings: require('../assets/ic/settings.webp'), bell: require('../assets/ic/bell.webp'), chart: require('../assets/ic/chart.webp'),
  moon: require('../assets/ic/moon.webp'), flame: require('../assets/ic/flame.webp'), lunch: require('../assets/ic/lunch.webp'),
  sun: require('../assets/ic/sun.webp'), coffee: require('../assets/ic/coffee.webp'), carry: require('../assets/ic/carry.webp'),
  trash: require('../assets/ic/trash.webp'), users: require('../assets/ic/users.webp'), heart: require('../assets/ic/heart.webp'),
  sync: require('../assets/ic/sync.webp'), sparkle: require('../assets/ic/sparkle.webp'), lock: require('../assets/ic/lock.webp'),
  doc: require('../assets/ic/doc.webp'), flag: require('../assets/ic/flag.webp'), folder: require('../assets/ic/folder.webp'),
  calcheck: require('../assets/ic/calcheck.webp'), leaf: require('../assets/ic/leaf.webp'), mail: require('../assets/ic/mail.webp'),
  drop: require('../assets/ic/drop.webp'), shoe: require('../assets/ic/shoe.webp')
};
export const GLASS_IC = {
  check: ic.done, plus: ic.plus, inbox: ic.inbox, focus: ic.focus, timer: ic.stopwatch, clock: ic.clock,
  cal: ic.calendar, week: ic.calcheck, habit: ic.calcheck, wand: ic.wand, list: ic.list, settings: ic.settings,
  bell: ic.bell, chart: ic.chart, moon: ic.moon, moonStar: ic.moon, flame: ic.flame, lunch: ic.lunch, sun: ic.sun,
  coffee: ic.coffee, move: ic.carry, rotate: ic.carry, repeat: ic.sync, trash: ic.trash, users: ic.users, heart: ic.heart,
  spark: ic.sparkle, star: ic.sparkle, lock: ic.lock, note: ic.doc, book: ic.doc, flag: ic.flag, folder: ic.folder,
  leaf: ic.leaf, share: ic.mail, drop: ic.drop, run: ic.shoe
};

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

export function flameFor(streak) {
  if (streak >= 30) return IMG.flame[4];
  if (streak >= 14) return IMG.flame[3];
  if (streak >= 7) return IMG.flame[2];
  if (streak >= 3) return IMG.flame[1];
  return IMG.flame[0];
}

// Aktivitetsikoner valgt fra tekst (src/logic/activity.js). Til egne 3D-bilder finnes, brukes nærmeste glassikon.
import { activityFor } from './logic/activity';
const ACT_IMG = {}; // fylles med require('../assets/act/<nøkkel>.webp') når bildene kommer
const ACT_FALLBACK = {
  dog: 'heart', cat: 'heart', paw: 'heart', walk: 'shoe', hike: 'shoe', run: 'shoe', gym: 'shoe', yoga: 'leaf', bike: 'shoe',
  padel: 'flag', tennis: 'flag', football: 'flag', handball: 'flag', volleyball: 'flag', hockey: 'flag', floorball: 'flag',
  basketball: 'flag', golf: 'flag', ski: 'shoe', swim: 'drop', canoe: 'drop',
  birthday: 'sparkle', party: 'sparkle', gift: 'sparkle', holiday: 'sparkle', wedding: 'heart', church: 'heart', pray: 'heart',
  partner: 'heart', family: 'users', kids: 'users', visit: 'users', friends: 'users', meeting: 'users',
  cafe: 'coffee', restaurant: 'lunch', meal: 'lunch', cook: 'lunch', groceries: 'lunch',
  call: 'bell', videocall: 'users', chat: 'mail', email: 'mail', letter: 'mail', package: 'inbox', shopping: 'inbox',
  bizztrip: 'folder', travel: 'sun', trip: 'sun', cabin: 'sun', beach: 'sun', camping: 'sun', fishing: 'drop',
  invoice: 'doc', money: 'doc', presentation: 'chart', code: 'folder', website: 'folder', laptop: 'folder', work: 'folder',
  write: 'doc', study: 'doc', journal: 'doc', book: 'doc',
  boardgame: 'sparkle', gaming: 'sparkle', video: 'sparkle', cinema: 'sparkle', theater: 'sparkle', concert: 'sparkle',
  music: 'sparkle', podcast: 'sparkle', camera: 'sparkle', art: 'sparkle',
  meditate: 'leaf', breathe: 'leaf', doctor: 'heart', dentist: 'heart', pill: 'heart', haircut: 'sparkle',
  water: 'drop', sleep: 'moon', clean: 'sparkle', laundry: 'drop', shower: 'drop', plant: 'leaf', garden: 'leaf',
  tools: 'settings', car: 'settings', home: 'heart'
};
/** Glassbilde for en tekst, eller null når ingen aktivitet kjennes igjen. */
export function actImage(text) {
  const k = activityFor(text);
  if (!k) return null;
  return ACT_IMG[k] || ic[ACT_FALLBACK[k]] || null;
}
