// «Tøm hodet»: én lang tekst (limt inn eller diktert) → flere oppgaver. Ren JS, bruker parseTask som finnes.
import { parseTask } from './parse';
// Verb som pleier å starte en oppgave. «og» deler bare når et av disse kommer rett etter.
const VERB = 'ringe?|sende?|kjøpe?|handle|bestille?|betale?|lage?|skrive?|svare?|hente|levere?|følge?|gå|lese?|rydde?|vaske?|fikse?|sjekke?|møte|besøke?|avtale?|booke?|purre?|starte?|fullføre?|oppdatere?|installere?|teste?|designe?|planlegge?|be|øve?|trene?|lufte?|mate|hjelpe?|spørre?|spør|ta|gjøre|finne|se på';
const LEAD = /^(?:(?:og|men|også|deretter|etterpå|så)\s+)*(?:(?:jeg\s+)?(?:må|skal|bør|vil|husk|husk å|trenger å)\s+(?:jeg\s+)?(?:også\s+)?(?:å\s+)?|(?:og\s+)?så\s+)*/i;
const JOIN = new RegExp('\\s*(?:,|;|\\.(?=\\s))?\\s+(?:og\\s+så|og\\s+deretter|så|deretter|etterpå|og)\\s+(?=(?:(?:må|skal|bør)\\s+jeg\\s+|jeg\\s+(?:må|skal|bør)\\s+)?(?:også\\s+)?(?:' + VERB + ')(?:\\s|(?<!\\smøte)$))', 'gi');
export function splitMany(text) {
  const raw = String(text || '').replace(/\r/g, '').split(/\n+/).map(x => x.replace(/^\s*(?:[-*•–]|\d{1,2}[.)]|\[[ x]?\])\s+/i, '').trim()).filter(Boolean);
  const parts = [];
  raw.forEach(l => {
    // Punktum/semikolon deler bare når det kommer mellomrom og stor bokstav (ikke «15. januar» eller «kl. 14»)
    l.split(/(?<=[a-zæøå0-9)])[.!?;]\s+(?=[A-ZÆØÅ])/).forEach(s => s.split(JOIN).forEach(p => {
      // komma deler bare når et kjent verb følger
      p.split(new RegExp(',\\s+(?=(?:' + VERB + ')\\s)', 'i')).forEach(q => parts.push(q));
    }));
  });
  // Ett ord alene er ikke en oppgave: «Rydde og vaske bilen» skal være én
  for (let i = 0; i < parts.length - 1; i++) if (raw.length === 1 && !/\s/.test(parts[i].replace(LEAD, '').trim())) { parts.splice(i, 2, parts[i] + ' og ' + parts[i + 1]); i--; }
  return parts.map(p => p.replace(LEAD, '').replace(/[.,;]+$/, '').trim()).filter(p => p.length > 1).map(p => p[0].toUpperCase() + p.slice(1));
}
export const parseMany = (text, base) => splitMany(text).map(line => Object.assign({ line }, parseTask(line, base)));
