// hud.js — the race-day instrument panel: standings tower, lap counter and
// timers, a live minimap, an arc speedometer with the nitro gauge, gaps,
// the next-corner warning board, start lights and banners. Everything a
// screenshot needs to prove this is a complete racing game, in one frame.

function hudPanel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(10,13,20,${alpha})`;
  GP.roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

function hudText(ctx, text, x, y, size, colour = "#fff", align = "left", weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

function drawHud(ctx, race, cam) {
  const p = race.playerCar;
  drawStandingsTower(ctx, race);
  drawLapBoard(ctx, race);
  drawMinimap(ctx, race, cam);
  drawSpeedometer(ctx, race, cam);
  drawPositionBoard(ctx, race, cam);
  drawCornerWarning(ctx, race, cam);
  drawBanners(ctx, race, cam);
  if (race.phase === "countdown" || race.phase === "grid") drawStartLights(ctx, race, cam);
  if (p.drifting) hudText(ctx, "DRIFT ▸ NITRO+", cam.w / 2, cam.h - 118, 17, "#8ce6ff", "center", 800);
  if (p.slipstream) hudText(ctx, "SLIPSTREAM", cam.w / 2, cam.h - 140, 15, "#ffe9a8", "center", 800);
  if (p.offTrack && race.phase === "racing") hudText(ctx, "OFF TRACK", cam.w / 2, cam.h - 96, 15, "#ffb3ab", "center", 800);
  if (isWrongWay(race)) {
    hudPanel(ctx, cam.w / 2 - 120, cam.h * 0.3, 240, 44, 0.8);
    hudText(ctx, "⚠ WRONG WAY", cam.w / 2, cam.h * 0.3 + 22, 24, "#ff5d5d", "center", 900);
  }
}

function isWrongWay(race) {
  if (race.phase !== "racing") return false;
  const p = race.playerCar;
  if (p.speed < 6) return false;
  const s = race.track.samples[p.sample];
  return Math.abs(GP.angleDelta(p.angle, s.angle)) > 2.2;
}

function drawStandingsTower(ctx, race) {
  const rows = race.positions;
  if (!rows.length) return;
  const show = rows.slice(0, 5);
  const mine = rows.find((r) => r.car === race.playerCar);
  const list = show.slice();
  if (mine && mine.position > 5) list.push(mine);
  const w = 196, rowH = 21, h = 30 + list.length * rowH + 6;
  hudPanel(ctx, 14, 14, w, h);
  hudText(ctx, race.mode.name.toUpperCase(), 26, 30, 13, "#9fb4c8", "left", 800);
  list.forEach((row, i) => {
    const y = 52 + i * rowH;
    const isPlayer = row.car === race.playerCar;
    if (isPlayer) { ctx.fillStyle = "rgba(242,183,5,0.22)"; GP.roundRect(ctx, 20, y - 10, w - 12, 20, 5); ctx.fill(); }
    ctx.fillStyle = row.car.paint.body;
    ctx.fillRect(26, y - 6, 12, 12);
    hudText(ctx, `P${row.position}`, 44, y, 14, isPlayer ? "#ffd94d" : "#fff", "left", 800);
    hudText(ctx, row.car.driver.code, 76, y, 14, "#fff", "left", 700);
    const gap = row.position === 1 ? "LEADER" : row.car.finished ? GP.formatGap(row.gap) : GP.formatGap(row.gap);
    hudText(ctx, gap, 196, y, 12.5, "#c9d6e3", "right", 600);
  });
}

function drawLapBoard(ctx, race) {
  const p = race.playerCar;
  const w = 250, x = (race.camW || 1280) / 2 - w / 2;
  hudPanel(ctx, x, 14, w, 104);
  const lapLabel = race.mode.id === "time-trial" ? `LAP ${p.lap}` : `LAP ${Math.min(p.lap, race.lapsTotal)}/${race.lapsTotal}`;
  hudText(ctx, lapLabel, x + w / 2, 36, 30, "#fff", "center", 900);
  hudText(ctx, GP.formatTime(race.time), x + w / 2, 62, 16, "#c9d6e3", "center", 700);
  const current = race.phase === "racing" ? race.time - p.lapStart : 0;
  hudText(ctx, `CUR ${GP.formatTime(current)}`, x + 14, 84, 12, "#9fb4c8", "left", 700);
  hudText(ctx, `BEST ${GP.formatTime(p.bestLap)}`, x + w - 14, 84, 12, "#8ce6ff", "right", 700);
  if (race.fastestLap) {
    hudText(ctx, `FASTEST ${race.fastestLap.code} ${GP.formatTime(race.fastestLap.time)}`, x + w / 2, 103, 11.5, "#d8b4fe", "center", 700);
  }
}

function minimapPoints(track, box) {
  const b = track.bounds;
  const scale = Math.min(box.w / (b.maxX - b.minX), box.h / (b.maxY - b.minY));
  const ox = box.x + (box.w - (b.maxX - b.minX) * scale) / 2;
  const oy = box.y + (box.h - (b.maxY - b.minY) * scale) / 2;
  return {
    scale, ox, oy,
    toMap: (x, y) => [ox + (x - b.minX) * scale, oy + (y - b.minY) * scale],
  };
}

function drawMinimap(ctx, race, cam) {
  const w = 232, h = 172, x = cam.w - w - 14, y = 14;
  hudPanel(ctx, x, y, w, h);
  hudText(ctx, race.track.def.name.toUpperCase(), x + 12, y + 17, 13, "#fff", "left", 800);
  hudText(ctx, race.condition.name.toUpperCase(), x + w - 12, y + 17, 11, "#9fb4c8", "right", 700);
  const box = { x: x + 10, y: y + 30, w: w - 20, h: h - 42 };
  const map = minimapPoints(race.track, box);
  const samples = race.track.samples;
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.beginPath();
  samples.forEach((s, i) => {
    const [mx, my] = map.toMap(s.x, s.y);
    i === 0 ? ctx.moveTo(mx, my) : ctx.lineTo(mx, my);
  });
  ctx.closePath(); ctx.stroke();
  // Start tick.
  const [sx, sy] = map.toMap(samples[0].x, samples[0].y);
  ctx.fillStyle = "#f2b705";
  ctx.fillRect(sx - 3, sy - 3, 6, 6);
  for (const car of race.cars) {
    if (car === race.playerCar) continue;
    const [mx, my] = map.toMap(car.x, car.y);
    ctx.fillStyle = car.eliminated ? "#6b7280" : car.paint.body;
    ctx.beginPath(); ctx.arc(mx, my, 3.2, 0, GP.TAU); ctx.fill();
  }
  const [px, py] = map.toMap(race.playerCar.x, race.playerCar.y);
  ctx.fillStyle = "#ffd94d";
  ctx.beginPath(); ctx.arc(px, py, 4.6, 0, GP.TAU); ctx.fill();
  ctx.strokeStyle = "#16181d"; ctx.lineWidth = 1.6; ctx.stroke();
}

function drawSpeedometer(ctx, race, cam) {
  const p = race.playerCar;
  const cx = cam.w - 118, cy = cam.h - 104, r = 78;
  hudPanel(ctx, cx - 102, cy - 96, 204, 188, 0.5);
  const kmh = GP.speedKmh(p);
  const frac = GP.clamp(p.speed / (p.model.topSpeed * 1.16), 0, 1);
  ctx.lineWidth = 11;
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grad.addColorStop(0, "#2ea86a"); grad.addColorStop(0.6, "#f2b705"); grad.addColorStop(1, "#d64541");
  ctx.strokeStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 0.75 + frac * Math.PI * 1.5); ctx.stroke();
  hudText(ctx, String(kmh), cx, cy - 6, 46, "#fff", "center", 900);
  hudText(ctx, "km/h", cx, cy + 26, 14, "#9fb4c8", "center", 700);
  // Nitro gauge.
  const nw = 150, nx = cx - nw / 2, ny = cy + 52;
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  GP.roundRect(ctx, nx, ny, nw, 12, 6); ctx.fill();
  ctx.fillStyle = p.boosting ? "#8ce6ff" : "#38b6e3";
  GP.roundRect(ctx, nx, ny, nw * (p.nitro / 100), 12, 6); ctx.fill();
  hudText(ctx, "NITRO", cx, ny + 24, 11, "#9fb4c8", "center", 800);
  if (p.slipstream) hudText(ctx, "SLIPSTREAM +", cx, ny - 14, 11, "#ffe9a8", "center", 800);
}

function drawPositionBoard(ctx, race, cam) {
  const rows = race.positions;
  const mine = rows.find((r) => r.car === race.playerCar);
  if (!mine) return;
  const x = 14, y = cam.h - 168, w = 216, h = 154;
  hudPanel(ctx, x, y, w, h);
  hudText(ctx, `P${mine.position}`, x + 16, y + 40, 52, "#ffd94d", "left", 900);
  hudText(ctx, `/ ${race.cars.length}`, x + 104, y + 48, 20, "#9fb4c8", "left", 800);
  const ahead = rows[mine.position - 2], behind = rows[mine.position];
  hudText(ctx, ahead ? `▲ ${ahead.car.driver.code}  ${GP.formatGap(mine.gapAhead)}` : "▲ —", x + 16, y + 86, 15, "#c9d6e3", "left", 700);
  hudText(ctx, behind ? `▼ ${behind.car.driver.code}  ${GP.formatGap(behind.gapAhead)}` : "▼ —", x + 16, y + 110, 15, "#c9d6e3", "left", 700);
  hudText(ctx, `LAST ${GP.formatTime(race.playerCar.lastLap)}`, x + 16, y + 136, 12.5, "#9fb4c8", "left", 700);
  if (race.mode.id === "knockout") {
    const alive = race.cars.filter((c) => !c.eliminated).length;
    hudText(ctx, `${alive} CARS LEFT`, x + w - 14, y + 136, 12.5, "#ffb3ab", "right", 800);
  }
}

function drawCornerWarning(ctx, race, cam) {
  if (race.phase !== "racing") return;
  const next = GP.nextCornerFor(race, race.playerCar);
  if (!next || next.metres > 260) return;
  const c = next.corner;
  const arrow = c.sign > 0 ? "◀" : "▶";
  const brakeNow = next.metres < 90 && race.playerCar.speed > 30 && c.severity >= 3;
  const w = 300, x = cam.w / 2 - w / 2, y = cam.h - 64;
  hudPanel(ctx, x, y, w, 46, 0.72);
  hudText(ctx, `${arrow} T${c.index} ${c.name.toUpperCase()}`, x + 14, y + 23, 16, "#fff", "left", 800);
  hudText(ctx, `${next.metres | 0}m`, x + w - 14, y + 23, 16, brakeNow ? "#ff5d5d" : "#c9d6e3", "right", 800);
  if (brakeNow) hudText(ctx, "BRAKE", x + w / 2, y - 14, 15, "#ff5d5d", "center", 900);
  // Severity pips.
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < c.severity ? "#f2b705" : "rgba(255,255,255,0.2)";
    ctx.fillRect(x + 14 + i * 14, y + 34, 10, 4);
  }
}

function drawStartLights(ctx, race, cam) {
  const cx = cam.w / 2, cy = cam.h * 0.24;
  hudPanel(ctx, cx - 120, cy - 44, 240, 88, 0.82);
  for (let i = 0; i < 3; i++) {
    const lit = race.phase === "countdown" && race.lights > i;
    ctx.fillStyle = lit ? "#ff2d2d" : "rgba(255,255,255,0.18)";
    ctx.beginPath(); ctx.arc(cx - 56 + i * 56, cy - 8, 21, 0, GP.TAU); ctx.fill();
    if (lit) { ctx.strokeStyle = "rgba(255,45,45,0.5)"; ctx.lineWidth = 5; ctx.stroke(); }
  }
  hudText(ctx, race.phase === "grid" ? "ON THE GRID" : "GET READY", cx, cy + 30, 15, "#c9d6e3", "center", 800);
}

// Banners driven by race events: GO, final lap, position changes, finish.
const bannerState = { text: "", sub: "", until: 0, colour: "#fff" };
function showBanner(text, sub, seconds, colour) {
  bannerState.text = text; bannerState.sub = sub || "";
  bannerState.until = performance.now() / 1000 + seconds;
  bannerState.colour = colour || "#fff";
}

function drawBanners(ctx, race, cam) {
  const now = performance.now() / 1000;
  if (now > bannerState.until) return;
  const fade = GP.clamp((bannerState.until - now) / 0.4, 0, 1);
  ctx.save();
  ctx.globalAlpha = fade;
  hudText(ctx, bannerState.text, cam.w / 2, cam.h * 0.34, 54, bannerState.colour, "center", 900);
  if (bannerState.sub) hudText(ctx, bannerState.sub, cam.w / 2, cam.h * 0.34 + 42, 20, "#e8eef5", "center", 700);
  ctx.restore();
}

// Translate race events into banners, sounds and confetti (called by main).
function handleRaceEvents(race, audio, particles) {
  for (const ev of race.events) {
    if (ev.type === "light") audio.beep(440, 0.12);
    if (ev.type === "go") { showBanner("LIGHTS OUT!", "GO GO GO", 1.6, "#7CFC9A"); audio.beep(880, 0.3); }
    if (ev.type === "lap" && ev.car === race.playerCar) {
      if (ev.lap === race.lapsTotal && race.mode.id !== "time-trial") showBanner("FINAL LAP", `Best ${GP.formatTime(race.playerCar.bestLap)}`, 2.2, "#ffd94d");
      else if (race.mode.id !== "time-trial") showBanner(`LAP ${Math.min(ev.lap, race.lapsTotal)}`, GP.formatTime(ev.lapTime), 1.6, "#fff");
      else showBanner(GP.formatTime(ev.lapTime), `Best ${GP.formatTime(race.playerCar.bestLap)}`, 1.8, "#8ce6ff");
      audio.beep(660, 0.1);
    }
    if (ev.type === "position" && race.phase === "racing") {
      const up = ev.to < ev.from;
      showBanner(up ? `P${ev.to} ▲` : `P${ev.to} ▼`, up ? "Position gained" : "Position lost", 1.1, up ? "#7CFC9A" : "#ffb3ab");
    }
    if (ev.type === "finish" && ev.car === race.playerCar) {
      showBanner("FINISH!", `P${ev.position} · ${GP.formatTime(race.playerCar.bestLap)} best lap`, 3.2, "#ffd94d");
      audio.jingle();
      GP.spawnConfetti(particles, race.playerCar.x, race.playerCar.y);
    }
    if (ev.type === "eliminated" && ev.car === race.playerCar) {
      showBanner("ELIMINATED", "Knockout claims another", 2.6, "#ff5d5d");
      audio.beep(220, 0.35);
    }
  }
}

GP.drawHud = drawHud;
GP.handleRaceEvents = handleRaceEvents;
GP.showBanner = showBanner;
