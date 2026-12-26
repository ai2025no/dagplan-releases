/* global fetch */
// Snakker med Supabase over vanlig HTTPS (ingen ekstra pakker): innlogging med engangskode på e-post,
// synk av planen, delte lister og booking-side.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CLOUD_KEY, CLOUD_URL } from '../cloud.config';

const SESSION = 'dagplan:session';
let cfg = { url: CLOUD_URL, key: CLOUD_KEY };
let session = null;
const subs = new Set();

export function configure(url, key) {
  cfg = { url: (url || CLOUD_URL || '').replace(/\/+$/, ''), key: key || CLOUD_KEY };
}
export const configured = () => !!(cfg.url && cfg.key);
export const currentUser = () => (session ? session.user : null);
export function onAuth(fn) { subs.add(fn); return () => subs.delete(fn); }
const emit = () => subs.forEach(fn => fn(currentUser()));

export async function loadSession() {
  try { const raw = await AsyncStorage.getItem(SESSION); session = raw ? JSON.parse(raw) : null; } catch (e) { session = null; }
  emit();
  return currentUser();
}
async function saveSession(s) {
  session = s ? { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600), user: s.user ? { id: s.user.id, email: s.user.email } : session && session.user } : null;
  if (session) await AsyncStorage.setItem(SESSION, JSON.stringify(session)); else await AsyncStorage.removeItem(SESSION);
  emit();
}

async function call(path, opts) {
  if (!configured()) throw new Error('Serveren er ikke satt opp ennå');
  const o = opts || {};
  const headers = Object.assign({ apikey: cfg.key, 'Content-Type': 'application/json' }, o.headers || {});
  if (o.auth !== false) {
    await fresh();
    headers.Authorization = 'Bearer ' + (session ? session.access_token : cfg.key);
  }
  const r = await fetch(cfg.url + path, { method: o.method || 'GET', headers, body: o.body != null ? JSON.stringify(o.body) : undefined });
  const txt = await r.text();
  let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = txt; }
  if (!r.ok) {
    const msg = (j && (j.msg || j.message || j.error_description || j.error)) || 'Feil ' + r.status;
    const err = new Error(msg); err.status = r.status; throw err;
  }
  return j;
}

async function fresh() {
  if (!session || !session.refresh_token) return;
  if (session.expires_at - 60 > Date.now() / 1000) return;
  try {
    const j = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, body: { refresh_token: session.refresh_token } });
    await saveSession(j);
  } catch (e) { if (e.status === 400 || e.status === 401) await saveSession(null); }
}

// ---- Innlogging: e-post → 6-sifret kode ----
export async function sendCode(email) {
  await call('/auth/v1/otp', { method: 'POST', auth: false, body: { email: email.trim().toLowerCase(), create_user: true } });
}
export async function verifyCode(email, code) {
  const j = await call('/auth/v1/verify', { method: 'POST', auth: false, body: { email: email.trim().toLowerCase(), token: code.trim(), type: 'email' } });
  await saveSession(j);
  return currentUser();
}
export async function signOut() {
  try { await call('/auth/v1/logout', { method: 'POST' }); } catch (e) {}
  await saveSession(null);
}

// ---- Synk ----
export async function pullState() {
  const u = currentUser(); if (!u) return null;
  const rows = await call('/rest/v1/user_state?select=data,updated_at&user_id=eq.' + u.id);
  return rows && rows[0] ? rows[0] : null;
}
export async function pushState(data, device) {
  const u = currentUser(); if (!u) return;
  await call('/rest/v1/user_state', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { user_id: u.id, data, device: device || 'telefon', updated_at: new Date().toISOString() } });
}

// ---- Delte lister ----
export async function myLists() {
  const lists = await call('/rest/v1/lists?select=id,name,emoji,code,owner,kind,list_members(user_id,name)&order=created_at');
  const ids = (lists || []).map(l => l.id);
  const items = ids.length ? await call('/rest/v1/list_items?select=*&list_id=in.(' + ids.join(',') + ')&order=done,updated_at.desc') : [];
  return (lists || []).map(l => Object.assign({}, l, { items: (items || []).filter(i => i.list_id === l.id) }));
}
export const createList = (name, emoji) => call('/rest/v1/lists', { method: 'POST', headers: { Prefer: 'return=representation' }, body: { name, emoji, owner: currentUser().id } });
export const joinList = (code, name) => call('/rest/v1/rpc/join_list', { method: 'POST', body: { p_code: code, p_name: name || null } });
export const removeMember = (id, userId) => call('/rest/v1/list_members?list_id=eq.' + id + '&user_id=eq.' + userId, { method: 'DELETE' });
export const leaveList = id => call('/rest/v1/list_members?list_id=eq.' + id + '&user_id=eq.' + currentUser().id, { method: 'DELETE' });
export const deleteList = id => call('/rest/v1/lists?id=eq.' + id, { method: 'DELETE' });
export const addItem = (listId, title, assignee) => call('/rest/v1/list_items', { method: 'POST', headers: { Prefer: 'return=representation' }, body: { list_id: listId, title, assignee: assignee || null } });
export const updateItem = (id, p) => call('/rest/v1/list_items?id=eq.' + id, { method: 'PATCH', body: Object.assign({}, p, { updated_at: new Date().toISOString() }) });
export const deleteItem = id => call('/rest/v1/list_items?id=eq.' + id, { method: 'DELETE' });

// ---- Booking-side ----
export async function getBookingPage() {
  const u = currentUser(); if (!u) return null;
  const r = await call('/rest/v1/booking_pages?select=*&user_id=eq.' + u.id);
  return r && r[0] ? r[0] : null;
}
export const saveBookingPage = p => call('/rest/v1/booking_pages', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: Object.assign({ user_id: currentUser().id, updated_at: new Date().toISOString() }, p) });
export const myBookings = () => call('/rest/v1/bookings?select=*&status=neq.avslått&end_at=gte.' + new Date(Date.now() - 86400000).toISOString() + '&order=start_at');
export const setBooking = (id, status) => call('/rest/v1/bookings?id=eq.' + id, { method: 'PATCH', body: { status } });

// ---- «Oss»: felles dag for to ----
export async function ossLists() {
  return (await call('/rest/v1/lists?select=id,name,emoji,code,owner&kind=eq.oss&order=created_at')) || [];
}
export const createOss = () => call('/rest/v1/lists', { method: 'POST', headers: { Prefer: 'return=representation' }, body: { name: 'Oss', emoji: '💞', kind: 'oss', owner: currentUser().id } });
export const ossItems = ids => (ids.length ? call('/rest/v1/list_items?select=*&list_id=in.(' + ids.join(',') + ')&order=date,at') : Promise.resolve([]));
export const upsertOss = rows => (rows.length ? call('/rest/v1/list_items?on_conflict=list_id,src', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: rows }) : Promise.resolve());
export const deleteItems = ids => (ids.length ? call('/rest/v1/list_items?id=in.(' + ids.join(',') + ')', { method: 'DELETE' }) : Promise.resolve());

// ---- Innboks-nøkkel (e-post → oppgaver) ----
export const inboxToken = fresh => call('/rest/v1/rpc/my_inbox_token', { method: 'POST', body: { p_new: !!fresh } });
export const pullInbox = () => call('/rest/v1/inbox_items?select=*&order=created_at');
export const clearInbox = ids => (ids.length ? call('/rest/v1/inbox_items?id=in.(' + ids.join(',') + ')', { method: 'DELETE' }) : Promise.resolve());
export const cloudUrl = () => cfg.url;
export const cloudKey = () => cfg.key;
