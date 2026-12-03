// ai.js — how the 24 rivals drive. Each one chases the computed racing line
// with a personal bias, brakes for the corner it can see coming, picks a side
// to overtake on, defends the inside when pressed, and makes the occasional
// mistake its consistency stat allows. A bounded rubber band keeps the field
// close for a whole race without ever feeling scripted.

function newAiDriver(rival, rng) {
  return {
    rival,
    reaction: GP.rngRange(rng, 0.08, 0.42) * (1.4 - rival.consistency),
    bias: GP.rngRange(rng, -0.9, 0.9),          // metres off the ideal line
    paceNoise: 0, paceTimer: GP.rngRange(rng, 2, 6),
    mistake: 0, mistakeTimer: GP.rngRange(rng, 14, 40),
    overtakeSide: 0, overtakeTimer: 0,
    launched: false,
  };
}

// The speed this driver aims for at the car's current sample: the slowest
// corner inside braking range, discounted by skill and stretched by nerve.
function aiTargetSpeed(car, ai, track, pace) {
  const n = track.samples.length;
  const brake = 15;
  const look = Math.round((car.speed * car.speed) / (2 * brake) / GP.SAMPLE_STEP) + 8;
  let target = car.model.topSpeed;
  for (let k = 0; k < look; k++) {
    const s = track.samples[(car.sample + k) % n];
    const limit = s.speedLimit * pace;
    const reachable = Math.sqrt(limit * limit + 2 * brake * k * GP.SAMPLE_STEP);
    if (reachable < target) target = reachable;
  }
  return target;
}

// Where the driver wants the car laterally: racing line, personal bias, an
// overtake offset when closing on a slower car, a defensive lean when the
// car behind is close enough to matter.
function aiTargetLateral(car, ai, track, cars, dt) {
  const n = track.samples.length;
  const ahead = track.samples[(car.sample + 6) % n];
  let target = ahead.line + ai.bias;
  ai.overtakeTimer -= dt;
  let carAhead = null, gapAhead = Infinity, carBehind = null, gapBehind = Infinity;
  for (const other of cars) {
    if (other === car || other.eliminated) continue;
    const rel = other.progress - car.progress;
    if (rel > 0 && rel < gapAhead) { gapAhead = rel; carAhead = other; }
    if (rel < 0 && -rel < gapBehind) { gapBehind = -rel; carBehind = other; }
  }
  if (carAhead && gapAhead < 26 && car.speed > carAhead.speed - 1) {
    if (ai.overtakeTimer <= 0) {
      ai.overtakeSide = carAhead.lateral > 0 ? -1 : 1;
      if (ai.rival.aggression > 0.75 && Math.abs(carAhead.lateral) < 1.5) ai.overtakeSide = car.lateral >= 0 ? 1 : -1;
      ai.overtakeTimer = GP.rngRange(Math.random, 1.2, 2.2);
    }
    target = ai.overtakeSide * (GP.ROAD_HALF_WIDTH - 1.6);
  } else if (carBehind && gapBehind < 9 && ai.rival.aggression > 0.45) {
    target = GP.clamp(carBehind.lateral * 0.7, -GP.ROAD_HALF_WIDTH + 1.8, GP.ROAD_HALF_WIDTH - 1.8);
  }
  return GP.clamp(target, -GP.ROAD_HALF_WIDTH + 1.2, GP.ROAD_HALF_WIDTH - 1.2);
}

// One AI decision: returns the same input shape the player's keys produce.
function aiDrive(car, ai, track, cars, race, dt) {
  const input = { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false };
  if (race.phase === "grid") return input;
  if (!ai.launched) {
    ai.reaction -= dt;
    if (ai.reaction > 0) return input;
    ai.launched = true;
  }
  // Pace: skill, surface affinity, a slow wander, and the rubber band that
  // keeps leaders honest and backmarkers in touch.
  ai.paceTimer -= dt;
  if (ai.paceTimer <= 0) { ai.paceNoise = GP.rngRange(Math.random, -0.012, 0.012); ai.paceTimer = GP.rngRange(Math.random, 3, 7); }
  const player = race.playerCar;
  const gapToPlayer = player ? car.progress - player.progress : 0;
  const rubber = GP.clamp(1 - gapToPlayer * 0.00045, 0.955, 1.045);
  let pace = ai.rival.skill * GP.rivalSurfacePace(ai.rival, track.def.surface) * rubber + ai.paceNoise;

  // Mistakes: a low-consistency driver occasionally brakes a breath late.
  ai.mistakeTimer -= dt;
  if (ai.mistakeTimer <= 0) {
    ai.mistake = Math.random() > ai.rival.consistency ? GP.rngRange(Math.random, 0.5, 1.1) : 0;
    ai.mistakeTimer = GP.rngRange(Math.random, 12, 34);
  }
  if (ai.mistake > 0) { pace *= 1.05; ai.mistake -= dt; }

  const targetSpeed = aiTargetSpeed(car, ai, track, pace);
  const vF = car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
  if (vF < targetSpeed - 0.4) input.throttle = 1;
  else if (vF > targetSpeed + 1.2) input.brake = GP.clamp((vF - targetSpeed) / 8, 0.35, 1);
  else input.throttle = 0.55;

  // Pure pursuit toward a point on the target line, lookahead with speed.
  const n = track.samples.length;
  const lookDist = 9 + car.speed * 0.55;
  const lookIdx = (car.sample + Math.round(lookDist / GP.SAMPLE_STEP)) % n;
  const s = track.samples[lookIdx];
  const lat = aiTargetLateral(car, ai, track, cars, dt);
  const tx = s.x + Math.cos(s.angle + Math.PI / 2) * lat;
  const ty = s.y + Math.sin(s.angle + Math.PI / 2) * lat;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  input.steer = GP.clamp(GP.angleDelta(car.angle, desired) * 2.1, -1, 1);
  // A rally-style flick: handbrake only for the tightest corners, rarely.
  const cornerAhead = track.samples[(car.sample + 10) % n];
  input.handbrake = Math.abs(cornerAhead.curvature) > 0.032 && car.speed > 22 && ai.rival.aggression > 0.6 && Math.random() < 0.3;

  // Nitro on straights: no slow corner inside the next 130 metres.
  if (car.nitro > 55 && vF > 20) {
    let clear = true;
    for (let k = 0; k < 33; k++) {
      if (track.samples[(car.sample + k) % n].speedLimit < car.model.topSpeed * 0.72) { clear = false; break; }
    }
    input.nitro = clear;
  }
  return input;
}

GP.newAiDriver = newAiDriver;
GP.aiDrive = aiDrive;
GP.aiTargetSpeed = aiTargetSpeed;
