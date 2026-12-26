// Velger aktivitetsikon ut fra teksten i en oppgave eller vane («Tur med Kiara» → hund, «Svare på e-poster» → e-post).
// Ren JS uten avhengigheter, så den kan testes uten app. Første regel som treffer vinner.
//   'ord'   treffer ord som BEGYNNER med ordet (hund → hunden, hundemat)
//   '=ord'  treffer bare hele ordet
//   '~ord'  treffer ord som SLUTTER på ordet (møte → kundemøte)
//   'to ord' treffer uttrykket fra starten av et ord
const RULES = [
  ['email', ['til e-post', 'til epost', 'e-post', 'epost', '=mail', '=mailen', '=mailer', 'gmail', 'outlook', 'innboks', 'nyhetsbrev']],
  ['paw', ['dyrlege', 'veterinær', 'kjæledyr', 'husdyr']],
  ['dog', ['kiara', 'hund', 'bikkje', '=valp', '=valpen', 'valpe', 'lufte hund', 'lufte bikkj']],
  ['cat', ['=katt', '=katten', '=katta', 'katte', '=pus', 'kattunge']],
  ['dentist', ['tannlege', 'tannpleie', 'kjeveortoped']],
  ['padel', ['padel']],
  ['tennis', ['tennis', 'bordtennis', 'badminton', 'squash']],
  ['football', ['fotball', 'barca', 'barcelona', 'premier league', 'champions league', 'eliteserie', '=vm-kamp']],
  ['handball', ['håndball', 'handball']],
  ['volleyball', ['volley', 'sandvolley']],
  ['hockey', ['ishockey', 'hockey']],
  ['floorball', ['innebandy', '=bandy']],
  ['basketball', ['basket']],
  ['swim', ['svøm', 'basseng', '=bade', '=bading', 'badebukse', 'badeland']],
  ['bike', ['sykkel', 'sykle', 'sykling', 'spinning']],
  ['canoe', ['kano', 'kajakk', 'padle', 'padling']],
  ['ski', ['=ski', 'skitur', 'skiføre', 'langrenn', 'slalåm', 'alpint', 'skiløype']],
  ['golf', ['golf']],
  ['fishing', ['fiske', 'fisketur']],
  ['camping', ['=telt', 'telttur', 'camping']],
  ['hike', ['fjelltur', 'topptur', 'fottur', 'hiking', 'skogstur']],
  ['cook', ['lage mat', 'lage middag', 'lage lunsj', '=koke', '=bake', '=baking', 'bakst', 'matlaging', 'steke', 'konservere']],
  ['groceries', ['handle mat', 'handle på', 'handle til', 'matbutikk', 'matvarer', 'innkjøp', 'dagligvare', 'handleliste', 'handletur', 'handle inn']],
  ['birthday', ['bursdag', 'fødselsdag', 'jubileum']],
  ['wedding', ['bryllup', 'forlovelse', 'forlovet']],
  ['bible', ['bibel', 'andakt']],
  ['pray', ['bønnemøte', 'bønnestund', 'bønnegruppe', '=bønn', '=bønner', 'be for', 'be sammen', 'bibel', 'andakt', 'faste og bønn', 'lovsang']],
  ['church', ['kirke', 'gudstjeneste', 'menighet', 'konfirmasjon', 'barnedåp', 'søndagsskole', 'dåp', 'begravelse', 'styremøte i kirk']],
  ['gift', ['julegave', '=gave', '=gaver', '=gaven', '=gavene', '~gave', '~gaver', 'presang']],
  ['xmas', ['=jul', 'jule']],
  ['holiday', ['=jul', 'jule', '=påske', 'påske', 'høytid', 'nyttår', '17 mai', 'pynte til', 'pinse']],
  ['party', ['=fest', '=festen', 'festforbered', '=feire', '=feiring', 'party', 'vorspiel', 'utdrikningslag']],
  ['cinema', ['kino', '=film', '=filmen', 'filmkveld', 'se film']],
  ['partner', ['kjæreste', 'partner', '=date', 'datekveld', 'date med', '=kona', '=mannen', 'samboer', 'valentins']],
  ['kids', ['barnehage', 'til skolen', 'på skolen', 'hente barn', 'levere barn', 'hente ungene', 'foreldremøte', 'sfo', 'leksehjelp', 'aktiviteter for barn', 'leke med']],
  ['laundry', ['klesvask', 'tøyvask', 'vaske klær', 'vaske tøy', 'brette klær', 'henge opp klær', 'stryke']],
  ['concert', ['konsert', 'festival', '~konsert']],
  ['theater', ['teater', 'musikal', 'revy', 'opera', 'ballett']],
  ['bizztrip', ['jobbreise', 'tjenestereise', 'konferanse', 'messe i', 'kundebesøk']],
  ['cafe', ['kafé', 'kafe', 'cafe', 'kaffe', 'espresso']],
  ['restaurant', ['restaurant', 'spise ute', 'bestille bord', 'lunsj med', 'middag på']],
  ['visit', ['besøk', '~besøk', 'middag hos', 'overnatte hos', 'svigers']],
  ['videocall', ['teams', 'zoom', 'videomøte', 'facetime', 'google meet']],
  ['meeting', ['=møte', '=møter', '=møtet', 'møte ', 'møterom', '~møte', '~møtet', '~møter', 'standup', 'workshop', 'intervju', '~intervju', 'forhandl', 'avtale med']],
  ['gift', ['kjøpe ring', 'kjøpe blomster']],
  ['call', ['=ring', '=ringe', '=ringer', 'ringerunde', 'telefon', 'ringe opp', 'ta en telefon', 'mobilabonnement']],
  ['vaccine', ['vaksine', 'blodprøve']],
  ['doctor', ['=lege', '=legen', 'legetime', 'legevakt', 'legesjekk', 'hos lege', 'sykehus', 'fysio', 'kiropraktor', 'blodprøve', 'vaksine', 'fototerapi', 'psykolog']],
  ['haircut', ['frisør', 'klippe hår', 'klippe meg', 'barber']],
  ['car', ['=bil', '=bilen', '=biler', '=bilvask', 'elbil', '=dekk', 'dekkskift', 'vinterdekk', 'sommerdekk', 'verksted', 'eu-kontroll', 'parkering', 'prøvekjøre', 'bilverksted']],
  ['invoice', ['faktura', '~faktura', '~fakturaer', 'regninger', '=regning', '=regningen', 'strømregning', 'betale', 'purring', 'innbetaling']],
  ['money', ['budsjett', 'økonomi', 'skatt', '~skatt', '=bank', '=banken', 'bankkort', 'regnskap', 'bokfør', 'bilag', '=moms', 'mva', 'sparekonto', 'overføring', 'kvittering', 'lønn', '=lån', 'forsikring', 'beregne pris', 'priser']],
  ['groceries', ['=butikk', '=butikken', 'rema', '=kiwi', '=coop', '=meny', 'julemat', 'handle']],
  ['video', ['youtube', 'netflix', '=serie', '=serien', '=tv', 'hbo', 'klippe video', 'redigere video', 'filme']],
  ['camera', ['foto', 'bilder', '=bilde', '=bildet', 'produktbilde', '~foto', '~bilder']],
  ['website', ['nettside', 'hjemmeside', 'webside', 'forside', 'landingsside', 'nettbutikk', 'domene', '~nettside', '~hjemmeside', 'seo']],
  ['code', ['=kode', 'koding', 'programmer', '=bug', '=bugs', 'deploy', 'github', 'api-', 'database', 'fikse feil', 'pushe', '=server', '=serveren', 'innlogging']],
  ['presentation', ['presentasjon', 'pitch', 'foredrag', 'slides', 'powerpoint', 'keynote', 'lysbilde']],
  ['study', ['studere', 'eksamen', 'lekser', '=kurs', '=kurset', '~kurs', 'pugge', 'matte', 'studie', 'avhandling', 'oppgaveskriving', 'forelesning']],
  ['chat', ['=melding', 'meldinger', '=sms', 'svare på meld', 'beskjed', 'messenger', 'whatsapp', 'slack', 'prat ', '=prat', 'instagram', 'linkedin', 'facebook']],
  ['yoga', ['yoga', '=tøye', '=tøying', '=tøyning', 'stretch', 'pilates', 'strekke ut']],
  ['gym', ['trening', '~trening', 'treningssenter', '=gym', 'styrke', 'crossfit', '=trene', 'hiit', 'vekter']],
  ['run', ['=løp', '=løpe', '=løping', 'løpetur', 'løpeøkt', 'jogg', 'intervall', 'maraton']],
  ['cabin', ['hytte', 'hytta', '~hytta']],
  ['beach', ['strand']],
  ['train', ['=tog', '=toget', 'togbillett', 'togtur']],
  ['trip', ['koffert', 'pakke til tur', 'tur til', 'pakke bag']],
  ['travel', ['=fly', 'flybillett', 'flyplass', 'flyreise', 'reise', 'reisen', 'ferie', 'hotell', 'billett til', 'togbillett', 'togtur']],
  ['walk', ['gå tur', 'gåtur', '=tur', '=turen', 'spasere', 'skritt', 'søndagstur', 'kveldstur']],
  ['package', ['sende pakke', 'hente pakke', '=pakke', '=posten', 'pakke på post', 'postkasse', '=post', 'retur', 'frakt', 'toll']],
  ['boardgame', ['brettspill', 'kortspill', 'sjakk', 'puslespill', 'kortstokk']],
  ['music', ['musikk', 'gitar', 'piano', 'synge', 'kor ', '=kor', 'øve på', 'trommer', 'spille inn', 'band ', 'spotify']],
  ['gaming', ['gaming', 'playstation', 'xbox', 'nintendo', '=spille', 'spillkveld', 'minecraft']],
  ['podcast', ['podkast', 'podcast', 'lydbok']],
  ['snow', ['snømåking', 'snø måking', 'måke', 'brøyte']],
  ['garden', ['=hage', 'hagen', 'hagearbeid', 'plen', 'hekk', 'snømåking', 'måke', 'snø måking', 'luke ']],
  ['plant', ['vanne', 'plante', 'blomst']],
  ['clean', ['rydd', '=vask', '=vaske', 'vaske ', 'støvsug', 'skanne varer', 'oppvask', 'husvask', '~vask']],
  ['art', ['=tegne', 'tegning', 'maling av bilde', 'kunst', '=male', 'akvarell']],
  ['tools', ['=fikse', 'reparer', 'montere', 'snekre', 'pusse opp', 'oppussing', 'feste ', 'skru', 'henge opp']],
  ['shopping', ['shopping', 'kjøpe', '=kjøp', 'handle klær', 'handle tøy', 'bestille varer', 'bestill varer', 'zalando', 'finn.no', '=salg på']],
  ['letter', ['=brev', 'brevet', 'søknad', 'kontrakt', 'skjema']],
  ['book', ['=les', '=lese', '=lesing', '=bok', '=boka', '=boken', 'lesestund', 'roman']],
  ['write', ['=skriv', '=skrive', 'blogg', 'artikkel', 'notat', 'rapport', '~rapport', 'tekst til', 'referat', 'skrive tilbud', 'tilbud', '=cv']],
  ['friends', ['venner', 'sosialt', '=treffe', 'gutta', 'jentekveld', 'henge med']],
  ['family', ['familie', '=barna', '=ungene', 'foreldre', '=mamma', '=pappa', 'besteforeldre', 'mormor', 'farmor', 'bestefar', 'søster', '=bror']],
  ['meditate', ['medit', 'mindful', '=puste', 'pusteøvelse', 'puste ut', 'stillhet']],
  ['journal', ['dagbok', 'journal', 'takknemlig', 'refleksjon']],
  ['pill', ['medisin', 'vitamin', 'tablett', '=pille', '=piller', 'pillene', 'tran']],
  ['water', ['=vann', 'drikke', '=drikk', 'væske', 'vannglass']],
  ['shower', ['dusj', 'pusse tenner', 'pusse tennene', 'morgenstell']],
  ['sleep', ['legg deg', 'legge meg', '=sove', '=søvn', 'leggetid', 'sovne', 'sove tidlig', 'hvile', 'powernap']],
  ['meal', ['=spise', '=spis', 'frokost', '=middag', 'kveldsmat', '=mat', 'maten', 'matpakke', '=lunsj', 'kosthold', 'brunsj']],
  ['laptop', ['=data', 'design', '=pc', '=pcen', '=app', '=appen', 'figma', 'oppdatere', 'installere']],
  ['work', ['jobb', 'arbeid', 'kontor', 'ukeplan', 'prosjekt', 'kunde', 'strategi', 'standup']],
  ['home', ['=hjemme', '=huset', 'leilighet', 'flytte møbler', 'hente ved', '=ved']]
];

