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
  orbC: '#8ED6FF',
  amber: '#CF8217', good: '#2E9670', info: '#1D88BF', plum: '#8A50D6', coral: '#E0604B', rosa: '#E0608E', none: '#9AA0B2'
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

// ---- Glass (3D): frostet perlemor, fersken → lilla → blå. Klassisk bruker aldri disse. ----
/** Palettens faste stopp. PEARL = lyse flater med indigo skrift, INKG = primærknapp med hvit skrift. */
export const PEARL = ['#FBD9C6', '#DCCBF7', '#BCD0FA'];
const PEARL_D = ['#E6BDA8', '#B9A5EC', '#94B0F1'];
export const pearl = i => (C.dark ? PEARL_D : PEARL)[i];
export const GLASS = {
  light: {
    bg: '#F3F3FC', text: '#1B1C3A', muted: '#4A4E6E', alt: '#6E7FD8', ink: '#6164DA', inkTop: '#7F72DE',
    card: 'rgba(255,255,255,0.62)', cardStrong: 'rgba(255,255,255,0.80)', cardBorder: 'rgba(255,255,255,0.92)', chip: 'rgba(255,255,255,0.72)',
    sheet: '#F4F3FC', field: 'rgba(255,255,255,0.82)', faint: 'rgba(92,84,160,0.13)', line: 'rgba(92,84,160,0.11)', ghost: 'rgba(98,90,180,0.08)',
    checkOff: 'rgba(98,90,180,0.36)', switchOff: '#CBCBE2', gap: 'rgba(98,90,180,0.28)', ghostBar: 'rgba(98,90,180,0.12)',
    scrim: 'rgba(38,32,84,0.38)', placeholder: 'rgba(48,46,96,0.74)', bar: 'rgba(252,251,255,0.97)', overlay: 'rgba(255,255,255,0)', okBg: 'rgba(141,178,238,0.26)', okText: '#33569B',
    imp: '#A83C63', warnBg: 'rgba(238,176,196,0.36)', glyph: '#4448A8', groove: 'rgba(146,128,232,0.17)',
    shadow: 'inset 0px 1px 1px rgba(255,255,255,0.95), 0px 1px 2px rgba(74,64,150,0.05), 0px 12px 30px rgba(86,74,160,0.09)',
    shadowRow: 'inset 0px 1px 1px rgba(255,255,255,0.95), 0px 1px 2px rgba(74,64,150,0.05), 0px 4px 12px rgba(86,74,160,0.06)',
    shadowUp: 'inset 0px 1px 1px rgba(255,255,255,1), 0px 2px 6px rgba(74,64,150,0.06), 0px 16px 36px rgba(86,74,160,0.18)',
    shadowInk: 'inset 0px 1px 1px rgba(255,255,255,0.55), inset 0px -6px 10px rgba(50,44,140,0.16), 0px 5px 12px rgba(88,84,200,0.24)',
    shadowPearl: 'inset 0px 2px 2px rgba(255,255,255,0.95), inset 0px -8px 14px rgba(120,104,214,0.18), 0px 10px 24px rgba(104,90,190,0.26)'
  },
  dark: {
    bg: '#0F1122', text: '#EFEFFB', muted: '#BFC0DC', alt: '#4B5391', ink: '#6C6FE0', inkTop: '#8B80E8',
    card: 'rgba(150,146,226,0.12)', cardStrong: 'rgba(156,152,232,0.17)', cardBorder: 'rgba(206,202,255,0.16)', chip: 'rgba(160,156,236,0.17)',
    sheet: '#191B33', field: 'rgba(170,166,240,0.11)', faint: 'rgba(190,186,255,0.14)', line: 'rgba(190,186,255,0.10)', ghost: 'rgba(190,186,255,0.10)',
    checkOff: 'rgba(200,196,255,0.40)', switchOff: '#40446A', gap: 'rgba(200,196,255,0.26)', ghostBar: 'rgba(190,186,255,0.14)',
    scrim: 'rgba(5,5,16,0.62)', placeholder: 'rgba(222,220,255,0.55)', bar: 'rgba(28,30,56,0.98)', overlay: 'rgba(0,0,0,0)', okBg: 'rgba(141,178,238,0.18)', okText: '#A9C6F6',
    imp: '#F8B8C8', warnBg: 'rgba(242,163,184,0.17)', glyph: '#D9D6FF', groove: 'rgba(190,186,255,0.12)', solid: '#3A3D68',
    shadow: 'inset 0px 1px 1px rgba(226,222,255,0.16), 0px 10px 26px rgba(4,4,18,0.30)',
    shadowRow: 'inset 0px 1px 1px rgba(226,222,255,0.14), 0px 3px 10px rgba(4,4,18,0.20)',
    shadowUp: 'inset 0px 1px 1px rgba(226,222,255,0.24), 0px 14px 34px rgba(4,4,18,0.55)',
    shadowInk: 'inset 0px 1px 1px rgba(255,255,255,0.40), inset 0px -6px 10px rgba(30,24,100,0.24), 0px 6px 16px rgba(108,111,224,0.36)',
    shadowPearl: 'inset 0px 2px 2px rgba(255,255,255,0.75), inset 0px -8px 14px rgba(84,68,190,0.30), 0px 10px 28px rgba(140,124,240,0.30)'
  }
};
/** Avstand, radius og tekst: bruk disse i nye flater. */
export const SP = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };
export const RAD = { tag: 10, row: 20, card: 26, sheet: 34 };
/** Vekt i Glass: ett hakk lettere enn Klassisk. Hierarkiet kommer av størrelse og farge, ikke av at alt er fett. */
export const WG = { x: 'b', b: 's', s: 's', m: 'm', r: 'r' };
export const TY = { display: 34, h1: 24, h2: 18, body: 15, small: 12.5, micro: 11 };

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
  GKEYS.forEach(k => { C[k] = undefined; });
  if (glass) {
    const g = dk ? GLASS.dark : GLASS.light, own = !dk && PAL[pal.key] ? PAL[pal.key] : {};
    Object.keys(g).forEach(k => { if (own[k] === undefined) C[k] = g[k]; });
  }
  // Statusfarger: samme jobb i begge design, tonet i glass
  C.amber = glass ? (dk ? '#F2C79C' : '#8C571D') : '#CF8217';
  C.good = glass ? (dk ? '#A9C6F6' : '#33569B') : '#2E9670';
  C.info = glass ? (dk ? '#A9C6F6' : '#3F62B0') : '#1D88BF';
  C.plum = glass ? (dk ? '#CDB9F6' : '#7A5AC4') : '#8A50D6';
  C.coral = glass ? (dk ? '#F4B496' : '#B05C3E') : '#E0604B';
  C.rosa = glass ? (dk ? '#EFB2D0' : '#B0508A') : '#E0608E';
  C.none = glass ? '#B4BDE8' : '#9AA0B2';
  BREAK = glass ? '#5F93DC' : '#2E9D6A';
  current = null;
  return true;
}

