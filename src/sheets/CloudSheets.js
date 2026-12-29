import { IMG } from '../assets';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, LayoutAnimation, Linking, Share, TextInput, View, Image } from 'react-native';
import { C, F } from '../theme';
import Icon from '../components/Icon';
import { Btn, Chip, Press, Segmented, Sheet, Stepper, Switch, Txt, st, artPad } from '../components/ui';
import { useStore } from '../store';
import { useNav } from '../nav';
import * as Cloud from '../native/cloud';
import { syncNow, useCloudStatus } from '../native/useCloud';
import { WEB_URL } from '../cloud.config';
import { BOOK_DEFAULTS, freeWindows } from '../logic/booking';
import { gmailScript } from '../logic/gmailScript';
import { clock, dateLabel } from '../logic/dates';
import { haptic } from '../native/haptics';

const EASE = { duration: 220, create: { type: 'easeInEaseOut', property: 'opacity' }, update: { type: 'spring', springDamping: 0.85 }, delete: { type: 'easeInEaseOut', property: 'opacity' } };
const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'akkurat nå' : m < 60 ? m + ' min siden' : Math.round(m / 60) + ' t siden'; };

function Field({ value, onChange, placeholder, keyboard, secure, mono, auto }) {
  return (
    <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.placeholder} keyboardType={keyboard || 'default'}
      autoCapitalize="none" autoCorrect={false} secureTextEntry={secure} autoFocus={auto}
      style={[st.field, { height: 46, paddingHorizontal: 14, fontFamily: mono ? 'monospace' : F.m, fontSize: mono ? 13 : 15, color: C.text }]} />
  );
}

function Card({ children, style }) {
  return <View style={[st.glass, { padding: 16, borderRadius: 22, gap: 10 }, style]}>{children}</View>;
}

