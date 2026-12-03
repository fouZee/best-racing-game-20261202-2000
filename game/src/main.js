// main.js — APEX CIRCUIT GP boots here: the hub, the race and the results
// ceremony, a fixed-step simulation loop, and the deterministic staging the
// screenshots are taken from (?shot=cover|start|hub|results&seed=N).

const VIEW_W = 1280, VIEW_H = 800;
const STEP = 1 / 60;

const state = {
  screen: "hub",
  modeId: "grand-prix",
  trackIdx: 0,
  carIdx: 6,               // Drift Coupe: sideways is a gear
  paintIdx: 0,
  conditionId: "sunset",
  championship: null,
  race: null,
  particles: GP.newParticleField(),
  cam: GP.makeCamera(VIEW_W, VIEW_H),
  audio: GP.newAudio(),
  input: GP.newInput(),
  paused: false,
  seed: 20261203,
  hero: null,
};

function startRace(overrides = {}) {
  const mode = GP.modeById(state.modeId);
  let trackDef = GP.TRACKS[state.trackIdx];
  let condition = GP.conditionById(state.conditionId);
  if (mode.id === "championship") {
    if (!state.championship || state.championship.round >= 6) state.championship = GP.newChampionship("You");
    const round = GP.CHAMPIONSHIP_ROUNDS[state.championship.round];
    trackDef = GP.TRACKS.find((t) => t.id === round.track);
    condition = GP.conditionById(round.condition);
  }
  const seed = overrides.seed != null ? overrides.seed : state.seed + Math.floor(Math.random() * 100000);
  state.race = GP.createRace({
    trackDef, mode, condition, seed,
    playerModel: GP.CAR_MODELS[state.carIdx],
    playerPaint: GP.CAR_PAINTS[state.paintIdx],
    playerName: "You",
    championship: mode.id === "championship" ? state.championship : null,
    playerGrid: overrides.playerGrid,
    field: mode.id === "championship" ? GP.drawField(4242, true) : undefined,
  });
  state.race.showLine = true;
  state.race.camW = VIEW_W;
  state.particles = GP.newParticleField();
  GP.initSkidLayer(state.particles, state.race.track);
  state.cam = GP.makeCamera(VIEW_W, VIEW_H);
  state.cam.x = state.race.playerCar.x;
  state.cam.y = state.race.playerCar.y;
  state.hero = GP.newAiDriver({ code: "YOU", skill: 0.972, aggression: 0.7, consistency: 0.92, car: GP.CAR_MODELS[state.carIdx].id }, GP.rngStream(seed, "hero"));
  state.hero.launched = true;
  state.screen = "race";
  state.paused = false;
}

function heroInput(race, dt) {
  return GP.aiDrive(race.playerCar, state.hero, race.track, race.cars, race, dt);
}

function stepGame(dt) {
  const race = state.race;
  if (!race || state.paused) return;
  const input = state.screen === "race" ? GP.driveInput(state.input, { w: VIEW_W, h: VIEW_H }) : heroInput(race, dt);
  GP.stepRace(race, dt, input);
  GP.emitCarParticles(state.particles, race, dt);
  GP.updateParticles(state.particles, dt);
  GP.handleRaceEvents(race, GP.audioFacade(state.audio), state.particles);
  GP.updateCamera(state.cam, race, dt);
  GP.updateAudio(state.audio, race);
  if (race.phase === "finished" && state.screen === "race") state.screen = "results";
}

function draw(ctx) {
  if (state.screen === "hub") {
    GP.drawHub(ctx, state, VIEW_W, VIEW_H);
    return;
  }
  const race = state.race;
  if (state.screen === "results") {
    GP.drawResults(ctx, race, VIEW_W, VIEW_H);
    return;
  }
  race.camW = VIEW_W;
  GP.drawWorld(ctx, race, state.cam, state.particles);
  if ((race.phase === "grid" || race.phase === "countdown") && !race.hidePreRace) {
    GP.drawPreRace(ctx, race, VIEW_W, VIEW_H);
  }
  GP.drawHud(ctx, race, state.cam);
  if (state.paused) {
    ctx.fillStyle = "rgba(8,10,16,0.55)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = "#fff";
    ctx.font = "900 44px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", VIEW_W / 2, VIEW_H / 2);
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillText("P resume · R restart · Esc hub", VIEW_W / 2, VIEW_H / 2 + 36);
  }
}

