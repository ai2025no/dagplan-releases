// Små byggeklosser som alle PC-visningene deler: ikoner, tekst og fargeprikker.
import { ACT_FALLBACK, activityFor } from '../src/logic/activity';

export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 3D-ikonene fra appen (kopieres til img/ic av scripts/build-web.sh)
export const ic = (n, s = 34, cls = '') => `<img class="ic ${cls}" src="../img/${n.indexOf('/') > 0 ? n : 'ic/' + n}.webp" width="${s}" height="${s}" alt="" draggable="false">`;
export const ill = (n, w) => `<img src="../img/ill/${n}.webp" width="${w}" alt="">`;
// Aktivitetsikonet for en oppgave, f.eks. «act/dog» (img/act)
export const actIc = title => { const k = activityFor(title); return !k ? null : /^(cafe|walk|water)$/.test(k) ? ACT_FALLBACK[k] : 'act/' + k; };
const SVG = { play: '<path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>', pause: '<path d="M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z" fill="currentColor" stroke="none"/>', next: '<path d="M5 12h14M13 6l6 6-6 6"/>', inbox: '<path d="M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6z"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>', note: '<path d="M5 4h10l4 4v12H5zM8 13h8M8 17h5"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4"/>', wand: '<path d="M4 20 15 9M17 3v4M15 5h4M20 11v3M18.5 12.5h3M8 4v3M6.5 5.5h3"/>', broom: '<path d="M14 4l6 6M12.5 8.5l3 3L8 20H4v-4z"/>' };
export const sv = (n, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[n]}</svg>`;
// Hele dagen-avtaler fra telefonen, på én linje
export const allDayLine = P => (P.allDay && P.allDay.length ? `<div class="alld">${ic('calendar', 22)}<span>Hele dagen: ${P.allDay.map(e => esc(e.title)).join(', ')}</span></div>` : '');
export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
export const head = (icon, title, sub) => `<div class="dhead">${ic(icon, 42)}<div><h2>${title}</h2>${sub ? `<p class="muted">${sub}</p>` : ''}</div><button class="x" data-a="close" aria-label="Lukk">${sv('x', 18)}</button></div>`;
