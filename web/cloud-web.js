// Supabase over fetch for nettsidene (samme som appen, men lagrer i localStorage).
import { CLOUD_KEY, CLOUD_URL } from '../src/cloud.config';

const LS = 'dagplan:web';
const load = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } };
const save = o => { try { localStorage.setItem(LS, JSON.stringify(Object.assign(load(), o))); } catch (e) { /* privat modus */ } };

export function cfg() {
  const w = (typeof window !== 'undefined' && window.DAGPLAN_CONFIG) || {};
  const l = load();
  return { url: (w.url || CLOUD_URL || l.url || '').replace(/\/+$/, ''), key: w.key || CLOUD_KEY || l.key || '' };
}
export const setServer = (url, key) => save({ url, key });
export const configured = () => { const c = cfg(); return !!(c.url && c.key); };
export const session = () => load().session || null;
export const user = () => (session() ? session().user : null);

async function call(path, o) {
  o = o || {};
  const c = cfg();
  if (!c.url) throw new Error('Serveren er ikke satt opp');
  const h = Object.assign({ apikey: c.key, 'Content-Type': 'application/json' }, o.headers || {});
  if (o.auth !== false) { await fresh(); const s = session(); h.Authorization = 'Bearer ' + (s ? s.access_token : c.key); }
  const r = await fetch(c.url + path, { method: o.method || 'GET', headers: h, body: o.body != null ? JSON.stringify(o.body) : undefined });
  const t = await r.text();
  let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
  if (!r.ok) { const e = new Error((j && (j.msg || j.message || j.error_description || j.error)) || 'Feil ' + r.status); e.status = r.status; throw e; }
  return j;
}
function keep(j) {
  const prev = session();
  save({ session: j ? { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: j.user ? { id: j.user.id, email: j.user.email } : prev && prev.user } : null });
}
async function fresh() {
  const s = session();
  if (!s || s.expires_at - 60 > Date.now() / 1000) return;
  try { keep(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, body: { refresh_token: s.refresh_token } })); } catch (e) { if (e.status === 400 || e.status === 401) keep(null); }
}
export const sendCode = email => call('/auth/v1/otp', { method: 'POST', auth: false, body: { email: email.trim().toLowerCase(), create_user: true } });
export async function verify(email, code) { keep(await call('/auth/v1/verify', { method: 'POST', auth: false, body: { email: email.trim().toLowerCase(), token: code.trim(), type: 'email' } })); return user(); }
export function logout() { keep(null); }
export async function pull() { const u = user(); const r = await call('/rest/v1/user_state?select=data,updated_at&user_id=eq.' + u.id); return r && r[0] ? r[0].data : null; }
export const push = data => call('/rest/v1/user_state', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { user_id: user().id, data, device: 'pc', updated_at: new Date().toISOString() } });
export async function lists() {
  const l = await call('/rest/v1/lists?select=id,name,emoji,code&order=created_at');
  const ids = (l || []).map(x => x.id);
  const it = ids.length ? await call('/rest/v1/list_items?select=*&list_id=in.(' + ids.join(',') + ')&order=done,updated_at.desc') : [];
  return (l || []).map(x => Object.assign({}, x, { items: it.filter(i => i.list_id === x.id) }));
}
export const addItem = (list_id, title) => call('/rest/v1/list_items', { method: 'POST', body: { list_id, title } });
export const setItem = (id, p) => call('/rest/v1/list_items?id=eq.' + id, { method: 'PATCH', body: Object.assign({}, p, { updated_at: new Date().toISOString() }) });
export const bookingPage = slug => call('/rest/v1/rpc/booking_page', { method: 'POST', auth: false, body: { p_slug: slug } });
export const bookSlot = (slug, start, name, contact, note) => call('/rest/v1/rpc/book_slot', { method: 'POST', auth: false, body: { p_slug: slug, p_start: start, p_name: name, p_contact: contact, p_note: note } });
export async function oss() {
  const l = await call('/rest/v1/lists?select=id&kind=eq.oss');
  if (!l || !l.length) return { list: null, items: [] };
  return { list: l[0].id, items: (await call('/rest/v1/list_items?select=*&list_id=eq.' + l[0].id)) || [] };
}
