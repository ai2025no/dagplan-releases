import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { todayKey } from './logic/dates';

const Ctx = createContext(null);
const FROM_PROJECT = { task: 1, savetpl: 1, person: 1, moveto: 1, logTime: 1, quick: 1 };
export const TABS = ['day', 'week', 'focus', 'habits', 'stats'];

export function NavProvider({ children }) {
  const [tab, setTabRaw] = useState('day');
  const [dir, setDir] = useState(1);
  const [date, setDate] = useState(todayKey());
  const [sheet, setSheet] = useState(null); // {kind:'task'|'settings'|'habit'|'project'|'review'|'evening', id}
  const [focusId, setFocusId] = useState(null);
  const [compose, setCompose] = useState(0); // økes når en snarvei ber om «Ny oppgave»
  const [freshN, setFresh] = useState(0); // økes når dagen skal vises på nytt fra «nå»
  const [typing, setTyping] = useState(false); // skriver du, ligger beskjeder øverst så de ikke dekker forslagene
  const [tick, setTick] = useState(0);
  useEffect(() => { const iv = setInterval(() => setTick(t => t + 1), 60000); return () => clearInterval(iv); }, []);
  const value = useMemo(() => ({
    tab, dir, date, setDate, sheet, focusId, setFocusId, tick, compose, typing, setTyping, freshN, refresh: () => setFresh(n => n + 1),
    newTask: () => { setSheet(null); setDir(-1); setTabRaw('day'); setDate(todayKey()); setCompose(c => c + 1); },
    setTab: t => { setDir(TABS.indexOf(t) >= TABS.indexOf(tab) ? 1 : -1); setTabRaw(t); },
    // Åpnes noe fra prosjektet (en oppgave, en mal …), kommer du tilbake til prosjektet når det lukkes
    open: (kind, id) => setSheet(s => { const back = FROM_PROJECT[kind] && s ? (s.kind === 'project' ? s : s.back) : null; return back ? { kind, id, back } : { kind, id }; }),
    close: () => setSheet(s => (s && s.back) || null),
    closeAll: () => setSheet(null),
    focusOn: id => { setFocusId(id); setDir(1); setTabRaw('focus'); setSheet(null); }
  }), [tab, dir, date, sheet, focusId, tick, compose, freshN, typing]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNav() { return useContext(Ctx); }
