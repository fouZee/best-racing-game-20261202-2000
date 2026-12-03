// screens.js — the paddock around the racing: the hub where modes, circuits,
// cars and conditions are chosen (every count on screen is real), the
// pre-race board with the circuit map and named corners, and the results
// ceremony with podium and championship table.

const thumbCache = new Map();
function trackThumb(def) {
  if (!thumbCache.has(def.id)) {
    const track = GP.buildTrack(def, 1);
    thumbCache.set(def.id, track);
  }
  return thumbCache.get(def.id);
}

function drawTrackOutline(ctx, track, box, colour, width) {
  const b = track.bounds;
  const scale = Math.min(box.w / (b.maxX - b.minX), box.h / (b.maxY - b.minY));
  const ox = box.x + (box.w - (b.maxX - b.minX) * scale) / 2;
  const oy = box.y + (box.h - (b.maxY - b.minY) * scale) / 2;
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const x = ox + (s.x - b.minX) * scale, y = oy + (s.y - b.minY) * scale;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.closePath(); ctx.stroke();
  const s0 = track.samples[0];
  ctx.fillStyle = "#f2b705";
  ctx.fillRect(ox + (s0.x - b.minX) * scale - 3, oy + (s0.y - b.minY) * scale - 3, 6, 6);
  return { scale, ox, oy, b };
}

