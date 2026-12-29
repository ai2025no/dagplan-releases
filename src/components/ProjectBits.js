import React from 'react';
import { View } from 'react-native';
import { C, projHue } from '../theme';
import { actImage } from '../assets';
import Icon from './Icon';
import { GlassFill } from './Charts';
import { Press, Tile, Txt } from './ui';
import { diffDays, fmtDur, shortDate, todayKey } from '../logic/dates';
import { metaOf } from '../logic/projects';

export const PROJ_ICONS = ['folder', 'star', 'heart', 'spark', 'chart', 'book', 'run', 'cal', 'users', 'leaf', 'flag', 'coffee', 'sun', 'lock', 'note'];

/** Prosjektets eget merke: farge og ikon. */
export function ProjIcon({ state, name, size = 40, meta }) {
  const m = meta || metaOf(state, name), h = projHue({ projects: { [name]: m } }, name);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.34, backgroundColor: h.c, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {C.glass ? <GlassFill c={h.c} /> : null}
      <Icon name={m.icon || 'folder'} size={size * 0.46} color={C.glass ? (C.dark ? '#1A1F3C' : h.t) : '#FFFFFF'} stroke={2.2} />
    </View>
  );
}

export const dueText = d => { const n = diffDays(todayKey(), d); return n < -1 ? 'for ' + -n + ' dager siden' : n === -1 ? 'i går' : n === 0 ? 'i dag' : n === 1 ? 'i morgen' : n < 60 ? 'om ' + n + ' dager' : shortDate(d); };

export function Pill({ text, tone }) {
  const bg = tone === 'warn' ? C.warnBg : tone === 'ok' ? C.okBg : C.accentSoft, fg = tone === 'warn' ? C.imp : tone === 'ok' ? C.text : C.accentText;
  return <View style={{ paddingHorizontal: 10, minHeight: 26, borderRadius: 13, justifyContent: 'center', backgroundColor: bg }}><Txt w="b" numberOfLines={1} style={{ fontSize: 12, color: fg }}>{text}</Txt></View>;
}

/** Fremdrift i prosjektets farge. */
export function ProjBar({ pct, color, height = 8 }) {
  return (
    <View accessibilityLabel={pct + ' prosent ferdig'} style={{ height, borderRadius: height / 2, backgroundColor: C.faint, overflow: 'hidden' }}>
      <View style={{ width: Math.max(pct ? 3 : 0, Math.min(100, pct)) + '%', height, borderRadius: height / 2, backgroundColor: color, overflow: 'hidden' }}>{C.glass && pct ? <GlassFill c={color} /> : null}</View>
    </View>
  );
}

/** Én oppgave i prosjektet. sel: undefined = vanlig rad, ellers valgt eller ikke i «Velg flere». */
export function ProjTask({ t, first, isNext, sel, onSel, onCheck, onOpen, onDay, onLong }) {
  const t0 = todayKey(), late = !t.done && t.date && t.date < t0, subs = (t.subs || []).length ? t.subs.filter(s => s.done).length + ' av ' + t.subs.length : null;
  const sub = [t.waiting ? 'venter på ' + (t.waiting.who || 'svar') : null, fmtDur(t.done && t.actual ? t.actual : t.min), subs, t.imp ? 'viktig' : null].filter(Boolean).join(' · ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingHorizontal: 12, borderTopWidth: first ? 0 : 1, borderTopColor: C.line, backgroundColor: sel ? C.accentSoft : 'transparent' }}>
      {sel !== undefined ? (
        <Press onPress={onSel} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: sel }} accessibilityLabel={'Velg ' + t.title} style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: sel ? C.accent : C.checkOff, backgroundColor: sel ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{sel ? <Icon name="check" size={13} color="#FFFFFF" stroke={3} /> : null}</Press>
      ) : <Press onPress={onCheck} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: !!t.done }} accessibilityLabel={(t.done ? 'Åpne igjen: ' : 'Merk som gjort: ') + t.title}><Tile icon="check" src={t.done ? null : actImage(t.title)} size={28} color={C.accent} /></Press>}
      <Press style={{ flex: 1, paddingVertical: 6 }} onPress={sel !== undefined ? onSel : onOpen} onLongPress={onLong} accessibilityLabel={t.title}>
        <Txt w="s" numberOfLines={2} style={{ fontSize: 14.5, color: t.done ? C.muted : C.text, textDecorationLine: t.done && !C.glass ? 'line-through' : 'none' }}>{t.title}</Txt>
        <View style={{ flexDirection: 'row', gap: 6 }}>{isNext ? <Txt w="b" style={{ fontSize: 12, color: C.accentText }}>Neste steg</Txt> : null}<Txt numberOfLines={1} style={{ flex: 1, fontSize: 12, color: C.muted }}>{sub}</Txt></View>
      </Press>
      {!t.done && sel === undefined ? (
        <Press onPress={onDay} hitSlop={6} accessibilityLabel={t.date ? 'Endre dag, nå ' + shortDate(t.date) : 'Velg dag'} style={{ minWidth: 54, height: 32, paddingHorizontal: 10, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: late ? C.warnBg : t.date ? C.accentSoft : C.ghost }}>
          <Txt w="b" style={{ fontSize: 12, color: late ? C.imp : t.date ? C.accentText : C.muted }}>{!t.date ? 'Velg dag' : t.date === t0 ? 'I dag' : shortDate(t.date)}</Txt>
        </Press>
      ) : null}
    </View>
  );
}