function handleClicks() {
  for (const point of state.input.clicks) {
    GP.startAudio(state.audio);
    if (state.screen === "hub") {
      const id = GP.hitRegion(GP.hubLayout(VIEW_W, VIEW_H), point);
      if (!id) continue;
      if (id.startsWith("mode:")) state.modeId = id.slice(5);
      else if (id.startsWith("track:")) state.trackIdx = Number(id.slice(6));
      else if (id.startsWith("car:")) state.carIdx = Number(id.slice(4));
      else if (id.startsWith("paint:")) state.paintIdx = Number(id.slice(6));
      else if (id.startsWith("cond:")) state.conditionId = id.slice(5);
      else if (id === "race") startRace();
    } else if (state.screen === "results") {
      const id = GP.hitRegion(GP.resultsLayout(VIEW_W, VIEW_H), point);
      if (id === "hub") state.screen = "hub";
      else if (id === "rematch") startRace();
      else if (id === "next") {
        if (state.championship && state.championship.round >= 6) state.championship = null;
        startRace();
      }
    }
  }
}

function handleKeys() {
  const input = state.input;
  if (GP.wasPressed(input, "m")) GP.toggleMute(state.audio);
  if (state.screen === "race") {
    if (GP.wasPressed(input, "p")) state.paused = !state.paused;
    if (GP.wasPressed(input, "r")) startRace({ seed: state.race.seed });
    if (GP.wasPressed(input, "l")) state.race.showLine = !state.race.showLine;
    if (GP.wasPressed(input, "escape")) {
      if (state.race.mode.id === "time-trial" && state.race.phase === "racing") {
        GP.finishRace(state.race);
        state.screen = "results";
      } else state.screen = "hub";
    }
  } else if (state.screen === "hub" && GP.wasPressed(input, "enter")) {
    startRace();
  } else if (state.screen === "results" && GP.wasPressed(input, "enter")) {
    state.screen = "hub";
  }
}

// ---- deterministic screenshot staging -------------------------------------

function placeCar(race, car, sampleIdx, lateral, speed, driftAngle = 0) {
  const track = race.track;
  const n = track.samples.length;
  const idx = ((sampleIdx % n) + n) % n;
  const s = track.samples[idx];
  car.x = s.x + Math.cos(s.angle + Math.PI / 2) * lateral;
  car.y = s.y + Math.sin(s.angle + Math.PI / 2) * lateral;
  car.angle = s.angle + driftAngle;
  car.vx = Math.cos(s.angle) * speed;
  car.vy = Math.sin(s.angle) * speed;
  car.sample = idx;
  car.lateral = lateral;
  car.totalSamples = n + idx;          // lap 2
  car.boundary = 1;
  car.lapsCompleted = 1;
  car.lap = 2;
  const sector = Math.floor((idx / n) * 4) % 4;
  car.sectorMask = 0b1111 & ~(1 << sector);
  car.progress = car.totalSamples * GP.SAMPLE_STEP;
  car.speed = speed;
}

