// Alle bilder i appen samlet ett sted.
export const IMG = {
  bg: {
    default: require('../assets/bg/default.jpg'),
    morning: require('../assets/bg/morning.jpg'),
    evening: require('../assets/bg/evening.jpg'),
    focus: require('../assets/bg/focus.jpg')
  },
  ill: {
    emptyDay: require('../assets/ill/empty-day.webp'),
    planned: require('../assets/ill/planned.webp'),
    allDone: require('../assets/ill/all-done.webp'),
    focus: require('../assets/ill/focus.webp'),
    break: require('../assets/ill/break.webp'),
    streak: require('../assets/ill/streak.webp'),
    evening: require('../assets/ill/evening.webp'),
    review: require('../assets/ill/review.webp'),
    inboxEmpty: require('../assets/ill/inbox-empty.webp'),
    projects: require('../assets/ill/projects.webp'),
    calendar: require('../assets/ill/calendar.webp'),
    notifications: require('../assets/ill/notifications.webp')
  },
  onb: [require('../assets/onb/1.jpg'), require('../assets/onb/2.jpg'), require('../assets/onb/3.jpg')],
  check: [require('../assets/fx/check1.webp'), require('../assets/fx/check2.webp'), require('../assets/fx/check3.webp'), require('../assets/fx/check4.webp')],
  flame: [require('../assets/fx/flame1.webp'), require('../assets/fx/flame2.webp'), require('../assets/fx/flame3.webp'), require('../assets/fx/flame4.webp'), require('../assets/fx/flame5.webp')],
  moon: [require('../assets/fx/moon1.webp'), require('../assets/fx/moon2.webp'), require('../assets/fx/moon3.webp'), require('../assets/fx/moon4.webp')],
  ring: require('../assets/fx/ring.webp'),
  sparkle: require('../assets/fx/sparkle.webp'),
  confetti: require('../assets/fx/confetti.webp'),
  appIcon: require('../assets/icon.png')
};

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
