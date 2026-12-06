// Verge Prospector — synthesized sound.
//
// No audio files: every blip is a WebAudio oscillator with an envelope.
// The context is created on the first user gesture (starting the game), so
// browsers never block it, and everything is best-effort — a missing
// AudioContext never breaks the game.
export function createAudio() {
  return { ctx: null, master: null, muted: false };
}

export function ensureAudio(audio) {
  if (typeof window === 'undefined') return false;
  try {
    if (!audio.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.ctx.destination);
    }
    if (audio.ctx.state === 'suspended') void audio.ctx.resume();
    return true;
  } catch {
    return false;
  }
}

export function tone(audio, freq, dur = 0.12, type = 'sine', vol = 0.15, slideTo = null) {
  if (!audio.ctx || audio.muted) return;
  try {
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  } catch {
    // Audio is decoration; a failure here must never stop the game.
  }
}

export function playClick(audio) {
  tone(audio, 660, 0.06, 'square', 0.08);
}

export function playScan(audio) {
  tone(audio, 520, 0.35, 'sine', 0.12, 1240);
}

export function playLand(audio) {
  tone(audio, 220, 0.18, 'triangle', 0.16, 110);
}

export function playHarvest(audio) {
  tone(audio, 440, 0.1, 'triangle', 0.12, 660);
}

export function playTrade(audio) {
  tone(audio, 880, 0.09, 'sine', 0.12);
  setTimeout(() => tone(audio, 1320, 0.12, 'sine', 0.12), 90);
}

export function playAlarm(audio) {
  tone(audio, 180, 0.25, 'sawtooth', 0.12, 90);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
