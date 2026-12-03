// render.js — drawing the grand prix: themed ground, the road with its kerbs
// and checkered start line, seeded scenery, twelve cars told apart by
// silhouette, headlights in the dark and weather over everything. The camera
// rides with the player and breathes out a little as speed builds.

function makeCamera(w, h) {
  return { x: 0, y: 0, scale: w / 96, w, h, shake: 0 };
}

function updateCamera(cam, race, dt) {
  const p = race.playerCar;
  const lookX = p.x + p.vx * 0.55, lookY = p.y + p.vy * 0.55;
  const k = Math.min(1, dt * 4.5);
  cam.x += (lookX - cam.x) * k;
  cam.y += (lookY - cam.y) * k;
  const zoomOut = 96 + GP.clamp(p.speed / 64, 0, 1) * 16 + (p.boosting ? 5 : 0);
  cam.scale += (cam.w / zoomOut - cam.scale) * Math.min(1, dt * 2);
  cam.shake = Math.max(0, cam.shake - dt * 3);
  if (p.onKerb && p.speed > 20) cam.shake = Math.max(cam.shake, 0.12);
  if (p.scrape > 0.6) cam.shake = Math.max(cam.shake, 0.3);
}

function worldToScreen(cam, x, y) {
  return [(x - cam.x) * cam.scale + cam.w / 2, (y - cam.y) * cam.scale + cam.h / 2];
}

// Precomputed drawing geometry per track: road polygon, kerb quads, ground
// patches and ponds. Built once, drawn every frame.
function trackRenderCache(track) {
  if (track.renderCache) return track.renderCache;
  const samples = track.samples, n = samples.length;
  const left = [], right = [], kerbs = [];
  const cornerOf = new Array(n).fill(null);
  for (const c of track.corners) for (let i = c.start; i <= c.end; i++) cornerOf[i % n] = c;
  for (let i = 0; i < n; i++) {
    const s = samples[i];
    const nx = Math.cos(s.angle + Math.PI / 2), ny = Math.sin(s.angle + Math.PI / 2);
    left.push([s.x + nx * GP.ROAD_HALF_WIDTH, s.y + ny * GP.ROAD_HALF_WIDTH]);
    right.push([s.x - nx * GP.ROAD_HALF_WIDTH, s.y - ny * GP.ROAD_HALF_WIDTH]);
    const corner = cornerOf[i];
    if (corner && corner.severity >= 2) {
      const j = (i + 1) % n, s2 = samples[j];
      const nx2 = Math.cos(s2.angle + Math.PI / 2), ny2 = Math.sin(s2.angle + Math.PI / 2);
      const out = -corner.sign;
      kerbs.push({
        quad: [
          [s.x + nx * out * GP.ROAD_HALF_WIDTH, s.y + ny * out * GP.ROAD_HALF_WIDTH],
          [s.x + nx * out * (GP.ROAD_HALF_WIDTH + GP.KERB_WIDTH), s.y + ny * out * (GP.ROAD_HALF_WIDTH + GP.KERB_WIDTH)],
          [s2.x + nx2 * out * (GP.ROAD_HALF_WIDTH + GP.KERB_WIDTH), s2.y + ny2 * out * (GP.ROAD_HALF_WIDTH + GP.KERB_WIDTH)],
          [s2.x + nx2 * out * GP.ROAD_HALF_WIDTH, s2.y + ny2 * out * GP.ROAD_HALF_WIDTH],
        ],
        colour: Math.floor(i / 2) % 2 === 0 ? track.theme.kerbA : track.theme.kerbB,
      });
      if (corner.severity >= 4) {
        const inn = corner.sign;
        kerbs.push({
          quad: [
            [s.x + nx * inn * GP.ROAD_HALF_WIDTH, s.y + ny * inn * GP.ROAD_HALF_WIDTH],
            [s.x + nx * inn * (GP.ROAD_HALF_WIDTH + GP.KERB_WIDTH), s.y + ny * inn * (GP.ROAD_HALF_WIDTH + GP.KERB_WIDTH)],
            [s2.x + nx2 * inn * (GP.ROAD_HALF_WIDTH + GP.KERB_WIDTH), s2.y + ny2 * inn * (GP.ROAD_HALF_WIDTH + GP.KERB_WIDTH)],
            [s2.x + nx2 * inn * GP.ROAD_HALF_WIDTH, s2.y + ny2 * inn * GP.ROAD_HALF_WIDTH],
          ],
          colour: Math.floor(i / 2) % 2 === 0 ? track.theme.kerbB : track.theme.kerbA,
        });
      }
    }
  }
  const rng = GP.rngStream(7, `ground:${track.def.id}`);
  const patches = [], ponds = [];
  const b = track.bounds;
  for (let i = 0; i < 70; i++) {
    patches.push({ x: GP.rngRange(rng, b.minX, b.maxX), y: GP.rngRange(rng, b.minY, b.maxY), rx: GP.rngRange(rng, 14, 42), ry: GP.rngRange(rng, 9, 26), rot: rng() * GP.TAU });
  }
  if (["coast", "island", "harbor", "farm"].includes(track.def.theme)) {
    for (let i = 0; i < 26 && ponds.length < 7; i++) {
      const x = GP.rngRange(rng, b.minX, b.maxX), y = GP.rngRange(rng, b.minY, b.maxY);
      if (GP.nearestSample(track, x, y, null).distance > GP.ROAD_HALF_WIDTH + 16) {
        ponds.push({ x, y, rx: GP.rngRange(rng, 16, 34), ry: GP.rngRange(rng, 10, 20), rot: rng() * GP.TAU });
      }
    }
  }
  track.renderCache = { left, right, kerbs, patches, ponds };
  return track.renderCache;
}

