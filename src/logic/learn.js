// Lærer hvor lang tid ting faktisk tar – ut fra logget tid (fokus, tidtaking, dagsavslutning) på ferdige oppgaver.

export function normTitle(t) {
  return String(t || '').toLowerCase().replace(/\(\d\/\d\)/g, ' ').replace(/[0-9]+/g, ' ').replace(/[^a-zæøåäöüé ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

// Småord skal ikke gjøre to oppgaver «like»
const STOP = ['med', 'til', 'for', 'fra', 'hos', 'ved', 'den', 'det', 'der', 'som', 'mot', 'per', 'opp', 'inn', 'min', 'mitt', 'alle', 'noe', 'ang', 'etter', 'over', 'under'];

function median(a) {
  const s = a.slice().sort((x, y) => x - y), n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}

/**
 * Anslag for en oppgave ut fra tidligere, like oppgaver.
 * Returnerer { min, n, kind: 'same' | 'repeat' | 'similar' } eller null når vi ikke vet nok.
 */
export function estimateFor(state, title, opts) {
  const o = opts || {};
  const key = normTitle(title);
  const done = (state.tasks || []).filter(t => t.done && !t.repeat && t.actual >= 3 && t.id !== o.exceptId);
  let hits = [], kind = 'same';
  if (o.tplId) { hits = done.filter(t => t.tplId === o.tplId); kind = 'repeat'; }
  if (!hits.length && key.length >= 3) { hits = done.filter(t => normTitle(t.title) === key); kind = 'same'; }
  if (!hits.length && key.length >= 3) {
    const words = key.split(' ').filter(w => w.length > 2 && STOP.indexOf(w) < 0);
    if (words.length >= 2) {
      const need = Math.max(2, Math.ceil(words.length * 0.6));
      hits = done.filter(t => { const k = normTitle(t.title).split(' '); return words.filter(w => k.indexOf(w) >= 0).length >= need; });
      kind = 'similar';
    }
  }
  if (!hits.length) return null;
  const last = hits.sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)).slice(0, 5).map(t => t.actual);
  const m = median(last);
  return { min: Math.max(5, Math.round(m / 5) * 5), n: hits.length, kind };
}

/** Hvor mye lenger (eller kortere) ting pleier å ta i et prosjekt. 1.3 = 30 % lenger enn anslått. */
export function projectBias(state, project) {
  const ts = (state.tasks || []).filter(t => t.done && !t.repeat && t.actual >= 3 && t.min > 0 && (t.project || '') === (project || ''));
  if (ts.length < 3) return null;
  const a = ts.reduce((x, t) => x + t.actual, 0), p = ts.reduce((x, t) => x + t.min, 0);
  return { ratio: a / Math.max(1, p), n: ts.length };
}

/** Oppgavetyper appen har lært: anslått mot faktisk, de med flest målinger først. */
export function learnedList(state, max) {
  const groups = {};
  (state.tasks || []).filter(t => t.done && !t.repeat && t.actual >= 3).forEach(t => {
    const k = t.tplId || normTitle(t.title);
    if (!k) return;
    const g = groups[k] || (groups[k] = { title: t.title.replace(/\s*\(\d\/\d\)$/, ''), plan: [], actual: [], at: 0 });
    g.plan.push(t.min); g.actual.push(t.actual);
    if ((t.doneAt || 0) >= g.at) { g.at = t.doneAt || 0; g.title = t.title.replace(/\s*\(\d\/\d\)$/, ''); }
  });
  return Object.keys(groups).map(k => {
    const g = groups[k];
    const plan = Math.round(median(g.plan)), actual = Math.max(5, Math.round(median(g.actual.slice(-5)) / 5) * 5);
    return { key: k, title: g.title, n: g.actual.length, plan, actual, diff: actual - plan };
  }).filter(g => g.n >= 1).sort((a, b) => b.n - a.n || Math.abs(b.diff) - Math.abs(a.diff)).slice(0, max || 5);
}
