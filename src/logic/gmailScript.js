// Lager Gmail-skriptet (Google Apps Script) med Ken sin nøkkel ferdig utfylt.
// Det gjør to ting gratis i Google-kontoen: e-post → Dagplan-innboksen, og ukesoppsummering søndag kl. 19.
export function gmailScript(url, key, token) {
  return `// Dagplan-hjelper for Gmail. Lim inn alt på script.google.com → Nytt prosjekt, lagre, og kjør «oppsett» én gang.
const DAGPLAN = { url: '${url}', key: '${key}', token: '${token}' };
const MERKE = 'Dagplan';            // gi en e-post dette merket i Gmail, så havner den i Dagplan
const FERDIG = 'Dagplan-ferdig';

function oppsett() {
  if (!GmailApp.getUserLabelByName(MERKE)) GmailApp.createLabel(MERKE);
  if (!GmailApp.getUserLabelByName(FERDIG)) GmailApp.createLabel(FERDIG);
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('hentEpost').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('ukesoppsummering').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(19).create();
  hentEpost();
  Logger.log('Klart! Videresend e-post til ' + plussAdresse() + ' eller gi den merket «' + MERKE + '».');
}

function plussAdresse() { const e = Session.getActiveUser().getEmail(); return e.replace('@', '+dagplan@'); }

function rpc(navn, body) {
  return UrlFetchApp.fetch(DAGPLAN.url + '/rest/v1/rpc/' + navn, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: DAGPLAN.key, Authorization: 'Bearer ' + DAGPLAN.key }, payload: JSON.stringify(body)
  });
}

function hentEpost() {
  const ferdig = GmailApp.getUserLabelByName(FERDIG) || GmailApp.createLabel(FERDIG);
  const merke = GmailApp.getUserLabelByName(MERKE);
  const q = '(label:' + MERKE + ' OR to:' + plussAdresse() + ') -label:' + FERDIG + ' newer_than:7d';
  GmailApp.search(q, 0, 20).forEach(tr => {
    const m = tr.getMessages()[tr.getMessageCount() - 1];
    const emne = (m.getSubject() || '(uten emne)').replace(/^((fwd?|vs|sv|re|aw)\\s*:\\s*)+/i, '').trim();
    const notat = 'Fra: ' + m.getFrom() + '\\nhttps://mail.google.com/mail/u/0/#all/' + tr.getId() + '\\n\\n' + m.getPlainBody().slice(0, 1500);
    const r = rpc('add_inbox', { p_token: DAGPLAN.token, p_title: emne, p_notes: notat, p_source: 'e-post' });
    if (r.getResponseCode() < 300) { tr.addLabel(ferdig); if (merke) tr.removeLabel(merke); }
    else Logger.log('Feil: ' + r.getContentText());
  });
}

function ukesoppsummering() {
  const r = rpc('week_digest', { p_token: DAGPLAN.token });
  if (r.getResponseCode() >= 300) return Logger.log(r.getContentText());
  const d = JSON.parse(r.getContentText());
  if (!d) return;
  const li = a => a.map(x => '<li style="margin:3px 0">' + x + '</li>').join('');
  const kort = (tall, tekst) => '<td style="padding:14px;background:#F3F4FA;border-radius:14px;text-align:center"><div style="font-size:24px;font-weight:800">' + tall + '</div><div style="font-size:12px;color:#6B7287">' + tekst + '</div></td>';
  const html = '<div style="font-family:Manrope,Helvetica,Arial,sans-serif;max-width:560px;margin:auto;color:#1C2033">' +
    '<div style="font-size:12px;font-weight:700;letter-spacing:.08em;color:#6B7287">UKESOPPSUMMERING</div>' +
    '<h1 style="font-size:30px;margin:4px 0 16px">' + d.title + '</h1>' +
    '<table style="width:100%;border-spacing:8px"><tr>' + kort(d.doneN + '/' + d.total, 'oppgaver gjort') + kort(d.done, 'arbeid') + kort(d.focus, 'fokus') + (d.habitPct != null ? kort(d.habitPct + ' %', 'vaner') : '') + '</tr></table>' +
    (d.best ? '<p>Beste dag: <b>' + d.best + '</b>' + (d.biggest ? ' · Største jobb: <b>' + d.biggest + '</b>' : '') + '</p>' : '') +
    (d.projects.length ? '<h3>Prosjekter</h3><ul>' + li(d.projects.map(p => '#' + p.name + ' – ' + p.time)) + '</ul>' : '') +
    (d.openN ? '<h3>Ikke gjort (' + d.openN + ')</h3><ul>' + li(d.open) + '</ul>' : '') +
    '<h3>Neste uke</h3><p>' + d.nextN + ' oppgaver planlagt · ' + d.next + '</p>' +
    (d.nextTop.length ? '<ul>' + li(d.nextTop.map(t => t.day + ': ' + (t.imp ? '<b>' + t.title + '</b>' : t.title))) + '</ul>' : '') +
    (d.due.length ? '<p><b>Frister:</b> ' + d.due.map(t => t.title + ' (' + t.day + ')').join(', ') + '</p>' : '') +
    (d.inbox ? '<p style="color:#6B7287">' + d.inbox + ' ting venter i innboksen.</p>' : '') +
    '<p style="color:#6B7287;font-size:12px;margin-top:24px">Sendt av Dagplan</p></div>';
  MailApp.sendEmail({ to: Session.getActiveUser().getEmail(), subject: 'Dagplan – ' + d.title + ': ' + d.doneN + ' av ' + d.total + ' gjort', htmlBody: html });
}
`;
}