function drawWorld(ctx, race, cam, particles) {
  const track = race.track;
  const cache = trackRenderCache(track);
  const theme = track.theme;
  const shakeX = cam.shake ? (Math.random() - 0.5) * cam.shake * 14 : 0;
  const shakeY = cam.shake ? (Math.random() - 0.5) * cam.shake * 14 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Ground and its patches.
  ctx.fillStyle = theme.ground;
  ctx.fillRect(-20, -20, cam.w + 40, cam.h + 40);
  ctx.fillStyle = theme.groundAlt;
  for (const p of cache.patches) {
    const [sx, sy] = worldToScreen(cam, p.x, p.y);
    if (sx < -300 || sy < -300 || sx > cam.w + 300 || sy > cam.h + 300) continue;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(p.rot);
    ctx.beginPath(); ctx.ellipse(0, 0, p.rx * cam.scale, p.ry * cam.scale, 0, 0, GP.TAU); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = theme.water;
  for (const p of cache.ponds) {
    const [sx, sy] = worldToScreen(cam, p.x, p.y);
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(p.rot);
    ctx.beginPath(); ctx.ellipse(0, 0, p.rx * cam.scale, p.ry * cam.scale, 0, 0, GP.TAU); ctx.fill();
    ctx.restore();
  }

  // Skid marks under the road edges' paint but over the ground.
  if (particles.skid) {
    const [ox, oy] = worldToScreen(cam, particles.skidOrigin.x, particles.skidOrigin.y);
    ctx.drawImage(particles.skid, ox, oy, particles.skid.width / particles.skidScale * cam.scale, particles.skid.height / particles.skidScale * cam.scale);
  }

  drawRoad(ctx, race, cam, cache);
  drawStartLine(ctx, race, cam);
  for (const board of track.boards) drawBrakingBoard(ctx, cam, board);
  for (const item of track.scenery) drawScenery(ctx, cam, item, race);

  // Time-trial ghost of the best lap so far.
  if (race.mode.id === "time-trial" && race.ghost.best) drawGhost(ctx, race, cam);

  const sorted = race.cars.slice().sort((a, b) => a.y - b.y);
  for (const car of sorted) drawRaceCar(ctx, race, cam, car);
  drawGantry(ctx, race, cam);
  GP.drawParticles(ctx, particles, cam);
  ctx.restore();

  drawWeather(ctx, race, cam);
  drawSpeedLines(ctx, race, cam);
}

function drawRoad(ctx, race, cam, cache) {
  const track = race.track;
  const samples = track.samples, n = samples.length;
  // Asphalt body.
  ctx.fillStyle = track.theme.road;
  ctx.beginPath();
  cache.left.forEach(([x, y], i) => { const [sx, sy] = worldToScreen(cam, x, y); i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy); });
  for (let i = n - 1; i >= 0; i--) { const [sx, sy] = worldToScreen(cam, cache.right[i][0], cache.right[i][1]); ctx.lineTo(sx, sy); }
  ctx.closePath(); ctx.fill();
  // Kerbs.
  for (const kerb of cache.kerbs) {
    ctx.fillStyle = kerb.colour;
    ctx.beginPath();
    kerb.quad.forEach(([x, y], i) => { const [sx, sy] = worldToScreen(cam, x, y); i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy); });
    ctx.closePath(); ctx.fill();
  }
  // Edge lines.
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = Math.max(1.5, 0.22 * cam.scale);
  for (const side of [1, -1]) {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const s = samples[i % n];
      const [sx, sy] = worldToScreen(cam, s.x + Math.cos(s.angle + Math.PI / 2) * side * (GP.ROAD_HALF_WIDTH - 0.3), s.y + Math.sin(s.angle + Math.PI / 2) * side * (GP.ROAD_HALF_WIDTH - 0.3));
      i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }
  // Centre dashes.
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  for (let i = 0; i < n; i += 4) {
    const s = samples[i];
    const [sx, sy] = worldToScreen(cam, s.x, s.y);
    if (sx < -30 || sy < -30 || sx > cam.w + 30 || sy > cam.h + 30) continue;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(s.angle);
    ctx.fillRect(-0.9 * cam.scale, -0.09 * cam.scale, 1.8 * cam.scale, 0.18 * cam.scale);
    ctx.restore();
  }
  // Racing-line hint: faint dots a learner can follow.
  if (race.showLine !== false) {
    ctx.fillStyle = "rgba(140,230,255,0.20)";
    for (let i = 0; i < n; i += 3) {
      const s = samples[i];
      const [sx, sy] = worldToScreen(cam, s.x + Math.cos(s.angle + Math.PI / 2) * s.line, s.y + Math.sin(s.angle + Math.PI / 2) * s.line);
      if (sx < -20 || sy < -20 || sx > cam.w + 20 || sy > cam.h + 20) continue;
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.4, 0.16 * cam.scale), 0, GP.TAU); ctx.fill();
    }
  }
}

