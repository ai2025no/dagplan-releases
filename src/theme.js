// Frost-designet: frostet glass over myke fargekuler.
export const C = {
  bg: '#E6E8F1',
  text: '#14161F',
  muted: '#464C5F',
  faint: 'rgba(20,22,31,0.09)',
  line: 'rgba(20,22,31,0.07)',
  accent: '#4F5BEA',
  accentInk: '#FFFFFF',
  accentSoft: 'rgba(79,91,234,0.13)',
  accentText: '#2F3BB8',
  imp: '#D3263A',
  alt: '#3D4357',
  ink: '#14161F',
  inkTop: '#30354A',
  ghost: 'rgba(20,22,31,0.06)',
  card: 'rgba(255,255,255,0.58)',
  cardStrong: 'rgba(255,255,255,0.78)',
  cardBorder: 'rgba(255,255,255,0.92)',
  chip: 'rgba(255,255,255,0.66)',
  sheet: '#F4F5FB',
  field: 'rgba(255,255,255,0.85)',
  checkOff: 'rgba(20,22,31,0.3)',
  switchOff: '#C6C9D3',
  gap: 'rgba(20,22,31,0.2)',
  event: 'rgba(79,91,234,0.10)',
  eventBorder: 'rgba(79,91,234,0.5)',
  ghostBar: 'rgba(20,22,31,0.10)',
  scrim: 'rgba(8,10,16,0.36)',
  solid: '#FFFFFF',
  glassLo: 'rgba(255,255,255,0.35)',
  placeholder: 'rgba(20,22,31,0.4)',
  bar: 'rgba(255,255,255,0.88)',
  overlay: 'rgba(240,242,248,0.22)',
  okBg: 'rgba(46,150,112,0.13)',
  okText: '#1C684C',
  dark: false,
  glass: true,
  orbA: '#FFB8A3',
  orbB: '#B7A4FF',
  orbC: '#8ED6FF'
};

export const F = {
  r: 'Manrope_400Regular',
  m: 'Manrope_500Medium',
  s: 'Manrope_600SemiBold',
  b: 'Manrope_700Bold',
  x: 'Manrope_800ExtraBold'
};

// Skygge bare på solide flater (Android tegner skygge gjennom gjennomsiktige flater).
export const solidShadow = {
  shadowColor: '#0F1119',
  shadowOpacity: 0.25,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 8 },
  elevation: 6
};

export const R = { card: 22, chip: 19, pill: 30 };
export const TAB_H = 64;

// ---- Farger du kan velge (aksent) og fargepalett for vaner og prosjekter ----
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
};
export { rgba };

export const ACCENTS = [
  { key: 'indigo', name: 'Indigo', c: '#4F5BEA', t: '#2F3BB8' },
  { key: 'korall', name: 'Korall', c: '#E0604B', t: '#A53A28' },
  { key: 'salvie', name: 'Salvie', c: '#2E9670', t: '#1C684C' },
  { key: 'hav', name: 'Hav', c: '#1D88BF', t: '#135E85' },
  { key: 'plomme', name: 'Plomme', c: '#8A50D6', t: '#5F2FA0' },
  { key: 'rav', name: 'Rav', c: '#CF8217', t: '#8F560A' },
  { key: 'rose', name: 'Rose', c: '#D4457A', t: '#9E2852' },
  { key: 'grafitt', name: 'Grafitt', c: '#30364A', t: '#14161F' }
];

