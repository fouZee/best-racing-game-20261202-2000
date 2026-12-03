// tracks.js — the 12 circuits of APEX CIRCUIT GP and the geometry that makes
// them raceable: Catmull-Rom centerlines, curvature, a computed racing line,
// named corners with severity grades, braking boards, grid slots and seeded
// scenery. Twelve shapes a driver can tell apart from one screenshot.

const ROAD_HALF_WIDTH = 5.6;        // metres from centerline to road edge
const SAMPLE_STEP = 4;              // metres between centerline samples
const KERB_WIDTH = 1.1;

// Surface grip multipliers: the same corner is a different corner on ice.
const SURFACES = {
  asphalt: { grip: 1.00, drag: 1.0, label: "Asphalt" },
  dirt:    { grip: 0.84, drag: 1.25, label: "Packed dirt" },
  ice:     { grip: 0.58, drag: 1.05, label: "Ice" },
};

// Twelve circuits. Points are the loop's control points in metres; the spline
// through them is the road. cornerNames label the detected corners in order.
const TRACKS = [
  {
    id: "ember-coast", name: "Ember Coast", country: "Sundara", surface: "asphalt", theme: "coast",
    blurb: "Cliff road over a copper sea: fast sweepers, one brave hairpin.",
    points: [[120,300],[210,190],[330,150],[470,170],[560,110],[680,150],[740,250],[700,360],[590,410],[560,510],[430,560],[300,520],[210,560],[130,460]],
    cornerNames: ["Lighthouse Sweep","Copper Bend","Cliffside","Gullwing","Harbour Hairpin","Ember Esses","Sunset Turn","Tidewater"],
  },
  {
    id: "harbor-sprint", name: "Harbor Sprint", country: "Porto Vela", surface: "asphalt", theme: "harbor",
    blurb: "Dockside sprint between cranes: two hairpins and a wall of containers.",
    points: [[150,320],[150,180],[300,140],[430,190],[430,300],[560,320],[640,220],[740,260],[720,420],[580,470],[470,420],[350,480],[230,440]],
    cornerNames: ["Crane One","Container Chicane","Drydock Hairpin","Ferry Bend","Warehouse Turn","Anchor Hairpin","Customs"],
  },
  {
    id: "pinewood-ring", name: "Pinewood Ring", country: "Nordwald", surface: "asphalt", theme: "forest",
    blurb: "Forest ring road: long fast arcs under the pines, grip everywhere.",
    points: [[140,330],[220,200],[380,140],[540,160],[660,110],[760,210],[720,340],[610,400],[620,520],[470,580],[330,540],[220,570],[150,460]],
    cornerNames: ["Pine Gate","Sawmill Sweep","Fern Hollow","Timberline","Moss Hairpin","Canopy Esses","Stag Bend"],
  },
  {
    id: "dune-runner", name: "Dune Runner", country: "Sahra", surface: "dirt", theme: "desert",
    blurb: "Desert dirt: a mile of straight, then the dunes start arguing.",
    points: [[120,300],[260,300],[420,290],[580,300],[720,240],[760,360],[640,430],[520,400],[430,500],[300,470],[200,520],[130,420]],
    cornerNames: ["Mirage Kink","Oasis Bend","Dune Crest","Caravan Turn","Salt Flat Hairpin","Scorpion Esses"],
  },
  {
    id: "glacier-pass", name: "Glacier Pass", country: "Isfjord", surface: "ice", theme: "glacier",
    blurb: "Alpine ice pass: switchbacks where braking is a rumour.",
    points: [[150,330],[200,210],[330,180],[400,280],[520,240],[600,130],[720,180],[740,320],[620,380],[560,500],[420,540],[300,470],[210,520],[150,430]],
    cornerNames: ["Frost Gate","Switchback One","Blue Ice","Crevasse Hairpin","Whiteout Bend","Summit Esses","Thaw Turn"],
  },
  {
    id: "neon-bay", name: "Neon Bay", country: "Kaito City", surface: "asphalt", theme: "neon",
    blurb: "Night street circuit: ninety-degree corners lit by signage.",
    points: [[150,300],[150,160],[320,160],[320,280],[480,280],[480,160],[660,160],[660,320],[540,420],[540,540],[360,540],[360,420],[220,420]],
    cornerNames: ["Arcade Corner","Ramen Hairpin","Neon Chicane","Bayfront","Lantern Turn","Metro Esses","Sakura Bend"],
  },
  {
    id: "canyon-run", name: "Canyon Run", country: "Red Mesa", surface: "dirt", theme: "canyon",
    blurb: "Narrow canyon dirt: thread the needle, mind the drop.",
    points: [[130,310],[230,220],[350,260],[430,170],[560,210],[640,120],[750,200],[710,330],[600,360],[620,480],[490,540],[360,490],[260,540],[160,440]],
    cornerNames: ["Slot Canyon","Echo Bend","Mesa Hairpin","Coyote Turn","Riverbed Esses","Lookout","Dust Devil"],
  },
  {
    id: "volcano-rim", name: "Volcano Rim", country: "Krakatoa Isle", surface: "asphalt", theme: "volcano",
    blurb: "Around the caldera: kerbs, cambers and one very hot apex.",
    points: [[160,320],[240,200],[380,220],[470,140],[590,190],[680,120],[760,230],[700,350],[580,330],[540,460],[410,510],[300,450],[220,520],[150,430]],
    cornerNames: ["Ash Gate","Caldera Sweep","Lava Hairpin","Sulfur Bend","Rim Esses","Obsidian Turn","Cinder Cone"],
  },
  {
    id: "farmland-loop", name: "Farmland Loop", country: "Groenveld", surface: "asphalt", theme: "farm",
    blurb: "The friendly one: a farm loop with a single rude chicane.",
    points: [[150,320],[220,190],[390,150],[560,170],[700,150],[770,280],[710,420],[560,470],[400,440],[260,500],[170,440]],
    cornerNames: ["Barn Bend","Windmill Sweep","Haybale Chicane","Irrigation Turn","Orchard Esses","Silo Hairpin"],
  },
  {
    id: "coral-cay", name: "Coral Cay", country: "Isla Brisa", surface: "asphalt", theme: "island",
    blurb: "Island lap: sea on both sides and a bridge with opinions.",
    points: [[140,300],[230,190],[370,150],[500,200],[590,120],[710,170],[750,300],[650,390],[660,500],[510,550],[380,500],[270,550],[170,450]],
    cornerNames: ["Lagoon Sweep","Bridge Kink","Palm Hairpin","Reef Bend","Trade Wind Esses","Lighthouse Turn"],
  },
  {
    id: "ironworks", name: "Ironworks GP", country: "Stahlstadt", surface: "asphalt", theme: "ironworks",
    blurb: "Steelworks technical lap: brake late, rotate early, repeat.",
    points: [[150,310],[190,190],[330,150],[420,230],[540,190],[610,290],[720,250],[740,390],[610,450],[520,380],[410,460],[290,420],[200,480],[150,400]],
    cornerNames: ["Blast Furnace","Slag Heap","Foundry Hairpin","Rail Yard","Chimney Esses","Forge Bend","Anvil Turn"],
  },
  {
    id: "summit-gp", name: "Summit Grand Prix", country: "Alpenreich", surface: "asphalt", theme: "summit",
    blurb: "The season finale: every kind of corner on one mountain.",
    points: [[120,320],[200,190],[330,230],[410,130],[540,170],[620,90],[740,150],[770,280],[670,360],[700,470],[560,540],[430,480],[330,560],[220,500],[140,430]],
    cornerNames: ["Base Camp","Eiger Sweep","Hairpin One","Hairpin Two","Cloudline","Glacier Esses","Summit Turn","Descent"],
  },
];

