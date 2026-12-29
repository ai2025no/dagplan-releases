import React, { useEffect, useState } from 'react';
import { LayoutAnimation, View } from 'react-native';
import { C } from '../theme';
import Icon from './Icon';
import { Btn, Press, Txt } from './ui';
import { listCopies, readCopy } from '../native/autobackup';
import { exportBackup } from '../native/backup';
import { addDays, cap, clock, dateLabel, todayKey } from '../logic/dates';
import { useStore } from '../store';
import { useCloudStatus } from '../native/useCloud';
import { haptic } from '../native/haptics';

const when = c => { const d = new Date(c.at || c.ts), t = c.at || c.ts ? ' kl. ' + clock(d.getHours() * 60 + d.getMinutes()) : '', k = todayKey(); return (c.key === k ? 'I dag' : c.key === addDays(k, -1) ? 'I går' : cap(dateLabel(c.key))) + t; };
const what = c => c.open + ' åpne av ' + c.tasks + ' oppgaver · ' + c.habits + (c.habits === 1 ? ' vane' : ' vaner') + ' · ' + c.projects + (c.projects === 1 ? ' prosjekt' : ' prosjekter');

/** De automatiske kopiene: trykk på en for å hente den tilbake eller dele den. */
export default function CopyList({ A, active, onDone }) {
  const { say } = useStore(), cs = useCloudStatus();
  const [list, setList] = useState(null), [open, setOpen] = useState(null), [busy, setBusy] = useState(false);
  useEffect(() => { let on = true; if (active) listCopies().then(l => { if (on) setList(l); }); else setOpen(null); return () => { on = false; }; }, [active]);
  const use = async (c, fn) => { if (busy) return; setBusy(true); const d = await readCopy(c.name); setBusy(false); if (!d) { say('Kopien lar seg ikke lese'); return; } await fn(d); };
  if (list && !list.length) return <Txt style={{ fontSize: 13.5, lineHeight: 20, color: C.muted, paddingVertical: 12 }}>Den første kopien tas av seg selv, like etter at du har lagt inn noe. Så én hver dag.</Txt>;
  return (
    <View>
      <Txt style={{ fontSize: 13, lineHeight: 19, color: C.muted, paddingVertical: 10 }}>Én hver dag. De siste 7 dagene og én fra hver av de 4 ukene før.</Txt>
      {(list || []).map(c => {
        const on = open === c.name;
        return (
          <View key={c.name} style={{ borderTopWidth: 1, borderTopColor: C.line }}>
            <Press scale={0.99} onPress={() => { haptic('select'); LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setOpen(on ? null : c.name); }} accessibilityLabel={'Kopi fra ' + when(c)} accessibilityState={{ expanded: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingVertical: 8 }}>
              <View style={{ flex: 1 }}>
                <Txt w="b" style={{ fontSize: 14.5 }}>{when(c)}</Txt>
                <Txt numberOfLines={1} style={{ fontSize: 12, color: C.muted, marginTop: 1 }}>{c.kind === 'for' ? 'Før alt ble byttet ut · ' : ''}{what(c)}</Txt>
              </View>
              <Icon name={on ? 'up' : 'down'} size={15} color={C.muted} />
            </Press>
            {on ? (
              <View style={{ gap: 10, paddingBottom: 14 }}>
                <Txt style={{ fontSize: 13, lineHeight: 19 }}>Alt i appen byttes ut med denne kopien{cs.user ? ', også på PC-en' : ''}. Du kan angre rett etterpå, og planen du har nå, legges øverst i lista her.</Txt>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Btn icon="rotate" label="Hent tilbake" disabled={busy} style={{ height: 42 }} onPress={() => use(c, async d => { A.restore(d); onDone(); })} />
                  <Btn kind="soft" icon="share" label="Del" disabled={busy} style={{ height: 42 }} onPress={() => use(c, async d => { const r = await exportBackup(d, c.key); if (r.ok) A.setSetting('lastBackup', todayKey()); else say('Fikk ikke delt kopien'); })} />
                </View>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
