import React from 'react';
import { FlexWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

const INK = '#14161F', MUTED = '#5A6075', ACCENT = '#4F5BEA', BG = '#F4F5FB', CARD = '#FFFFFF';

function Btn({ label, action, data, dark }) {
  return (
    <FlexWidget clickAction={action} clickActionData={data || {}} style={{ backgroundColor: dark ? '#FFFFFF' : 'rgba(255,255,255,0.22)', borderRadius: 14, paddingLeft: 12, paddingRight: 12, paddingTop: 6, paddingBottom: 6, marginLeft: 6 }}>
      <TextWidget text={label} style={{ fontSize: 12, color: dark ? ACCENT : '#FFFFFF', fontWeight: 'bold' }} />
    </FlexWidget>
  );
}

export function DagplanWidget({ snap }) {
  const s = snap || { title: 'I dag', done: 0, total: 0, items: [], next: 'Åpne appen for å komme i gang', free: '' };
  const pctDone = s.total ? s.done / s.total : 0;
  const f = s.focus;
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', backgroundColor: BG, borderRadius: 26, padding: 14, flexDirection: 'column' }}>
      <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: 'match_parent' }}>
        <TextWidget text={s.title} style={{ fontSize: 18, color: INK, fontWeight: 'bold' }} />
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TextWidget text={s.done + ' av ' + s.total + ' · ' + s.free} style={{ fontSize: 11, color: MUTED, marginRight: 8 }} />
          <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: 'dagplan://new' }} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: INK, alignItems: 'center', justifyContent: 'center' }}>
            <TextWidget text="+" style={{ fontSize: 17, color: '#FFFFFF', fontWeight: 'bold' }} />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', height: 4, backgroundColor: '#E1E3EC', borderRadius: 2, marginTop: 6, marginBottom: 8 }}>
        <FlexWidget style={{ flex: Math.max(0.001, pctDone), height: 4, backgroundColor: ACCENT, borderRadius: 2 }} />
        <FlexWidget style={{ flex: Math.max(0.001, 1 - pctDone), height: 4 }} />
      </FlexWidget>

      {f ? (
        <FlexWidget clickAction="OPEN_APP" style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', backgroundColor: f.mode === 'break' ? '#2E9D6A' : ACCENT, borderRadius: 18, padding: 10, marginBottom: 6 }}>
          <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
            <TextWidget text={(f.running ? '● ' : '❚❚ ') + f.title} maxLines={1} truncate="END" style={{ fontSize: 13, color: '#FFFFFF', fontWeight: 'bold' }} />
            <TextWidget text={f.line} style={{ fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: 1 }} />
          </FlexWidget>
          <Btn label={f.running ? 'Pause' : 'Start'} action="FOCUS_TOGGLE" dark />
          {f.hasNext && f.mode !== 'break' ? <Btn label="Neste" action="FOCUS_NEXT" /> : null}
        </FlexWidget>
      ) : s.startId ? (
        <FlexWidget clickAction="FOCUS_START" clickActionData={{ id: s.startId }} style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', backgroundColor: CARD, borderRadius: 18, padding: 10, marginBottom: 6 }}>
          <TextWidget text="▶" style={{ fontSize: 13, color: ACCENT, marginRight: 8 }} />
          <TextWidget text={'Start fokus: ' + s.startTitle} maxLines={1} truncate="END" style={{ fontSize: 13, color: INK, fontWeight: 'bold', flex: 1 }} />
        </FlexWidget>
      ) : null}

      {s.items.slice(0, f || s.startId ? 3 : 4).map(it => (
        <FlexWidget key={it.id} clickAction="TOGGLE" clickActionData={{ id: it.id }} style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', paddingTop: 5, paddingBottom: 5 }}>
          <FlexWidget style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: it.c || '#9AA0B4', marginRight: 10 }} />
          <TextWidget text={it.title} maxLines={1} truncate="END" style={{ fontSize: 14, color: INK, flex: 1 }} />
          <TextWidget text={it.time} style={{ fontSize: 12, color: MUTED, marginLeft: 8 }} />
        </FlexWidget>
      ))}
      {s.items.length === 0 ? <TextWidget text={s.total ? 'Alt er gjort i dag ✓' : 'Ingen oppgaver i dag'} style={{ fontSize: 13, color: MUTED, marginTop: 6 }} /> : null}
    </FlexWidget>
  );
}

