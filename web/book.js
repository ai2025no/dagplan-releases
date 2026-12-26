// Offentlig booking-side: …/book/#ditt-navn. Viser ledige tider og lar folk booke uten konto.
import * as Cloud from './cloud-web';
import { slotsFrom } from '../src/logic/booking';

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');
const slug = decodeURIComponent(location.hash.replace(/^#\/?/, '') || new URLSearchParams(location.search).get('u') || '').toLowerCase();

let page = null, slots = [], dayK = null, pick = null, done = null, err = '', busy = false;
const keyOf = iso => { const d = new Date(iso); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const time = iso => new Date(iso).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });
const longDay = iso => new Date(iso).toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' });

async function load() {
  if (!slug) { app.innerHTML = '<div class="glass card"><h1>Booking</h1><p class="muted">Denne lenken mangler navn. Be om en ny lenke.</p></div>'; return; }
  try {
    page = await Cloud.bookingPage(slug);
    if (!page) { app.innerHTML = '<div class="glass card"><h1>Fant ikke siden</h1><p class="muted">Booking-siden er stengt eller finnes ikke.</p></div>'; return; }
    slots = slotsFrom(page.free, page.busy, page.minutes, 15).filter(s => new Date(s).getTime() > Date.now() + 300000);
    const days = [...new Set(slots.map(keyOf))];
    if (!dayK || !days.includes(dayK)) dayK = days[0] || null;
    render();
  } catch (e) { app.innerHTML = `<div class="glass card"><h1>Noe gikk galt</h1><p class="muted">${esc(e.message)}</p></div>`; }
}

function render() {
  if (done) {
    app.innerHTML = `<div class="glass card center"><img class="ok" src="../img/ill/all-done.webp" width="150" alt=""><h1>Booket!</h1>
      <p>${esc(longDay(done))} kl. ${time(done)}</p><p class="muted">${esc(page.minutes)} minutter. Tiden ligger nå i kalenderen til den du booket hos.</p>
      <a class="btn soft" href="${ics()}" download="booking.ics">Legg i kalenderen min</a></div>`;
    return;
  }
  const days = [...new Set(slots.map(keyOf))];
  const today = slots.filter(s => keyOf(s) === dayK);
  app.innerHTML = `<div class="glass card"><img class="hero" src="../img/ill/booking.webp" width="128" alt="">
    <div class="label">${esc(page.minutes)} min · ${days.length} ${days.length === 1 ? 'dag' : 'dager'} med ledige tider</div>
    <h1>${esc(page.title)}</h1>${page.intro ? `<p class="muted">${esc(page.intro)}</p>` : ''}
    ${err && !pick ? `<p class="err" role="alert">${esc(err)}. Velg en annen tid.</p>` : ''}
    ${days.length ? `<div class="days">${days.map(k => { const d = new Date(k + 'T12:00'); return `<button class="${k === dayK ? 'on' : ''}" data-k="${k}"><span>${d.toLocaleDateString('nb-NO', { weekday: 'short' })}</span><b>${d.getDate()}</b><small>${d.toLocaleDateString('nb-NO', { month: 'short' })}</small></button>`; }).join('')}</div>
      <div class="slots">${today.map(s => `<button class="${s === pick ? 'on' : ''}" data-s="${s}">${time(s)}</button>`).join('')}</div>` :
      '<p class="muted">Ingen ledige tider akkurat nå. Prøv igjen senere.</p>'}
    ${pick ? `<form class="form" id="f">
      <div class="chosen">${esc(longDay(pick))} kl. ${time(pick)}</div>
      <input name="name" placeholder="Navnet ditt" required minlength="2" autocomplete="name">
      <input name="contact" placeholder="E-post eller telefon" autocomplete="email">
      <textarea name="note" rows="3" placeholder="Hva gjelder det? (valgfritt)"></textarea>
      ${err ? `<p class="err">${esc(err)}</p>` : ''}
      <button class="btn" ${busy ? 'disabled' : ''}>${busy ? 'Booker …' : 'Bekreft booking'}</button></form>` : ''}
  </div>`;
}

function ics() {
  const f = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const end = new Date(new Date(done).getTime() + page.minutes * 60000);
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dagplan//NO', 'BEGIN:VEVENT', 'UID:' + Date.now() + '@dagplan', 'DTSTAMP:' + f(new Date()), 'DTSTART:' + f(done), 'DTEND:' + f(end), 'SUMMARY:' + page.title, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(body);
}

app.addEventListener('click', e => {
  const d = e.target.closest('[data-k]'); if (d) { dayK = d.dataset.k; pick = null; err = ''; render(); return; }
  const s = e.target.closest('[data-s]'); if (s) { pick = s.dataset.s; err = ''; render(); setTimeout(() => { const i = document.querySelector('#f input'); if (i) { i.focus(); i.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, 0); }
});
app.addEventListener('submit', async e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  busy = true; err = ''; render();
  try { await Cloud.bookSlot(slug, pick, fd.get('name'), fd.get('contact'), fd.get('note')); done = pick; busy = false; render(); }
  catch (x) { busy = false; err = x.message; pick = null; await load(); }
});
window.addEventListener('hashchange', () => location.reload());
load();
setInterval(() => { if (!pick && !done && page) load(); }, 60000);