const norm = s => ' ' + String(s || '').toLowerCase().replace(/[^a-zæøåéüöä0-9.\-]+/g, ' ').replace(/[.\-]+(?= |$)/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
function hit(s, w) {
  if (w[0] === '=') return s.includes(' ' + w.slice(1) + ' ');
  if (w[0] === '~') return s.includes(w.slice(1) + ' ');
  return s.includes(' ' + w);
}

/** Aktivitetsnøkkel for en tekst, eller null. */
export function activityFor(text) {
  // Navn på egne prosjekter skal ikke lese som aktiviteter
  const s = norm(text).replace(/ dittmøte(?= )/g, '');
  for (const [key, words] of RULES) for (const w of words) if (hit(s, w)) return key;
  return null;
}

export const ACTIVITY_KEYS = RULES.map(r => r[0]).filter((k, i, a) => a.indexOf(k) === i);

// Nærmeste glassikon (assets/ic) til egne 3D-bilder finnes. Deles av telefonen og PC-en.
export const ACT_FALLBACK = {
  bible: 'doc', xmas: 'sparkle', vaccine: 'heart', train: 'sun', snow: 'leaf', dog: 'heart', cat: 'heart', paw: 'heart', walk: 'shoe', hike: 'shoe', run: 'shoe', gym: 'shoe', yoga: 'leaf', bike: 'shoe',
  padel: 'flag', tennis: 'flag', football: 'flag', handball: 'flag', volleyball: 'flag', hockey: 'flag', floorball: 'flag',
  basketball: 'flag', golf: 'flag', ski: 'shoe', swim: 'drop', canoe: 'drop',
  birthday: 'sparkle', party: 'sparkle', gift: 'sparkle', holiday: 'sparkle', wedding: 'heart', church: 'heart', pray: 'heart',
  partner: 'heart', family: 'users', kids: 'users', visit: 'users', friends: 'users', meeting: 'users',
  cafe: 'coffee', restaurant: 'lunch', meal: 'lunch', cook: 'lunch', groceries: 'lunch',
  call: 'bell', videocall: 'users', chat: 'mail', email: 'mail', letter: 'mail', package: 'inbox', shopping: 'inbox',
  bizztrip: 'folder', travel: 'sun', trip: 'sun', cabin: 'sun', beach: 'sun', camping: 'sun', fishing: 'drop',
  invoice: 'doc', money: 'doc', presentation: 'chart', code: 'folder', website: 'folder', laptop: 'folder', work: 'folder',
  write: 'doc', study: 'doc', journal: 'doc', book: 'doc',
  boardgame: 'sparkle', gaming: 'sparkle', video: 'sparkle', cinema: 'sparkle', theater: 'sparkle', concert: 'sparkle',
  music: 'sparkle', podcast: 'sparkle', camera: 'sparkle', art: 'sparkle',
  meditate: 'leaf', breathe: 'leaf', doctor: 'heart', dentist: 'heart', pill: 'heart', haircut: 'sparkle',
  water: 'drop', sleep: 'moon', clean: 'sparkle', laundry: 'drop', shower: 'drop', plant: 'leaf', garden: 'leaf',
  tools: 'settings', car: 'settings', home: 'heart'
};