function drawStartLine(ctx, race, cam) {
  const s = race.track.samples[0];
  const [sx, sy] = worldToScreen(cam, s.x, s.y);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(s.angle);
  const cellW = (GP.ROAD_HALF_WIDTH * 2) / 8 * cam.scale;
  const cellH = 1.1 * cam.scale;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? "#f5f5f5" : "#16181d";
      ctx.fillRect(-cellH + row * cellH, -GP.ROAD_HALF_WIDTH * cam.scale + col * cellW, cellH, cellW);
    }
  }
  ctx.restore();
}

// The overhead banner at the line: the finish line means something.
function drawGantry(ctx, race, cam) {
  const s = race.track.samples[0];
  const [sx, sy] = worldToScreen(cam, s.x, s.y);
  if (sx < -260 || sy < -260 || sx > cam.w + 260 || sy > cam.h + 260) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(s.angle);
  const half = (GP.ROAD_HALF_WIDTH + 2.4) * cam.scale;
  ctx.fillStyle = "#22262e";
  ctx.fillRect(-0.5 * cam.scale, -half, 1 * cam.scale, 0.7 * cam.scale);
  ctx.fillRect(-0.5 * cam.scale, half - 0.7 * cam.scale, 1 * cam.scale, 0.7 * cam.scale);
  ctx.fillStyle = "rgba(10,12,16,0.35)";
  ctx.fillRect(-0.9 * cam.scale + 6, -half + 8, 1.8 * cam.scale, half * 2);
  ctx.fillStyle = "#f4f1e8";
  ctx.fillRect(-0.9 * cam.scale, -half, 1.8 * cam.scale, half * 2);
  ctx.fillStyle = "#16181d";
  ctx.font = `700 ${Math.max(11, 1.05 * cam.scale)}px system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillText(`APEX CIRCUIT GP · ${race.track.def.name.toUpperCase()}`, 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawBrakingBoard(ctx, cam, board) {
  const [sx, sy] = worldToScreen(cam, board.x, board.y);
  if (sx < -40 || sy < -40 || sx > cam.w + 40 || sy > cam.h + 40) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(board.angle);
  const w = 1.7 * cam.scale, h = 1.1 * cam.scale;
  ctx.fillStyle = "#f5f5f5";
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = "#16181d"; ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = "#16181d";
  ctx.font = `800 ${Math.max(9, 0.62 * cam.scale)}px system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(board.label, 0, 1);
  ctx.restore();
}