// ---- Lys og mørk modus ----
const LIGHT = {};
['bg', 'text', 'muted', 'faint', 'line', 'alt', 'ink', 'inkTop', 'ghost', 'card', 'cardStrong', 'cardBorder', 'chip', 'sheet', 'field', 'checkOff', 'switchOff', 'gap', 'ghostBar', 'scrim', 'solid', 'glassLo', 'placeholder', 'bar', 'overlay', 'okBg', 'okText', 'dark'].forEach(k => { LIGHT[k] = C[k]; });
const DARK = {
  bg: '#0D0F16', text: '#ECEEF6', muted: '#9EA5BA', faint: 'rgba(255,255,255,0.10)', line: 'rgba(255,255,255,0.07)',
  alt: '#4A516B', ink: '#353C5C', inkTop: '#454D72', ghost: 'rgba(255,255,255,0.07)',
  card: 'rgba(26,29,42,0.74)', cardStrong: 'rgba(33,37,54,0.92)', cardBorder: 'rgba(255,255,255,0.07)', chip: 'rgba(36,40,58,0.82)',
  sheet: '#151824', field: 'rgba(255,255,255,0.06)', checkOff: 'rgba(255,255,255,0.32)', switchOff: '#3A3F54', gap: 'rgba(255,255,255,0.18)',
  ghostBar: 'rgba(255,255,255,0.10)', scrim: 'rgba(0,0,0,0.6)', solid: '#272B3E', glassLo: 'rgba(26,29,42,0.5)',
  placeholder: 'rgba(255,255,255,0.4)', bar: 'rgba(20,23,34,0.94)', overlay: 'rgba(9,10,17,0.8)', okBg: 'rgba(79,192,140,0.16)', okText: '#6FD3A5', dark: true
};
/** Fargetemaer fra de første skissene. Frost er standard; de andre bytter flater og bakgrunn. */
export const PALETTES = [
  { key: 'frost', name: 'Frost', sw: ['#E6E8F1', '#B9B2F5', '#FFB8A3'], img: true },
  { key: 'rod', name: 'Rød', sw: ['#F7ECE9', '#D3263A', '#14161F'], accent: 'korall' },
  { key: 'papir', name: 'Papir', sw: ['#F4F1EA', '#2B2A27', '#C9BFAE'], accent: 'grafitt' },
  { key: 'lin', name: 'Lin', sw: ['#ECE4D6', '#8A9A6B', '#C5A47E'], accent: 'salvie' },
  { key: 'natt', name: 'Natt', sw: ['#0D0F16', '#4F5BEA', '#2A2F45'], dark: true, img: true }
];
const PAL = {
  rod: { bg: '#F7ECE9', card: 'rgba(255,250,249,0.86)', cardStrong: 'rgba(255,252,251,0.96)', chip: 'rgba(255,248,246,0.9)', sheet: '#FBF4F2', cardBorder: 'rgba(211,38,58,0.10)', solid: '#FFFDFC', bar: 'rgba(255,250,249,0.95)', overlay: 'rgba(0,0,0,0)' },
  papir: { bg: '#F4F1EA', card: 'rgba(255,254,250,0.9)', cardStrong: '#FFFEFA', chip: 'rgba(255,254,250,0.95)', sheet: '#F8F6F0', cardBorder: 'rgba(43,42,39,0.10)', solid: '#FFFEFA', bar: 'rgba(255,254,250,0.97)', text: '#22211E', muted: '#6B675E', overlay: 'rgba(0,0,0,0)' },
  lin: { bg: '#ECE4D6', card: 'rgba(250,246,238,0.88)', cardStrong: 'rgba(252,249,243,0.97)', chip: 'rgba(250,246,238,0.92)', sheet: '#F3EDE2', cardBorder: 'rgba(90,75,50,0.10)', solid: '#FCF9F3', bar: 'rgba(250,246,238,0.96)', text: '#2A271F', muted: '#6E6656', overlay: 'rgba(0,0,0,0)' }
};
export const paletteOf = key => PALETTES.find(p => p.key === key) || PALETTES[0];

let themeNow = null;
/** Bytter lys/mørk og fargetema. Returnerer true hvis noe endret seg (så stilene kan bygges på nytt). */
export function applyTheme(dark, palette, design) {
  const pal = paletteOf(palette);
  const dk = !!dark || !!pal.dark;
  const glass = design !== 'classic';
  const key = (dk ? 'd' : 'l') + pal.key + (glass ? 'g' : 'c');
  if (themeNow === key) return false;
  themeNow = key;
  Object.assign(C, dk ? DARK : LIGHT, !dk && PAL[pal.key] ? PAL[pal.key] : {});
  C.glass = glass;
  // Glass: ingen knallrødt – varsler i myk rosa/korall som passer paletten
  C.imp = glass ? (dk ? '#F08DA0' : '#D2557A') : (dk ? '#FF6B7D' : '#D3263A');
  C.warnBg = glass ? (dk ? 'rgba(240,141,160,0.16)' : 'rgba(244,180,150,0.28)') : (dk ? 'rgba(255,107,125,0.16)' : 'rgba(211,38,58,0.14)');
  current = null;
  return true;
}

let current = null;
/** Bytter aksentfarge i hele appen. Kalles før hver tegning – billig og idempotent. */
export function applyAccent(key) {
  if (key === current) return;
  const a = ACCENTS.find(x => x.key === key) || ACCENTS[0];
  current = a.key;
  const dk = C.dark;
  C.accent = dk && a.key === 'grafitt' ? '#8C93B0' : a.c;
  C.accentText = dk ? (a.key === 'grafitt' ? '#C9CDDC' : a.c) : a.t;
  C.accentSoft = rgba(C.accent, dk ? 0.22 : 0.14);
  C.event = rgba(C.accent, dk ? 0.16 : 0.10);
  C.eventBorder = rgba(C.accent, 0.5);
}

/** Palett for vaner og prosjekter – varme og kalde toner så ikke alt blir blått. */
export const HUES = [
  { key: 'korall', c: '#E8705A' },
  { key: 'rav', c: '#E0A23A' },
  { key: 'salvie', c: '#4FAE85' },
  { key: 'hav', c: '#3A9AD0' },
  { key: 'indigo', c: '#5E69EC' },
  { key: 'plomme', c: '#9B66E0' },
  { key: 'rose', c: '#E0608E' },
  { key: 'skifer', c: '#66708A' }
];
export function hue(key, seed) {
  let h = HUES.find(x => x.key === key);
  if (!h) {
    const s = String(seed || key || '');
    let n = 0; for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0;
    h = HUES[n % HUES.length];
  }
  return { key: h.key, c: h.c, soft: rgba(h.c, 0.16), mid: rgba(h.c, 0.32) };
}
export const BREAK = '#2E9D6A';
export const projHue = (state, name) => hue((((state && state.projects) || {})[name] || {}).color, name);
export const habitHue = h => hue(h && h.color, h && (h.name || h.id));
