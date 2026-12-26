import { addDays, dkey, diffDays, dow, fromKey, todayKey, weekStart } from './dates';

const WD = {
  man: 1, mandag: 1, tir: 2, tirsdag: 2, ons: 3, onsdag: 3, tor: 4, torsdag: 4,
  fre: 5, fredag: 5, 'lør': 6, 'lørdag': 6, 'søn': 0, 'søndag': 0
};
const WD_FULL = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];
const WD_RE = '(mandag|man|tirsdag|tir|onsdag|ons|torsdag|tor|fredag|fre|lørdag|lør|søndag|søn)';
const MONTHS = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
const MON_RE = '(januar|jan|februar|feb|mars|mar|april|apr|mai|juni|jun|juli|jul|august|aug|september|sept|sep|oktober|okt|november|nov|desember|des)';
const NUM = { en: 1, ett: 1, et: 1, to: 2, tre: 3, fire: 4, fem: 5, seks: 6, 'sju': 7, syv: 7, 'åtte': 8, ni: 9, ti: 10 };
const num = x => (NUM[String(x).toLowerCase()] || parseInt(x, 10));

function nextDow(base, d) { return addDays(base, (d - dow(base) + 7) % 7); }
function addMonths(k, n) { const d = fromKey(k), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return dkey(d); }
/** Dag og måned → dato. Uten årstall velges neste gang datoen kommer. */
function mkDate(base, d, m, y) {
  if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const y0 = y ? (y < 100 ? 2000 + y : y) : fromKey(base).getFullYear();
  const at = yy => { const x = new Date(yy, m - 1, d); return x.getMonth() === m - 1 ? dkey(x) : null; };
  if (y) return at(y0);
  for (let i = 0; i < 9; i++) { const k = at(y0 + i); if (k && k >= base) return k; } // 29. februar: neste skuddår
  return null;
}

/**
 * Tolker en hurtigoppgave.
 * «Tilbud 2T #Salg !», «Ring Per 15M kl14», «Trening 45 minutter i morgen», «Møte 10–11:30 fredag»,
 * «Tannlege 15. januar kl 9», «Rapport innen fredag», «Trening hver mandag og onsdag», «Idé til app senere».
 */
