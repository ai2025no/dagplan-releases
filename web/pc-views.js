// Visningene PC-en fikk i tillegg til dagen: uke, prosjekter, innsikt, søk, rydd, hurtigtaster og innstillinger.
// Rene funksjoner: de får planen inn og gir HTML ut. Alt som endrer noe ligger i pc.js. Tallene kommer fra src/logic.
import { computeStats, projectList } from '../src/logic/model';
import { linkOf, projectFeed, projectStats, stagesOf } from '../src/logic/projects';
import { learnedList } from '../src/logic/learn';
import { projectForecast, scopeTasks, weekSummary } from '../src/logic/week';
import { habitDone, habitOn } from '../src/logic/plan';
import { HUES, projHue } from '../src/theme';
import { DAYN, MON, addDays, cap, clock, dateLabel, fmtDur, holiday, fromKey, isoWeek, shortDate, todayKey, weekStart } from '../src/logic/dates';
import { calMode } from '../src/logic/phonecal';
import { allTemplates, findTemplate, templateInfo } from '../src/logic/templates';
import { actIc, allDayLine, esc, head, ic, ill, plural, sv } from './pc-ui';

const signed = m => (m < 0 ? fmtDur(-m) + ' for mye' : fmtDur(m) + ' ledig');
export const inboxOf = S => S.tasks.filter(t => !t.date && !t.done && !t.repeat && !t.someday);

// ---------- Uke ----------
export function viewWeek(S, day, plan, inbox) {
  const ws = weekStart(day), t0 = todayKey(), days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(ws, i));
  const W = weekSummary(S, ws), a = fromKey(ws), z = fromKey(days[6]);
  const span = a.getMonth() === z.getMonth() ? a.getDate() + '.–' + z.getDate() + '. ' + MON[z.getMonth()] : a.getDate() + '. ' + MON[a.getMonth()].slice(0, 3) + ' – ' + z.getDate() + '. ' + MON[z.getMonth()].slice(0, 3);
  const cols = days.map(k => {
    const P = plan(k), d = fromKey(k), pct = P.avail > 0 ? Math.min(100, Math.round((P.total / P.avail) * 100)) : 0, over = P.free < 0 && k >= t0, past = k < t0;
    return `<section class="wcol glass ${k === t0 ? 'today' : ''} ${past ? 'past' : ''}" data-drop="${k}" aria-label="${dateLabel(k)}">
      <button class="whead" data-a="open" data-k="${k}" title="Åpne dagen"><span>${cap(DAYN[d.getDay()])}</span><b>${d.getDate()}</b>${P.D.smart ? `<em title="Smart-plan er på">${sv('wand', 14)}</em>` : ''}</button>
      <div class="wload"><i style="width:${pct}%" class="${over ? 'over' : ''}"></i></div>
      <div class="wsum ${over ? 'neg' : ''}">${P.placed.length ? P.doneN + '/' + P.placed.length + ' · ' + (past ? fmtDur(P.doneMin) + ' gjort' : signed(P.free)) : past ? 'Ingenting' : P.off ? 'Fri' : P.rest ? holiday(k) || 'Helg' : signed(P.free)}</div>
      ${allDayLine(P)}${P.fixed.filter(f => f.type === 'event').map(f => `<div class="wev" title="${esc(f.title)}"><b>${clock(f.s)}–${clock(f.e)}</b> ${esc(f.title)}</div>`).join('')}
      <div class="wlist">${P.placed.map(t => { const h = t.project ? projHue(S, t.project).c : null, n = t.subs || [];
        return `<div class="wk ${t.done ? 'done' : ''}" draggable="true" data-id="${t.id}" data-a="edit" role="button" tabindex="0" title="${esc(t.title)}"${h ? ` style="--p:${h}"` : ''}>
          <button class="check" data-a="toggle" data-id="${t.id}" aria-label="Fullfør ${esc(t.title)}">${t.done ? ic('done', 24) : ''}</button>
          <div><div class="wt">${t.imp ? '<b class="imp">!</b> ' : ''}${esc(t.title)}</div><div class="wm">${h ? '<i></i>' : ''}${clock(t.s)} · ${fmtDur(t.min)}${n.length ? ' · ' + n.filter(x => x.done).length + '/' + n.length : ''}</div></div></div>`; }).join('')}</div>
      ${past ? '' : `<input class="wadd" id="wa-${k}" data-date="${k}" placeholder="+ Ny oppgave" aria-label="Ny oppgave ${DAYN[d.getDay()]}">`}
    </section>`;
  }).join('');
  return `<section class="wide">
    <header><div><div class="label">Uke ${isoWeek(a)} · ${span}</div><h1>${ws === weekStart(t0) ? 'Denne uka' : ws === addDays(weekStart(t0), 7) ? 'Neste uke' : 'Uke ' + isoWeek(a)}</h1></div>
      <div class="wstat"><b>${W.doneN} av ${W.total}</b><span>gjort</span></div><div class="wstat"><b>${fmtDur(W.focusMin)}</b><span>fokus</span></div>
      <div class="nav"><button data-a="wprev" title="Forrige uke (←)" aria-label="Forrige uke">${sv('left', 18)}</button><button data-a="today">I dag</button><button data-a="wnext" title="Neste uke (→)" aria-label="Neste uke">${sv('right', 18)}</button></div></header>
    <div class="tray glass" data-drop="inbox">${ic('inbox', 34)}<b>Innboks</b>
      <div class="chips">${inbox.length ? inbox.map(t => `<div class="chip" draggable="true" data-id="${t.id}" data-a="edit" role="button" tabindex="0">${t.imp ? '<b class="imp">!</b> ' : ''}<span>${esc(t.title)}</span><small>${fmtDur(t.min)}</small></div>`).join('') : '<span class="muted">Tom. Dra en oppgave hit for å ta den ut av uka.</span>'}</div>
      ${inbox.length ? '<button class="btn soft" data-a="spreadinbox" title="Legger dem på hverdager med ledig tid">Fordel i uka</button>' : ''}</div>
    <div class="wgrid">${cols}</div></section>`;
}

