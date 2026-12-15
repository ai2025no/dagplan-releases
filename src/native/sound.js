// Bakgrunnslyd under fokus: hvit støy, regn og hav (sømløse løkker laget for Dagplan).
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

export const SOUNDS = [
  { key: 'off', name: 'Av', icon: 'x' },
  { key: 'rain', name: 'Regn', icon: 'drop', src: require('../../assets/sound/rain.wav') },
  { key: 'sea', name: 'Hav', icon: 'moon', src: require('../../assets/sound/sea.wav') },
  { key: 'white', name: 'Hvit støy', icon: 'spark', src: require('../../assets/sound/white.wav') }
];

let player = null, cur = null, fade = null, preview = null, modeSet = false;

async function mode() {
  if (modeSet) return;
  modeSet = true;
  try { await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionModeAndroid: 'duckOthers' }); } catch (e) {}
}

function ramp(to, ms, done) {
  clearInterval(fade);
  if (!player) { if (done) done(); return; }
  const from = player.volume != null ? player.volume : 0, steps = 12; let i = 0;
  fade = setInterval(() => {
    i++;
    try { if (player) player.volume = from + (to - from) * (i / steps); } catch (e) {}
    if (i >= steps) { clearInterval(fade); if (done) done(); }
  }, ms / steps);
}

/** Start (eller fortsett) en lyd med myk innfading. */
export async function playSound(key, volume) {
  const s = SOUNDS.find(x => x.key === key);
  if (!s || !s.src) { stopSound(); return; }
  await mode();
  try {
    if (cur !== key || !player) {
      stopSound(true);
      player = createAudioPlayer(s.src);
      player.loop = true;
      player.volume = 0;
      cur = key;
    }
    player.play();
    ramp(volume == null ? 0.6 : volume, 900);
  } catch (e) {}
}

export function pauseSound() {
  if (!player) return;
  ramp(0, 500, () => { try { if (player) player.pause(); } catch (e) {} });
}

export function stopSound(now) {
  clearInterval(fade); clearTimeout(preview);
  const p = player; player = null; cur = null;
  if (!p) return;
  try { p.pause(); if (p.remove) p.remove(); } catch (e) {}
}

export function setVolume(v) { try { if (player) player.volume = v; } catch (e) {} }

/** Kort forhåndslytting når fokus ikke går. */
export function previewSound(key, volume) {
  playSound(key, volume);
  clearTimeout(preview);
  preview = setTimeout(() => pauseSound(), 4000);
}

// Korte lyder: «tikk» ved avkryssing, gong når fokus er ferdig
const SFX = { tick: require('../../assets/sound/tick.wav'), gong: require('../../assets/sound/gong.wav') };
const sfxPlayers = {};
export async function playSfx(name, volume) {
  try {
    await mode();
    let p = sfxPlayers[name];
    if (!p) { p = createAudioPlayer(SFX[name]); sfxPlayers[name] = p; }
    p.volume = volume == null ? 0.7 : volume;
    if (p.seekTo) await p.seekTo(0);
    p.play();
  } catch (e) {}
}