export function parseTask(text, baseKey, nowRef) {
  const base = baseKey || todayKey();
  let s = ' ' + String(text || '').replace(/\s+/g, ' ').trim() + ' ';
  let dueNext = false;
  let repeat = null, date, due = null, at = null, min = null, inbox = false, imp = false;
  const eat = (re, fn) => { s = s.replace(re, (...a) => { const r = fn(...a); return r === false ? a[0] : ' '; }); };

  // ---- Gjentakelser ----
  eat(/\s(?:hver\s+dag|hver\s+eneste\s+dag)(?=\s)/i, () => { repeat = { kind: 'daily' }; });
  // «annenhver dag», «hver 3. dag», «hver 2. uke», «hver kveld»
  eat(/\s(?:annenhver|annen\s?hver|hver\s+andre)\s+dag(?=\s)/i, () => { repeat = { kind: 'daily', every: 2, from: base }; });
  eat(/\shver\s+([2-9]|1\d|2\d|30)\.?\s+dag(?=\s)/i, (m, n) => { repeat = { kind: 'daily', every: +n, from: base }; });
  s = s.replace(/\shver\s+2\.?\s+uke(?=\s)/i, ' annenhver uke');
  s = s.replace(/\shver\s+kveld(?=\s)/i, () => { repeat = { kind: 'daily' }; return ' i kveld'; });
  eat(/\shver\s+morgen(?=\s)/i, () => { repeat = { kind: 'daily' }; });
  // «daglig» bare når det står til slutt (ellers «daglig leder»)
  eat(/\sdaglig(?=\s*(?:$|\d|#|!|kl))/i, () => { repeat = { kind: 'daily' }; });
  eat(/\s(?:hverdager|hver\s+(?:uke|hver)dag|ukedager|alle\s+hverdager)(?=\s)/i, () => { repeat = { kind: 'weekdays' }; });
  eat(new RegExp('\\s(annenhver|annen\\s?hver|hver\\s+andre|hver)\\s+' + WD_RE + '((?:\\s*(?:,|og|\\+|\\s)\\s*' + WD_RE + ')*)(?=\\s)', 'i'), (m, k, w, more) => {
    const all = [w].concat((more || '').toLowerCase().match(new RegExp(WD_RE, 'g')) || []).map(x => WD[x.toLowerCase()]);
    const dows = all.filter((x, i) => all.indexOf(x) === i);
    repeat = { kind: 'weekly', dow: dows[0] };
    if (dows.length > 1) repeat.dows = dows;
    if (k.toLowerCase() !== 'hver') { repeat.every = 2; repeat.from = weekStart(nextDow(base, dows[0])); }
  });
  // «trening tirsdag og torsdag» uten «hver»: to faste dager i uka
  eat(new RegExp('\\s(mandag|tirsdag|onsdag|torsdag|fredag|lørdag|søndag|tir|ons|tor)\\s*(?:,|og|\\+)\\s*(mandag|tirsdag|onsdag|torsdag|fredag|lørdag|søndag|tir|ons|tor|fre)(?=\\s)', 'i'), (m, a, b) => { if (repeat) return false; const x = WD[a.toLowerCase()], y = WD[b.toLowerCase()]; if (x === y) return false; repeat = { kind: 'weekly', dow: x, dows: [x, y] }; });
  eat(/\s(annenhver|annen\s?hver|hver\s+andre|hver)\s+uke(?=\s)/i, (m, k) => { repeat = { kind: 'weekly', dow: dow(base) }; if (k.toLowerCase() !== 'hver') { repeat.every = 2; repeat.from = weekStart(base); } });
  eat(/\s(?:(?:den\s+)?(\d{1,2})\.?\s+(?:i\s+)?hver\s+måned|(?:hver\s+måned|månedlig)(?:\s+den)?\s+(\d{1,2})\.?(?!\s*(?:-|–|\d|m\s|min|t\s|time|kr|jan|feb|mar|apr|mai|jun|jul|aug|sep|okt|nov|des)|\s+(?:minutt|time))|hver\s+(\d{1,2})\.\s+i\s+måneden)(?=\s)/i, (m, a, b, c) => { const d = +(a || b || c); if (!(d >= 1 && d <= 31)) return false; repeat = { kind: 'monthly', day: d }; return undefined; });
  if (!repeat) eat(/\s(?:hver\s+måned|månedlig)(?=\s)/i, () => { repeat = { kind: 'monthly', day: fromKey(base).getDate() }; });

  // ---- Vanlige vendinger ----
  // «til mandag: regnskap» og «rapport til fredag» er frister, ikke dagen du gjør det
  s = s.replace(/^\s*til\s+(mandag|tirsdag|onsdag|torsdag|fredag|lørdag|søndag)\s*:/i, ' innen $1 ').replace(/\stil\s+(mandag|tirsdag|onsdag|torsdag|fredag)\s*$/i, ' innen $1 ');
  eat(/^\s*viktig\s*:/i, () => { imp = true; });
  eat(/\s(?:haster|asap|snarest|så\s+snart\s+som\s+mulig)[!.]*(?=\s)/i, () => { imp = true; });
  // Klokka: «halv 9», «kvart over 4», «kvart på 3»
  const HR = '(\\d{1,2}|ett|to|tre|fire|fem|seks|sju|syv|åtte|ni|ti|elleve|tolv)';
  const hr = x => { const v = { elleve: 11, tolv: 12 }[String(x).toLowerCase()] || num(x); return v >= 1 && v <= 6 ? v + 12 : v; };
  const said = (re, off) => eat(re, (m, h) => { const v = hr(h); if (!v || v > 24 || at != null) return false; at = v * 60 + off; return undefined; });
  said(new RegExp('\\s(?:kl\\.?|klokka|klokken)?\\s*halv\\s+' + HR + '(?=\\s)', 'i'), -30);
  said(new RegExp('\\s(?:kl\\.?|klokka|klokken)?\\s*kvart\\s+over\\s+' + HR + '(?=\\s)', 'i'), 15);
  said(new RegExp('\\s(?:kl\\.?|klokka|klokken)?\\s*kvart\\s+på\\s+' + HR + '(?=\\s)', 'i'), -15);
  // «om en time» og «om 20 min» er et klokkeslett, ikke en varighet
  eat(/\som\s+(\d+(?:[.,]\d+)?|en|et|ett|to|tre|fire|en\s+halv)\s*(timer|time|t|minutter|min|m)(?=\s)/i, (m, n, u) => {
    if (at != null) return false;
    const v = /halv/i.test(n) ? 0.5 : NUM[n.toLowerCase()] || parseFloat(n.replace(',', '.'));
    const d = nowRef || new Date(), x = d.getHours() * 60 + d.getMinutes() + Math.round(v * (/^m/i.test(u) ? 1 : 60));
    if (x >= 1440) return false;
    at = Math.round(x / 5) * 5; date = base; return undefined;
  });

  // ---- Frister: «innen fredag», «frist 15. januar» ----
  s = s.replace(/\s(?:innen|frist|senest)(?=\s+(?:i\s+(?:dag|morgen|overmorgen)|(?:på\s+)?(?:mandag|tirsdag|onsdag|torsdag|fredag|lørdag|søndag)|neste\s+uke|\d{1,2}[./]))/i, () => { dueNext = true; return ''; });

  // ---- Datoer ----
  const setDate = k => { if (!k) return false; if (date === undefined) date = k; return undefined; };
  eat(new RegExp('\\s(?:den\\s+)?(\\d{1,2})\\.?\\s*' + MON_RE + '(?:\\s+(20\\d{2}))?(?=\\s)', 'i'), (m, d, mo, y) => {
    const k = mkDate(base, +d, MONTHS.findIndex(x => x.startsWith(mo.toLowerCase().slice(0, 3))) + 1, y ? +y : 0);
    if (repeat && repeat.kind === 'monthly') repeat.day = +d;
    return setDate(k);
  });
  eat(/\s(?:den\s+)?(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})?(?=\s)/i, (m, d, mo, y) => setDate(mkDate(base, +d, +mo, y ? +y : 0)));
  eat(/\sden\s+(\d{1,2})\.(\d{1,2})(?=\s)/i, (m, d, mo) => setDate(mkDate(base, +d, +mo, 0)));
  // «innen 31.12» og «15.1 kl 9» er datoer også uten punktum til slutt
  if (dueNext) eat(/\s(\d{1,2})\.(\d{1,2})(?=\s)/, (m, d, mo) => (date === undefined ? setDate(mkDate(base, +d, +mo, 0)) : false));
  else eat(/\s(\d{1,2})\.(\d{1,2})(?=\s+(?:kl|klokka|klokken)[.\s\d])/i, (m, d, mo) => (date === undefined ? setDate(mkDate(base, +d, +mo, 0)) : false));
  eat(/\s(\d{1,2})\/(\d{1,2})(?:[/.-](\d{4}|\d{2}))?(?=\s)/, (m, d, mo, y) => (!y && +d < +mo && +mo <= 4 ? false : setDate(mkDate(base, +d, +mo, y ? +y : 0))));
  eat(/\som\s+(\d+|en|et|ett|to|tre|fire|fem|seks|sju|syv|ti)\s+(dag|dager|uke|uker|måned|måneder)(?=\s)/i, (m, n, u) => {
    const c = num(n), w = u.toLowerCase();
    return setDate(w[0] === 'd' ? addDays(base, c) : w[0] === 'u' ? addDays(base, c * 7) : addMonths(base, c));
  });
  eat(/\s(?:i|til)\s+(?:helga|helgen|helg)(?=\s)/i, () => setDate(dow(base) === 0 ? base : nextDow(base, 6)));
  eat(/\sneste\s+uke(?=\s)/i, () => setDate(addDays(weekStart(base), 7)));
  eat(new RegExp('\\s(?:neste|førstkommende)\\s+' + WD_RE + '(?=\\s)', 'i'), (m, w) => { const k = nextDow(base, WD[w.toLowerCase()]); return setDate(k === base ? addDays(k, 7) : k); });
  eat(/\si\s+overmorgen(?=\s)/i, () => setDate(addDays(base, 2)));
  eat(/\si\s+(?:morgen|morra)\s+(?:tidlig|kveld)(?=\s)/i, () => setDate(addDays(base, 1)));
  eat(/\s(?:i\s*morgen|i\s+morra)(?=\s)/i, () => setDate(addDays(base, 1)));
  let evening = false;
  eat(/\s(?:i\s+kveld|i\s+ettermiddag)(?=\s)/i, m => { evening = /kveld/i.test(m) ? 1140 : 900; return setDate(base); });
  eat(/\si\s*dag(?=\s)/i, () => setDate(base));
  eat(new RegExp('\\spå\\s+' + WD_RE + '(?=\\s)', 'i'), (m, w) => setDate(nextDow(base, WD[w.toLowerCase()])));
  eat(/\s(mandag|tirsdag|onsdag|torsdag|fredag|lørdag|søndag)(?=\s)/i, (m, w) => setDate(nextDow(base, WD[w.toLowerCase()])));

  // ---- Klokkeslett: «kl 14», «14:30», «kl 10–11:30», «fra 10 til 11» ----
  const hm = (h, m) => { const a = +h * 60 + (m ? +m : 0); return +h < 24 && (!m || +m < 60) ? a : null; };
  const range = (h1, m1, h2, m2) => {
    const a = hm(h1, m1), b = hm(h2, m2);
    if (a == null || b == null || at != null) return false;
    const len = b > a ? b - a : b + 1440 - a;
    if (len > 720) return false;
    at = a; min = len; return undefined;
  };
  eat(/\s(?:klokka|klokken|kl\.?|fra(?:\s+kl\.?)?)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(?:-|–|—|til)\s*(?:kl\.?\s*)?(\d{1,2})(?:[:.](\d{2}))?(?=\s)/i, (m, a, b, c, d) => range(a, b, c, d));
  eat(/\s(\d{1,2}):(\d{2})\s*(?:-|–|—|til)\s*(\d{1,2})(?:[:.](\d{2}))?(?=\s)/i, (m, a, b, c, d) => range(a, b, c, d));
  eat(/(?<!\s(?:side|sidene|kap|kapittel|nr|punkt|uke))\s(\d{1,2})\s?[-–—]\s?(\d{1,2})(?::(\d{2}))?(?=\s)/i, (m, a, c, d) => (+a >= 5 && +c > +a && +c <= 24 ? range(a, 0, c === '24' ? 23 : c, d) : false));
  eat(/\s(\d{1,2})\.([0-5]\d)\s?[-–—]\s?(\d{1,2})(?:[:.]([0-5]\d))?(?=\s)/, (m, a, b, c, d) => (+a >= 5 ? range(a, b, c, d) : false));
  eat(/\s(\d{1,2})\s?[-–—]\s?(\d{1,2})\.([0-5]\d)(?=\s)/, (m, a, c, d) => (+a >= 5 && +c > +a ? range(a, 0, c, d) : false));
  eat(/\s(?:klokka|klokken|kl\.?|@)\s*(\d{1,2})(?:[:.]?(\d{2}))?(?=\s)/i, (m, h, mm) => { const a = hm(h, mm); if (a == null || at != null) return false; at = a; return undefined; });
  eat(/\s(\d{1,2}):(\d{2})(?=\s)/, (m, h, mm) => { const a = hm(h, mm); if (a == null || at != null) return false; at = a; return undefined; });
  // «17.30» uten «kl»: klokkeslett, ikke dato (15.01 er alt tatt som dato når den har punktum bak eller «den» foran)
  eat(/\s(\d{1,2})\.(\d{2})\s*(?:-|–|—|til)\s*(\d{1,2})\.(\d{2})(?=\s)/i, (m, a, b, c, d) => range(a, b, c, d));
  eat(/(?<!\s(?:versjon|v|kap|kapittel|punkt|nr|pris|kr))\s(\d{1,2})\.(\d{2})(?=\s)/i, (m, h, mm) => { if (+mm % 5 || +h < 5) return false; const a = hm(h, mm); if (a == null || at != null) return false; at = a; return undefined; });
  // «mandag morgen», «fredag kveld»
  if (date !== undefined || dueNext) eat(/\s(morgen|formiddag|ettermiddag|kveld)\s*$/i, (m, w) => { if (at == null) at = { morgen: 480, formiddag: 600, ettermiddag: 840, kveld: 1140 }[w.toLowerCase()]; });
  if ((repeat || date !== undefined) && at == null) eat(/\s(\d{1,2})\s*$/, (m, h) => { if (+h < 6 || +h > 23) return false; at = +h * 60; return undefined; });
  if (evening && at == null) at = evening;

  // ---- Varighet ----
  const add = n => { min = (min || 0) + Math.round(n); };
  const fl = x => parseFloat(String(x).replace(',', '.'));
  eat(/\s(?:en\s+og\s+en\s+halv|halvannen)\s+time(?=\s)/i, () => add(90));
  // «en time» er varighet, men «bestill en time hos legen» er det ikke
  if (!/\s(?:bestill|bestille|få|ha|booke|book|time)\s+(?:en\s+)?time(?=\s)/i.test(s) && !/\stime\s+(?:hos|til|med)\s/i.test(s)) eat(/\s(?:en|1)\s+time(?=\s)/i, () => add(60));
  eat(/\s(?:en\s+)?halvtime(?=\s)/i, () => add(30));
  eat(/\s(?:en\s+)?halv\s+time(?=\s)/i, () => add(30));
  eat(/\s(?:et\s+)?kvarter(?=\s)/i, () => add(15));
  eat(/\s(to|tre|fire|fem|seks)\s+timer(?=\s)/i, (m, n) => add(num(n) * 60));
  eat(/\s(\d+(?:[.,]\d+)?)\s*(?:timer|time|t|h)\s*(?:og\s+)?(\d{1,2})\s*(?:minutter|minutt|min|m)?(?=\s)/i, (m, h, mm) => add(fl(h) * 60 + +mm));
  eat(/\s(\d+(?:[.,]\d+)?)\s*(?:timer|time|t|h)(?=\s)/i, (m, h) => add(fl(h) * 60));
  eat(/\s(\d+)\s*(?:minutter|minutt|min)(?=\s)/i, (m, n) => add(+n));
  // «30M»/«30m» er minutter, men «500 m» og «5 m tau» er meter
  eat(/\s(\d+)m(?=\s)/i, (m, n) => (+n > 480 ? false : add(+n)));
  eat(/\s(\d+)\s+m(?=\s*(?:$|[#!]))/i, (m, n) => (+n > 240 || +n % 5 ? false : add(+n)));

  let zone;
  eat(/\s(?:privat|etter\s+jobb(?:en)?)(?=\s*(?:$|[#!]))/i, () => { zone = 'privat'; });

  // ---- Resten: prosjekt, viktig, innboks ----
  eat(/\s(?:senere|en\s+gang|#innboks|til\s+innboks(?:en)?|i\s+innboks(?:en)?)(?=\s*(?:$|[#!]))/i, () => { inbox = true; });
  let project = '';
  const rest = [];
  for (const tk of s.split(' ').filter(Boolean)) {
    if (tk[0] === '#' && tk.length > 1) { project = tk.slice(1); continue; }
    if (/^!+$/.test(tk)) { imp = true; continue; }
    rest.push(tk);
  }
  if (rest.length > 1 && /^viktig!?$/i.test(rest[rest.length - 1])) { rest.pop(); imp = true; }
  while (rest.length > 1 && (/^(?:og|,|–|-)$/i.test(rest[rest.length - 1]) || (repeat && date && /^fra$/i.test(rest[rest.length - 1])))) rest.pop();
  if (dueNext && date) { due = date; date = undefined; }
  if (min != null) min = min <= 0 ? null : Math.min(600, min);
  return { title: rest.join(' '), min, project, imp, at, date, inbox, repeat, due, zone };
}

export function repeatLabel(r) {
  if (!r) return '';
  if (r.kind === 'daily') return r.every === 2 ? 'annenhver dag' : r.every > 2 ? 'hver ' + r.every + '. dag' : 'hver dag';
  if (r.kind === 'weekdays') return 'hverdager';
  if (r.kind === 'monthly') return 'hver måned den ' + r.day + '.';
  if (r.kind === 'weekly') {
    const ds = r.dows || [r.dow];
    const names = ds.length > 1 ? ds.slice().sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map(d => WD_FULL[d].slice(0, 3)).join(', ') : WD_FULL[ds[0]];
    return (r.every === 2 ? 'annenhver ' : 'hver ') + names;
  }
  return '';
}

export function repeatMatches(r, key) {
  if (!r) return false;
  const d = dow(key);
  if (r.kind === 'daily') return r.every > 1 && r.from ? diffDays(r.from, key) % r.every === 0 : true;
  if (r.kind === 'weekdays') return d >= 1 && d <= 5;
  if (r.kind === 'monthly') {
    const x = fromKey(key), last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
    return x.getDate() === Math.min(r.day, last);
  }
  if (r.kind === 'weekly') {
    if ((r.dows || [r.dow]).indexOf(d) < 0) return false;
    return r.every > 1 && r.from ? Math.abs(Math.round(diffDays(r.from, weekStart(key)) / 7)) % r.every === 0 : true;
  }
  return false;
}
