// rng.js — deterministic seeded random numbers for APEX CIRCUIT GP.
// Every race, track decoration and rival draw comes from these generators, so a
// seed always rebuilds the same grand prix: fair grids, repeatable screenshots,
// and a time-trial ghost that means something.

const GP = window.GP = window.GP || {};

// mulberry32: a tiny 32-bit generator with good spread for game content.
function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A named stream off a master seed, so "weather" draws never shift "grid" draws.
function rngStream(seed, streamName) {
  let h = 2166136261;
  const text = `${seed}:${streamName}`;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return makeRng(h >>> 0);
}

function rngRange(rng, low, high) { return low + rng() * (high - low); }
function rngInt(rng, low, high) { return low + Math.floor(rng() * (high - low + 1)); }
function rngPick(rng, list) { return list[Math.floor(rng() * list.length)]; }

// Fisher-Yates on a copy: the input roster keeps its championship order.
function rngShuffle(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

// Shortest signed turn from angle a to angle b, in (-PI, PI].
function angleDelta(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

function formatTime(seconds) {
  if (!isFinite(seconds) || seconds == null) return "--:--.---";
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, "0")}`;
}

function formatGap(seconds) {
  if (seconds == null || !isFinite(seconds)) return "--";
  return `+${seconds.toFixed(3)}`;
}

GP.makeRng = makeRng;
GP.rngStream = rngStream;
GP.rngRange = rngRange;
GP.rngInt = rngInt;
GP.rngPick = rngPick;
GP.rngShuffle = rngShuffle;
GP.clamp = clamp;
GP.lerp = lerp;
GP.TAU = TAU;
GP.angleDelta = angleDelta;
GP.formatTime = formatTime;
GP.formatGap = formatGap;
