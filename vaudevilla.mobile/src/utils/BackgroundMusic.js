import { Platform } from 'react-native';
import track1 from '../../assets/music/track1.mp3';
import track2 from '../../assets/music/track2.mp3';
import track3 from '../../assets/music/track3.mp3';

const TRACKS = [track1, track2, track3];

// Carregamento tardio do expo-audio: em builds nativos antigos o módulo pode
// não estar linkado. A importação no topo derrubaria o app na inicialização;
// com require() + try/catch o app abre e a música simplesmente não toca.
let audioLib = null;
function getAudioLib() {
  if (audioLib === null) {
    try {
      audioLib = require('expo-audio');
    } catch (e) {
      audioLib = false;
      console.warn('BackgroundMusic: expo-audio indisponível neste build.', e && e.message);
    }
  }
  return audioLib;
}

let player = null;
let currentIndex = 0;
let started = false;
let webListenerAttached = false;
let muted = false;
const muteListeners = new Set();

function playTrack(index) {
  if (!player) return;
  currentIndex = ((index % TRACKS.length) + TRACKS.length) % TRACKS.length;
  try {
    player.muted = muted;
    player.replace(TRACKS[currentIndex]);
    if (!muted) player.play();
  } catch (e) {
    console.warn('BackgroundMusic playTrack error:', e);
  }
}

function playRandomNext() {
  if (TRACKS.length <= 1) {
    playTrack(0);
    return;
  }
  let next = currentIndex;
  while (next === currentIndex) {
    next = Math.floor(Math.random() * TRACKS.length);
  }
  playTrack(next);
}

export async function startBackgroundMusic() {
  const lib = getAudioLib();
  if (!lib) return;
  if (muted) return; // do not (re)start while muted
  if (started && player) {
    try { if (!muted) player.play(); } catch (e) {}
    return;
  }
  if (!started) {
    started = true;
    try {
      await lib.setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' });
    } catch (e) {}
  }
  try {
    if (!player) {
      player = lib.createAudioPlayer(TRACKS[0], { updateInterval: 500 });
      player.addListener('playbackStatusUpdate', (status) => {
        if (status && status.didJustFinish) playRandomNext();
      });
    }
    const randomStart = Math.floor(Math.random() * TRACKS.length);
    playTrack(randomStart);
  } catch (e) {
    console.warn('BackgroundMusic start error:', e);
  }
}

export function stopBackgroundMusic() {
  if (player) {
    try { player.pause(); } catch (e) {}
  }
}

export function setMusicMuted(mutedValue) {
  muted = !!mutedValue;
  if (player) {
    try {
      player.muted = muted;
      if (muted) player.pause();
      else player.play();
    } catch (e) {}
  }
  muteListeners.forEach((cb) => cb(muted));
}

export function isMusicMuted() {
  return muted;
}

export function onMuteChange(cb) {
  muteListeners.add(cb);
  return () => muteListeners.delete(cb);
}

// Navegadores web exigem um gesto do usuário para liberar o áudio.
export function ensureWebAutoplay() {
  if (Platform.OS !== 'web' || webListenerAttached || typeof document === 'undefined') return;
  webListenerAttached = true;
  const unlock = () => {
    if (muted) return; // respect mute; user can unmute via button
    startBackgroundMusic();
  };
  document.addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('keydown', unlock, { once: true });
}