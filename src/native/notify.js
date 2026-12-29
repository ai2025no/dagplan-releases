import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { addDays, clock, todayKey } from '../logic/dates';
import { planDay, wrapAt, wrapOn } from '../logic/plan';
import { habitReminders } from '../logic/habits';

try {
  Notifications.setNotificationHandler({
    handleNotification: async n => {
      const d = (n && n.request && n.request.content && n.request.content.data) || {};
      const loud = d.kind === 'focus' || d.kind === 'alarm';
      return { shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: loud, shouldSetBadge: false };
    }
  });
} catch (e) {}

const TT = Notifications.SchedulableTriggerInputTypes || {};
const CH = 'dagplan';
// DATE-utløser = eksakt alarm (setExactAndAllowWhileIdle). «alarmClock» brukes for ekte alarmer der biblioteket støtter det.
const atDate = (d, ch, alarm) => Object.assign({ type: TT.DATE || 'date', date: d, channelId: ch || CH }, alarm ? { delivery: 'alarmClock' } : {});
const inSecExact = (sec, ch, alarm) => atDate(new Date(Date.now() + Math.max(1, Math.round(sec)) * 1000), ch, alarm);

// Egne kanaler for fokus og alarmer. Android låser lyd/viktighet per kanal, så hver modus får sin egen.
export const FOCUS_CH = { alarm: 'fokus-alarm', sound: 'fokus-lyd', vibrate: 'fokus-vibrer', silent: 'fokus-stille' };
const TASK_ALARM = 'oppgave-alarm';
const LONG_VIB = [0, 500, 250, 500, 250, 800];
const daily = (h, m) => ({ type: TT.DAILY || 'daily', hour: h, minute: m, channelId: CH });
const weekly = (weekday, h, m) => ({ type: TT.WEEKLY || 'weekly', weekday, hour: h, minute: m, channelId: CH });
const inSec = (s, ch) => ({ type: TT.TIME_INTERVAL || 'timeInterval', seconds: Math.max(1, Math.round(s)), channelId: ch || CH });

// Varsler legges inn og fjernes i kø. Uten kø kunne en «fjern» som var i gang, ta med seg et varsel som nettopp ble lagt inn.
let chain = Promise.resolve();
const queued = fn => (...a) => { const r = chain.then(() => fn(...a)); chain = r.catch(() => {}); return r; };

export async function initNotifications() {
  try {
    if (Platform.OS === 'android') {
      const I = Notifications.AndroidImportance;
      const U = Notifications.AndroidAudioUsage || {};
      const CT = Notifications.AndroidAudioContentType || {};
      const alarmAudio = U.ALARM != null ? { usage: U.ALARM, contentType: CT.SONIFICATION, flags: { enforceAudibility: true, requestHardwareAudioVideoSynchronization: false } } : undefined;
      await Notifications.setNotificationChannelAsync(CH, { name: 'Dagplan', importance: I.HIGH, vibrationPattern: [0, 120, 80, 120], lightColor: '#4F5BEA' });
      await Notifications.setNotificationChannelAsync(FOCUS_CH.alarm, { name: 'Fokus – alarm', description: 'Ringer som en alarm når fokusøkten er ferdig, også i stillemodus', importance: I.MAX, sound: 'default', vibrationPattern: LONG_VIB, enableVibrate: true, bypassDnd: true, audioAttributes: alarmAudio, lockscreenVisibility: 1 });
      await Notifications.setNotificationChannelAsync(FOCUS_CH.sound, { name: 'Fokus – varsel med lyd', importance: I.HIGH, sound: 'default', vibrationPattern: [0, 250, 150, 250], enableVibrate: true });
      await Notifications.setNotificationChannelAsync(FOCUS_CH.vibrate, { name: 'Fokus – bare vibrasjon', importance: I.HIGH, sound: null, vibrationPattern: LONG_VIB, enableVibrate: true });
      await Notifications.setNotificationChannelAsync(FOCUS_CH.silent, { name: 'Fokus – stille', importance: I.LOW, sound: null, enableVibrate: false });
      await Notifications.setNotificationChannelAsync(TASK_ALARM, { name: 'Oppgave – alarm', description: 'Påminnelser du har satt som alarm', importance: I.MAX, sound: 'default', vibrationPattern: LONG_VIB, enableVibrate: true, bypassDnd: true, audioAttributes: alarmAudio, lockscreenVisibility: 1 });
    }
    const p = await Notifications.getPermissionsAsync();
    if (p.status !== 'granted') { const q = await Notifications.requestPermissionsAsync(); return q.status === 'granted'; }
    return true;
  } catch (e) { return false; }
}

function dateAt(key, min) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 0, min, 0);
}