// ---------- Prosjekter ----------
const bar = (pct, c, h = 12) => `<div class="pbar" style="height:${h}px"><i style="width:${Math.max(0, Math.min(100, pct))}%;--c:${c}"></i></div>`;
export function viewProjects(S) {
  const L = projectList(S), late = L.filter(p => p.status === 'late').length;
  return `<section class="wide"><header><div><div class="label">${plural(L.length, 'prosjekt', 'prosjekter')}${late ? ' · ' + late + ' ligger etter' : ''}</div><h1>Prosjekter</h1></div>
      <div class="glass add slim"><input id="newProj" placeholder="Nytt prosjekt …" aria-label="Nytt prosjekt" maxlength="40"><button class="btn" data-a="newproj">Lag</button></div><button class="btn soft" data-a="templates">${ic('list', 24)}Fra en mal</button></header>
    ${L.length ? `<div class="pgrid">${L.map(p => { const c = projHue(S, p.name).c, pct = p.total ? Math.round((p.doneM / p.total) * 100) : 0, nx = p.tasks.filter(t => !t.done).sort((a, b) => ((a.date || '9') < (b.date || '9') ? -1 : 1))[0];
      return `<div class="pcard glass" data-a="project" data-id="${esc(p.name)}" role="button" tabindex="0" style="--c:${c}">
        <div class="ptop"><i></i><b>${esc(p.name)}</b><span>${pct} %</span></div>${((S.projects || {})[p.name] || {}).client ? `<div class="muted">${esc(S.projects[p.name].client)}</div>` : ''}${bar(pct, c)}
        <div class="muted">${fmtDur(p.left)} igjen · ${plural(p.open, 'åpen oppgave', 'åpne oppgaver')}</div>
        <div class="pnote ${p.status === 'late' ? 'neg' : ''}">${p.deadline ? ic('flag', 20) : ''}${esc(p.note)}</div>
        ${nx ? `<div class="pnext"><span>Neste</span>${esc(nx.title)}${nx.date ? ' · ' + shortDate(nx.date) : ''}</div>` : ''}</div>`; }).join('')}</div>`
    : `<div class="empty">${ill('projects', 170)}<b>Ingen prosjekter ennå</b><span>Skriv #navn på en oppgave, lag ett her oppe, eller start fra en mal.</span></div>`}</section>`;
}
export function viewProject(S, name) {
  const p = projectList(S).find(x => x.name === name) || { tasks: [], total: 0, doneM: 0, left: 0, open: 0, note: 'Legg til den første oppgaven under' };
  const F = projectForecast(S, name), P0 = (S.projects || {})[name] || {}, hue = projHue(S, name), pct = p.total ? Math.round((p.doneM / p.total) * 100) : 0;
  const open = p.tasks.filter(t => !t.done).sort((a, b) => ((a.date || '9') < (b.date || '9') ? -1 : (a.date || '9') > (b.date || '9') ? 1 : (a.order || 0) - (b.order || 0))), done = p.tasks.filter(t => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const stages = stagesOf(S, name), real = stages.filter(s => s.id), st = projectStats(S, name), feed = projectFeed(S, name, 12).reduce((a, d) => a.concat(d.items.filter(i => i.type === 'note').map(i => ({ ...i, date: d.date }))), []).slice(0, 8);
  const row = t => `<div class="irow ${t.done ? 'done' : ''}"><button class="check" data-a="toggle" data-id="${t.id}" aria-label="Fullfør">${t.done ? ic('done', 28) : ''}</button><div class="body" data-a="edit" data-id="${t.id}" role="button" tabindex="0"><div class="title">${esc(t.title)}</div><div class="meta">${fmtDur(t.min)} · ${t.date ? shortDate(t.date) : 'uten dato'}</div></div>${real.length ? `<select class="stsel" data-c="stage" data-id="${t.id}" aria-label="Etappe for ${esc(t.title)}"><option value="">Uten etappe</option>${real.map(s => `<option value="${s.id}" ${t.stage === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>` : ''}</div>`;
  return `<div class="glass dlg big" role="dialog" aria-modal="true" aria-label="Prosjekt ${esc(name)}" style="--c:${hue.c}">
    ${head('folder', esc(name), esc(p.note))}
    ${bar(pct, hue.c, 16)}
    <div class="facts"><div><b>${pct} %</b><span>ferdig</span></div><div><b>${fmtDur(p.left)}</b><span>igjen</span></div><div><b>${fmtDur(st.used)}</b><span>${st.budget ? 'brukt av ' + fmtDur(st.budget) : 'brukt'}</span></div><div><b>${F.eta && F.left ? shortDate(F.eta) : '–'}</b><span>ferdig i dette tempoet</span></div></div>
    <div class="grid"><label>Frist<input type="date" id="pDue" data-c="deadline" data-id="${esc(name)}" value="${P0.deadline || ''}"></label>
      <label>Kunde<input data-c="pmeta" data-k2="client" data-id="${esc(name)}" value="${esc(P0.client || '')}" placeholder="Valgfritt"></label>
      <div class="lbl">Farge<div class="sw">${HUES.map(h => `<button data-a="color" data-k2="${h.key}" data-id="${esc(name)}" class="${h.key === hue.key ? 'on' : ''}" style="--c:${h.c}" aria-label="${h.key}"></button>`).join('')}</div></div></div>
    <input id="pAdd" data-id="${esc(name)}" placeholder="Ny oppgave i ${esc(name)} … f.eks. «Skisse 45m fredag»" aria-label="Ny oppgave i prosjektet">
    ${F.unplanned ? `<button class="btn soft wideb" data-a="spreadproj" data-id="${esc(name)}">${sv('wand')} Legg ${plural(F.unplanned, 'oppgave uten dato', 'oppgaver uten dato')} på ledige dager</button>` : ''}
    ${p.tasks.length > 1 ? `<button class="link tplsave" data-a="savetpl" data-id="${esc(name)}">Lagre som mal</button>` : ''}
    <div class="scroll" data-scroll="proj">${real.length ? stages.filter(s => s.id || s.open.length).map(s => `<div class="label sep stage">${s.id ? `<button class="check" data-a="stagedone" data-id="${esc(name)}" data-k2="${s.id}" aria-label="Etappen er ferdig: ${esc(s.name)}">${s.ready ? ic('done', 22) : ''}</button>` : ''}<span>${esc(s.name)}${s.n ? ' · ' + s.done.length + ' av ' + s.n : ''}</span>${s.id ? `<input type="date" data-c="stagedue" data-id="${esc(name)}" data-k2="${s.id}" value="${s.due || ''}" aria-label="Frist for ${esc(s.name)}"><button class="link" data-a="stagedel" data-id="${esc(name)}" data-k2="${s.id}">Fjern</button>` : ''}</div>` + s.open.map(row).join('')).join('') : open.map(row).join('')}
      <div class="prow"><input id="pStage" data-id="${esc(name)}" placeholder="Ny etappe, f.eks. Design" aria-label="Ny etappe"><input id="pLog" data-id="${esc(name)}" placeholder="Notat i loggen" aria-label="Notat i loggen"></div>
      <textarea class="pnotes" data-c="pmeta" data-k2="notes" data-id="${esc(name)}" placeholder="Om prosjektet: hva er avtalt?" aria-label="Om prosjektet">${esc(P0.notes || '')}</textarea>
      ${(P0.links || []).length ? `<div class="chips">${P0.links.map(linkOf).filter(l => /^https?:/i.test(l.url)).map(l => `<a class="btn soft" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name.slice(0, 34))}</a>`).join('')}</div>` : ''}
      ${feed.map(i => `<div class="muted plog"><b>${shortDate(i.date)}</b> ${esc(i.text)}</div>`).join('')}${done.length ? `<div class="label sep">Gjort · ${done.length}</div>` + done.slice(0, 12).map(row).join('') : ''}</div></div>`;
}

// ---------- Innsikt ----------
export function viewStats(S, range) {
  const X = computeStats(S, range, {}), t0 = todayKey(), max = Math.max(60, ...X.bars.map(b => Math.max(b.plan, b.done))), month = range === 'mnd';
  const kpi = [['done', X.total ? X.pct + ' %' : '–', 'fullført', X.doneN + ' av ' + X.total + ' oppgaver'], ['stopwatch', fmtDur(X.focusMin), 'fokustid', plural(X.sessionsToday, 'økt', 'økter') + ' i dag'],
    ['clock', X.accAvg == null ? '–' : (X.accAvg > 0 ? '+' : '') + X.accAvg + ' %', 'mot anslaget', X.accAvg == null ? 'logg tid for å lære' : X.accAvg > 0 ? 'ting tar lengre tid enn planlagt' : X.accAvg < 0 ? 'du er raskere enn planlagt' : 'du treffer blink'], ['flame', plural(X.best.n, 'dag', 'dager'), 'beste rekke', X.best.name || 'ingen vaner ennå']];
  const pm = Math.max(1, ...X.projects.map(p => p.min)), late = S.tasks.filter(t => !t.done && !t.repeat && (t.moves || 0) >= 3).sort((a, b) => b.moves - a.moves).slice(0, 5), learned = learnedList(S, 5).filter(g => g.n >= 2 && Math.abs(g.diff) >= 5);
  const hab = (S.habits || []).map(h => { let on = 0, dn = 0; for (let i = 0; i < (month ? 28 : 7); i++) { const k = addDays(t0, -i); if (!habitOn(h, k) || (k === t0 && !habitDone(h, k))) continue; on++; if (habitDone(h, k)) dn++; } return { name: h.name, on, dn, pct: on ? Math.round((dn / on) * 100) : 0 }; }).sort((a, b) => b.pct - a.pct);
  return `<section class="wide"><header><div><div class="label">${month ? 'Siste 4 uker' : 'Uke ' + isoWeek(fromKey(t0)) + ' · hittil'}</div><h1>Innsikt</h1></div>
      <div class="tabs seg"><button data-a="range" data-r="uke" class="${month ? '' : 'on'}">Denne uka</button><button data-a="range" data-r="mnd" class="${month ? 'on' : ''}">Siste 4 uker</button></div></header>
    <div class="kpis">${kpi.map(([i, v, l, s]) => `<div class="glass kpi">${ic(i, 46)}<div><b>${v}</b><span>${l}</span><small>${esc(s)}</small></div></div>`).join('')}</div>
    <div class="sgrid">
      <div class="glass card w2"><div class="ct"><h3>Planlagt og gjort</h3><div class="leg"><span><i class="ghost"></i>Planlagt</span><span><i></i>Gjort</span></div></div>
        <div class="bars">${X.bars.map(b => { const nm = month ? b.name : cap(dateLabel(b.key)); return `<div class="bcol ${b.cur ? 'cur' : ''}" tabindex="0" data-tip="${nm}: ${fmtDur(b.done)} gjort av ${fmtDur(b.plan)}" aria-label="${nm}: ${fmtDur(b.done)} gjort av ${fmtDur(b.plan)}"><div class="btrk"><i class="ghost" style="height:${(b.plan / max) * 100}%"></i><i style="height:${(b.done / max) * 100}%"></i></div><span>${month ? b.label : cap(DAYN[fromKey(b.key).getDay()].slice(0, 3))}</span></div>`; }).join('')}</div></div>
      <div class="glass card"><div class="ct"><h3>Hvor tiden går</h3></div>${X.projects.length ? X.projects.map(p => `<div class="hrow"><span>${esc(p.name)}</span><b>${fmtDur(p.min)}</b>${bar((p.min / pm) * 100, p.name === 'Uten prosjekt' ? '#A9A3C9' : projHue(S, p.name).c, 10)}</div>`).join('') : '<p class="muted">Ingen oppgaver i perioden.</p>'}</div>
      <div class="glass card"><div class="ct"><h3>Fem uker</h3><small class="muted">hvor mye av planen du rakk</small></div><div class="heat">${'MTOTFLS'.split('').map(x => `<small>${x}</small>`).join('')}${X.heat.map(h => `<i class="${h.today ? 'today' : ''} ${h.v == null ? 'fut' : h.empty ? 'none' : ''}" ${h.v == null ? '' : `tabindex="0" data-tip="${cap(shortDate(h.key))}: ${h.empty ? 'ingen plan' : Math.round(h.v * 100) + ' % gjort'}" aria-label="${dateLabel(h.key)}: ${h.empty ? 'ingen plan' : Math.round(h.v * 100) + ' % gjort'}"`} style="--v:${Math.round((h.v || 0) * 100)}%"></i>`).join('')}</div></div>
      <div class="glass card"><div class="ct"><h3>Vaner</h3><small class="muted">${month ? 'siste 28 dager' : 'siste 7 dager'}</small></div>${hab.length ? hab.map(h => `<div class="hrow"><span>${esc(h.name)}</span><b>${h.dn} av ${h.on}</b>${bar(h.pct, 'var(--accent)', 10)}</div>`).join('') : '<p class="muted">Ingen vaner ennå.</p>'}</div>
      <div class="glass card"><div class="ct"><h3>${late.length ? 'Utsatt mange ganger' : 'Det appen har lært'}</h3></div>${late.length ? late.map(t => `<div class="lrow"><div class="body" data-a="edit" data-id="${t.id}" role="button" tabindex="0"><div class="title">${esc(t.title)}</div><div class="meta">flyttet ${t.moves} ganger · ${fmtDur(t.min)}</div></div><button class="mini" data-a="del" data-id="${t.id}" title="Slett" aria-label="Slett">${sv('x', 15)}</button></div>`).join('') : learned.length ? learned.map(g => `<div class="lrow"><div class="body"><div class="title">${esc(g.title)}</div><div class="meta">planlagt ${fmtDur(g.plan)}, tar ${fmtDur(g.actual)}</div></div></div>`).join('') : '<p class="muted">Bruk fokus på noen oppgaver, så lærer appen hvor lang tid ting tar.</p>'}</div>
    </div></section>`;
}

// ---------- Søk (Ctrl+K) ----------
const norm = s => String(s || '').toLowerCase();
export function searchHits(S, q, cmds, tpls) {
  const w = norm(q).split(/\s+/).filter(Boolean), t0 = todayKey();
  const all = x => w.every(y => x.includes(y));
  const c = cmds.filter(x => !w.length || all(norm(x.label + ' ' + (x.words || ''))));
  if (!w.length) return c;
  const seen = {};
  const ts = S.tasks.filter(t => !t.repeat && all(norm([t.title, t.notes, t.project ? '#' + t.project : '', (t.subs || []).map(x => x.t).join(' ')].join(' '))))
    .map(t => ({ t, r: (norm(t.title).startsWith(w[0]) ? 0 : norm(t.title).includes(w[0]) ? 1 : 2) + (t.done ? 4 : 0) + (t.date && t.date < t0 ? 1 : 0), d: t.date || '9' }))
    .sort((a, b) => a.r - b.r || (a.t.done ? (a.d < b.d ? 1 : -1) : a.d < b.d ? -1 : a.d > b.d ? 1 : 0))
    // Det du har gjort mange ganger, vises én gang (den siste)
    .filter(({ t }) => { const k = norm(t.title); if (t.done && seen[k]) { seen[k]++; return false; } if (t.done) seen[k] = 1; return true; }).slice(0, 8)
    .map(({ t }) => ({ kind: 'task', id: t.id, icon: t.done ? 'done' : actIc(t.title) || (t.date ? 'calcheck' : 'inbox'), label: t.title, sub: [t.date ? (t.date === t0 ? 'i dag' : dateLabel(t.date)) : t.someday ? 'kanskje en dag' : 'innboksen', t.project ? '#' + t.project : '', t.done ? (seen[norm(t.title)] > 1 ? 'sist gjort, ' + seen[norm(t.title)] + ' ganger' : 'gjort') : fmtDur(t.min)].filter(Boolean).join(' · ') }));
  const ps = projectList(S).filter(p => all(norm(p.name))).slice(0, 3).map(p => ({ kind: 'project', id: p.name, icon: 'folder', label: p.name, sub: 'prosjekt · ' + plural(p.open, 'åpen oppgave', 'åpne oppgaver') }));
  const tp = (tpls || []).map(t => ({ kind: 'template', id: t.id, project: t.project, start: t.start, icon: 'list', label: t.name + (t.project ? ' · ' + t.project : ''), sub: 'mal · ' + t.n + ' steg · ' + fmtDur(t.min) + (t.start ? ' · fra ' + dateLabel(t.start) : '') }));
  return tp.concat(ts, ps, c.slice(0, 4), [{ kind: 'new', icon: 'plus', label: 'Ny oppgave: ' + q.trim(), sub: 'legges der teksten sier, ellers på dagen du ser på' }]);
}
export const hitRows = (hits, sel) => hits.map((h, i) => `<button tabindex="-1" class="hit ${i === sel ? 'on' : ''}" id="hit${i}" role="option" aria-selected="${i === sel}" data-a="hit" data-i="${i}">${ic(h.icon, 32)}<span><b>${esc(h.label)}</b><small>${esc(h.sub || '')}</small></span>${h.key ? `<kbd>${h.key}</kbd>` : ''}</button>`).join('');
export const viewSearch = () => `<div class="glass dlg pal" role="dialog" aria-modal="true" aria-label="Søk"><div class="palin">${sv('search', 20)}<input id="q" autocomplete="off" placeholder="Søk i alt, eller skriv hva du vil gjøre …" role="combobox" aria-expanded="true" aria-controls="hits"></div><div id="hits" class="scroll" role="listbox"></div><div class="palft"><span><kbd>↑</kbd><kbd>↓</kbd> velg</span><span><kbd>Enter</kbd> åpne</span><span><kbd>Esc</kbd> lukk</span></div></div>`;

// ---------- Rydd dagen ----------
export function viewClean(S, day) {
  const all = S.tasks.filter(t => t.date === day && !t.repeat), open = all.filter(t => !t.done), n = open.length, name = day === todayKey() ? 'i dag' : dateLabel(day);
  const opt = (k, icon, label, sub, off) => `<button class="hit" data-a="clean" data-m="${k}" ${off ? 'disabled' : ''}>${ic(icon, 34)}<span><b>${label}</b><small>${sub}</small></span></button>`;
  const cnt = k => scopeTasks(S, k).length, late = cnt('late'), ahead = cnt('ahead'), inbox = cnt('inbox'), tot = cnt('all');
  const row = (k, label, c) => `<div class="scope"><span><b>${label}</b><small>${c ? plural(c, 'oppgave', 'oppgaver') : 'tomt'}</small></span>${k === 'inbox' || k === 'all' ? '' : `<button class="btn soft" data-a="scope" data-k="${k}" data-m="inbox" ${c ? '' : 'disabled'}>Til innboksen</button>`}<button class="btn soft del" data-a="scope" data-k="${k}" data-m="delete" ${c ? '' : 'disabled'}>Slett</button></div>`;
  const wd = fromKey(day).getDay(), sun = addDays(day, wd === 0 ? 0 : 7 - wd);
  return `<div class="glass dlg big clean" role="dialog" aria-modal="true" aria-label="Rydd">${head('sparkle', 'Rydd ' + name, n ? plural(n, 'oppgave', 'oppgaver') + ' er ikke gjort. Alt kan angres med Ctrl+Z.' : 'Alt er gjort her.')}
    <div class="cols"><div class="opts">${opt('next', 'carry', 'Flytt resten til dagen etter', 'Det du har gjort, blir liggende', !n)}${opt('spread', 'wand', 'Fordel resten på ledige dager', 'Hverdager med plass den neste uka', !n)}${opt('inbox', 'inbox', 'Send resten til innboksen', 'Da er dagen tom, men ingenting er borte', !n)}${opt('del', 'trash', 'Slett det som ikke er gjort', plural(n, 'oppgave', 'oppgaver') + ' slettes', !n)}${opt('all', 'trash', 'Slett alt denne dagen', plural(all.length, 'oppgave', 'oppgaver') + ' slettes, også de som er gjort', !all.length)}</div>
    <div><h3>Ta fri</h3><div class="free"><button class="btn soft" data-a="off" data-to="${day}">${cap(name)}</button>${wd !== 0 ? `<button class="btn soft" data-a="off" data-to="${sun}">Ut uka</button>` : ''}<button class="btn soft" data-a="off" data-to="${addDays(day, 6)}">7 dager</button></div><p class="muted">Planen venter til du er tilbake. Avtaler med fast tid blir liggende.</p>
    <h3>Rydd mer</h3>${row('late', 'Fra før i dag', late)}${row('ahead', 'Etter i dag', ahead)}${row('inbox', 'Innboksen', inbox)}${row('all', 'Alt som ikke er gjort', tot)}</div></div></div>`;
}

// ---------- Hurtigtaster ----------
const KEYS = [['Overalt', [['Ctrl K', 'Søk i alt'], ['N', 'Ny oppgave'], ['1 2 3 4', 'Dag, Uke, Prosjekter, Innsikt'], ['← →', 'Forrige og neste dag eller uke'], ['T', 'Til i dag'], ['Ctrl Z', 'Angre, flere steg bakover'], ['?', 'Denne oversikten']]],
  ['På dagen', [['J K', 'Velg oppgave ned og opp'], ['X', 'Ferdig'], ['E', 'Rediger'], ['M', 'Flytt til dagen etter'], ['I', 'Til innboksen'], ['Delete', 'Slett'], ['P', 'Planlegg dagen'], ['R', 'Rydd dagen']]],
  ['Fokus', [['F', 'Start på valgt eller neste oppgave'], ['Mellomrom', 'Pause og fortsett']]], ['I dialogen', [['Enter', 'Lagre'], ['Ctrl Enter', 'Lagre fra notatfeltet'], ['Esc', 'Lukk uten å lagre']]]];
const WORDS = [['45m · 2t · 1t30', 'varighet'], ['kl 14 · 10–11:30', 'fast tid'], ['i morgen · fredag · 15. januar', 'dag'], ['hver mandag og onsdag', 'gjentas'], ['innen fredag', 'frist'], ['#økonomi', 'prosjekt'], ['!', 'viktig'], ['senere', 'innboksen']];
const kb = k => (k === '1 2 3 4' || !/^(Ctrl|[A-Z←] [A-Z→])/.test(k) ? (k === '1 2 3 4' ? k.split(' ') : [k]) : k.split(' ')).map(x => `<kbd>${x}</kbd>`).join('');
export const viewHelp = () => `<div class="glass dlg big" role="dialog" aria-modal="true" aria-label="Hurtigtaster">${head('list', 'Hurtigtaster', 'Trykk ? når som helst for å se dem.')}<div class="keys scroll">${KEYS.map(([t, l]) => `<div><h3>${t}</h3>${l.map(([k, d]) => `<div class="krow"><span>${d}</span><span>${kb(k)}</span></div>`).join('')}</div>`).join('')}<div class="kw"><h3>Dette forstår skrivefeltet</h3><div class="words">${WORDS.map(([k, d]) => `<span><b>${k}</b>${d}</span>`).join('')}</div></div></div></div>`;

// ---------- Maler ----------
const tplInfo = t => { const i = templateInfo(t); return i.n + ' steg · ' + fmtDur(i.min) + (t.kind !== 'plan' ? ' · én dag' : i.days > 1 ? ' · over ' + i.days + ' arbeidsdager' : ''); };
export function viewTemplates(S) {
  const all = allTemplates(S), own = all.filter(t => !t.ready), row = t => `<button class="hit" data-a="tpl" data-id="${t.id}">${ic({ users: 'users', folder: 'folder', chart: 'chart' }[t.icon] || 'list', 34)}<span><b>${esc(t.name)}</b><small>${tplInfo(t)}</small></span></button>`;
  return `<div class="glass dlg big" role="dialog" aria-modal="true" aria-label="Maler">${head('list', 'Maler', 'Faste steg du slipper å skrive på nytt.')}<div class="scroll" data-scroll="tpls">
    ${own.length ? `<h3>Dine</h3>${own.map(row).join('')}` : ''}<h3>Ferdige</h3>${all.filter(t => t.ready).map(row).join('')}
    <p class="muted">Lag din egen: åpne et prosjekt og velg «Lagre som mal».</p></div></div>`;
}
export function viewTemplate(S, m, R) {
  const t = findTemplate(S, m.id); if (!t) return '';
  const plan = t.kind === 'plan', t0 = todayKey(), mon = addDays(weekStart(t0), 7), n = R.tasks.length; let at = 0, prev = null;
  return `<div class="glass dlg big" role="dialog" aria-modal="true" aria-label="Mal ${esc(t.name)}">${head('list', esc(t.name), tplInfo(t))}
    <div class="grid">${plan ? `<label>${esc(t.hint || 'Navn på prosjektet')}<input id="tplProj" value="${esc(m.project)}" placeholder="${esc(t.project || t.name)}" autocomplete="off"></label>` : ''}<label>${plan ? 'Starter' : 'Legges på'}<input type="date" id="tplStart" data-c="tplstart" min="${t0}" value="${m.start}"></label></div>
    <div class="free">${[[t0, 'I dag'], [addDays(t0, 1), 'I morgen'], [mon, 'Mandag ' + shortDate(mon)]].filter(([k], i, a) => a.findIndex(x => x[0] === k) === i).map(([k, l]) => `<button class="btn ${m.start === k ? '' : 'soft'}" data-a="tplstart" data-k="${k}" aria-pressed="${m.start === k}">${l}</button>`).join('')}</div>
    ${plan ? `<div class="tog"><span><b>Dagene</b><small>${m.spread ? 'Hvert steg går til den første dagen med nok ledig tid. Rekkefølgen holdes.' : 'Samme avstand hver gang. Helg, røde dager og fridager hoppes over.'}</small></span><div class="tabs seg"><button data-a="tplmode" data-r="fixed" class="${m.spread ? '' : 'on'}">Fast avstand</button><button data-a="tplmode" data-r="free" class="${m.spread ? 'on' : ''}">Der det er ledig</button></div></div>` : ''}
    <div class="scroll tsteps" data-scroll="tpl">${t.tasks.map((p, i) => { const off = m.skip.includes(i), x = off ? null : R.tasks[at++], h = x && x.date !== prev; if (x) prev = x.date;
      return `<div class="tstep ${off ? 'off' : ''}"><time>${h ? cap(dateLabel(x.date).slice(0, 3)) + ' ' + shortDate(x.date) : ''}</time><span>${p.imp ? '<b class="imp">!</b> ' : ''}${esc(p.title)}</span><small>${fmtDur(p.min)}</small><button class="mini" data-a="tplskip" data-i="${i}" aria-label="${off ? 'Ta med' : 'Hopp over'}: ${esc(p.title)}">${sv(off ? 'plus' : 'x', 13)}</button></div>`; }).join('')}</div>
    <div class="row2"><button class="btn" data-a="tplgo" ${n ? '' : 'disabled'}>${n ? 'Legg inn ' + n + ' steg' + (R.first !== R.last ? ' · ferdig ' + shortDate(R.last) : '') : 'Velg minst ett steg'}</button><button class="btn soft" data-a="templates">Andre maler</button>${t.ready ? '' : `<button class="btn soft del" data-a="tpldel" data-id="${t.id}">Slett malen</button>`}</div></div>`;
}
export function viewSaveTpl(S, m, list) {
  const n = list.filter(t => !m.drop.includes(t.id)).length, same = (S.templates || []).some(t => norm(t.name).trim() === norm(m.tname).trim());
  return `<div class="glass dlg big" role="dialog" aria-modal="true" aria-label="Lagre som mal">${head('list', 'Lagre som mal', 'Av prosjektet ' + esc(m.name) + '. Ta bort det som bare gjaldt denne gangen.')}
    <label>Navn på malen<input id="stName" value="${esc(m.tname)}" placeholder="F.eks. Ny kunde" autocomplete="off" maxlength="60"></label>${same && m.tname.trim() ? '<p class="muted">Du har en mal som heter dette. Den byttes ut.</p>' : ''}
    <div class="scroll tsteps" data-scroll="st">${list.map(t => { const off = m.drop.includes(t.id); return `<div class="tstep ${off ? 'off' : ''}"><span>${esc(t.title)}</span><small>${fmtDur(t.min)}</small><button class="mini" data-a="stskip" data-id="${t.id}" aria-label="${off ? 'Ta med' : 'Ta bort'}: ${esc(t.title)}">${sv(off ? 'plus' : 'x', 13)}</button></div>`; }).join('')}</div>
    <div class="row2"><button class="btn" data-a="stgo" ${n && m.tname.trim() ? '' : 'disabled'}>Lagre malen · ${n} steg</button><button class="btn soft" data-a="project" data-id="${esc(m.name)}">Tilbake</button></div></div>`;
}

// ---------- Innstillinger ----------
const CAL_TEXT = { off: 'Av. Avtalene blir på telefonen, og PC-en vet ikke at du er opptatt.', busy: 'Klokkeslettene for de neste 14 dagene lagres i skyen din, uten titler.', titles: 'Avtaletitler og klokkeslett for de neste 14 dagene lagres i skyen din. Slår du av, slettes de derfra.' };
const calStatus = S => { const m = calMode(S.settings), c = S.phoneCal; if (m === 'off') return ''; if (S.settings.cal === false) return ' Kalenderen er slått av på telefonen.'; if (!c || !c.items || !c.items.length) return ' Kommer når telefonen har synket.'; const d = new Date(c.at); return ' ' + plural(c.items.length, 'avtale', 'avtaler') + ', sist endret ' + d.toLocaleDateString('nb-NO', { day: 'numeric', month: 'short' }) + ' kl. ' + d.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' }) + '.'; };
export function viewSettings(S, L, email) {
  const s = S.settings, tog = (k, l, sub, on, c = 'set') => `<label class="tog"><span><b>${l}</b><small>${sub}</small></span><input type="checkbox" role="switch" data-c="${c}" data-id="${k}" id="s-${k}" ${on ? 'checked' : ''}></label>`;
  const seg = (k, v, o, a) => `<div class="tabs seg">${o.map(([x, l]) => `<button data-a="${a}" data-id="${k}" data-r="${x}" class="${v === x ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  return `<div class="glass dlg big" role="dialog" aria-modal="true" aria-label="Innstillinger">${head('settings', 'Innstillinger', esc(email))}<div class="scroll setl" data-scroll="set">
    <h3>Arbeidsdagen <small>følger med til telefonen</small></h3>
    <div class="grid"><label>Starter<input type="time" id="s-start" data-c="time" data-id="start" value="${clock(s.start)}"></label><label>Slutter<input type="time" id="s-end" data-c="time" data-id="end" value="${clock(s.end)}"></label></div>
    ${tog('lunch', 'Lunsj', clock(s.lunchAt) + '–' + clock(s.lunchAt + 30) + ' holdes fri', s.lunch)}
    ${tog('breaks', 'Pauser', '10 minutter etter 90 minutter sammenhengende arbeid', s.breaks)}
    ${tog('buffer', 'Buffer etter store oppgaver', '10 minutter etter alt over 1 time', s.buffer)}
    <div class="tog"><span><b>Når er du skarpest?</b><small>Smart-plan legger tunge oppgaver da</small></span>${seg('energy', s.energy, [['morning', 'Morgen'], ['evening', 'Kveld'], ['auto', 'Lær av meg']], 'setseg')}</div>
    <h3>Telefonkalenderen <small>følger med til telefonen</small></h3>
    <div class="tog"><span><b>Vis avtalene mine her</b><small>${CAL_TEXT[calMode(s)]}${calStatus(S)}</small></span>${seg('calPC', calMode(s), [['off', 'Av'], ['busy', 'Bare opptatt'], ['titles', 'Med titler']], 'calshare')}</div>
    <h3>Denne PC-en</h3>
    <div class="tog"><span><b>Utseende</b><small>Gjelder bare her</small></span>${seg('theme', L.theme || 'auto', [['auto', 'Som PC-en'], ['light', 'Lys'], ['dark', 'Mørk']], 'localseg')}</div>
    ${tog('remind', 'Påminnelser på PC-en', 'Varsler her når fanen er åpen. Telefonen varsler uansett når den har synket', L.remind, 'local')}
    </div><div class="row2"><button class="btn soft" data-a="sync">Synk nå</button><button class="btn soft" data-a="help">Hurtigtaster</button><button class="btn soft del" data-a="logout">Logg ut</button></div></div>`;
}
