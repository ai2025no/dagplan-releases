import React from 'react';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { DagplanWidget, FocusWidget, HabitsWidget } from './DagplanWidget';
import { widgetSnap } from '../logic/plan';
import { FOCUS_WIDGET, HABITS_WIDGET, WIDGET_NAME } from '../keys';

export function updateWidget(state, events) {
  if (Platform.OS !== 'android') return;
  try {
    const snap = widgetSnap(state, { events });
    requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: () => <DagplanWidget snap={snap} />, widgetNotFound: () => {} });
    requestWidgetUpdate({ widgetName: FOCUS_WIDGET, renderWidget: () => <FocusWidget snap={snap} />, widgetNotFound: () => {} });
    requestWidgetUpdate({ widgetName: HABITS_WIDGET, renderWidget: () => <HabitsWidget snap={snap} />, widgetNotFound: () => {} });
  } catch (e) {}
}

/** Åpner telefonens «legg til widget»-dialog. Returnerer false hvis startskjermen ikke støtter det. */
export async function pinWidget(name) {
  try {
    const lib = require('react-native-android-widget');
    if (!lib.requestPinWidget) return false;
    return !!(await lib.requestPinWidget({ widgetName: name }));
  } catch (e) { return false; }
}