// Nøkler som bare finnes i glass
const GKEYS = ['glyph', 'groove', 'shadow', 'shadowRow', 'shadowUp', 'shadowInk', 'shadowPearl'];

let current = null;
/** Bytter aksentfarge i hele appen. Kalles før hver tegning – billig og idempotent. */
export function applyAccent(key) {
  if (key === current) return;
  const a = ACCENTS.find(x => x.key === key) || ACCENTS[0];
  current = a.key;
  const dk = C.dark;
  const tone = C.glass && a.key === 'indigo'; // indigo tones til paletten i glass
  C.accent = dk && a.key === 'grafitt' ? '#8C93B0' : tone ? (dk ? '#8E90F4' : '#6164DA') : a.c;
  C.accentText = tone ? (dk ? '#C3C2FF' : '#4448A8') : dk ? (a.key === 'grafitt' ? '#C9CDDC' : a.c) : a.t;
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
// Samme nøkler, tonet inn i fersken → lilla → blå. «t» er skrift på lys flate (kontrast ≥ 4,5).
const HUES_G = {
  korall: ['#F0A184', '#9C4A30'], rav: ['#EDBE8E', '#86551C'], salvie: ['#93C7CB', '#28646C'], hav: ['#86B6EE', '#2C5C9C'],
  indigo: ['#7C8FF0', '#3F4DB4'], plomme: ['#B49BEA', '#6A48B0'], rose: ['#E3A0C2', '#94406C'], skifer: ['#AEB8E2', '#4A5488']
};
export function hue(key, seed) {
  let h = HUES.find(x => x.key === key);
  if (!h) {
    const s = String(seed || key || '');
    let n = 0; for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0;
    h = HUES[n % HUES.length];
  }
  if (C.glass) { const g = HUES_G[h.key]; return { key: h.key, c: g[0], t: C.dark ? g[0] : g[1], soft: rgba(g[0], C.dark ? 0.2 : 0.24), mid: rgba(g[0], 0.5) }; }
  return { key: h.key, c: h.c, t: h.c, soft: rgba(h.c, 0.16), mid: rgba(h.c, 0.32) };
}
export let BREAK = '#2E9D6A'; // tones i applyTheme
export const projHue = (state, name) => hue((((state && state.projects) || {})[name] || {}).color, name);
export const habitHue = h => hue(h && h.color, h && (h.name || h.id));