const THEMES = {
  coast:    { ground: "#7fb069", groundAlt: "#6da05c", road: "#3c4048", kerbA: "#e8e3d9", kerbB: "#c8433c", water: "#2e6f8e", deco: "palm",  sky: "#f6c177" },
  harbor:   { ground: "#8d99ae", groundAlt: "#7e8ca3", road: "#34373f", kerbA: "#e8e3d9", kerbB: "#2a9d8f", water: "#1d3557", deco: "crate", sky: "#a8dadc" },
  forest:   { ground: "#4a7c59", groundAlt: "#3f6d4d", road: "#3a3f47", kerbA: "#e8e3d9", kerbB: "#c8433c", water: "#38618c", deco: "pine",  sky: "#b7e4c7" },
  desert:   { ground: "#e0c084", groundAlt: "#d4ae6e", road: "#a9834f", kerbA: "#f4ead5", kerbB: "#b5651d", water: "#7fb3d5", deco: "cactus", sky: "#fdebd0" },
  glacier:  { ground: "#eaf6fb", groundAlt: "#d9edf7", road: "#bcd9ea", kerbA: "#ffffff", kerbB: "#3a86ff", water: "#8ecae6", deco: "pine",  sky: "#caf0f8" },
  neon:     { ground: "#232946", groundAlt: "#1e2138", road: "#2b2f36", kerbA: "#e8e3d9", kerbB: "#ef476f", water: "#118ab2", deco: "lamp",  sky: "#0f0f1e" },
  canyon:   { ground: "#c97b4a", groundAlt: "#b96f40", road: "#9c6b46", kerbA: "#f4ead5", kerbB: "#8c4a2f", water: "#5b8e7d", deco: "rock",  sky: "#f6bd60" },
  volcano:  { ground: "#5b4a42", groundAlt: "#4e3f38", road: "#33363d", kerbA: "#e8e3d9", kerbB: "#e76f51", water: "#264653", deco: "rock",  sky: "#f4a261" },
  farm:     { ground: "#95d5b2", groundAlt: "#84c69e", road: "#3c4048", kerbA: "#e8e3d9", kerbB: "#40916c", water: "#74c0fc", deco: "tree",  sky: "#d8f3dc" },
  island:   { ground: "#f4e3b2", groundAlt: "#ecd9a0", road: "#3c4048", kerbA: "#e8e3d9", kerbB: "#06d6a0", water: "#118ab2", deco: "palm",  sky: "#caf0f8" },
  ironworks:{ ground: "#6c757d", groundAlt: "#5f676e", road: "#2f3237", kerbA: "#e8e3d9", kerbB: "#f77f00", water: "#4361ee", deco: "crate", sky: "#adb5bd" },
  summit:   { ground: "#a3b18a", groundAlt: "#92a079", road: "#3a3f47", kerbA: "#e8e3d9", kerbB: "#c8433c", water: "#5e8b7e", deco: "pine",  sky: "#e9edc9" },
};

