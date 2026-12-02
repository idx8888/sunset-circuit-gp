// audio.js — all sound is synthesized with WebAudio: an engine hum whose pitch
// follows the player's speed, a filtered-noise skid, and short beeps for the
// countdown, checkpoints and the finish fanfare. No audio files anywhere.

import { AUDIO } from './config.js';

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidSrc = null;
  let skidGain = null;
  let skidFilter = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
    } catch (e) {
      return false;
    }
    // Engine: two detuned sawtooths through a low-pass filter.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.frequency.value = AUDIO.engineBase;
    engineOsc2.frequency.value = AUDIO.engineBase * 0.5;
    engineOsc.start();
    engineOsc2.start();
    // Skid: looped white noise through a band-pass.
    const len = ctx.sampleRate * 1;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    skidSrc = ctx.createBufferSource();
    skidSrc.buffer = buffer;
    skidSrc.loop = true;
    skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 800;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidSrc.connect(skidFilter);
    skidFilter.connect(skidGain);
    skidGain.connect(ctx.destination);
    skidSrc.start();
    started = true;
    return true;
  }

  function beep(freq, duration, volume, when) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  return {
    // Call from the first user gesture; browsers block audio before that.
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = muted ? 0 : 0.05;
      if (skidGain) skidGain.gain.value = 0;
      return muted;
    },
    // Per-frame engine + skid update. speedFrac 0..1, drifting bool.
    update(speedFrac, drifting, racing) {
      if (!ctx || muted) return;
      if (!started) return;
      const target = racing ? 0.035 + speedFrac * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      const freq = AUDIO.engineBase + (AUDIO.engineTop - AUDIO.engineBase) * speedFrac;
      engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.06);
      engineOsc2.frequency.setTargetAtTime(freq * 0.5 + 3, ctx.currentTime, 0.06);
      skidGain.gain.setTargetAtTime(drifting && racing ? AUDIO.skidVolume : 0, ctx.currentTime, 0.05);
    },
    countBeep(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.18, 0.22);
    },
    checkpoint() {
      beep(660, 0.12, 0.16);
      beep(990, 0.16, 0.14, 0.09);
    },
    scrape() {
      beep(180, 0.08, 0.1);
    },
    // Finish fanfare: a rising four-note phrase.
    fanfare() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((f, i) => beep(f, 0.34, 0.2, i * 0.13));
    },
    click() {
      beep(700, 0.06, 0.12);
    },
  };
}
