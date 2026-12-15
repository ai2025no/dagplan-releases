import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DagplanWidget, FocusWidget, HabitsWidget } from './DagplanWidget';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { FOCUS_WIDGET, HABITS_WIDGET, STATE_KEY, WIDGET_NAME } from '../keys';
import { migrate } from '../logic/model';
import { planDay, widgetSnap } from '../logic/plan';
import { applyFocusLog, fPause, fSelect, fStart, liveRemain } from '../logic/focus';
import { todayKey } from '../logic/dates';
import { cancelFocusNotice, scheduleFocusNotice } from '../native/notify';

function notice(state) {
  const f = state.focus, S = state.settings;
  const t = state.tasks.find(x => x.id === f.taskId);
  const br = f.mode === 'break';
  return scheduleFocusNotice(liveRemain(f, Date.now()), br ? 'Pausen er over' : 'Fokusøkt ferdig', br ? 'Klar for neste økt?' : (t ? t.title + ' · ' + f.len + ' min' : 'Bra jobba'),
    { mode: S.focusAlarm || 'alarm', half: !br && S.focusHalf, five: !br && S.focusFive, total: f.len * 60 });
}

export async function widgetTaskHandler(props) {
  const action = props.widgetAction;
  const click = props.clickAction;
  const data = props.clickActionData || {};
  let state = null;
  try {
    const raw = await AsyncStorage.getItem(STATE_KEY);
    state = raw ? migrate(JSON.parse(raw)) : null;
    if (state && action === 'WIDGET_CLICK') {
      const now = Date.now();
      let changed = false;
      if (click === 'HABIT' && data.id) {
        const k = todayKey();
        state.habits = state.habits.map(h => {
          if (h.id !== data.id) return h;
          const n = (h.log || {})[k] || 0, tg = h.target || 1;
          const step = tg === 1 ? 1 : h.step || (tg >= 50 ? Math.round(tg / 10) : 1);
          const next = n >= tg ? 0 : Math.min(tg, n + step);
          return Object.assign({}, h, { log: Object.assign({}, h.log, { [k]: next }) });
        });
        changed = true;
      } else if (click === 'TOGGLE' && data.id) {
        state.tasks = state.tasks.map(t => (t.id === data.id ? Object.assign({}, t, { done: !t.done, doneAt: now }) : t));
        changed = true;
      } else if (click === 'FOCUS_TOGGLE') {
        const f = state.focus;
        if (f.running) { const r = fPause(f, now); state = applyFocusLog(state, r, f.taskId, todayKey()); await cancelFocusNotice(); }
        else { state.focus = fStart(f, now); await notice(state); }
        changed = true;
      } else if (click === 'FOCUS_START' || click === 'FOCUS_NEXT') {
        let id = data.id;
        if (click === 'FOCUS_NEXT') {
          const open = planDay(state, todayKey(), {}).placed.filter(t => !t.done);
          const i = open.findIndex(t => t.id === state.focus.taskId);
          const nx = open[i + 1] || open.find(t => t.id !== state.focus.taskId);
          id = nx ? nx.id : null;
        }
        const t = id ? state.tasks.find(x => x.id === id) : null;
        if (t) {
          const tid = state.focus.taskId;
          const r = fSelect(state.focus, t, now, state.settings.focusLen);
          state = applyFocusLog(state, r, tid, todayKey());
          state.focus = fStart(state.focus, now);
          await notice(state);
          changed = true;
        }
      }
      if (changed) {
        state.updatedAt = now;
        state.fromWidget = true;
        await AsyncStorage.setItem(STATE_KEY, JSON.stringify(state));
      }
    }
  } catch (e) {}
  const snap = state ? widgetSnap(state, {}) : null;
  if (action === 'WIDGET_ADDED' || action === 'WIDGET_UPDATE' || action === 'WIDGET_RESIZED' || action === 'WIDGET_CLICK') {
    const wn = props.widgetInfo && props.widgetInfo.widgetName;
    const small = wn === FOCUS_WIDGET;
    props.renderWidget(wn === HABITS_WIDGET ? <HabitsWidget snap={snap} /> : small ? <FocusWidget snap={snap} /> : <DagplanWidget snap={snap} />);
    // Hold den andre widgeten i takt når noe ble endret herfra
    if (action === 'WIDGET_CLICK') {
      try {
        if (small) requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: () => <DagplanWidget snap={snap} />, widgetNotFound: () => {} });
        else requestWidgetUpdate({ widgetName: FOCUS_WIDGET, renderWidget: () => <FocusWidget snap={snap} />, widgetNotFound: () => {} });
        if (wn !== HABITS_WIDGET) requestWidgetUpdate({ widgetName: HABITS_WIDGET, renderWidget: () => <HabitsWidget snap={snap} />, widgetNotFound: () => {} });
        else requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: () => <DagplanWidget snap={snap} />, widgetNotFound: () => {} });
      } catch (e) {}
    }
  }
}