/** Konto og synk: logg inn med kode på e-post, se status, synk nå, sett opp server. */
export function AccountSheet() {
  const { state, A, say } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'account';
  const cs = useCloudStatus();
  const S = state.settings;
  const [email, setEmail] = useState(S.cloudEmail || '');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('email');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [srv, setSrv] = useState(false);
  const [url, setUrl] = useState(S.cloudUrl || '');
  const [key, setKey] = useState(S.cloudKey || '');
  useEffect(() => { if (visible) { setErr(null); setSrv(!Cloud.configured()); } }, [visible]);

  const go = async fn => { setBusy(true); setErr(null); try { await fn(); } catch (e) { setErr(e.message); } setBusy(false); };

  return (
    <Sheet visible={visible} onClose={nav.close} title="Konto og synk" art={C.glass ? IMG.ill.sync : null}>
      {C.glass ? null : <Image source={IMG.ill.sync} style={{ width: 110, height: 110, alignSelf: 'center' }} resizeMode="contain" />}
      <Txt style={[{ fontSize: 13, color: C.muted, marginTop: -6, lineHeight: 19 }, artPad()]}>
        Logg inn for å ha samme plan på telefon og PC, dele lister med partneren din og få en booking-side. Uten konto lagres alt bare på telefonen, som før.
      </Txt>

      {cs.user ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Txt w="x" style={{ fontSize: 17, color: C.accent }}>{(cs.user.email || '?')[0].toUpperCase()}</Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt w="b" style={{ fontSize: 15 }} numberOfLines={1}>{cs.user.email}</Txt>
              <Txt style={{ fontSize: 12.5, color: cs.error ? C.imp : C.muted }}>
                {cs.busy ? 'Synker …' : cs.error ? 'Feil: ' + cs.error : cs.last ? 'Synket ' + ago(cs.last) : 'Klar'}
              </Txt>
            </View>
            {cs.busy ? <ActivityIndicator color={C.accent} /> : <Press onPress={() => { haptic('light'); syncNow(); }} hitSlop={10} accessibilityLabel="Synk nå"><Icon name="rotate" size={20} color={C.accent} /></Press>}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Chip small icon="users" label="Delte lister" onPress={() => nav.open('lists')} />
            <Chip small icon="cal" label="Booking-side" onPress={() => nav.open('booking')} />
            <Chip small icon="inbox" label="E-post til Dagplan" onPress={() => nav.open('mail')} />
            <Chip small icon="share" label="Åpne på PC" onPress={() => Share.share({ message: 'Dagplan på PC: ' + WEB_URL + 'app/' })} />
          </View>
          <Btn label="Logg ut" kind="soft" icon="x" style={{ height: 38 }} onPress={() => go(async () => { await Cloud.signOut(); say('Logget ut – planen ligger fortsatt på telefonen'); })} />
        </Card>
      ) : Cloud.configured() ? (
        <Card>
          {step === 'email' ? (
            <>
              <Txt w="b" style={{ fontSize: 15 }}>Logg inn eller lag konto</Txt>
              <Txt style={{ fontSize: 12.5, color: C.muted }}>Du får en kode på e-post. Ingen passord å huske.</Txt>
              <Field value={email} onChange={setEmail} placeholder="din@epost.no" keyboard="email-address" />
              <Btn label={busy ? 'Sender …' : 'Send kode'} icon="move" disabled={busy || !/\S+@\S+\.\S+/.test(email)} style={{ height: 44 }}
                onPress={() => go(async () => { await Cloud.sendCode(email); A.setSetting('cloudEmail', email.trim()); setStep('code'); setCode(''); })} />
            </>
          ) : (
            <>
              <Txt w="b" style={{ fontSize: 15 }}>Skriv inn koden</Txt>
              <Txt style={{ fontSize: 12.5, color: C.muted }}>Sendt til {email}. Sjekk søppelpost om den ikke dukker opp.</Txt>
              <TextInput value={code} onChangeText={v => setCode(v.replace(/\D/g, '').slice(0, 8))} keyboardType="number-pad" autoFocus placeholder="123456" placeholderTextColor={C.placeholder}
                style={[st.field, { height: 58, textAlign: 'center', letterSpacing: 10, fontFamily: F.x, fontSize: 26, color: C.text }]} />
              <Btn label={busy ? 'Sjekker …' : 'Logg inn'} icon="check" disabled={busy || code.length < 6} style={{ height: 44 }}
                onPress={() => go(async () => { await Cloud.verifyCode(email, code); haptic('success'); say('Innlogget – synker planen din'); setTimeout(syncNow, 300); })} />
              <Press onPress={() => setStep('email')} style={{ alignSelf: 'center', padding: 6 }}><Txt style={{ fontSize: 13, color: C.accent }}>Bruk en annen e-post</Txt></Press>
            </>
          )}
        </Card>
      ) : null}

      {err ? <Txt style={{ fontSize: 13, color: C.imp }}>{err}</Txt> : null}

      <Press onPress={() => { LayoutAnimation.configureNext(EASE); setSrv(v => !v); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}>
        <Icon name={srv ? 'down' : 'chevR'} size={16} color={C.muted} />
        <Txt w="b" style={{ fontSize: 13, color: C.muted }}>Server {Cloud.configured() ? '· tilkoblet' : '· ikke satt opp'}</Txt>
      </Press>
      {srv ? (
        <Card>
          <Txt style={{ fontSize: 12.5, color: C.muted, lineHeight: 18 }}>Fra Supabase: Project Settings → API. Lim inn «Project URL» og «anon public»-nøkkelen.</Txt>
          <Field value={url} onChange={setUrl} placeholder="https://xxxx.supabase.co" keyboard="url" mono />
          <Field value={key} onChange={setKey} placeholder="anon-nøkkel (eyJ…)" mono />
          <Btn label="Lagre server" icon="check" style={{ height: 40 }} disabled={!/^https:\/\/.+/.test(url.trim()) || key.trim().length < 20}
            onPress={() => { A.setSetting('cloudUrl', url.trim()); A.setSetting('cloudKey', key.trim()); Cloud.configure(url.trim(), key.trim()); setSrv(false); haptic('success'); say('Server lagret'); }} />
        </Card>
      ) : null}
    </Sheet>
  );
}

