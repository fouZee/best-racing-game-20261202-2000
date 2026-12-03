// race.js — the race itself: grid, start lights, laps and sectors, live
// positions and gaps, knockout eliminations, the time-trial ghost, and the
// results table. One state machine every mode shares.

const SECTORS = 4;
const COUNTDOWN_STEP = 0.72;   // seconds between start lights

function createRace(options) {
  const track = GP.buildTrack(options.trackDef, options.seed);
  const mode = options.mode;
  const condition = options.condition;
  const rng = GP.rngStream(options.seed, "race");
  const playerModel = options.playerModel;
  const playerPaint = options.playerPaint;

  const playerCar = GP.newCarState(playerModel, playerPaint, { code: "YOU", name: options.playerName || "You", isPlayer: true });
  const cars = [playerCar];
  const aiDrivers = new Map();
  if (mode.field) {
    const field = options.field || GP.drawField(options.seed, !!options.championship);
    for (const rival of field) {
      const model = GP.CAR_MODELS.find((m) => m.id === rival.car) || GP.CAR_MODELS[1];
      const car = GP.newCarState(model, GP.CAR_PAINTS[rival.paint % GP.CAR_PAINTS.length], rival);
      cars.push(car);
      aiDrivers.set(car, GP.newAiDriver(rival, rng));
    }
  }
  // Grid order: qualifying shuffle, player starts mid-pack unless staged.
  const gridOrder = GP.rngShuffle(rng, cars.slice());
  if (options.playerGrid != null) {
    const at = gridOrder.indexOf(playerCar);
    gridOrder.splice(at, 1);
    gridOrder.splice(options.playerGrid, 0, playerCar);
  }
  gridOrder.forEach((car, slot) => {
    const g = GP.gridSlot(track, slot);
    car.x = g.x; car.y = g.y; car.angle = g.angle;
    car.sample = g.sample; car.lateral = g.lateral;
    car.totalSamples = g.sample - track.samples.length;   // negative: behind the line
    car.progress = car.totalSamples * GP.SAMPLE_STEP;
    car.sectorMask = 0; car.lap = 1;
  });

  return {
    track, mode, condition, cars, playerCar, aiDrivers,
    lapsTotal: mode.laps, phase: "grid", phaseT: 0, time: 0,
    lights: 0, events: [], positions: [], finishedCount: 0,
    fastestLap: null, championship: options.championship || null,
    ghost: { best: null, recording: [], replayT: 0 },
    knockout: { eliminatedOrder: [] },
    seed: options.seed, playerPosition: 12, banner: null,
  };
}

function sectorOf(track, sampleIdx) {
  return Math.floor((sampleIdx / track.samples.length) * SECTORS) % SECTORS;
}

// Advance one car's progress bookkeeping: unwrapped sample count, sector
// order, lap timing. A lap only counts when every sector was visited.
function updateProgress(race, car, dt) {
  const track = race.track;
  const n = track.samples.length;
  const near = GP.nearestSample(track, car.x, car.y, car.sample);
  let delta = near.index - car.sample;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  const maxDelta = Math.ceil((car.speed * dt) / GP.SAMPLE_STEP) + 3;
  delta = GP.clamp(delta, -maxDelta, maxDelta);
  car.totalSamples += delta;
  car.sample = near.index;
  car.lateral = near.lateral;
  car.progress = car.totalSamples * GP.SAMPLE_STEP;
  car.offTrack = Math.abs(near.lateral) > GP.ROAD_HALF_WIDTH + 0.4;
  car.onKerb = !car.offTrack && Math.abs(near.lateral) > GP.ROAD_HALF_WIDTH - GP.KERB_WIDTH;

  const sector = sectorOf(track, near.index);
  car.sectorMask |= (1 << sector);
  // A lap is credited only when the start line is crossed with every sector
  // visited since the last credited lap: cutting the infield earns nothing.
  const boundary = Math.floor(car.totalSamples / n);
  if (boundary > (car.boundary || 0) && race.phase === "racing") {
    car.boundary = boundary;
    if (boundary >= 1) {
      const lapTime = race.time - car.lapStart;
      const allSectors = car.sectorMask === (1 << SECTORS) - 1;
      if (allSectors && lapTime > 5) {
        car.lapsCompleted = (car.lapsCompleted || 0) + 1;
        car.lap = car.lapsCompleted + 1;
        car.lastLap = lapTime;
        car.lapTimes.push(lapTime);
        if (car.bestLap == null || lapTime < car.bestLap) car.bestLap = lapTime;
        if (!race.fastestLap || lapTime < race.fastestLap.time) {
          race.fastestLap = { code: car.driver.code, time: lapTime };
        }
        race.events.push({ type: "lap", car, lapTime, lap: car.lap });
        if (car === race.playerCar && race.mode.id === "time-trial") bankGhost(race, lapTime);
        onLeaderLap(race, car, car.lap);
        car.lapStart = race.time;
        car.sectorMask = (1 << sector);
        if (car.lapsCompleted >= race.lapsTotal && !car.finished && race.mode.id !== "time-trial") {
          car.finished = true;
          car.finishTime = race.time;
          race.finishedCount++;
          race.events.push({ type: "finish", car, position: race.finishedCount });
        }
      } else if (car === race.playerCar) {
        race.events.push({ type: "lapDenied", car });
      }
    }
  }
}