const ring = (pct, col) => {
  const c = 2 * Math.PI * 42, p = Math.max(0, Math.min(1, pct || 0));
  return '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">'
    + '<circle cx="50" cy="50" r="42" fill="#FFFFFF" stroke="#E1E3EC" stroke-width="8"/>'
    + (p > 0 ? '<circle cx="50" cy="50" r="42" fill="none" stroke="' + col + '" stroke-width="8" stroke-linecap="round" stroke-dasharray="' + (c * p).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 50 50)"/>' : '')
    + '</svg>';
};

/**
 * Liten fokus-widget (2×2). Ringen viser hvor mye av dagen som er gjort; midten viser når fokusøkten er ferdig.
 * Trykk på ringen = start/pause. Trykk på teksten under = åpne Fokus i appen.
 * (En widget kan ikke telle ned sekund for sekund, derfor vises sluttidspunktet.)
 */
export function FocusWidget({ snap }) {
  const s = snap || { done: 0, total: 0, items: [] };
  const f = s.focus;
  const pct = s.total ? s.done / s.total : 0;
  const col = f && f.mode === 'break' ? '#2E9D6A' : ACCENT;
  const action = f ? 'FOCUS_TOGGLE' : s.startId ? 'FOCUS_START' : 'OPEN_URI';
  const data = f ? {} : s.startId ? { id: s.startId } : { uri: 'dagplan://new' };
  const top = f ? (f.running ? 'ferdig' : 'pauset') : s.startId ? 'start' : s.total ? 'alt gjort' : 'ny';
  const big = f ? (f.running ? f.end : f.left) : s.startId ? '▶' : s.total ? '✓' : '+';
  const title = f ? f.title : s.startId ? s.startTitle : s.total ? s.done + ' av ' + s.total + ' gjort' : 'Legg til oppgave';
  return (
    <FlexWidget style={{ height: 'match_parent', width: 'match_parent', backgroundColor: BG, borderRadius: 26, padding: 8, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <OverlapWidget clickAction={action} clickActionData={data} style={{ width: 100, height: 100 }}>
        <SvgWidget svg={ring(pct, col)} style={{ width: 100, height: 100 }} />
        <FlexWidget style={{ width: 100, height: 100, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <TextWidget text={top} style={{ fontSize: 10, color: MUTED }} />
          <TextWidget text={String(big)} style={{ fontSize: f ? 21 : 26, color: f ? INK : col, fontWeight: 'bold' }} />
        </FlexWidget>
      </OverlapWidget>
      <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: 'dagplan://focus' }} style={{ width: 'match_parent', alignItems: 'center', paddingTop: 5 }}>
        <TextWidget text={title || 'Dagplan'} maxLines={1} truncate="END" style={{ fontSize: 11, color: INK, fontWeight: 'bold' }} />
      </FlexWidget>
    </FlexWidget>
  );
}

/** Vane-widget: kryss av dagens vaner rett fra hjemskjermen. */
export function HabitsWidget({ snap }) {
  const hs = (snap && snap.habits) || [];
  const done = hs.filter(h => h.done).length;
  return (
    <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: 'dagplan://habits' }} style={{ height: 'match_parent', width: 'match_parent', backgroundColor: BG, borderRadius: 26, padding: 14, flexDirection: 'column' }}>
      <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: 'match_parent', marginBottom: 6 }}>
        <TextWidget text="Vaner" style={{ fontSize: 17, color: INK, fontWeight: 'bold' }} />
        <TextWidget text={done + ' av ' + hs.length + (snap && snap.off ? ' · fri-dag' : '')} style={{ fontSize: 11, color: MUTED }} />
      </FlexWidget>
      {hs.slice(0, 5).map(h => (
        <FlexWidget key={h.id} clickAction="HABIT" clickActionData={{ id: h.id }} style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', paddingTop: 5, paddingBottom: 5 }}>
          <FlexWidget style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: h.done ? h.c : '#FFFFFF', borderWidth: 2, borderColor: h.c, marginRight: 10, alignItems: 'center', justifyContent: 'center' }}>
            <TextWidget text={h.done ? '✓' : ''} style={{ fontSize: 12, color: '#FFFFFF', fontWeight: 'bold' }} />
          </FlexWidget>
          <TextWidget text={h.name} maxLines={1} truncate="END" style={{ fontSize: 14, color: h.done ? MUTED : INK, flex: 1 }} />
          <TextWidget text={h.target > 1 ? h.n + '/' + h.target : h.streak >= 2 ? '🔥' + h.streak : ''} style={{ fontSize: 12, color: MUTED, marginLeft: 8 }} />
        </FlexWidget>
      ))}
      {!hs.length ? <TextWidget text="Ingen vaner i dag" style={{ fontSize: 13, color: MUTED, marginTop: 6 }} /> : null}
    </FlexWidget>
  );
}