function screenPanel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(13,17,26,${alpha})`;
  GP.roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

function screenText(ctx, text, x, y, size, colour = "#fff", align = "left", weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

// Hub geometry shared by drawing and mouse handling.
function hubLayout(w, h) {
  const regions = [];
  const modeX = 24, modeY = 150, modeW = 300, modeH = 40;
  GP.RACE_MODES.forEach((m, i) => regions.push({ id: `mode:${m.id}`, x: modeX, y: modeY + i * (modeH + 6), w: modeW, h: modeH }));
  const condY = modeY + 6 * (modeH + 6) + 20;
  GP.CONDITIONS.forEach((c, i) => regions.push({
    id: `cond:${c.id}`, x: modeX + (i % 3) * 102, y: condY + Math.floor(i / 3) * 38, w: 96, h: 32,
  }));
  const gridX = 348, gridY = 150, cellW = 218, cellH = 116;
  GP.TRACKS.forEach((t, i) => regions.push({
    id: `track:${i}`, x: gridX + (i % 4) * (cellW + 10), y: gridY + Math.floor(i / 4) * (cellH + 8), w: cellW, h: cellH,
  }));
  const carY = h - 180;
  GP.CAR_MODELS.forEach((c, i) => regions.push({
    id: `car:${i}`, x: 24 + i * 112, y: carY, w: 104, h: 112,
  }));
  GP.CAR_PAINTS.forEach((p, i) => regions.push({
    id: `paint:${i}`, x: 24 + i * 30, y: carY + 120, w: 24, h: 24,
  }));
  regions.push({ id: "race", x: w - 250, y: carY + 100, w: 226, h: 52 });
  regions.push({ id: "season-reset", x: modeX, y: condY + 84, w: 300, h: 30 });
  return regions;
}

function drawHub(ctx, state, w, h) {
  // Backdrop: night paddock gradient with a giant watermark circuit.
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#131a2a"); grad.addColorStop(0.6, "#1b2438"); grad.addColorStop(1, "#0d1119");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalAlpha = 0.1;
  drawTrackOutline(ctx, trackThumb(GP.TRACKS[state.trackIdx]), { x: w * 0.42, y: 40, w: w * 0.56, h: h * 0.62 }, "#8ce6ff", 7);
  ctx.restore();
  // Checkered strip.
  for (let i = 0; i < w / 16; i++) {
    ctx.fillStyle = i % 2 ? "#16181d" : "#f4f1e8";
    ctx.fillRect(i * 16, 0, 16, 10);
  }
  screenText(ctx, "APEX CIRCUIT GP", 24, 52, 44, "#fff", "left", 900);
  screenText(ctx, `${GP.TRACK_COUNT} CIRCUITS · ${GP.RIVAL_COUNT} RIVAL RACERS · ${GP.CAR_COUNT} CARS · ${GP.MODE_COUNT} MODES · ${GP.CONDITION_COUNT} CONDITIONS`, 26, 88, 16, "#ffd94d", "left", 800);
  screenText(ctx, "Twelve cars on every grid. Corners reward braking early. The field stays close.", 26, 114, 14.5, "#9fb4c8", "left", 600);

  const regions = hubLayout(w, h);
  const region = (id) => regions.find((r) => r.id === id);

  screenText(ctx, "RACE MODE", 24, 140, 13, "#9fb4c8", "left", 800);
  for (const mode of GP.RACE_MODES) {
    const r = region(`mode:${mode.id}`);
    const active = state.modeId === mode.id;
    ctx.fillStyle = active ? "rgba(242,183,5,0.20)" : "rgba(255,255,255,0.05)";
    GP.roundRect(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
    ctx.strokeStyle = active ? "#ffd94d" : "rgba(255,255,255,0.14)"; ctx.stroke();
    screenText(ctx, mode.name, r.x + 14, r.y + 15, 16.5, active ? "#ffd94d" : "#fff", "left", 800);
    screenText(ctx, mode.blurb, r.x + 14, r.y + 30, 11.5, "#9fb4c8", "left", 600);
    screenText(ctx, mode.id === "time-trial" ? "SOLO" : `${mode.laps} LAPS`, r.x + r.w - 12, r.y + 15, 12, "#8ce6ff", "right", 800);
  }

  const condY = region("cond:day").y;
  screenText(ctx, "CONDITION", 24, condY - 14, 13, "#9fb4c8", "left", 800);
  for (const cond of GP.CONDITIONS) {
    const r = region(`cond:${cond.id}`);
    const active = state.conditionId === cond.id;
    ctx.fillStyle = active ? "rgba(140,230,255,0.20)" : "rgba(255,255,255,0.05)";
    GP.roundRect(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
    ctx.strokeStyle = active ? "#8ce6ff" : "rgba(255,255,255,0.14)"; ctx.stroke();
    screenText(ctx, cond.name, r.x + r.w / 2, r.y + r.h / 2, 13.5, active ? "#8ce6ff" : "#fff", "center", 800);
  }

  // Championship snapshot or the season offer.
  const sr = region("season-reset");
  if (state.championship) {
    const standings = GP.championshipStandings(state.championship);
    const mine = standings.findIndex((s) => s.code === "YOU");
    screenText(ctx, `CHAMPIONSHIP · ROUND ${state.championship.round + 1}/6 · YOU P${mine + 1}`, sr.x, sr.y + 8, 13, "#ffd94d", "left", 800);
    standings.slice(0, 3).forEach((s, i) => {
      screenText(ctx, `${i + 1}. ${s.code}  ${s.points} pts`, sr.x, sr.y + 28 + i * 16, 12.5, s.code === "YOU" ? "#ffd94d" : "#c9d6e3", "left", 700);
    });
  } else {
    screenText(ctx, "CHAMPIONSHIP: 6 ROUNDS · POINTS 25-18-15-12-10-8-6-4-2-1", sr.x, sr.y + 8, 12, "#9fb4c8", "left", 700);
  }

  screenText(ctx, "CIRCUIT", 348, 140, 13, "#9fb4c8", "left", 800);
  GP.TRACKS.forEach((def, i) => {
    const r = region(`track:${i}`);
    const active = state.trackIdx === i;
    ctx.fillStyle = active ? "rgba(242,183,5,0.14)" : "rgba(255,255,255,0.04)";
    GP.roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    ctx.strokeStyle = active ? "#ffd94d" : "rgba(255,255,255,0.12)"; ctx.stroke();
    drawTrackOutline(ctx, trackThumb(def), { x: r.x + 8, y: r.y + 6, w: r.w - 16, h: r.h - 44 }, active ? "#ffd94d" : "#c9d6e3", 3.2);
    screenText(ctx, def.name, r.x + 10, r.y + r.h - 26, 14.5, "#fff", "left", 800);
    screenText(ctx, `${def.country} · ${GP.SURFACES[def.surface].label}`, r.x + 10, r.y + r.h - 10, 11, "#9fb4c8", "left", 600);
  });

  // Selected circuit detail.
  const def = GP.TRACKS[state.trackIdx];
  const built = trackThumb(def);
  const detailY = 522;
  screenPanel(ctx, 348, detailY, 902, 70, 0.55);
  screenText(ctx, `${def.name} — ${def.country}`, 364, detailY + 16, 17, "#ffd94d", "left", 800);
  screenText(ctx, def.blurb, 364, detailY + 34, 13, "#c9d6e3", "left", 600);
  screenText(ctx, `${(built.length / 1000).toFixed(2)} km · ${built.corners.length} corners · par ${GP.formatTime(built.parLap)}`, 1234, detailY + 16, 14, "#8ce6ff", "right", 800);
  const cornerParts = built.corners.map((c) => `T${c.index} ${c.name}`);
  ctx.font = "600 11px system-ui, sans-serif";
  let cornerText = cornerParts.join("  ·  ");
  while (ctx.measureText(cornerText).width > 868 && cornerParts.length > 3) {
    cornerParts.pop();
    cornerText = `${cornerParts.join("  ·  ")}  ·  +${built.corners.length - cornerParts.length} more`;
  }
  screenText(ctx, cornerText, 364, detailY + 54, 11, "#9fb4c8", "left", 600);

  // Cars and paints.
  screenText(ctx, "YOUR CAR", 24, h - 188, 13, "#9fb4c8", "left", 800);
  GP.CAR_MODELS.forEach((model, i) => {
    const r = region(`car:${i}`);
    const active = state.carIdx === i;
    ctx.fillStyle = active ? "rgba(242,183,5,0.16)" : "rgba(255,255,255,0.04)";
    GP.roundRect(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
    ctx.strokeStyle = active ? "#ffd94d" : "rgba(255,255,255,0.12)"; ctx.stroke();
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + 30);
    ctx.scale(11, 11);
    GP.drawCarBody(ctx, model, GP.CAR_PAINTS[state.paintIdx], {});
    ctx.restore();
    screenText(ctx, model.name, r.x + r.w / 2, r.y + 58, 12.5, "#fff", "center", 800);
    const bars = GP.carStatBars(model);
    [["SPD", bars.speed], ["ACC", bars.accel], ["GRP", bars.grip], ["DRF", bars.drift]].forEach(([label, v], bi) => {
      const by = r.y + 72 + bi * 11;
      screenText(ctx, label, r.x + 8, by, 8.5, "#9fb4c8", "left", 700);
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.fillRect(r.x + 32, by - 3, 62, 6);
      ctx.fillStyle = "#ffd94d";
      ctx.fillRect(r.x + 32, by - 3, 62 * v, 6);
    });
  });
  screenText(ctx, "PAINT", 396, h - 180 + 132, 11, "#9fb4c8", "left", 800);
  GP.CAR_PAINTS.forEach((paint, i) => {
    const r = region(`paint:${i}`);
    ctx.fillStyle = paint.body;
    ctx.beginPath(); ctx.arc(r.x + 12, r.y + 12, 10, 0, GP.TAU); ctx.fill();
    if (state.paintIdx === i) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.4; ctx.stroke(); }
  });

  const raceBtn = region("race");
  ctx.fillStyle = "#c8433c";
  GP.roundRect(ctx, raceBtn.x, raceBtn.y, raceBtn.w, raceBtn.h, 12); ctx.fill();
  screenText(ctx, state.modeId === "championship" && state.championship ? `RACE ROUND ${state.championship.round + 1}` : "🏁 RACE", raceBtn.x + raceBtn.w / 2, raceBtn.y + raceBtn.h / 2, 24, "#fff", "center", 900);
  screenText(ctx, "WASD / Arrows drive · Space handbrake · Shift nitro · P pause · M mute · L racing line · Esc ends a time trial", 24, h - 16, 12.5, "#7d8ea3", "left", 600);
  return regions;
}

// Pre-race board over the grid: circuit map with named corners, and the
// twelve starters. Fades as the lights sequence begins.
function drawPreRace(ctx, race, w, h) {
  const fade = race.phase === "grid" ? 1 : GP.clamp(1 - race.phaseT / 1.2, 0, 1);
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = fade;
  const track = race.track;
  screenPanel(ctx, 18, 108, 330, 470, 0.88);
  screenText(ctx, track.def.name.toUpperCase(), 36, 134, 21, "#ffd94d", "left", 900);
  screenText(ctx, `${track.def.country} · ${track.surface.label} · ${race.condition.name}`, 36, 158, 13, "#c9d6e3", "left", 700);
  const map = drawTrackOutline(ctx, track, { x: 34, y: 172, w: 298, h: 210 }, "#fff", 4);
  for (const corner of track.corners) {
    const s = track.samples[corner.apex];
    const x = map.ox + (s.x - map.b.minX) * map.scale, y = map.oy + (s.y - map.b.minY) * map.scale;
    ctx.fillStyle = corner.severity >= 4 ? "#ff5d5d" : corner.severity === 3 ? "#f2b705" : "#8ce6ff";
    ctx.beginPath(); ctx.arc(x, y, 4, 0, GP.TAU); ctx.fill();
    screenText(ctx, `T${corner.index}`, x + 7, y, 10.5, "#fff", "left", 800);
  }
  screenText(ctx, `${(track.length / 1000).toFixed(2)} km · ${track.corners.length} corners · par lap ${GP.formatTime(track.parLap)}`, 36, 402, 13, "#8ce6ff", "left", 700);
  track.corners.slice(0, 8).forEach((c, i) => {
    screenText(ctx, `T${c.index} ${c.name} — ${c.kind.toLowerCase()}`, 36, 428 + i * 17, 12.5, "#c9d6e3", "left", 600);
  });

  screenPanel(ctx, w - 348, 108, 330, 470, 0.88);
  screenText(ctx, "STARTING GRID", w - 330, 134, 19, "#fff", "left", 900);
  screenText(ctx, `${race.mode.name} · ${race.mode.id === "time-trial" ? "solo" : `${race.lapsTotal} laps`}`, w - 330, 158, 13, "#9fb4c8", "left", 700);
  race.positions.forEach((row, i) => {
    const y = 186 + i * 31;
    const car = row.car;
    ctx.fillStyle = car.paint.body;
    ctx.fillRect(w - 330, y - 8, 16, 16);
    screenText(ctx, `${row.position}. ${car.driver.name}`, w - 306, y, 14.5, car === race.playerCar ? "#ffd94d" : "#fff", "left", car === race.playerCar ? 900 : 700);
    screenText(ctx, car.model.name, w - 34, y, 12, "#9fb4c8", "right", 600);
  });
  ctx.restore();
}

function resultsLayout(w, h) {
  return [
    { id: "next", x: w - 250, y: h - 76, w: 226, h: 52 },
    { id: "rematch", x: w - 492, y: h - 76, w: 226, h: 52 },
    { id: "hub", x: 24, y: h - 76, w: 180, h: 52 },
  ];
}

function drawResults(ctx, race, w, h) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#131a2a"); grad.addColorStop(1, "#0d1119");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < w / 16; i++) {
    ctx.fillStyle = i % 2 ? "#16181d" : "#f4f1e8";
    ctx.fillRect(i * 16, 0, 16, 10);
  }
  const results = race.results || GP.buildResults(race);
  const mine = results.find((r) => r.isPlayer);
  screenText(ctx, "RACE RESULTS", 24, 48, 36, "#fff", "left", 900);
  screenText(ctx, `${race.track.def.name} · ${race.mode.name} · ${race.condition.name}`, 26, 80, 15, "#9fb4c8", "left", 700);
  if (mine) screenText(ctx, `YOU FINISHED P${mine.position}`, w - 24, 48, 30, "#ffd94d", "right", 900);
  if (race.fastestLap) screenText(ctx, `Fastest lap: ${race.fastestLap.code} ${GP.formatTime(race.fastestLap.time)}`, w - 24, 80, 14, "#d8b4fe", "right", 700);

  // Podium.
  const podium = [results[1], results[0], results[2]].filter(Boolean);
  const steps = [{ x: w / 2 - 230, h: 66 }, { x: w / 2 - 80, h: 104 }, { x: w / 2 + 70, h: 44 }];
  podium.forEach((row, i) => {
    const step = steps[i];
    const car = race.cars.find((c) => c.driver.code === row.code);
    ctx.fillStyle = i === 1 ? "#f2b705" : i === 0 ? "#c0c7d1" : "#cd7f32";
    ctx.fillRect(step.x, 252 - step.h, 150, step.h);
    screenText(ctx, String(row.position), step.x + 75, 252 - step.h / 2, 30, "#16181d", "center", 900);
    if (car) {
      ctx.save();
      ctx.translate(step.x + 75, 252 - step.h - 34);
      ctx.scale(15, 15);
      GP.drawCarBody(ctx, car.model, car.paint, {});
      ctx.restore();
    }
    screenText(ctx, row.name, step.x + 75, 252 - step.h - 74, 15, row.isPlayer ? "#ffd94d" : "#fff", "center", 800);
    screenText(ctx, row.carName, step.x + 75, 252 - step.h - 58, 11.5, "#9fb4c8", "center", 600);
  });

  // Classification table.
  screenPanel(ctx, 24, 286, 700, 396, 0.8);
  screenText(ctx, "CLASSIFICATION", 44, 312, 16, "#fff", "left", 900);
  screenText(ctx, "BEST LAP", 520, 312, 12, "#9fb4c8", "right", 800);
  screenText(ctx, "GAP", 612, 312, 12, "#9fb4c8", "right", 800);
  screenText(ctx, "PTS", 700, 312, 12, "#9fb4c8", "right", 800);
  results.forEach((row, i) => {
    const y = 340 + i * 28;
    const car = race.cars.find((c) => c.driver.code === row.code);
    if (row.isPlayer) { ctx.fillStyle = "rgba(242,183,5,0.18)"; GP.roundRect(ctx, 36, y - 12, 676, 24, 6); ctx.fill(); }
    if (car) { ctx.fillStyle = car.paint.body; ctx.fillRect(44, y - 7, 14, 14); }
    screenText(ctx, `P${row.position}`, 66, y, 15, "#fff", "left", 800);
    screenText(ctx, `${row.name}${row.nation ? ` (${row.nation})` : ""}`, 104, y, 14.5, row.isPlayer ? "#ffd94d" : "#fff", "left", 700);
    screenText(ctx, row.carName, 330, y, 12.5, "#9fb4c8", "left", 600);
    screenText(ctx, GP.formatTime(row.bestLap), 520, y, 13.5, "#8ce6ff", "right", 700);
    screenText(ctx, row.eliminated ? "OUT" : row.position === 1 ? "—" : GP.formatGap(row.gap), 612, y, 13.5, "#c9d6e3", "right", 700);
    screenText(ctx, String(row.points), 700, y, 14, "#ffd94d", "right", 800);
  });

  // Championship standings or season teaser.
  screenPanel(ctx, 748, 286, 508, 396, 0.8);
  if (race.standings) {
    screenText(ctx, `CHAMPIONSHIP · AFTER ROUND ${race.championship.round}/6`, 768, 312, 16, "#ffd94d", "left", 900);
    const top = race.standings.slice(0, 10);
    const mineIdx = race.standings.findIndex((s) => s.code === "YOU");
    const list = top.slice();
    if (mineIdx >= 10) list.push(race.standings[mineIdx]);
    list.forEach((s, i) => {
      const y = 342 + i * 27;
      const isPlayer = s.code === "YOU";
      if (isPlayer) { ctx.fillStyle = "rgba(242,183,5,0.18)"; GP.roundRect(ctx, 760, y - 12, 484, 24, 6); ctx.fill(); }
      screenText(ctx, `${race.standings.indexOf(s) + 1}. ${s.name}`, 768, y, 14, isPlayer ? "#ffd94d" : "#fff", "left", 700);
      screenText(ctx, `${s.wins}W · ${s.podiums}P`, 1080, y, 12, "#9fb4c8", "right", 600);
      screenText(ctx, `${s.points} pts`, 1236, y, 14.5, "#ffd94d", "right", 800);
    });
    const next = GP.CHAMPIONSHIP_ROUNDS[race.championship.round];
    if (next) {
      const nextDef = GP.TRACKS.find((t) => t.id === next.track);
      screenText(ctx, `Next: Round ${race.championship.round + 1} — ${nextDef.name} (${GP.conditionById(next.condition).name})`, 768, 660, 13.5, "#8ce6ff", "left", 700);
    } else {
      const champ = race.standings[0];
      screenText(ctx, `🏆 CHAMPION: ${champ.name} — ${champ.points} pts`, 768, 660, 16, "#ffd94d", "left", 900);
    }
  } else {
    screenText(ctx, "THE SEASON AWAITS", 768, 312, 16, "#ffd94d", "left", 900);
    screenText(ctx, "Championship mode strings six circuits into one", 768, 344, 14, "#c9d6e3", "left", 600);
    screenText(ctx, "title fight: Ember Coast at sunset, Glacier Pass", 768, 366, 14, "#c9d6e3", "left", 600);
    screenText(ctx, "in snow, Neon Bay at night, and a Summit finale.", 768, 388, 14, "#c9d6e3", "left", 600);
    screenText(ctx, "Points: 25-18-15-12-10-8-6-4-2-1, plus a point", 768, 420, 14, "#c9d6e3", "left", 600);
    screenText(ctx, "for the fastest lap. All 24 rivals keep score.", 768, 442, 14, "#c9d6e3", "left", 600);
    GP.CHAMPIONSHIP_ROUNDS.forEach((round, i) => {
      const def = GP.TRACKS.find((t) => t.id === round.track);
      screenText(ctx, `R${i + 1}  ${def.name} · ${GP.conditionById(round.condition).name}`, 768, 482 + i * 24, 13.5, "#8ce6ff", "left", 700);
    });
  }

  const regions = resultsLayout(w, h);
  for (const r of regions) {
    ctx.fillStyle = r.id === "next" ? "#c8433c" : "rgba(255,255,255,0.08)";
    GP.roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.2)"; ctx.stroke();
    const label = r.id === "next" ? (race.championship && race.championship.round < 6 ? "NEXT ROUND" : "RACE AGAIN") : r.id === "rematch" ? "REMATCH" : "HUB";
    screenText(ctx, label, r.x + r.w / 2, r.y + r.h / 2, 19, "#fff", "center", 900);
  }
  return regions;
}

GP.drawHub = drawHub;
GP.hubLayout = hubLayout;
GP.drawPreRace = drawPreRace;
GP.drawResults = drawResults;
GP.resultsLayout = resultsLayout;
GP.drawTrackOutline = drawTrackOutline;
