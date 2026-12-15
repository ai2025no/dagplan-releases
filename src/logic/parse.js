import { addDays, dow, todayKey } from './dates';

const WD = {
  man: 1, mandag: 1, tir: 2, tirsdag: 2, ons: 3, onsdag: 3, tor: 4, torsdag: 4,
  fre: 5, fredag: 5, 'lør': 6, 'lørdag': 6, 'søn': 0, 'søndag': 0
};
const WD_FULL = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];
const WD_RE = '(man|mandag|tir|tirsdag|ons|onsdag|tor|torsdag|fre|fredag|lør|lørdag|søn|søndag)';

function nextDow(base, d) {
  const cur = dow(base);
  const diff = (d - cur + 7) % 7;
  return addDays(base, diff);
}

/**
 * Tolker en hurtigoppgave.
 * «Tilbud 2T #Salg !», «Ring Per 15M kl14», «Trening 45 minutter i morgen»,
 * «Rapport 1T hver fre», «Les 20M hverdager», «Ide til app senere».
 */
export function parseTask(text, baseKey) {
  const base = baseKey || todayKey();
  let s = ' ' + String(text || '').replace(/\s+/g, ' ') + ' ';
  let repeat = null;

  s = s.replace(/\s(hver\s+dag|daglig)(?=\s)/i, () => { repeat = { kind: 'daily' }; return ' '; });
  s = s.replace(/\s(hverdager|hver\s+ukedag|ukedager|alle\s+hverdager)(?=\s)/i, () => { repeat = { kind: 'weekdays' }; return ' '; });
  s = s.replace(new RegExp('\\shver\\s+' + WD_RE + '(?=\\s)', 'i'), (m, w) => { repeat = { kind: 'weekly', dow: WD[w.toLowerCase()] }; return ' '; });

  s = s.replace(/\s(en|1)\s+time(?=\s)/gi, ' 1T ')
    .replace(/\s(en\s+)?halvtime(?=\s)/gi, ' 30M ')
    .replace(/\s(et\s+)?kvarter(?=\s)/gi, ' 15M ')
    .replace(/(\d+(?:[.,]\d+)?)\s*(timer|time)(?=\s)/gi, '$1T')
    .replace(/(\d+)\s*(minutter|minutt)(?=\s)/gi, '$1M')
    .replace(/\si\s+overmorgen(?=\s)/gi, ' iovermorgen')
    .replace(/\si\s+morgen(?=\s)/gi, ' imorgen')
    .replace(/\si\s+dag(?=\s)/gi, ' idag')
    .replace(/\s(klokka|klokken|kl\.?)\s+(\d)/gi, ' kl$2')
    .replace(new RegExp('\\spå\\s+' + WD_RE + '(?=\\s)', 'gi'), (m, w) => ' ' + WD_FULL[WD[w.toLowerCase()]])
    .replace(/(\d)\s+(t|h|m|min)(?=\s)/gi, '$1$2');

  const toks = s.split(' ').filter(Boolean);
  let min = null, project = '', imp = false, at = null, date, inbox = false;
  const rest = [];
  for (const tk of toks) {
    let m;
    const low = tk.toLowerCase();
    if ((m = tk.match(/^(?:kl\.?|@)(\d{1,2})(?:[:.](\d{2}))?$/i))) {
      const h = +m[1], mm = m[2] ? +m[2] : 0;
      if (h < 24 && mm < 60) { at = h * 60 + mm; continue; }
    }
    if (low === 'imorgen') { date = addDays(base, 1); continue; }
    if (low === 'idag') { date = base; continue; }
    if (low === 'iovermorgen') { date = addDays(base, 2); continue; }
    if (WD_FULL.indexOf(low) >= 0) { date = nextDow(base, WD_FULL.indexOf(low)); continue; }
    if (low === 'senere' || low === 'innboks') { inbox = true; continue; }
    if ((m = tk.match(/^(\d+(?:[.,]\d+)?)(t|h)(\d{1,2})?(m|min)?$/i))) {
      min = (min || 0) + Math.round(parseFloat(m[1].replace(',', '.')) * 60) + (m[3] ? parseInt(m[3], 10) : 0);
      continue;
    }
    if ((m = tk.match(/^(\d+)(m|min)$/i))) { min = (min || 0) + parseInt(m[1], 10); continue; }
    if (tk[0] === '#' && tk.length > 1) { project = tk.slice(1); continue; }
    if (/^!+$/.test(tk)) { imp = true; continue; }
    rest.push(tk);
  }
  return { title: rest.join(' '), min, project, imp, at, date, inbox, repeat };
}

export function repeatLabel(r) {
  if (!r) return '';
  if (r.kind === 'daily') return 'hver dag';
  if (r.kind === 'weekdays') return 'hverdager';
  if (r.kind === 'weekly') return 'hver ' + WD_FULL[r.dow];
  return '';
}

export function repeatMatches(r, key) {
  if (!r) return false;
  const d = dow(key);
  if (r.kind === 'daily') return true;
  if (r.kind === 'weekdays') return d >= 1 && d <= 5;
  if (r.kind === 'weekly') return d === r.dow;
  return false;
}
