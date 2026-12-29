// Forslag mens du skriver: det du har lagt inn før, ledige tider, prosjekter, navn og ting som ligger der fra før.
// Ren JS uten nett. Alt regnes ut på telefonen fra dine egne oppgaver.
import { addDays, cap, clock, dayTitle, diffDays, dkey, dow, fmtDur, shortDate, todayKey } from './dates';
import { normTitle } from './learn';
import { isWorkDay, planDay } from './plan';
import { projectList } from './model';
import { suggestTemplates } from './templates';

// Vanlige ting, brukt bare til historikken din vet mer
const COMMON = [['Svare på e-post', 30], ['Sende faktura', 15], ['Betale regninger', 15], ['Handle mat', 45], ['Lage middag', 45], ['Vaske klær', 20], ['Rydde kjøkkenet', 20], ['Støvsuge', 30], ['Gå tur', 45], ['Trene', 60], ['Lese', 30],
  ['Bestille time hos legen', 10], ['Bestille time hos tannlegen', 10], ['Hente pakke', 20], ['Levere pakke', 20], ['Kjøpe gave', 30], ['Planlegge uka', 20], ['Lage tilbud', 60], ['Følge opp kunde', 15], ['Møte', 60], ['Regnskap', 60],
  ['Oppdatere nettsiden', 60], ['Skrive referat', 20], ['Bestille varer', 20], ['Vaske bilen', 40], ['Skifte dekk', 45], ['Bake', 60], ['Hente barna', 30], ['Legge ut innlegg', 20], ['Ta sikkerhetskopi', 10],
  ['Løpe', 45], ['Løpetur', 45], ['Jogge', 40], ['Styrketrening', 60], ['Yoga', 30], ['Svømme', 60], ['Sykle', 60], ['Skitur', 120], ['Fottur', 120], ['Strekke ut', 10], ['Lufte hunden', 30], ['Gi hunden mat', 10], ['Dusje', 15], ['Meditere', 10],
  ['Ringe mamma', 20], ['Ringe legen', 10], ['Ringe kunde', 15], ['Ringe tilbake', 10], ['Svare på meldinger', 15], ['Sende tilbud', 20], ['Sende e-post', 10], ['Skrive tilbud', 45], ['Kundemøte', 60], ['Teammøte', 30], ['Forberede møte', 30], ['Skrive rapport', 60], ['Purre på faktura', 10], ['Føre kvitteringer', 30], ['Levere mva', 45], ['Bokføring', 60],
  ['Handle', 45], ['Handle klær', 60], ['Lage frokost', 20], ['Lage matpakke', 10], ['Lage lunsj', 20], ['Middag', 45], ['Planlegge middager', 20], ['Ta oppvasken', 15], ['Tømme oppvaskmaskinen', 10], ['Brette klær', 20], ['Stryke', 30], ['Skifte sengetøy', 15], ['Vaske badet', 30], ['Vaske gulvet', 30], ['Vaske vinduer', 60], ['Rydde', 30], ['Rydde garasjen', 90], ['Rydde soverommet', 20], ['Kaste søppel', 10], ['Kjøre til gjenvinning', 60], ['Vanne planter', 10], ['Klippe plenen', 60], ['Måke snø', 30], ['Male', 120], ['Snekre', 120],
  ['Kjøre barna', 30], ['Levere i barnehagen', 20], ['Hente i barnehagen', 20], ['Hjelpe med lekser', 30], ['Lese for barna', 20], ['Leke med barna', 45], ['Foreldremøte', 90], ['Kjøpe bursdagsgave', 30], ['Pakke inn gaver', 30], ['Planlegge bursdag', 45], ['Date', 120], ['Besøk', 120],
  ['Tannlege', 60], ['Legetime', 45], ['Frisør', 45], ['Fysioterapi', 45], ['Hente medisin', 15], ['Dyrlege', 45], ['Fylle bensin', 10], ['Lade bilen', 30], ['EU-kontroll', 60], ['Bestille verksted', 10], ['Pakke koffert', 45], ['Bestille reise', 45], ['Bestille hotell', 30],
  ['Lese bok', 30], ['Lese Bibelen', 20], ['Be', 15], ['Gudstjeneste', 90], ['Øve gitar', 30], ['Øve piano', 30], ['Studere', 60], ['Lære språk', 20], ['Skrive dagbok', 10], ['Se film', 120], ['Hvile', 30], ['Designe forsiden', 60], ['Designe', 90], ['Programmere', 90], ['Teste appen', 45], ['Rette feil', 60], ['Lage video', 90], ['Redigere bilder', 45], ['Ta bilder', 45], ['Lage annonse', 45], ['Skrive tekst', 45], ['Publisere', 20], ['Research', 45], ['Planlegge', 30], ['Budsjett', 45], ['Søke jobb', 60], ['Oppdatere CV', 45]];