function drawScenery(ctx, cam, item, race) {
  const [sx, sy] = worldToScreen(cam, item.x, item.y);
  if (sx < -160 || sy < -160 || sx > cam.w + 160 || sy > cam.h + 160) return;
  const s = item.size * cam.scale;
  ctx.save();
  ctx.translate(sx, sy);
  if (item.kind === "pine") {
    ctx.fillStyle = "#5b4232"; ctx.fillRect(-s * 0.06, s * 0.1, s * 0.12, s * 0.3);
    ctx.fillStyle = "#2d6a4f";
    for (let i = 0; i < 3; i++) {
      const w = s * (0.62 - i * 0.14), y = s * 0.28 - i * s * 0.3;
      ctx.beginPath(); ctx.moveTo(-w / 2, y); ctx.lineTo(w / 2, y); ctx.lineTo(0, y - s * 0.42); ctx.closePath(); ctx.fill();
    }
  } else if (item.kind === "palm") {
    ctx.strokeStyle = "#8a6d4b"; ctx.lineWidth = Math.max(2, s * 0.09);
    ctx.beginPath(); ctx.moveTo(0, s * 0.3); ctx.quadraticCurveTo(s * 0.12, 0, s * 0.2, -s * 0.3); ctx.stroke();
    ctx.strokeStyle = "#40916c"; ctx.lineWidth = Math.max(2, s * 0.07);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * GP.TAU;
      ctx.beginPath(); ctx.moveTo(s * 0.2, -s * 0.3);
      ctx.quadraticCurveTo(s * 0.2 + Math.cos(a) * s * 0.3, -s * 0.3 + Math.sin(a) * s * 0.18 - s * 0.08, s * 0.2 + Math.cos(a) * s * 0.5, -s * 0.3 + Math.sin(a) * s * 0.3);
      ctx.stroke();
    }
  } else if (item.kind === "tree") {
    ctx.fillStyle = "#5b4232"; ctx.fillRect(-s * 0.05, 0, s * 0.1, s * 0.3);
    ctx.fillStyle = "#52b788";
    ctx.beginPath(); ctx.arc(0, -s * 0.15, s * 0.42, 0, GP.TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-s * 0.25, -s * 0.02, s * 0.28, 0, GP.TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.25, -s * 0.02, s * 0.28, 0, GP.TAU); ctx.fill();
  } else if (item.kind === "cactus") {
    ctx.fillStyle = "#3f7d4e";
    GP.roundRect(ctx, -s * 0.09, -s * 0.45, s * 0.18, s * 0.75, s * 0.09); ctx.fill();
    GP.roundRect(ctx, -s * 0.3, -s * 0.2, s * 0.14, s * 0.3, s * 0.07); ctx.fill();
    GP.roundRect(ctx, s * 0.16, -s * 0.3, s * 0.14, s * 0.36, s * 0.07); ctx.fill();
  } else if (item.kind === "rock") {
    ctx.fillStyle = "#8d8577";
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, s * 0.25); ctx.lineTo(-s * 0.2, -s * 0.3); ctx.lineTo(s * 0.25, -s * 0.42);
    ctx.lineTo(s * 0.5, s * 0.1); ctx.lineTo(s * 0.3, s * 0.3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.3); ctx.lineTo(s * 0.25, -s * 0.42); ctx.lineTo(s * 0.1, -s * 0.05); ctx.closePath(); ctx.fill();
  } else if (item.kind === "crate") {
    ctx.fillStyle = "#b08968";
    ctx.fillRect(-s * 0.4, -s * 0.3, s * 0.8, s * 0.6);
    ctx.strokeStyle = "#7f5539"; ctx.lineWidth = 2;
    ctx.strokeRect(-s * 0.4, -s * 0.3, s * 0.8, s * 0.6);
    ctx.beginPath(); ctx.moveTo(-s * 0.4, -s * 0.3); ctx.lineTo(s * 0.4, s * 0.3); ctx.moveTo(s * 0.4, -s * 0.3); ctx.lineTo(-s * 0.4, s * 0.3); ctx.stroke();
  } else if (item.kind === "lamp") {
    ctx.fillStyle = "#3a3f47";
    ctx.beginPath(); ctx.arc(0, 0, Math.max(2, s * 0.07), 0, GP.TAU); ctx.fill();
    if (race.condition.headlights) {
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 1.5);
      grad.addColorStop(0, "rgba(255,240,180,0.5)");
      grad.addColorStop(1, "rgba(255,240,180,0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, s * 1.5, 0, GP.TAU); ctx.fill();
    }
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath(); ctx.arc(0, 0, Math.max(2.5, s * 0.1), 0, GP.TAU); ctx.fill();
  } else if (item.kind === "grandstand") {
    ctx.rotate(item.angle || 0);
    ctx.fillStyle = "#e9ecef";
    ctx.fillRect(-s * 1.4, -s * 0.4, s * 2.8, s * 0.8);
    ctx.fillStyle = "#c8433c";
    ctx.fillRect(-s * 1.4, -s * 0.5, s * 2.8, s * 0.14);
    const crowd = ["#d64541", "#2f6fd0", "#f2b705", "#2ea86a", "#f4f1e8"];
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = crowd[i % crowd.length];
      const cx = -s * 1.3 + (i % 20) * s * 0.135, cy = -s * 0.3 + Math.floor(i / 20) * s * 0.24;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.2, s * 0.035), 0, GP.TAU); ctx.fill();
    }
  } else if (item.kind === "billboard") {
    ctx.rotate(item.angle || 0);
    ctx.fillStyle = "#16181d";
    ctx.fillRect(-s * 0.9, -s * 0.34, s * 1.8, s * 0.68);
    ctx.fillStyle = "#f2b705";
    ctx.font = `800 ${Math.max(9, s * 0.3)}px system-ui, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("APEX GP", 0, 0);
  }
  ctx.restore();
}

function drawGhost(ctx, race, cam) {
  const g = race.ghost;
  const t = race.time - race.playerCar.lapStart;
  const frames = g.best.frames;
  if (!frames.length || t > g.best.time) return;
  let lo = 0, hi = frames.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; frames[mid].t < t ? lo = mid + 1 : hi = mid; }
  const f = frames[Math.max(0, lo - 1)];
  const [sx, sy] = worldToScreen(cam, f.x, f.y);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(f.angle);
  ctx.scale(cam.scale, cam.scale);
  GP.drawCarBody(ctx, race.playerCar.model, { body: "#9fd8ff", accent: "#e8f7ff" }, { ghost: true });
  ctx.restore();
}

function drawRaceCar(ctx, race, cam, car) {
  const [sx, sy] = worldToScreen(cam, car.x, car.y);
  if (sx < -120 || sy < -120 || sx > cam.w + 120 || sy > cam.h + 120) return;
  const isPlayer = car === race.playerCar;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(car.angle);
  ctx.scale(cam.scale, cam.scale);
  if (car.eliminated) ctx.globalAlpha = 0.45;
  // Headlight cones under the bodywork glow.
  if (race.condition.headlights) {
    ctx.fillStyle = "rgba(255,238,170,0.13)";
    for (const side of [-0.6, 0.6]) {
      ctx.beginPath();
      ctx.moveTo(car.model.length / 2, side);
      ctx.lineTo(car.model.length / 2 + 16, side * 3.4);
      ctx.lineTo(car.model.length / 2 + 16, side * 0.4);
      ctx.closePath(); ctx.fill();
    }
  }
  // Nitro flame.
  if (car.boosting) {
    const flicker = 1.6 + Math.random() * 1.1;
    ctx.fillStyle = "rgba(90,200,255,0.85)";
    ctx.beginPath();
    ctx.moveTo(-car.model.length / 2, -0.32);
    ctx.lineTo(-car.model.length / 2 - flicker, 0);
    ctx.lineTo(-car.model.length / 2, 0.32);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.beginPath();
    ctx.moveTo(-car.model.length / 2, -0.16);
    ctx.lineTo(-car.model.length / 2 - flicker * 0.55, 0);
    ctx.lineTo(-car.model.length / 2, 0.16);
    ctx.closePath(); ctx.fill();
  }
  GP.drawCarBody(ctx, car.model, car.paint, {});
  // Brake lights.
  const braking = car.lastInput && car.lastInput.brake > 0.1;
  ctx.fillStyle = braking ? "#ff2d2d" : "rgba(255,45,45,0.55)";
  ctx.beginPath(); ctx.arc(-car.model.length / 2 + 0.1, -car.model.width * 0.3, braking ? 0.17 : 0.12, 0, GP.TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(-car.model.length / 2 + 0.1, car.model.width * 0.3, braking ? 0.17 : 0.12, 0, GP.TAU); ctx.fill();
  ctx.restore();

  // Name tag for rivals near the player; a marker ring for the player.
  if (isPlayer) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, car.model.length * cam.scale * 0.72, 0, GP.TAU); ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(sx, sy - car.model.length * cam.scale * 0.72 - 12);
    ctx.lineTo(sx - 6, sy - car.model.length * cam.scale * 0.72 - 22);
    ctx.lineTo(sx + 6, sy - car.model.length * cam.scale * 0.72 - 22);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  } else {
    const dx = car.x - race.playerCar.x, dy = car.y - race.playerCar.y;
    if (dx * dx + dy * dy < 70 * 70 && !car.eliminated) {
      ctx.save();
      ctx.font = "600 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      const label = car.driver.code;
      const w = ctx.measureText(label).width + 10;
      ctx.fillStyle = "rgba(10,12,16,0.55)";
      GP.roundRect(ctx, sx - w / 2, sy - car.model.length * cam.scale * 0.62 - 16, w, 14, 4); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillText(label, sx, sy - car.model.length * cam.scale * 0.62 - 5);
      ctx.restore();
    }
  }
}

function drawWeather(ctx, race, cam) {
  const c = race.condition;
  if (c.tint !== "rgba(255,255,255,0)") {
    ctx.fillStyle = c.tint;
    ctx.fillRect(0, 0, cam.w, cam.h);
  }
  if (c.rain) {
    ctx.strokeStyle = "rgba(190,215,240,0.5)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const t = performance.now() / 1000;
    for (let i = 0; i < 110; i++) {
      const x = ((i * 173 + t * 620) % (cam.w + 80)) - 40;
      const y = ((i * 311 + t * 980) % (cam.h + 80)) - 40;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 15);
    }
    ctx.stroke();
  }
  if (c.snow) {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    const t = performance.now() / 1000;
    for (let i = 0; i < 130; i++) {
      const x = ((i * 197 + Math.sin(t + i) * 22 + t * 40) % (cam.w + 20)) - 10;
      const y = ((i * 263 + t * 130) % (cam.h + 20)) - 10;
      ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 3), 0, GP.TAU); ctx.fill();
    }
  }
  if (c.fog > 0) {
    const [px, py] = worldToScreen(cam, race.playerCar.x, race.playerCar.y);
    const radius = Math.max(cam.w, cam.h) * (0.85 - c.fog * 0.3);
    const grad = ctx.createRadialGradient(px, py, radius * 0.25, px, py, radius);
    grad.addColorStop(0, "rgba(205,212,218,0)");
    grad.addColorStop(1, `rgba(205,212,218,${0.35 + c.fog * 0.45})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cam.w, cam.h);
  }
  if (c.id === "night") {
    const grad = ctx.createRadialGradient(cam.w / 2, cam.h / 2, cam.h * 0.3, cam.w / 2, cam.h / 2, cam.h * 0.95);
    grad.addColorStop(0, "rgba(4,6,20,0)");
    grad.addColorStop(1, "rgba(4,6,20,0.4)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cam.w, cam.h);
  }
}

