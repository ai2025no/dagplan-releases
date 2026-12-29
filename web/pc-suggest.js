// Forslag under skrivefeltene på PC: samme motor som på telefonen (src/logic/suggest.js).
import { parseTask, repeatLabel } from '../src/logic/parse';
import { clock, dateLabel, fmtDur, todayKey, dayTitle, diffDays, shortDate } from '../src/logic/dates';
import { buildHistory, clash, slotChips, starters, suggestRows } from '../src/logic/suggest';
import { estimateFor } from '../src/logic/learn';
import { splitMany } from '../src/logic/capture';
import { esc, ic, actIc } from './pc-ui';

const word = k => (Math.abs(diffDays(todayKey(), k)) <= 1 ? dayTitle(k).toLowerCase() : dateLabel(k).slice(0, 3) + '. ' + shortDate(k));
const SEL = '#add,.wadd,#pAdd';
export function suggestSetup({ state, day, add, open, move, opts, template, many }) {
  const box = document.createElement('div'); box.className = 'sugg'; box.setAttribute('role', 'listbox'); box.id = 'sugg'; box.hidden = true; document.body.appendChild(box);
  let quiet = 0; // rett etter at noe er lagt til, skal ikke lista sprette opp igjen
  let inp = null, rows = [], sel = -1, hist = null, histOf = null, over = {};
  const ctxOf = i => ({ date: i.dataset.date || (i.id === 'pAdd' ? null : day()), project: i.id === 'pAdd' ? i.dataset.id : '' });
  const hide = () => { box.hidden = true; box.innerHTML = ''; rows = []; sel = -1; if (inp) { inp.removeAttribute('aria-activedescendant'); inp.setAttribute('aria-expanded', 'false'); } };
  const history = () => { const S = state(); if (histOf !== S.tasks) { hist = buildHistory(S); histOf = S.tasks; } return hist; };
  function paint() {
    const S = state(); if (!inp || !S || (S.settings || {}).suggest === false || !document.contains(inp)) return hide();
    const v = inp.value, c = ctxOf(inp), d = new Date(), t = v.trim();
    let head = '', slots = [];
    if (!t) { over = {}; rows = inp.id === 'add' && Date.now() > quiet ? starters(S, history(), day(), d.getHours() * 60 + d.getMinutes(), 4).map(r => Object.assign(r, { sub: fmtDur(r.min) + (r.project ? ' · #' + r.project : '') })) : []; if (rows.length) head = '<div class="sh">Pleier du å gjøre nå</div>'; }
    else {
      const p = parseTask(v), date = p.inbox ? null : p.date || c.date;
      rows = suggestRows(S, v, { date: date || todayKey(), history: history(), p: Object.assign({}, p, c.project ? { project: c.project } : {}), max: 4 });
      const parts = v.length > 14 ? splitMany(v).length : 0;
      if (parts > 1) rows = [{ kind: 'split', title: parts + ' oppgaver', sub: 'Legg til hver for seg' }].concat(rows.slice(0, 3));
      const est = p.min == null && p.title ? estimateFor(S, p.title) : null, min = p.min || (est && est.kind !== 'similar' ? est.min : 15);
      const hit = p.at != null && date && !p.repeat ? clash(S, date, p.at, min, opts()) : null;
      if (hit) slots = slotChips(S, date, min, opts());
      const bits = [fmtDur(min) + (est && !p.min && est.kind !== 'similar' ? ' som sist' : ''), p.repeat ? repeatLabel(p.repeat) : date ? word(date) : 'innboks', p.at != null ? 'kl ' + clock(p.at) : '', p.due ? 'frist ' + word(p.due) : '', p.project ? '#' + p.project : '', p.zone ? 'etter jobb' : '', p.imp ? 'viktig' : ''].filter(Boolean);
      head = `<div class="sh"><b>${esc(p.title || 'Ny oppgave')}</b>${bits.map(b => `<span>${esc(b)}</span>`).join('')}</div>` + (hit ? `<div class="sh neg">${esc(hit.title)} ${clock(hit.s)}–${clock(hit.e)} da${slots.map((s, i) => `<button class="btn soft" data-slot="${i}">${esc(s.label)}</button>`).join('')}</div>` : '');
    }
    if (!head && !rows.length) return hide();
    if (sel >= rows.length) sel = -1;
    box.innerHTML = head + rows.map((r, i) => `<div class="sr${i === sel ? ' on' : ''}" role="option" id="sr${i}" aria-selected="${i === sel}" data-i="${i}">${ic(actIc(r.title) || (r.kind === 'project' ? 'folder' : r.kind === 'person' ? 'users' : r.kind === 'template' ? 'list' : 'check'), 28)}<div><b>${esc(r.title)}</b>${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</div><i>${{ split: 'Del opp', template: 'Se malen', move: 'Flytt hit', open: 'Åpne', project: 'Bruk', person: 'Bruk' }[r.kind] || 'Legg til'}</i></div>`).join('');
    const b = (inp.closest('.add') || inp).getBoundingClientRect(), w = Math.max(b.width, 300), below = innerHeight - b.bottom > 260;
    Object.assign(box.style, { left: Math.max(8, Math.min(innerWidth - w - 8, b.left)) + 'px', width: w + 'px', top: below ? b.bottom + 6 + 'px' : 'auto', bottom: below ? 'auto' : innerHeight - b.top + 6 + 'px' });
    box.hidden = false; box._slots = slots;
    inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-controls', 'sugg'); inp.setAttribute('aria-expanded', 'true'); if (sel >= 0) inp.setAttribute('aria-activedescendant', 'sr' + sel); else inp.removeAttribute('aria-activedescendant');
  }
  function pick(i) {
    const r = rows[i], c = ctxOf(inp); if (!r) return;
    if (r.kind === 'project' || r.kind === 'person') { inp.value = r.kind === 'project' ? r.fill + '#' + r.project + ' ' : r.fill; sel = -1; inp.focus(); paint(); return; }
    const v = inp.value, p = v.trim() ? parseTask(v) : {}; inp.value = ''; hide();
    const date = p.inbox ? null : p.date || c.date;
    quiet = Date.now() + 4000;
    if (r.kind === 'split') { many(v, c.date, c.project); inp.focus(); return; }
    if (r.kind === 'template') return template(r);
    if (r.kind === 'open') return open(r.id);
    if (r.kind === 'move') return move(r.id, date, Object.assign({}, p.at != null && date ? { at: p.at } : {}, p.min ? { min: p.min } : {}, p.due ? { due: p.due } : {}, p.imp ? { imp: true } : {}));
    add(v.trim() || r.title, c.date, c.project, Object.assign({ title: r.title }, r.min && !p.min ? { min: r.min } : {}, r.project && !p.project && !c.project ? { project: r.project } : {}));
    inp.focus();
  }
  document.addEventListener('input', e => { if (e.target.matches && e.target.matches(SEL)) { inp = e.target; inp.autocomplete = 'off'; sel = -1; paint(); } });
  document.addEventListener('focusin', e => { if (e.target.matches && e.target.matches(SEL)) { inp = e.target; inp.autocomplete = 'off'; sel = -1; paint(); } });
  document.addEventListener('focusout', () => setTimeout(() => { if (document.activeElement !== inp) hide(); }, 120));
  box.addEventListener('mousedown', e => e.preventDefault()); // behold markøren i feltet
  box.addEventListener('click', e => {
    const s = e.target.closest('[data-slot]'), r = e.target.closest('[data-i]');
    if (s) { const x = box._slots[+s.dataset.slot], v = inp.value; inp.value = ''; hide(); add(v, x.date, ctxOf(inp).project, { at: x.at, date: x.date }); } else if (r) pick(+r.dataset.i);
  });
  document.addEventListener('keydown', e => {
    if (box.hidden || document.activeElement !== inp) return;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length) { e.preventDefault(); sel = e.key === 'ArrowDown' ? (sel + 1) % rows.length : (sel <= 0 ? rows.length : sel) - 1; paint(); }
    else if ((e.key === 'Enter' && sel >= 0) || (e.key === 'Tab' && !e.shiftKey && inp.value.trim() && rows.length && (sel >= 0 || !/move|open|template/.test(rows[0].kind)))) { e.preventDefault(); e.stopPropagation(); pick(Math.max(0, sel)); }
    else if (e.key === 'Enter') { quiet = Date.now() + 4000; setTimeout(hide, 0); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hide(); }
  }, true);
  addEventListener('resize', hide); addEventListener('scroll', e => { if (!box.hidden && !box.contains(e.target)) requestAnimationFrame(paint); }, true);
}