function stageCover(seed) {
  state.modeId = "grand-prix"; state.trackIdx = 0; state.conditionId = "sunset"; state.carIdx = 6; state.paintIdx = 0;
  startRace({ seed, playerGrid: 5 });
  const race = state.race;
  race.phase = "racing"; race.time = 131.7;
  const hairpin = race.track.corners.reduce((a, b) => (b.severity > a.severity ? b : a), race.track.corners[0]);
  const apex = hairpin.apex;
  const p = race.playerCar;
  placeCar(race, p, apex - 28, 2.7, 36, 0.24);
  p.lapStart = race.time - 47.2; p.lastLap = 84.512; p.bestLap = 83.908; p.lapTimes = [84.512];
  p.nitro = 62;
  const rivals = race.cars.filter((c) => c !== p);
  const spots = [[5, -2.4, 35], [2, -4.2, 33], [-3, -1.6, 32], [-6, 2.4, 31], [-10, -2.8, 30], [-15, 1.2, 29], [-21, -2.2, 28], [-28, 1.8, 27], [-36, -1.4, 26], [-45, 0.8, 25], [-55, -1.8, 24]];
  rivals.forEach((car, i) => {
    const [off, lat, spd] = spots[i % spots.length];
    placeCar(race, car, apex - 28 + off, lat, spd);
    car.lapStart = race.time - 47.2 - off * 0.12;
    car.bestLap = 84 + i * 0.7;
    const ai = race.aiDrivers.get(car);
    if (ai) ai.launched = true;
  });
  race.fastestLap = { code: rivals[0].driver.code, time: 83.412 };
  const turnIn = Math.sign(race.track.samples[apex].curvature || 1);
  for (let i = 0; i < 46; i++) {
    const input = heroInput(race, STEP);
    if (i >= 16) { input.handbrake = true; input.steer = turnIn * 0.5; input.throttle = 0.55; }
    GP.stepRace(race, STEP, input);
    GP.emitCarParticles(state.particles, race, STEP);
    GP.updateParticles(state.particles, STEP);
  }
  state.cam.x = p.x + p.vx * 0.4; state.cam.y = p.y + p.vy * 0.4;
  state.cam.scale = VIEW_W / 104;
  GP.computePositions(race);
}

function stageStart(seed) {
  state.modeId = "grand-prix"; state.trackIdx = 0; state.conditionId = "sunset"; state.carIdx = 6; state.paintIdx = 0;
  startRace({ seed, playerGrid: 5 });
  const race = state.race;
  race.hidePreRace = true;
  race.phase = "racing"; race.time = 0;
  for (const car of race.cars) car.lapStart = 0;
  for (let i = 0; i < 27; i++) {
    GP.stepRace(race, STEP, { throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false });
    GP.emitCarParticles(state.particles, race, STEP);
    GP.updateParticles(state.particles, STEP);
  }
  GP.showBanner("LIGHTS OUT!", "GO GO GO", 30, "#7CFC9A");
  state.cam.x = race.playerCar.x + 8; state.cam.y = race.playerCar.y;
  state.cam.scale = VIEW_W / 112;
}

function simulateRace(race, maxSteps) {
  let steps = 0;
  while (race.phase !== "finished" && steps < maxSteps) {
    GP.stepRace(race, STEP, heroInput(race, STEP));
    steps++;
  }
  if (race.phase !== "finished") GP.finishRace(race);
  return steps;
}

function stageResults(seed) {
  state.modeId = "championship"; state.carIdx = 6; state.paintIdx = 0;
  state.championship = GP.newChampionship("You");
  // Two real simulated rounds seed the standings before the shown finale.
  for (const [roundIdx, simSeed] of [[0, seed + 11], [1, seed + 22]]) {
    const round = GP.CHAMPIONSHIP_ROUNDS[roundIdx];
    const sim = GP.createRace({
      trackDef: GP.TRACKS.find((t) => t.id === round.track),
      mode: GP.modeById("sprint"),
      condition: GP.conditionById(round.condition),
      seed: simSeed,
      playerModel: GP.CAR_MODELS[state.carIdx],
      playerPaint: GP.CAR_PAINTS[state.paintIdx],
      playerName: "You",
      field: GP.drawField(4242, true),
    });
    state.race = sim;
    state.hero = GP.newAiDriver({ code: "YOU", skill: 0.972, aggression: 0.7, consistency: 0.92, car: GP.CAR_MODELS[state.carIdx].id }, GP.rngStream(simSeed, "hero"));
    state.hero.launched = true;
    simulateRace(sim, 30000);
    GP.applyChampionshipRound(state.championship, sim.results, sim.fastestLap ? sim.fastestLap.code : null);
  }
  startRace({ seed });
  simulateRace(state.race, 40000);
  state.screen = "results";
}