const clean = t => String(t || '').replace(/\s*\(\d+\/\d+\)$/, '').trim();
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const best = o => { let k = null; Object.keys(o).forEach(x => { if (k == null || o[x] > o[k]) k = x; }); return k; };

/** Alt du har lagt inn før, samlet per tittel. Regnes ut én gang per endring, ikke per tast. */
export function buildHistory(state) {
  const G = {}, off = (state.settings || {}).noSuggestFor || {};
  (state.tasks || []).forEach(t => {
    const title = clean(t.title), k = normTitle(title);
    if (!k || k.length < 2 || title.length > 70 || off[k]) return;
    const g = G[k] || (G[k] = { key: k, title, n: 0, last: '', at: 0, mins: [], dows: [0, 0, 0, 0, 0, 0, 0], hours: [], clocks: {}, proj: {}, open: null, rep: false });
    if (t.repeat) { g.rep = true; return; }
    const when = t.created || 0, day = t.doneAt ? dkey(new Date(t.doneAt)) : t.date || (when ? dkey(new Date(when)) : '');
    g.n++;
    if (when >= g.at) { g.at = when; g.title = title; }
    if (day > g.last) g.last = day;
    g.mins.push(t.done && t.actual >= 3 ? Math.max(5, Math.round(t.actual / 5) * 5) : t.min);
    if (t.project) g.proj[t.project] = (g.proj[t.project] || 0) + 1;
    if (day) g.dows[dow(day)]++;
    if (t.at != null) { g.hours.push(t.at); g.clocks[t.at] = (g.clocks[t.at] || 0) + 1; } else if (t.doneAt) { const d = new Date(t.doneAt); g.hours.push(d.getHours() * 60 + d.getMinutes()); }
    if (!t.done && !t.missed && !t.someday && (!g.open || (t.date || '9') < (g.open.date || '9'))) g.open = { id: t.id, date: t.date || null, tpl: !!t.tplId };
  });
  return Object.keys(G).map(k => { const g = G[k]; g.min = g.mins.length ? med(g.mins.slice(-5)) : 15; g.project = best(g.proj) || ''; return g; }).filter(g => g.n > 0);
}

// Tåler én skrivefeil når ordet er langt nok («fatura» → «faktura»)
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, e = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++e > 1) return false;
    if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; }
  }
  return e + (a.length - i) + (b.length - j) <= 1;
}
function fits(q, title) {
  const t = normTitle(title);
  if (t.indexOf(q) === 0) return 3;
  const tw = t.split(' '), qw = q.split(' ');
  if (tw.some((w, i) => tw.slice(i).join(' ').indexOf(q) === 0)) return 2;
  if (qw.length > 1 && qw.every(w => tw.some(x => x.indexOf(w) === 0))) return 1.6;
  if (q.length >= 4 && qw.every(w => tw.some(x => x.indexOf(w) === 0 || (w.length >= 4 && (near(w, x) || near(w, x.slice(0, w.length))))))) return 1;
  return 0;
}