/** Planlegger alle varsler på nytt (unntatt en pågående fokusøkt). */
export const rescheduleAll = queued(rescheduleAll_);
async function rescheduleAll_(state, events) {
  try {
    const list = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of list) {
      const kind = n.content && n.content.data && n.content.data.kind;
      if (kind !== 'focus') await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
    const S = state.settings;
    if (wrapOn(S)) {
      const at = wrapAt(S);
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Rund av dagen', body: 'Hva ble gjort, hva skjer med resten, og hva er viktigst i morgen?', data: { kind: 'review' } },
        trigger: daily(Math.floor(at / 60), at % 60)
      });
    }
    if (S.morning !== false) {
      const at = Math.max(300, S.start - 15);
      await Notifications.scheduleNotificationAsync({
        content: { title: 'God morgen', body: 'Gå gjennom dagen på ett minutt – sveip: gjør i dag eller flytt.', data: { kind: 'morning' } },
        trigger: daily(Math.floor(at / 60), at % 60)
      });
    }
    if (S.weekReview !== false) {
      const at = S.weekReviewAt || 1080;
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Ukesgjennomgang', body: 'Se uka som gikk og flytt resten videre.', data: { kind: 'weekReview' } },
        trigger: weekly(1, Math.floor(at / 60), at % 60)
      });
    }
    // Venter på svar: påminnelse om å purre etter noen dager
    (state.tasks || []).filter(t => t.waiting && !t.done).slice(0, 20).forEach(t => {
      const due = (t.waiting.since || Date.now()) + (S.waitDays || 3) * 86400000;
      const d = new Date(Math.max(due, Date.now() + 60000)); d.setHours(10, 0, 0, 0);
      if (d.getTime() < Date.now() + 60000) d.setDate(d.getDate() + 1);
      Notifications.scheduleNotificationAsync({ content: { title: 'Purre på svar?', body: t.title + (t.waiting.who ? ' · venter på ' + t.waiting.who : ''), data: { kind: 'task', id: t.id } }, trigger: atDate(d) }).catch(() => {});
    });
    const now = Date.now();
    let count = 0;
    // Påminnelser du har satt på enkeltoppgaver (en uke fram)
    for (let i = 0; i < 7; i++) {
      const key = addDays(todayKey(), i);
      if (!state.tasks.some(t => t.date === key && t.remind != null && !t.done) && !state.tasks.some(t => t.repeat && t.remind != null)) continue;
      const P = planDay(state, key, { events });
      for (const t of P.placed) {
        const src = t.remind != null ? t : (t.tplId ? state.tasks.find(x => x.id === t.tplId) : null);
        if (t.done || !src || src.remind == null || count > 50) continue;
        const d = dateAt(key, t.s - src.remind);
        if (d.getTime() <= now + 15000) continue;
        await Notifications.scheduleNotificationAsync({
          content: { title: (src.alarm ? '⏰ ' : '') + (src.remind ? 'Om ' + src.remind + ' min: ' : 'Nå: ') + t.title, body: clock(t.s) + '–' + clock(t.e) + ' · trykk for å åpne', sound: src.alarm ? 'default' : undefined, data: { kind: src.alarm ? 'alarm' : 'task', id: t.id, date: key } },
          trigger: atDate(d, src.alarm ? TASK_ALARM : CH, !!src.alarm)
        });
        count++;
      }
    }
    // Vaner med bjella på: ett varsel per klokkeslett, en uke fram
    for (const r of habitReminders(state, todayKey(), 7).slice(0, 60)) {
      const d = dateAt(r.key, r.at);
      if (d.getTime() <= now + 15000) continue;
      await Notifications.scheduleNotificationAsync({ content: { title: r.title, body: r.body, data: { kind: 'habit', id: r.id, date: r.key } }, trigger: atDate(d) });
    }
    for (const key of [todayKey(), addDays(todayKey(), 1)]) {
      if (((state.days || {})[key] || {}).off) continue; // fri: ingen mas
      const P = planDay(state, key, { events });
      for (const t of P.placed) {
        // Oppgaver uten fast tid flytter seg med klokka, så et varsel ville kommet på feil tid
        if (t.done || t.at == null || count > 50 || t.remind != null) continue;
        if (S.soon) {
          const d = dateAt(key, t.s - 5);
          if (d.getTime() > now + 30000) {
            await Notifications.scheduleNotificationAsync({ content: { title: 'Om 5 min: ' + t.title, body: clock(t.s) + ' · trykk for å starte fokus', data: { kind: 'task', id: t.id, date: key } }, trigger: atDate(d) });
            count++;
          }
        }
        if (S.forgot) {
          const d = dateAt(key, t.e + 5);
          if (d.getTime() > now + 30000) {
            await Notifications.scheduleNotificationAsync({ content: { title: 'Glemt noe?', body: t.title + ' skulle vært ferdig ' + clock(t.e) + '.', data: { kind: 'task', id: t.id, date: key } }, trigger: atDate(d) });
            count++;
          }
        }
      }
    }
  } catch (e) {}
}

let focusIds = [];
/**
 * Planlegger varsler for en fokusøkt: ferdig (alarm/lyd/vibrasjon/stille), og valgfritt halvveis og «5 min igjen».
 * opts: { mode, half, five, total }
 */