function stageShot(name, seed) {
  if (name === "hub") {
    state.screen = "hub";
    state.modeId = "grand-prix"; state.trackIdx = 0; state.conditionId = "sunset"; state.carIdx = 6; state.paintIdx = 0;
    state.championship = GP.newChampionship("You");
    state.championship.round = 2;
    const standings = GP.championshipStandings(state.championship);
    standings[0].points = 43; standings[0].wins = 1; standings[0].podiums = 2;
    standings[1].points = 36; standings[1].podiums = 1;
    const you = standings.find((s) => s.code === "YOU");
    you.points = 30; you.podiums = 1;
  } else if (name === "cover") stageCover(seed);
  else if (name === "start") stageStart(seed);
  else if (name === "results") stageResults(seed);
  else if (name === "play") { startRace({ seed }); }
}

function runAutotest() {
  const report = { races: [] };
  for (const modeId of ["grand-prix", "knockout", "time-trial"]) {
    state.modeId = modeId; state.trackIdx = 0; state.conditionId = "day"; state.carIdx = 1; state.paintIdx = 1;
    startRace({ seed: 99 });
    const race = state.race;
    const steps = simulateRace(race, modeId === "time-trial" ? 20000 : 40000);
    const nan = race.cars.some((c) => ![c.x, c.y, c.vx, c.vy, c.angle].every(isFinite));
    const mine = race.results ? race.results.find((r) => r.isPlayer) : null;
    report.races.push({
      mode: modeId, steps, finished: race.phase === "finished", nan,
      playerPosition: mine ? mine.position : null,
      playerBestLap: race.playerCar.bestLap,
      playerLaps: race.playerCar.lapTimes.length,
      eliminated: race.knockout.eliminatedOrder.length,
      results: race.results ? race.results.length : 0,
      fastestLap: race.fastestLap,
    });
  }
  report.corners = GP.totalCorners();
  report.tracks = GP.TRACKS.map((def) => {
    const t = GP.buildTrack(def, 1);
    return { id: def.id, km: +(t.length / 1000).toFixed(2), corners: t.corners.length, parLap: +t.parLap.toFixed(1) };
  });
  window.__test = report;
  state.screen = "hub";
}

// ---- boot ------------------------------------------------------------------

function boot() {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const status = document.getElementById("status");
  let view = { scale: 1, ox: 0, oy: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    view = { scale, ox: (canvas.width - VIEW_W * scale) / 2, oy: (canvas.height - VIEW_H * scale) / 2 };
  }
  window.addEventListener("resize", resize);
  resize();
  GP.attachInput(state.input, canvas, (cx, cy) => {
    const rect = canvas.getBoundingClientRect();
    const px = (cx - rect.left) * (canvas.width / rect.width);
    const py = (cy - rect.top) * (canvas.height / rect.height);
    return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
  });

  const params = new URLSearchParams(window.location.search);
  const shot = params.get("shot");
  const seed = Number(params.get("seed") || 7);
  if (params.get("autotest")) runAutotest();
  else if (shot) stageShot(shot, seed);

  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const dtReal = Math.min(0.1, (now - last) / 1000);
    last = now;
    handleKeys();
    handleClicks();
    if (!shot) {
      accumulator += dtReal;
      let guard = 0;
      while (accumulator >= STEP && guard < 4) {
        stepGame(STEP);
        accumulator -= STEP;
        guard++;
      }
      if (guard === 4) accumulator = 0;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#0d1119";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, VIEW_H);
    ctx.clip();
    draw(ctx);
    if (status && state.race && state.screen === "race") {
      status.textContent = `Lap ${Math.min(state.race.playerCar.lap, state.race.lapsTotal)} of ${state.race.lapsTotal}, position ${state.race.playerPosition}, ${GP.speedKmh(state.race.playerCar)} kilometres per hour`;
    }
    GP.clearFrameInput(state.input);
    window.__ready = true;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

window.addEventListener("DOMContentLoaded", boot);
