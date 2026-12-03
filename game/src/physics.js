// physics.js — the arcade car model of APEX CIRCUIT GP: engine and brake,
// speed-sensitive steering, a grip model that lets the tail step out into a
// readable drift, off-track drag, kerb rumble, slipstream and nitro. Corners
// reward braking early because the lateral grip budget is real.

const PHYSICS = {
  brakeDecel: 17,          // m/s^2 of braking
  reverseTop: 8,           // m/s backwards
  baseDrag: 0.22,          // 1/s velocity bleed at speed
  offTrackDrag: 1.5,       // extra bleed on grass, dirt runoff and ice banks
  lateralGripRate: 10.5,   // how fast sideways velocity is killed on grip
  driftGripRate: 2.4,      // ...and while the handbrake is up
  driftThreshold: 3.2,     // m/s of lateral slide that counts as drifting
  nitroBoost: 9.5,         // extra m/s^2 while boosting
  nitroTopBonus: 1.16,     // top-speed multiplier while boosting
  nitroDrain: 30,          // meter per second
  nitroDriftGain: 7,       // meter per second of clean drifting
  nitroSlipGain: 5,        // meter per second in a slipstream
  collisionRadius: 1.7,    // metres, car-to-car circle
};

function newCarState(model, paint, driver) {
  return {
    model, paint, driver,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0,
    steerVis: 0,            // smoothed steering for the render
    sample: 0, lateral: 0, progress: 0, lap: 1, sector: 0,
    speed: 0, lateralSpeed: 0, slip: 0, drifting: false,
    offTrack: false, onKerb: false, slipstream: false,
    nitro: 40, boosting: false,
    lapStart: 0, lastLap: null, bestLap: null, lapTimes: [],
    finished: false, finishTime: null, eliminated: false,
    wheelspin: 0, scrape: 0,
  };
}

// One fixed step of one car. `env` carries the grip and drag of the ground
// under the car this instant; `rivals` is every other car for slipstream.
function stepCar(car, input, dt, env, rivals) {
  const m = car.model;
  const fx = Math.cos(car.angle), fy = Math.sin(car.angle);
  const rx = -fy, ry = fx;
  let vF = car.vx * fx + car.vy * fy;
  let vL = car.vx * rx + car.vy * ry;

  const grip = env.grip * (car.offTrack ? 0.78 : 1);
  const topSpeed = m.topSpeed * (car.boosting ? PHYSICS.nitroTopBonus : 1) * (car.offTrack ? 0.62 : 1);

  // Engine: strong off the line, fading as the car nears its top speed.
  if (input.throttle > 0 && vF < topSpeed) {
    vF += m.accel * input.throttle * (1 - Math.max(0, vF) / topSpeed) * dt;
  }
  // Brake, then reverse once nearly stopped.
  if (input.brake > 0) {
    if (vF > 0.6) vF -= PHYSICS.brakeDecel * input.brake * dt;
    else vF = Math.max(-PHYSICS.reverseTop, vF - 6 * input.brake * dt);
  }
  // Nitro: only with meter in the tank and the throttle open.
  car.boosting = !!(input.nitro && car.nitro > 2 && input.throttle > 0 && vF > 4);
  if (car.boosting) {
    vF += PHYSICS.nitroBoost * dt;
    car.nitro = Math.max(0, car.nitro - PHYSICS.nitroDrain * dt);
  }

  // Steering: quick at parking speed, calm at 200 km/h. A handbrake turn
  // yaws harder because the rear tyres have let go.
  const speedFactor = 1 / (1 + Math.abs(vF) * 0.045);
  const yawAuthority = (car.drifting || input.handbrake ? 1.35 : 1) * (0.55 + 0.45 * grip);
  const yawRate = input.steer * 2.7 * speedFactor * yawAuthority * Math.sign(vF || 1);
  car.angle += yawRate * dt * (Math.abs(vF) > 0.4 ? 1 : 0);
  car.steerVis += (input.steer - car.steerVis) * Math.min(1, dt * 10);

  // Grip: kill lateral velocity at a rate the tyres can afford. The drift
  // stat stretches the slide; low grip surfaces stretch it further.
  const gripRate = (input.handbrake ? PHYSICS.driftGripRate : PHYSICS.lateralGripRate) * grip * (2 - m.drift * 0.55);
  vL *= Math.exp(-gripRate * dt);
  car.lateralSpeed = vL;
  car.drifting = (Math.abs(vL) > PHYSICS.driftThreshold || (input.handbrake && Math.abs(vL) > 1.6)) && Math.abs(vF) > 6;
  if (car.drifting && !car.offTrack) car.nitro = Math.min(100, car.nitro + PHYSICS.nitroDriftGain * dt);

  // Drag and rolling resistance; slipstream cuts the air for a follower.
  car.handbrake = !!input.handbrake;
  car.slipstream = false;
  if (rivals && vF > 18) {
    for (const other of rivals) {
      if (other === car || other.eliminated) continue;
      const dx = other.x - car.x, dy = other.y - car.y;
      const ahead = dx * fx + dy * fy, side = dx * rx + dy * ry;
      if (ahead > 3 && ahead < 14 && Math.abs(side) < 2.1) { car.slipstream = true; break; }
    }
  }
  const drag = PHYSICS.baseDrag * env.drag * (car.offTrack ? PHYSICS.offTrackDrag : 1) * (car.slipstream ? 0.45 : 1);
  const bleed = Math.exp(-drag * dt * (0.35 + Math.abs(vF) / 40));
  vF *= bleed; vL *= bleed;
  if (car.slipstream) car.nitro = Math.min(100, car.nitro + PHYSICS.nitroSlipGain * dt);

  // Rebuild velocity in the (possibly rotated) car frame and move.
  const nfx = Math.cos(car.angle), nfy = Math.sin(car.angle);
  car.vx = nfx * vF - nfy * vL;
  car.vy = nfy * vF + nfx * vL;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);
  car.slip = car.speed > 1 ? Math.atan2(vL, Math.abs(vF)) : 0;
  car.wheelspin = input.throttle > 0 && Math.abs(vF) < 9 && car.speed < 9 ? 1 : Math.max(0, car.wheelspin - dt * 3);
  car.scrape = Math.max(0, car.scrape - dt * 2.5);
}

// Car-to-car contact: separate the circles, trade a little momentum along
// the contact normal, and flag a scrape the renderer turns into sparks.
function collideCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      if (a.eliminated || b.eliminated) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const minDist = PHYSICS.collisionRadius * 2;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minDist * minDist || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const push = (minDist - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.62;
        a.vx -= nx * impulse; a.vy -= ny * impulse;
        b.vx += nx * impulse; b.vy += ny * impulse;
        a.scrape = 1; b.scrape = 1;
      }
    }
  }
}

function speedKmh(car) { return Math.round(car.speed * 3.6); }

GP.PHYSICS = PHYSICS;
GP.newCarState = newCarState;
GP.stepCar = stepCar;
GP.collideCars = collideCars;
GP.speedKmh = speedKmh;