/** Delte lister – handleliste, husarbeid osv. Del koden med partneren din. */
export function ListsSheet() {
  const { state, A, say } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'lists';
  const cs = useCloudStatus();
  const [lists, setLists] = useState(null);
  const [open, setOpen] = useState(null);
  const [text, setText] = useState('');
  const [mode, setMode] = useState(null);
  const [name, setName] = useState('');
  const [err, setErr] = useState(null);
  const me = state.settings.cloudName || (cs.user && cs.user.email ? cs.user.email.split('@')[0] : 'meg');
  const load = useRef(null);
  load.current = async () => {
    try { const l = await Cloud.myLists(); LayoutAnimation.configureNext(EASE); setLists(l); setErr(null); if (!open && l[0]) setOpen(l[0].id); } catch (e) { setErr(e.message); }
  };
  // Oppdaterer hvert 8. sekund mens arket er åpent, så du ser det partneren legger til
  useEffect(() => {
    if (!visible || !cs.user) return undefined;
    if (nav.sheet.id === 'oss' && cs.ossList) setOpen(cs.ossList.id);
    load.current();
    const iv = setInterval(() => { if (AppState.currentState === 'active') load.current(); }, 8000);
    return () => clearInterval(iv);
  }, [visible, cs.user]);

  const L = (lists || []).find(l => l.id === open);
  const [kick, setKick] = useState(null);
  const act = async (fn, optimistic) => { if (optimistic) { LayoutAnimation.configureNext(EASE); setLists(optimistic); } try { await fn(); } catch (e) { say(e.message); } load.current(); };
  const upd = (id, p) => (lists || []).map(l => (l.id !== open ? l : Object.assign({}, l, { items: l.items.map(i => (i.id === id ? Object.assign({}, i, p) : i)) })));

  if (!cs.user) {
    return (
      <Sheet visible={visible} onClose={nav.close} title="Delte lister" art={C.glass ? IMG.ill.shared : null}>
        {C.glass ? null : <Image source={IMG.ill.shared} style={{ width: 110, height: 110, alignSelf: 'center' }} resizeMode="contain" />}
      <Txt style={[{ fontSize: 14, color: C.muted, lineHeight: 20 }, artPad()]}>Delte lister krever at du er logget inn, så partneren din kan se det samme.</Txt>
        <Btn label="Logg inn" icon="users" onPress={() => nav.open('account')} />
      </Sheet>
    );
  }

  return (
    <Sheet visible={visible} onClose={() => { setMode(null); nav.close(); }} title="Delte lister">
      {lists === null && !err ? <ActivityIndicator color={C.accent} style={{ marginVertical: 20 }} /> : null}
      {err ? <Txt style={{ fontSize: 13, color: C.imp }}>{err}</Txt> : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {(lists || []).map(l => <Chip key={l.id} label={(l.emoji || '') + ' ' + l.name} active={l.id === open} onPress={() => { LayoutAnimation.configureNext(EASE); setOpen(l.id); }} />)}
        <Chip icon="plus" label="Ny" active={mode === 'new'} onPress={() => setMode(mode === 'new' ? null : 'new')} />
        <Chip icon="users" label="Bli med" active={mode === 'join'} onPress={() => setMode(mode === 'join' ? null : 'join')} />
      </View>

      {lists && !lists.some(l => l.kind === 'oss') && !mode ? (
        <Card style={{ backgroundColor: C.accentSoft }}>
          <Txt w="x" style={{ fontSize: 17 }}>💞 Oss – felles dag for to</Txt>
          <Txt style={{ fontSize: 13, color: C.muted, lineHeight: 19 }}>Slå på «Del i Oss» på en oppgave, så dukker den opp i dagen til partneren din – og omvendt. Krysser en av dere av, ser den andre det. Du får varsel når noe nytt legges inn.</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label="Lag Oss" icon="heart" style={{ flex: 1, height: 40 }} onPress={async () => { try { const r = await Cloud.createOss(); if (r && r[0]) setOpen(r[0].id); haptic('success'); load.current(); syncNow(); } catch (e) { say(e.message); } }} />
            <Btn label="Har kode" kind="soft" style={{ height: 40 }} onPress={() => setMode('join')} />
          </View>
        </Card>
      ) : null}

      {mode ? (
        <Card>
          <Field auto value={name} onChange={setName} placeholder={mode === 'new' ? 'Navn, f.eks. Handleliste' : 'Kode fra den andre, f.eks. 7F3A2C'} />
          {mode === 'new' ? (
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {['🛒 Handleliste', '🧹 Husarbeid', '🎁 Gaveideer', '🧳 Pakkeliste', '🏡 Hjemme'].map(x => <Chip key={x} small label={x} onPress={() => setName(x)} />)}
            </View>
          ) : null}
          <Btn label={mode === 'new' ? 'Lag liste' : 'Bli med'} icon="check" disabled={name.trim().length < 2} style={{ height: 42 }} onPress={async () => {
            try {
              if (mode === 'new') {
                const m = name.trim().match(/^(\p{Extended_Pictographic}️?)\s*(.*)$/u);
                const r = await Cloud.createList(m ? m[2] || 'Liste' : name.trim(), m ? m[1] : '📋');
                if (r && r[0]) setOpen(r[0].id);
              } else {
                const id = await Cloud.joinList(name.trim(), me);
                setOpen(id); say('Du er med i lista');
              }
              setMode(null); setName(''); haptic('success'); load.current();
            } catch (e) { say(e.message); }
          }} />
        </Card>
      ) : null}

      {L ? (
        <Card style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Txt w="x" style={{ fontSize: 18, flex: 1 }}>{L.emoji} {L.name}</Txt>
            <Press onPress={() => Share.share({ message: 'Bli med i «' + L.name + '» i Dagplan: Delte lister → Bli med → kode ' + L.code })} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Txt w="b" style={{ fontSize: 13, color: C.accent, letterSpacing: 1 }}>{L.code}</Txt>
              <Icon name="share" size={15} color={C.accent} />
            </Press>
          </View>
          <Txt style={{ fontSize: 12, color: C.muted, marginBottom: 6 }}>{(L.list_members || []).length} {(L.list_members || []).length === 1 ? 'person' : 'personer'} · del koden for å invitere</Txt>
          {Cloud.currentUser() && L.owner === Cloud.currentUser().id && (L.list_members || []).length > 1 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              {L.list_members.filter(m => m.user_id !== L.owner).map(m => <Chip key={m.user_id} small icon="x" label={'Fjern ' + (m.name || 'medlem')} onPress={() => { if (kick !== m.user_id) { setKick(m.user_id); say('Trykk en gang til for å fjerne ' + (m.name || 'medlemmet')); return; } setKick(null); act(() => Cloud.removeMember(L.id, m.user_id)); }} />)}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
            <TextInput value={text} onChangeText={setText} placeholder="Legg til …" placeholderTextColor={C.placeholder} returnKeyType="done" blurOnSubmit={false}
              onSubmitEditing={() => { const v = text.trim(); if (!v) return; setText(''); haptic('light'); act(() => Cloud.addItem(L.id, v)); }}
              style={[st.field, { flex: 1, height: 44, paddingHorizontal: 14, fontFamily: F.m, fontSize: 15, color: C.text }]} />
          </View>
          {L.items.length === 0 ? <Txt style={{ fontSize: 13, color: C.muted, paddingVertical: 10, textAlign: 'center' }}>Tom liste – legg til noe over</Txt> : null}
          {L.items.map(i => (
            <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderTopWidth: 1, borderTopColor: C.line }}>
              <Press onPress={() => { haptic('select'); act(() => Cloud.updateItem(i.id, { done: !i.done }), upd(i.id, { done: !i.done })); }} hitSlop={8}
                style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: i.done ? C.accent : C.checkOff, backgroundColor: i.done ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {i.done ? <Icon name="check" size={14} color="#fff" stroke={3} /> : null}
              </Press>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontSize: 15, color: i.done ? C.muted : C.text, textDecorationLine: i.done ? 'line-through' : 'none' }}>{i.title}</Txt>
                {i.date || i.by_name ? <Txt style={{ fontSize: 11.5, color: C.muted }}>{[i.date ? dateLabel(i.date) + (i.at != null ? ' kl. ' + clock(i.at) : '') : null, i.by_name].filter(Boolean).join(' · ')}</Txt> : null}
              </View>
              <Press onPress={() => act(() => Cloud.updateItem(i.id, { assignee: i.assignee === me ? null : me }), upd(i.id, { assignee: i.assignee === me ? null : me }))} hitSlop={6}
                style={{ paddingHorizontal: 9, height: 26, borderRadius: 13, justifyContent: 'center', backgroundColor: i.assignee ? C.accentSoft : C.faint }}>
                <Txt w="b" style={{ fontSize: 11.5, color: i.assignee ? C.accent : C.muted }}>{i.assignee ? (i.assignee === me ? 'Jeg tar den' : i.assignee) : 'Hvem?'}</Txt>
              </Press>
              <Press onPress={() => { A.addFromText(i.title, { inbox: true }); }} hitSlop={6} accessibilityLabel="Kopier til planen min"><Icon name="inbox" size={16} color={C.muted} /></Press>
              <Press onPress={() => act(() => Cloud.deleteItem(i.id), (lists || []).map(l => (l.id !== open ? l : Object.assign({}, l, { items: l.items.filter(x => x.id !== i.id) }))))} hitSlop={6} accessibilityLabel={'Slett ' + i.title}>
                <Icon name="x" size={16} color={C.muted} />
              </Press>
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            {L.items.some(i => i.done) ? <Chip small icon="trash" label="Fjern avkryssede" onPress={() => act(async () => { for (const i of L.items.filter(x => x.done)) await Cloud.deleteItem(i.id); }, (lists || []).map(l => (l.id !== open ? l : Object.assign({}, l, { items: l.items.filter(x => !x.done) }))))} /> : null}
            <Chip small danger label={L.owner === cs.user.id ? 'Slett lista' : 'Forlat lista'} onPress={() => act(() => (L.owner === cs.user.id ? Cloud.deleteList(L.id) : Cloud.leaveList(L.id)), (lists || []).filter(l => l.id !== L.id)).then(() => setOpen(null))} />
          </View>
        </Card>
      ) : null}
    </Sheet>
  );
}

/** Booking-side: en lenke folk kan bruke for å booke tid hos deg. Ledige tider regnes ut fra planen. */
export function BookingSheet() {
  const { state, A, say, events } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'booking';
  const cs = useCloudStatus();
  const B = Object.assign({}, BOOK_DEFAULTS, state.settings.booking || {});
  const [page, setPage] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const setB = p => A.setSetting('booking', Object.assign({}, B, p));

  useEffect(() => {
    if (!visible || !cs.user) return;
    Cloud.getBookingPage().then(p => { setPage(p || false); setSlug(p ? p.slug : (cs.user.email || '').split('@')[0].toLowerCase().replace(/[^a-z0-9-]/g, '')); setTitle(p ? p.title : 'Book et møte med meg'); }).catch(e => say(e.message));
    Cloud.myBookings().then(setBookings).catch(() => {});
  }, [visible, cs.user]);

  if (!cs.user) {
    return (
      <Sheet visible={visible} onClose={nav.close} title="Booking-side" art={C.glass ? IMG.ill.calendar : null}>
        {C.glass ? null : <Image source={IMG.ill.booking} style={{ width: 110, height: 110, alignSelf: 'center' }} resizeMode="contain" />}
      <Txt style={[{ fontSize: 14, color: C.muted, lineHeight: 20 }, artPad()]}>Med en booking-side kan andre velge en ledig tid hos deg – den havner rett i planen din. Logg inn først.</Txt>
        <Btn label="Logg inn" icon="users" onPress={() => nav.open('account')} />
      </Sheet>
    );
  }
  const link = WEB_URL + 'book/#' + (page ? page.slug : slug);
  const free = visible ? freeWindows(state, events, B) : [];
  const freeMin = free.reduce((a, w) => a + (new Date(w.e) - new Date(w.s)) / 60000, 0);
  const save = async extra => {
    setBusy(true);
    try {
      const r = await Cloud.saveBookingPage(Object.assign({ slug: slug.toLowerCase(), title: title.trim() || 'Book et møte', minutes: B.minutes, enabled: true, free: freeWindows(state, events, B) }, extra || {}));
      setPage(r && r[0]); haptic('success'); say('Booking-siden er oppdatert');
    } catch (e) { say(/duplicate|unique/i.test(e.message) ? 'Den adressen er tatt – prøv en annen' : e.message); }
    setBusy(false);
  };

  return (
    <Sheet visible={visible} onClose={nav.close} title="Booking-side">
      {page === null ? <ActivityIndicator color={C.accent} style={{ marginVertical: 20 }} /> : (
        <>
          {page ? (
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Txt w="b" style={{ fontSize: 15 }}>{page.enabled ? 'Siden er åpen' : 'Siden er stengt'}</Txt>
                  <Txt style={{ fontSize: 12.5, color: C.muted }} numberOfLines={1}>{link.replace('https://', '')}</Txt>
                </View>
                <Switch value={page.enabled} onChange={v => save({ enabled: v })} label="Åpen" />
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Btn label="Del lenken" icon="share" style={{ flex: 1, height: 40 }} onPress={() => Share.share({ message: 'Book tid hos meg: ' + link })} />
                <Btn label="Åpne" kind="soft" style={{ height: 40 }} onPress={() => Linking.openURL(link)} />
              </View>
            </Card>
          ) : (
            <Txt style={{ fontSize: 13, color: C.muted, marginTop: -6, lineHeight: 19 }}>Folk velger en ledig tid på nettsiden din. Bookingen havner rett i dagplanen som en fast avtale, og tiden blir opptatt med en gang.</Txt>
          )}

          <Card>
            <Txt w="b" style={{ fontSize: 12.5, color: C.muted }}>ADRESSE</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Txt style={{ fontSize: 13, color: C.muted }}>…/book/#</Txt>
              <View style={{ flex: 1 }}><Field value={slug} onChange={v => setSlug(v.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30))} placeholder="ditt-navn" /></View>
            </View>
            <Field value={title} onChange={setTitle} placeholder="Overskrift, f.eks. Book en prat" />
            <Txt w="b" style={{ fontSize: 12.5, color: C.muted, marginTop: 4 }}>LENGDE PÅ MØTER</Txt>
            <Segmented small value={B.minutes} onChange={v => setB({ minutes: v })} options={[[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 t']]} />
            <Txt w="b" style={{ fontSize: 12.5, color: C.muted, marginTop: 4 }}>KAN BOOKES</Txt>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><Stepper compact value={clock(B.from)} sub="fra" onMinus={() => setB({ from: Math.max(360, B.from - 30) })} onPlus={() => setB({ from: Math.min(B.to - 60, B.from + 30) })} /></View>
              <View style={{ flex: 1 }}><Stepper compact value={clock(B.to)} sub="til" onMinus={() => setB({ to: Math.max(B.from + 60, B.to - 30) })} onPlus={() => setB({ to: Math.min(1380, B.to + 30) })} /></View>
            </View>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Chip small label="Helg også" active={B.weekend} onPress={() => setB({ weekend: !B.weekend })} />
              <Chip small label={'Varsel ' + B.notice + ' t før'} onPress={() => setB({ notice: B.notice >= 48 ? 2 : B.notice < 12 ? 12 : B.notice * 2 })} />
              <Chip small label={B.gap + ' min luft'} onPress={() => setB({ gap: B.gap >= 30 ? 0 : B.gap + 15 })} />
              <Chip small label={B.days + ' dager fram'} onPress={() => setB({ days: B.days >= 28 ? 7 : B.days + 7 })} />
            </View>
            <Txt style={{ fontSize: 12.5, color: C.muted }}>Nå: {Math.round(freeMin / 60)} timer ledig de neste {B.days} dagene. Kalender, faste oppgaver og tidsblokker holdes av automatisk.</Txt>
            <Btn label={busy ? 'Lagrer …' : page ? 'Oppdater siden' : 'Lag booking-side'} icon="check" disabled={busy || slug.length < 3} style={{ height: 44 }} onPress={() => save()} />
          </Card>

          {bookings.length ? (
            <Card style={{ gap: 2 }}>
              <Txt w="b" style={{ fontSize: 12.5, color: C.muted, marginBottom: 4 }}>KOMMENDE BOOKINGER</Txt>
              {bookings.map(b => (
                <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line }}>
                  <View style={{ flex: 1 }}>
                    <Txt w="b" style={{ fontSize: 14 }}>{b.name}</Txt>
                    <Txt style={{ fontSize: 12, color: C.muted }}>{new Date(b.start_at).toLocaleString('nb-NO', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{b.contact ? ' · ' + b.contact : ''}</Txt>
                  </View>
                  {b.contact && /@/.test(b.contact) ? <Press onPress={() => Linking.openURL('mailto:' + b.contact)} hitSlop={8}><Icon name="share" size={17} color={C.muted} /></Press> : null}
                  <Press onPress={() => { Cloud.setBooking(b.id, 'avslått').then(() => { setBookings(x => x.filter(y => y.id !== b.id)); const bt = state.tasks.find(y => y.bookingId === b.id); if (bt) A.deleteTask(bt.id); syncNow(); say('Bookingen er avlyst – tiden er ledig igjen'); }).catch(e => say(e.message)); }} hitSlop={8} accessibilityLabel="Avlys">
                    <Icon name="x" size={17} color={C.muted} />
                  </Press>
                </View>
              ))}
            </Card>
          ) : null}
        </>
      )}
    </Sheet>
  );
}

/** E-post til oppgaver + ukesoppsummering på e-post, via et ferdig utfylt Gmail-skript. */
export function MailSheet() {
  const { say } = useStore();
  const nav = useNav();
  const visible = !!nav.sheet && nav.sheet.kind === 'mail';
  const cs = useCloudStatus();
  const [token, setToken] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => {
    if (!visible || !cs.user) return;
    Cloud.inboxToken(false).then(setToken).catch(e => setErr(e.message));
  }, [visible, cs.user]);
  const plus = cs.user && cs.user.email ? cs.user.email.replace('@', '+dagplan@') : '';
  const script = token ? gmailScript(Cloud.cloudUrl(), Cloud.cloudKey(), token) : '';
  const Step = ({ n, children }) => (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Txt w="x" style={{ fontSize: 11.5, color: C.accent }}>{n}</Txt></View>
      <Txt style={{ flex: 1, fontSize: 13.5, lineHeight: 19 }}>{children}</Txt>
    </View>
  );
  if (!cs.user) {
    return (
      <Sheet visible={visible} onClose={nav.close} title="E-post til Dagplan" art={C.glass ? IMG.ill.inbox : null}>
        {C.glass ? null : <Image source={IMG.ill.inbox} style={{ width: 110, height: 110, alignSelf: 'center' }} resizeMode="contain" />}
      <Txt style={[{ fontSize: 14, color: C.muted, lineHeight: 20 }, artPad()]}>Logg inn først, så kan e-poster bli oppgaver og du får ukesoppsummering på e-post.</Txt>
        <Btn label="Logg inn" icon="users" onPress={() => nav.open('account')} />
      </Sheet>
    );
  }
  return (
    <Sheet visible={visible} onClose={nav.close} title="E-post til Dagplan" art={C.glass ? IMG.ill.inbox : null}>
      {C.glass ? null : <Image source={IMG.ill.inbox} style={{ width: 90, height: 90, alignSelf: 'center' }} resizeMode="contain" />}
      <Txt style={[{ fontSize: 13, color: C.muted, marginTop: -6, lineHeight: 19 }, artPad()]}>
        Videresend en e-post, så havner den i innboksen i Dagplan med lenke tilbake til e-posten. Søndag kl. 19 får du en ukesoppsummering: hva du fikk gjort, hva som gjenstår, og hva neste uke ser ut som.
      </Txt>
      <Card>
        <Txt w="b" style={{ fontSize: 12.5, color: C.muted }}>OPPSETT FOR GMAIL (ÉN GANG, 2 MIN)</Txt>
        <Step n="1">Trykk «Kopier skriptet» under og velg Kopier.</Step>
        <Step n="2">Åpne script.google.com på PC → «Nytt prosjekt» → slett det som står der → lim inn → lagre.</Step>
        <Step n="3">Velg funksjonen «oppsett» øverst og trykk Kjør. Godkjenn tilgang til Gmail.</Step>
        <Step n="4">Ferdig. Videresend til <Txt w="b">{plus}</Txt> – eller gi e-posten merket «Dagplan».</Step>
        {err ? <Txt style={{ fontSize: 13, color: C.imp }}>{err}</Txt> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn label="Kopier skriptet" icon="share" disabled={!token} style={{ flex: 1, height: 42 }} onPress={() => Share.share({ title: 'Dagplan-skript', message: script })} />
          <Btn label="Åpne" kind="soft" style={{ height: 42 }} onPress={() => Linking.openURL('https://script.google.com/home/projects/create')} />
        </View>
      </Card>
      <Card>
        <Txt w="b" style={{ fontSize: 12.5, color: C.muted }}>ANDRE MÅTER (SNARVEIER, ZAPIER …)</Txt>
        <Txt style={{ fontSize: 12.5, color: C.muted, lineHeight: 18 }}>Send POST til {Cloud.cloudUrl() || '(server)'}/rest/v1/rpc/add_inbox med p_token og p_title. Nøkkelen din:</Txt>
        <Txt selectable style={{ fontFamily: 'monospace', fontSize: 12, color: C.text }}>{token || '…'}</Txt>
        <Chip small danger label="Lag ny nøkkel (gammel slutter å virke)" onPress={() => Cloud.inboxToken(true).then(t => { setToken(t); say('Ny nøkkel – lim inn skriptet på nytt'); }).catch(e => say(e.message))} />
      </Card>
    </Sheet>
  );
}