// Catmull-Rom through a closed loop of control points.
function catmullRomClosed(points, samplesPerSpan) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
    for (let j = 0; j < samplesPerSpan; j++) {
      const t = j / samplesPerSpan, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return out;
}

// Resample a polyline to even spacing so physics and AI can count samples.
function resampleEven(raw, step) {
  const out = [raw[0]];
  let acc = 0;
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1], b = raw[i % raw.length];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let walked = 0;
    while (acc + (segLen - walked) >= step) {
      const need = step - acc;
      walked += need;
      const t = segLen === 0 ? 0 : walked / segLen;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      acc = 0;
    }
    acc += segLen - walked;
  }
  return out;
}

function buildTrack(def, seed) {
  const dense = catmullRomClosed(def.points, 24);
  const pts = resampleEven(dense, SAMPLE_STEP);
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n], cur = pts[i], next = pts[(i + 1) % n];
    const angle = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
    samples.push({ x: cur[0], y: cur[1], angle, curvature: 0, line: 0, speedLimit: 90, dist: i * SAMPLE_STEP });
  }
  // Curvature from heading change over a short window (signed: + turns left).
  for (let i = 0; i < n; i++) {
    const a = samples[(i - 3 + n) % n].angle, b = samples[(i + 3) % n].angle;
    samples[i].curvature = GP.angleDelta(a, b) / (6 * SAMPLE_STEP);
  }
  smoothField(samples, "curvature", 2);
  // Rotate the loop so sample 0 sits mid-straight: the start line, the grid
  // and the gantry belong on a straight, with turn one properly ahead.
  const rotated = rotateToStraight(samples);
  samples.length = 0;
  samples.push(...rotated);
  samples.forEach((s, i) => { s.dist = i * SAMPLE_STEP; });
  // Racing line: lean toward the inside of the corner you are approaching,
  // then smooth until a car could actually drive it.
  for (let i = 0; i < n; i++) {
    let ahead = 0, weight = 0;
    for (let k = 0; k < 14; k++) {
      const w = 1 - k / 14;
      ahead += samples[(i + k) % n].curvature * w;
      weight += w;
    }
    samples[i].line = GP.clamp((ahead / weight) * 1400, -0.6 * ROAD_HALF_WIDTH, 0.6 * ROAD_HALF_WIDTH);
  }
  smoothField(samples, "line", 6);
  // Corner speed limits from lateral grip: v = sqrt(mu * g / |curvature|).
  const mu = 1.62 * SURFACES[def.surface].grip;
  for (const s of samples) {
    const k = Math.abs(s.curvature);
    s.speedLimit = k < 1e-4 ? 95 : Math.min(95, Math.sqrt((mu * 9.81) / k));
  }
  const corners = detectCorners(samples, def.cornerNames);
  const length = n * SAMPLE_STEP;
  // Par lap: integrate the speed limits with braking, the yardstick for gaps.
  // Par lap: a velocity profile a good driver could actually match — corner
  // limits respected, braking at 13 m/s^2 into them, accelerating out at
  // 7.5 m/s^2. Two backward/forward passes settle the profile around the loop.
  const profile = samples.map((s) => Math.min(62, s.speedLimit));
  for (let pass = 0; pass < 2; pass++) {
    for (let i = samples.length - 1; i >= 0; i--) {
      const next = profile[(i + 1) % samples.length];
      profile[i] = Math.min(profile[i], Math.sqrt(next * next + 2 * 13 * SAMPLE_STEP));
    }
    for (let i = 0; i < samples.length; i++) {
      const prev = profile[(i - 1 + samples.length) % samples.length];
      profile[i] = Math.min(profile[i], Math.sqrt(prev * prev + 2 * 7.5 * SAMPLE_STEP));
    }
  }
  let parLap = 0;
  for (let i = 0; i < samples.length; i++) {
    parLap += SAMPLE_STEP / Math.max(8, (profile[i] + profile[(i + 1) % samples.length]) / 2);
  }
  const track = {
    def, samples, corners, length, parLap,
    theme: THEMES[def.theme], surface: SURFACES[def.surface],
    bounds: trackBounds(samples), scenery: [], boards: [],
  };
  track.scenery = scatterScenery(track, GP.rngStream(seed, `scenery:${def.id}`));
  track.boards = brakingBoards(track);
  return track;
}