// Knockout: when the leader starts a new lap, the last car still racing is out.
function onLeaderLap(race, car, lapNow) {
  if (race.mode.id !== "knockout") return;
  const leader = race.positions[0];
  if (!leader || leader.car !== car || lapNow <= 1) return;
  const running = race.cars.filter((c) => !c.eliminated && !c.finished);
  if (running.length <= 3) {
    if (!race.knockout.endAtLap) race.knockout.endAtLap = (car.lapsCompleted || 0) + 1;
    return;
  }
  const last = running[running.length - 1] && race.positions.filter((p) => !p.car.eliminated && !p.car.finished).pop();
  if (last) {
    last.car.eliminated = true;
    race.knockout.eliminatedOrder.push(last.car);
    race.events.push({ type: "eliminated", car: last.car });
  }
}

function bankGhost(race, lapTime) {
  const g = race.ghost;
  if (!g.best || lapTime < g.best.time) {
    g.best = { time: lapTime, frames: g.recording.slice() };
  }
  g.recording = [];
}

// Live order: finished cars by time, the rest by progress. Gaps in seconds
// from progress distance at each car's current pace.
function computePositions(race) {
  const rows = race.cars.map((car) => ({ car, gap: 0, gapAhead: 0 }));
  rows.sort((a, b) => {
    if (a.car.finished && b.car.finished) return a.car.finishTime - b.car.finishTime;
    if (a.car.finished) return -1;
    if (b.car.finished) return 1;
    if (a.car.eliminated && b.car.eliminated) return race.knockout.eliminatedOrder.indexOf(b.car) - race.knockout.eliminatedOrder.indexOf(a.car);
    if (a.car.eliminated) return 1;
    if (b.car.eliminated) return -1;
    return b.car.progress - a.car.progress;
  });
  rows.forEach((row, i) => {
    row.position = i + 1;
    if (i === 0) { row.gap = 0; row.gapAhead = 0; return; }
    const leader = rows[0].car, ahead = rows[i - 1].car;
    if (row.car.finished && leader.finished) row.gap = row.car.finishTime - leader.finishTime;
    else row.gap = (leader.progress - row.car.progress) / Math.max(16, row.car.speed);
    if (row.car.finished && ahead.finished) row.gapAhead = row.car.finishTime - ahead.finishTime;
    else row.gapAhead = (ahead.progress - row.car.progress) / Math.max(16, row.car.speed);
  });
  race.positions = rows;
  const mine = rows.find((r) => r.car === race.playerCar);
  if (mine && mine.position !== race.playerPosition) {
    race.events.push({ type: "position", from: race.playerPosition, to: mine.position });
    race.playerPosition = mine.position;
  }
  return rows;
}