function drawSpeedLines(ctx, race, cam) {
  const p = race.playerCar;
  const intensity = GP.clamp((p.speed - 42) / 24, 0, 1) + (p.boosting ? 0.35 : 0);
  if (intensity <= 0.05) return;
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${0.16 * intensity})`;
  ctx.lineWidth = 2;
  const t = performance.now() / 90;
  for (let i = 0; i < 12; i++) {
    const edge = i % 4;
    const off = ((i * 137 + t * 40) % 90) / 90;
    ctx.beginPath();
    if (edge === 0) { ctx.moveTo(off * cam.w, 0); ctx.lineTo(off * cam.w + 14, 34 * intensity + 12); }
    if (edge === 1) { ctx.moveTo(off * cam.w, cam.h); ctx.lineTo(off * cam.w - 14, cam.h - 34 * intensity - 12); }
    if (edge === 2) { ctx.moveTo(0, off * cam.h); ctx.lineTo(34 * intensity + 12, off * cam.h + 10); }
    if (edge === 3) { ctx.moveTo(cam.w, off * cam.h); ctx.lineTo(cam.w - 34 * intensity - 12, off * cam.h - 10); }
    ctx.stroke();
  }
  ctx.restore();
}

GP.makeCamera = makeCamera;
GP.updateCamera = updateCamera;
GP.worldToScreen = worldToScreen;
GP.drawWorld = drawWorld;