// The longest run of near-zero curvature is the start straight; its middle
// becomes sample 0 so the grid forms on tarmac that is not already turning.
function rotateToStraight(samples) {
  const n = samples.length;
  let bestStart = 0, bestLen = 0, runStart = 0, runLen = 0;
  for (let i = 0; i < n * 2; i++) {
    if (Math.abs(samples[i % n].curvature) < 0.004) {
      if (runLen === 0) runStart = i;
      runLen++;
      if (runLen > bestLen) { bestLen = runLen; bestStart = runStart; }
    } else runLen = 0;
  }
  const mid = (bestStart + Math.floor(bestLen / 2)) % n;
  return samples.slice(mid).concat(samples.slice(0, mid));
}

function smoothField(samples, field, passes) {  const n = samples.length;
  for (let p = 0; p < passes; p++) {
    const copy = samples.map((s) => s[field]);
    for (let i = 0; i < n; i++) {
      samples[i][field] = (copy[(i - 1 + n) % n] + copy[i] * 2 + copy[(i + 1) % n]) / 4;
    }
  }
}

// A corner is a run of samples whose curvature stays past a threshold; grade
// it by its tightest radius and give it the next name from the track's list.
function detectCorners(samples, names) {
  const n = samples.length;
  const corners = [];
  let i = 0;
  while (i < n) {
    if (Math.abs(samples[i].curvature) < 0.006) { i++; continue; }
    const start = i;
    let minRadius = Infinity, apex = i, sign = Math.sign(samples[i].curvature);
    while (i < n && Math.abs(samples[i].curvature) >= 0.004 && Math.sign(samples[i].curvature) === sign) {
      const r = 1 / Math.abs(samples[i].curvature);
      if (r < minRadius) { minRadius = r; apex = i; }
      i++;
    }
    if (i - start >= 3) {
      const severity = minRadius < 26 ? 5 : minRadius < 45 ? 4 : minRadius < 80 ? 3 : minRadius < 140 ? 2 : 1;
      corners.push({
        index: corners.length + 1, start, apex, end: i - 1, sign, minRadius, severity,
        name: names[corners.length % names.length],
        kind: severity >= 5 ? "Hairpin" : severity === 4 ? "Tight corner" : severity === 3 ? "Medium corner" : severity === 2 ? "Fast corner" : "Kink",
      });
    }
  }
  return corners;
}

// Distance boards (150 / 100 / 50) before every corner worth braking for.
function brakingBoards(track) {
  const boards = [];
  const n = track.samples.length;
  for (const corner of track.corners) {
    if (corner.severity < 3) continue;
    for (const metres of [150, 100, 50]) {
      const idx = ((corner.start - Math.round(metres / SAMPLE_STEP)) % n + n) % n;
      const s = track.samples[idx];
      const side = corner.sign > 0 ? 1 : -1;
      boards.push({
        x: s.x + Math.cos(s.angle + Math.PI / 2) * side * (ROAD_HALF_WIDTH + 2.2),
        y: s.y + Math.sin(s.angle + Math.PI / 2) * side * (ROAD_HALF_WIDTH + 2.2),
        angle: s.angle, label: String(metres),
      });
    }
  }
  return boards;
}

