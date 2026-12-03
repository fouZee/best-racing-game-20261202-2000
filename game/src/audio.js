// audio.js — every sound in APEX CIRCUIT GP is synthesized live: the engine
// note follows revs, tyres complain under lateral load, the start lights
// beep, and the finish gets a small jingle. No audio files, no network.

function newAudio() {
  return { ctx: null, master: null, engine: null, engineGain: null, skidGain: null, muted: false, started: false };
}

function startAudio(audio) {
  if (audio.started) return;
  audio.started = true;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(audio.ctx.destination);
    // Engine: sawtooth fundamental plus a sub sine, through a lowpass.
    audio.engine = audio.ctx.createOscillator();
    audio.engine.type = "sawtooth";
    audio.engine.frequency.value = 55;
    const sub = audio.ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.value = 28;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engine.connect(filter); sub.connect(filter);
    filter.connect(audio.engineGain); audio.engineGain.connect(audio.master);
    audio.engine.start(); sub.start();
    audio.sub = sub; audio.filter = filter;
    // Skid: looped noise through a bandpass, gain follows lateral slide.
    const len = audio.ctx.sampleRate;
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = audio.ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const band = audio.ctx.createBiquadFilter();
    band.type = "bandpass"; band.frequency.value = 900; band.Q.value = 1.4;
    audio.skidGain = audio.ctx.createGain();
    audio.skidGain.gain.value = 0;
    noise.connect(band); band.connect(audio.skidGain); audio.skidGain.connect(audio.master);
    noise.start();
  } catch (err) {
    audio.ctx = null;
  }
}

// Per-frame: revs from speed and throttle, skid from lateral load.
function updateAudio(audio, race) {
  if (!audio.ctx || !audio.engine) return;
  const p = race.playerCar;
  const racing = race.phase === "racing" || race.phase === "countdown";
  const rev = GP.clamp(p.speed / p.model.topSpeed, 0, 1.15);
  const throttleLift = p.lastInput && p.lastInput.throttle > 0 ? 18 : 0;
  const freq = 52 + rev * 165 + throttleLift;
  const t = audio.ctx.currentTime;
  audio.engine.frequency.setTargetAtTime(freq, t, 0.05);
  audio.sub.frequency.setTargetAtTime(freq / 2, t, 0.05);
  audio.filter.frequency.setTargetAtTime(500 + rev * 1600, t, 0.08);
  audio.engineGain.gain.setTargetAtTime(racing ? 0.055 + rev * 0.05 : 0, t, 0.09);
  const skid = GP.clamp(Math.abs(p.lateralSpeed) / 9, 0, 1) * (p.offTrack ? 0.25 : 0.6);
  audio.skidGain.gain.setTargetAtTime(racing ? skid * 0.12 : 0, t, 0.05);
}

function audioBeep(audio, freq, seconds) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = "square";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(gain); gain.connect(audio.master);
  osc.start(t); osc.stop(t + seconds + 0.02);
}

function audioJingle(audio) {
  if (!audio.ctx) return;
  [523, 659, 784, 1047].forEach((freq, i) => {
    setTimeout(() => audioBeep(audio, freq, 0.22), i * 130);
  });
}

function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}

// The shape hud.js expects.
function audioFacade(audio) {
  return {
    beep: (f, s) => audioBeep(audio, f, s),
    jingle: () => audioJingle(audio),
  };
}

GP.newAudio = newAudio;
GP.startAudio = startAudio;
GP.updateAudio = updateAudio;
GP.toggleMute = toggleMute;
GP.audioFacade = audioFacade;