export const scheduleFocusNotice = queued(scheduleFocusNotice_);
async function scheduleFocusNotice_(sec, title, body, opts) {
  const o = opts || {};
  try {
    await cancelFocusNotice_();
    const ch = FOCUS_CH[o.mode] || FOCUS_CH.sound;
    const loud = o.mode === 'alarm' || o.mode === 'sound';
    focusIds.push(await Notifications.scheduleNotificationAsync({
      content: { title: (o.mode === 'alarm' ? '⏰ ' : '') + title, body, sound: loud ? 'default' : undefined, priority: o.mode === 'alarm' ? 'max' : 'high', data: { kind: 'focus', sub: 'end' } },
      trigger: inSecExact(sec, ch, o.mode === 'alarm')
    }));
    const quiet = o.mode === 'silent' ? FOCUS_CH.silent : FOCUS_CH.vibrate;
    if (o.half && o.total && sec > o.total / 2 + 30) {
      focusIds.push(await Notifications.scheduleNotificationAsync({ content: { title: 'Halvveis', body: Math.round(o.total / 120) + ' min igjen · ' + body, data: { kind: 'focus', sub: 'half' } }, trigger: inSecExact(sec - o.total / 2, quiet) }));
    }
    if (o.five && sec > 330) {
      focusIds.push(await Notifications.scheduleNotificationAsync({ content: { title: '5 minutter igjen', body, data: { kind: 'focus', sub: 'five' } }, trigger: inSecExact(sec - 300, quiet) }));
    }
  } catch (e) {}
}
export const cancelFocusNotice = queued(cancelFocusNotice_);
async function cancelFocusNotice_() {
  const ids = focusIds; focusIds = [];
  for (const id of ids) { try { await Notifications.cancelScheduledNotificationAsync(id); } catch (e) {} }
  // Også varsler fra før appen ble startet på nytt
  try {
    const list = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of list) { if (n.content && n.content.data && n.content.data.kind === 'focus' && n.content.data.sub !== 'test') await Notifications.cancelScheduledNotificationAsync(n.identifier); }
  } catch (e) {}
}
/** Test av alarmen slik den høres ut når en fokusøkt er ferdig. */
export async function testFocusAlarm(mode) {
  try {
    await initNotifications();
    await Notifications.scheduleNotificationAsync({ content: { title: (mode === 'alarm' ? '⏰ ' : '') + 'Slik høres fokus-alarmen ut', body: 'Endre lyd under Fokus → Alarm.', sound: mode === 'alarm' || mode === 'sound' ? 'default' : undefined, data: { kind: 'focus', sub: 'test' } }, trigger: inSec(3, FOCUS_CH[mode] || FOCUS_CH.sound) });
  } catch (e) {}
}
export async function testNotification() {
  try {
    await initNotifications();
    await Notifications.scheduleNotificationAsync({ content: { title: 'Dagplan', body: 'Varsler fungerer. Du hører fra meg før neste oppgave.', data: { kind: 'test' } }, trigger: inSec(2) });
  } catch (e) {}
}
export function onNotificationOpen(cb) {
  try {
    const sub = Notifications.addNotificationResponseReceivedListener(r => {
      const data = (r && r.notification && r.notification.request && r.notification.request.content && r.notification.request.content.data) || {};
      cb(data);
    });
    return () => sub.remove();
  } catch (e) { return () => {}; }
}

// ---- Pause-påminnelse: «Fortsette med X?» når fokus har stått på pause en stund ----
let nudgeId = null;
export const scheduleNudge = queued(scheduleNudge_);
async function scheduleNudge_(title, min) {
  try {
    await cancelNudge_();
    nudgeId = await Notifications.scheduleNotificationAsync({
      content: { title: 'Fortsette med ' + title + '?', body: 'Fokus har stått på pause i ' + (min || 15) + ' minutter. Trykk for å fortsette.', data: { kind: 'focus', sub: 'nudge' } },
      trigger: inSec((min || 15) * 60)
    });
  } catch (e) {}
}
export const cancelNudge = queued(cancelNudge_);
async function cancelNudge_() {
  const id = nudgeId; nudgeId = null;
  if (id) { try { await Notifications.cancelScheduledNotificationAsync(id); } catch (e) {} }
}

// ---- Løpende varsel på låseskjermen mens fokus går ----
const ONGOING = 'dagplan-fokus-pagar';
export async function showOngoing(title, body) {
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: ONGOING,
      content: { title, body, sticky: true, autoDismiss: false, priority: 'low', data: { kind: 'focus', sub: 'ongoing' } },
      trigger: null
    });
  } catch (e) {}
}
export async function hideOngoing() {
  try { await Notifications.dismissNotificationAsync(ONGOING); } catch (e) {}
}

// ---- Øyeblikkelige varsler fra synk: ny booking, nytt i «Oss», e-post inn i innboksen ----
export async function notifyNow(title, body, data) {
  try {
    await initNotifications();
    await Notifications.scheduleNotificationAsync({ content: { title, body, data: data || {} }, trigger: null });
  } catch (e) {}
}
