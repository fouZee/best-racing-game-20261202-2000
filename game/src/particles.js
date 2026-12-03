// particles.js — smoke, sparks, spray, dust and confetti for APEX CIRCUIT GP,
// plus the persistent skid-mark layer that remembers every slide. Feel reads
// without sound: a drifting car smokes, a scrape sparks, rain sprays.

const MAX_PARTICLES = 900;

function newParticleField() {
  return { list: [], skid: null, skidCtx: null, skidScale: 2, skidOrigin: { x: 0, y: 0 } };
}

// The skid layer is one offscreen canvas over the whole circuit, stamped
// whenever a tyre slides. It fades very slowly so early laps stay visible.
function initSkidLayer(field, track) {
  const b = track.bounds;
  const w = Math.ceil((b.maxX - b.minX) * field.skidScale);
  const h = Math.ceil((b.maxY - b.minY) * field.skidScale);
  field.skid = document.createElement("canvas");
  field.skid.width = w; field.skid.height = h;
  field.skidCtx = field.skid.getContext("2d");
  field.skidOrigin = { x: b.minX, y: b.minY };
}

function stampSkid(field, x, y, angle, strength) {
  if (!field.skidCtx) return;
  const ctx = field.skidCtx;
  const px = (x - field.skidOrigin.x) * field.skidScale;
  const py = (y - field.skidOrigin.y) * field.skidScale;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.fillStyle = `rgba(18,18,22,${0.24 * strength})`;
  ctx.fillRect(-2.2, -1.4, 4.4, 2.8);
  ctx.restore();
}

function spawnParticle(field, p) {
  if (field.list.length >= MAX_PARTICLES) field.list.shift();
  field.list.push(p);
}

function spawnTyreSmoke(field, car, strength) {
  const back = 1.6;
  const bx = car.x - Math.cos(car.angle) * back, by = car.y - Math.sin(car.angle) * back;
  spawnParticle(field, {
    kind: "smoke", x: bx, y: by,
    vx: -car.vx * 0.12 + (Math.random() - 0.5) * 2, vy: -car.vy * 0.12 + (Math.random() - 0.5) * 2,
    life: 0, maxLife: 0.7 + Math.random() * 0.5, size: 0.5 + strength * 0.75, grow: 2.2,
    colour: "rgba(230,230,235,",
  });
}

function spawnDust(field, car) {
  spawnParticle(field, {
    kind: "dust", x: car.x - Math.cos(car.angle) * 1.8, y: car.y - Math.sin(car.angle) * 1.8,
    vx: -car.vx * 0.2 + (Math.random() - 0.5) * 3, vy: -car.vy * 0.2 + (Math.random() - 0.5) * 3,
    life: 0, maxLife: 0.9, size: 1, grow: 3.4, colour: "rgba(190,160,110,",
  });
}

function spawnSpray(field, car) {
  spawnParticle(field, {
    kind: "spray", x: car.x - Math.cos(car.angle) * 2, y: car.y - Math.sin(car.angle) * 2,
    vx: -car.vx * 0.35 + (Math.random() - 0.5) * 2, vy: -car.vy * 0.35 + (Math.random() - 0.5) * 2,
    life: 0, maxLife: 0.45, size: 0.5, grow: 2.2, colour: "rgba(210,230,245,",
  });
}

function spawnSparks(field, car) {
  for (let i = 0; i < 5; i++) {
    const a = Math.random() * GP.TAU;
    spawnParticle(field, {
      kind: "spark", x: car.x, y: car.y,
      vx: Math.cos(a) * GP.rngRange(Math.random, 4, 11), vy: Math.sin(a) * GP.rngRange(Math.random, 4, 11),
      life: 0, maxLife: 0.3, size: 0.16, grow: 0, colour: "rgba(255,190,60,",
    });
  }
}

function spawnConfetti(field, x, y) {
  const colours = ["rgba(214,69,65,", "rgba(47,111,208,", "rgba(242,183,5,", "rgba(46,168,106,", "rgba(214,51,108,"];
  for (let i = 0; i < 40; i++) {
    spawnParticle(field, {
      kind: "confetti", x, y,
      vx: GP.rngRange(Math.random, -9, 9), vy: GP.rngRange(Math.random, -14, -3),
      life: 0, maxLife: GP.rngRange(Math.random, 1.2, 2.2), size: 0.3, grow: 0,
      colour: GP.rngPick(Math.random, colours), spin: GP.rngRange(Math.random, -9, 9),
    });
  }
}

// Per-frame emission from every car's state: the slide, the launch, the
// scrape and the wet road all announce themselves.
function emitCarParticles(field, race, dt) {
  for (const car of race.cars) {
    if (car.eliminated) continue;
    if (car.drifting) {
      spawnTyreSmoke(field, car, Math.min(1.4, Math.max(Math.abs(car.lateralSpeed) / 6, car.handbrake ? 0.85 : 0)));
      stampSkid(field, car.x, car.y, car.angle, 1);
    }
    if (car.wheelspin > 0.4 && race.phase === "racing") {
      spawnTyreSmoke(field, car, 0.7);
      stampSkid(field, car.x, car.y, car.angle, 0.7);
    }
    if (car.offTrack && car.speed > 8) spawnDust(field, car);
    if (race.condition.rain && car.speed > 14) spawnSpray(field, car);
    if (car.scrape > 0.55) spawnSparks(field, car);
  }
}

function updateParticles(field, dt) {
  const list = field.list;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life += dt;
    if (p.life >= p.maxLife) { list.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === "confetti") { p.vy += 16 * dt; p.spin += dt * 4; }
    p.size += (p.grow || 0) * dt;
  }
}

function drawParticles(ctx, field, cam) {
  for (const p of field.list) {
    const sx = (p.x - cam.x) * cam.scale + cam.w / 2;
    const sy = (p.y - cam.y) * cam.scale + cam.h / 2;
    if (sx < -40 || sy < -40 || sx > cam.w + 40 || sy > cam.h + 40) continue;
    const fade = 1 - p.life / p.maxLife;
    ctx.fillStyle = `${p.colour}${(p.kind === "smoke" ? 0.34 : 0.8) * fade})`;
    if (p.kind === "confetti") {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(p.spin || 0);
      ctx.fillRect(-p.size * cam.scale / 2, -p.size * cam.scale / 4, p.size * cam.scale, p.size * cam.scale / 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1, p.size * cam.scale * 0.5), 0, GP.TAU);
      ctx.fill();
    }
  }
}

GP.newParticleField = newParticleField;
GP.initSkidLayer = initSkidLayer;
GP.emitCarParticles = emitCarParticles;
GP.updateParticles = updateParticles;
GP.drawParticles = drawParticles;
GP.spawnConfetti = spawnConfetti;