const meta = (min, project, extra) => [min ? fmtDur(min) : '', project ? '#' + project : '', extra].filter(Boolean).join(' · ');
const where = d => (!d ? 'i innboksen' : Math.abs(diffDays(todayKey(), d)) <= 1 ? dayTitle(d).toLowerCase() : shortDate(d));

/**
 * Rader under skrivefeltet. ctx: { date, history, p (tolket tekst), max }
 * Hver rad: { k, kind:'again'|'move'|'open'|'project'|'person'|'common', title, sub, min, project, id, fill }
 */
export function suggestRows(state, text, ctx) {
  const raw = String(text || ''), p = ctx.p, H = ctx.history, max = ctx.max || 3, out = [];
  // «#nett» → prosjekter
  const tag = raw.match(/(?:^|\s)#([^\s#]*)$/);
  if (tag) {
    const q = tag[1].toLowerCase();
    projectList(state).map(x => x.name).filter(n => n && n.toLowerCase().indexOf(q) >= 0 && n.toLowerCase() !== q).sort((a, b) => a.toLowerCase().indexOf(q) - b.toLowerCase().indexOf(q)).slice(0, max + 1)
      .forEach(n => out.push({ k: 'p:' + n, kind: 'project', title: n, sub: 'Prosjekt', project: n, fill: raw.replace(/#[^\s#]*$/, '').trim() + ' ' }));
    return out;
  }
  // «Ring Pe» → folk du følger opp
  const word = (raw.match(/([^\s#!]{2,})$/) || [])[1];
  if (word && /\s/.test(raw.trim()) && !/\d/.test(word)) {
    const q = word.toLowerCase();
    (state.people || []).filter(x => !x.archived && x.name && x.name.toLowerCase().split(' ').some(w => w.indexOf(q) === 0) && raw.toLowerCase().indexOf(x.name.toLowerCase()) < 0).slice(0, 2)
      .forEach(x => out.push({ k: 'n:' + x.id, kind: 'person', title: x.name, sub: x.kind ? cap(x.kind) : 'Fra Oppfølging', pid: x.id, project: x.project || '', fill: raw.slice(0, raw.length - word.length) + x.name + ' ' }));
  }
  const q = normTitle(p && p.title);
  if (q.length < 2) return out;
  const today = todayKey(), date = ctx.date || today, wd = dow(date);
  // «ny kunde Fjordbygg mandag» → hele malen på én gang
  suggestTemplates(state, raw, 2).forEach(t => out.push({ k: 't:' + t.id, kind: 'template', id: t.id, title: t.name, sub: 'Mal · ' + t.n + ' steg · ' + fmtDur(t.min), project: t.project, start: t.start || (ctx.date && ctx.date >= today ? ctx.date : today) }));
  const hits = H.map(g => {
    const f = fits(q, g.title); if (!f) return null;
    const age = g.last ? Math.max(0, diffDays(g.last, today)) : 60;
    return { g, f, s: f * (1 + Math.log(1 + g.n)) * (age < 30 ? 1.3 : age > 120 ? 0.7 : 1) * (g.n > 1 && g.dows[wd] / g.n > 0.4 ? 1.2 : 1) };
  }).filter(Boolean).sort((a, b) => b.s - a.s);
  hits.forEach(({ g, f }) => {
    const same = normTitle(p.title) === g.key;
    if (g.open && (same || f >= 2)) {
      const here = (g.open.date || null) === (p.inbox ? null : date);
      if (same || !here) out.push({ k: 'h:' + g.key, kind: here || g.open.tpl ? 'open' : 'move', id: g.open.id, title: g.title, sub: 'Ligger allerede ' + where(g.open.date), min: g.min, project: g.project, date: g.open.date });
      else out.push({ k: 'h:' + g.key, kind: 'open', id: g.open.id, title: g.title, sub: 'Ligger allerede ' + where(g.open.date), date: g.open.date });
      return;
    }
    // Står alt i feltet fra før, er det bare prosjektet som er nytt
    if (same && (!g.project || p.project)) return;
    out.push({ k: 'h:' + g.key, kind: 'again', title: g.title, sub: meta(p.min || g.min, p.project || g.project, g.n > 1 ? g.n + ' ganger før' : ''), min: g.min, project: g.project, key: g.key });
  });
  if (out.length < max && !/\s\S*\d/.test(raw)) {
    const have = {}; out.forEach(o => { have[normTitle(o.title)] = 1; });
    const off = (state.settings || {}).noSuggestFor || {};
    COMMON.filter(c => { const k = normTitle(c[0]); return k !== q && !have[k] && !off[k] && (k.indexOf(q) === 0 || (q.length >= 4 && fits(q, c[0]) > 0)); }).forEach(c => out.push({ k: 'c:' + c[0], kind: 'common', title: c[0], sub: fmtDur(c[1]), min: c[1], project: '', key: normTitle(c[0]) }));
  }
  return out.slice(0, max);
}

/** Tomt felt: det du pleier å gjøre på denne ukedagen og tida, som ikke ligger der fra før. */
export function starters(state, H, date, now, max) {
  const wd = dow(date), today = todayKey();
  return H.filter(g => !g.open && !g.rep && g.last && g.last !== date && g.n >= 2).map(g => {
    const age = diffDays(g.last, today), share = g.dows[wd] / g.n;
    if (age > 45 || !(g.dows[wd] >= 2 || (g.n >= 3 && age >= 2))) return null;
    const h = g.hours.length ? med(g.hours) : null, soon = date === today && h != null ? Math.max(0, 1 - Math.abs(h - now) / 360) : 0.3;
    return { k: 's:' + g.key, key: g.key, kind: 'again', title: g.title, min: g.min, project: g.project, s: share * 2 + soon + Math.min(1, g.n / 8) };
  }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, max || 4);
}

/** Første ledige tider på en dag, uten å flytte noe som ligger der. */
export function freeSlots(state, date, min, opts) {
  const P = planDay(state, date, opts), out = [], len = Math.max(5, min || 15);
  if (P.off) return out;
  const busy = P.fixed.filter(x => x.type !== 'block').concat(P.placed.filter(t => !t.done)).map(x => [x.s, x.e]).sort((a, b) => a[0] - b[0]);
  let c = P.D.s;
  if (P.isToday) c = Math.max(c, Math.ceil((P.now + 1) / 5) * 5);
  const add = (s, e) => { if (e - s >= len) { out.push(s); const half = Math.max(s + len, 720); if (s < 720 && e - half >= len) out.push(half); } };
  busy.forEach(([s, e]) => { if (s > c) add(c, Math.min(s, P.D.e)); c = Math.max(c, e); });
  if (c < P.D.e) add(c, P.D.e);
  return out;
}

/** Inntil tre forslag til tid: i dag, og første dag med plass. */
export function slotChips(state, date, min, opts) {
  const out = [];
  let k = date;
  for (let i = 0; i < 8 && out.length < 3; i++, k = addDays(k, 1)) {
    if (i && !isWorkDay(state, k)) continue;
    freeSlots(state, k, min, opts).slice(0, i ? 1 : 2).forEach(s => { if (out.length < 3) out.push({ date: k, at: s, label: (k === date && k !== todayKey() ? '' : (Math.abs(diffDays(todayKey(), k)) <= 1 ? dayTitle(k) : cap(shortDate(k))) + ' ') + clock(s) }); });
  }
  return out;
}

/** Noe annet på samme tid? Gir det som kolliderer, ellers null. */
export function clash(state, date, at, min, opts) {
  if (at == null || !date) return null;
  const P = planDay(state, date, opts), e = at + (min || 15);
  return P.placed.filter(x => x.pinned && !x.done).concat(P.fixed.filter(x => x.type === 'event' || x.type === 'habit')).find(x => x.s < e && x.e > at) || null;
}