function stepRace(race, dt, playerInput) {
  race.events.length = 0;
  race.phaseT += dt;
  if (race.phase === "grid") {
    if (race.phaseT > 1.6) { race.phase = "countdown"; race.phaseT = 0; race.lights = 0; }
    computePositions(race);
    return;
  }
  if (race.phase === "countdown") {
    const lit = Math.min(3, Math.floor(race.phaseT / COUNTDOWN_STEP) + 1);
    if (lit !== race.lights) { race.lights = lit; race.events.push({ type: "light", count: lit }); }
    if (race.phaseT >= COUNTDOWN_STEP * 3 + 0.55) {
      race.phase = "racing"; race.phaseT = 0; race.time = 0;
      for (const car of race.cars) car.lapStart = 0;
      race.events.push({ type: "go" });
    }
    computePositions(race);
    return;
  }
  if (race.phase !== "racing") return;
  race.time += dt;

  const env = {
    grip: GP.effectiveGrip(race.track.surface.grip, race.condition, 1),
    drag: race.track.surface.drag,
  };
  for (const car of race.cars) {
    if (car.eliminated) { car.vx *= 0.98; car.vy *= 0.98; continue; }
    let input;
    if (car === race.playerCar) input = playerInput;
    else input = GP.aiDrive(car, race.aiDrivers.get(car), race.track, race.cars, race, dt);
    if (car.finished) input = { throttle: 0.4, brake: 0, steer: input.steer, handbrake: false, nitro: false };
    const carEnv = { grip: env.grip * car.model.grip, drag: env.drag };
    GP.stepCar(car, input, dt, carEnv, race.cars);
    car.lastInput = input;
  }
  GP.collideCars(race.cars);
  for (const car of race.cars) updateProgress(race, car, dt);

  if (race.mode.id === "time-trial") {
    const g = race.ghost;
    const lapT = race.time - race.playerCar.lapStart;
    if (g.recording.length === 0 || lapT - g.recording[g.recording.length - 1].t >= 0.1) {
      g.recording.push({ t: lapT, x: race.playerCar.x, y: race.playerCar.y, angle: race.playerCar.angle });
    }
  }
  computePositions(race);

  const player = race.playerCar;
  const allDone = race.cars.every((c) => c.finished || c.eliminated);
  if ((player.finished || player.eliminated) && race.phase === "racing") {
    // Let the field settle for a few seconds of glory, then results.
    race.phaseT = race.phaseT || 0;
    if (!race.settleT) race.settleT = race.time;
    if (race.time - race.settleT > 4 || allDone) finishRace(race);
  }
  if (race.mode.id === "knockout") {
    const leader = race.positions[0] && race.positions[0].car;
    if (race.knockout.endAtLap && leader && (leader.lapsCompleted || 0) >= race.knockout.endAtLap) finishRace(race);
  }
}

function finishRace(race) {
  if (race.phase === "finished") return;
  race.phase = "finished";
  race.results = buildResults(race);
  if (race.championship) {
    const champ = race.championship;
    GP.applyChampionshipRound(champ, race.results, race.fastestLap ? race.fastestLap.code : null);
    race.standings = GP.championshipStandings(champ);
  }
  race.events.push({ type: "results" });
}

function buildResults(race) {
  computePositions(race);
  return race.positions.map((row) => ({
    position: row.position,
    code: row.car.driver.code,
    name: row.car.driver.name,
    nation: row.car.driver.nation || "",
    carName: row.car.model.name,
    bestLap: row.car.bestLap,
    gap: row.gap,
    finished: row.car.finished,
    eliminated: row.car.eliminated,
    isPlayer: row.car === race.playerCar,
    points: GP.pointsFor(row.position),
  }));
}

// The next corner the player will meet, for the HUD warning board.
function nextCornerFor(race, car) {
  const n = race.track.samples.length;
  let best = null, bestDist = Infinity;
  for (const corner of race.track.corners) {
    let d = (corner.start - car.sample + n) % n;
    if (d < bestDist) { bestDist = d; best = corner; }
  }
  if (!best) return null;
  return { corner: best, metres: bestDist * GP.SAMPLE_STEP };
}

GP.createRace = createRace;
GP.stepRace = stepRace;
GP.computePositions = computePositions;
GP.buildResults = buildResults;
GP.nextCornerFor = nextCornerFor;
GP.finishRace = finishRace;