function trackBounds(samples) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  return { minX: minX - 60, minY: minY - 60, maxX: maxX + 60, maxY: maxY + 60 };
}

// Distance from a point to the centerline, searching near a hint sample.
function nearestSample(track, x, y, hint) {
  const n = track.samples.length;
  const center = hint == null ? 0 : ((hint % n) + n) % n;
  let best = center;
  let bestD = Infinity;
  const span = hint == null ? n : 48;
  for (let k = -span; k <= span; k++) {
    const i = ((center + k) % n + n) % n;
    const s = track.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (hint != null && bestD > 60 * 60) return nearestSample(track, x, y, null);
  const s = track.samples[best];
  const lateral = (x - s.x) * Math.cos(s.angle + Math.PI / 2) + (y - s.y) * Math.sin(s.angle + Math.PI / 2);
  return { index: best, distance: Math.sqrt(bestD), lateral };
}

// Seeded trees, rocks, crates and lamps kept clear of the road, plus a
// grandstand and billboards at the start line.
function scatterScenery(track, rng) {
  const items = [];
  const b = track.bounds;
  const tries = 900;
  for (let i = 0; i < tries && items.length < 240; i++) {
    const x = GP.rngRange(rng, b.minX, b.maxX);
    const y = GP.rngRange(rng, b.minY, b.maxY);
    const near = nearestSample(track, x, y, null);
    if (near.distance < ROAD_HALF_WIDTH + 7) continue;
    items.push({ x, y, kind: track.theme.deco, size: GP.rngRange(rng, 2.2, 4.6), tone: rng() });
  }
  const start = track.samples[0];
  const sideX = Math.cos(start.angle + Math.PI / 2), sideY = Math.sin(start.angle + Math.PI / 2);
  items.push({ x: start.x + sideX * 20, y: start.y + sideY * 20, kind: "grandstand", size: 8.5, tone: 0.5, angle: start.angle });
  items.push({ x: start.x - sideX * 17, y: start.y - sideY * 17, kind: "billboard", size: 6.5, tone: 0.2, angle: start.angle });
  // A denser band of scenery just off the road, where the camera lives.
  const n = track.samples.length;
  for (let i = 0; i < 160; i++) {
    const s = track.samples[Math.floor(rng() * n)];
    const side = rng() < 0.5 ? -1 : 1;
    const dist = GP.ROAD_HALF_WIDTH + GP.rngRange(rng, 3.5, 22);
    items.push({
      x: s.x + Math.cos(s.angle + Math.PI / 2) * side * dist,
      y: s.y + Math.sin(s.angle + Math.PI / 2) * side * dist,
      kind: track.theme.deco, size: GP.rngRange(rng, 2.0, 4.2), tone: rng(),
    });
  }
  return items;
}

// Two-wide staggered grid behind the start line; pole on the racing-line side.
function gridSlot(track, slot) {
  const n = track.samples.length;
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const back = 10 + row * 9 + col * 3;
  const idx = ((n - Math.round(back / SAMPLE_STEP)) % n + n) % n;
  const s = track.samples[idx];
  const lateral = (col === 0 ? -2.7 : 2.7) + s.line * 0.3;
  return {
    x: s.x + Math.cos(s.angle + Math.PI / 2) * lateral,
    y: s.y + Math.sin(s.angle + Math.PI / 2) * lateral,
    angle: s.angle, sample: idx, lateral,
  };
}

const TRACK_COUNT = TRACKS.length;
const totalCorners = () => TRACKS.reduce((sum, def) => sum + buildTrack(def, 1).corners.length, 0);

GP.ROAD_HALF_WIDTH = ROAD_HALF_WIDTH;
GP.SAMPLE_STEP = SAMPLE_STEP;
GP.KERB_WIDTH = KERB_WIDTH;
GP.SURFACES = SURFACES;
GP.TRACKS = TRACKS;
GP.THEMES = THEMES;
GP.TRACK_COUNT = TRACK_COUNT;
GP.buildTrack = buildTrack;
GP.nearestSample = nearestSample;
GP.gridSlot = gridSlot;
GP.totalCorners = totalCorners;
