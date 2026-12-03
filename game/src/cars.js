// cars.js — the 8 cars of APEX CIRCUIT GP. Each model is a silhouette you can
// tell apart at speed (open-wheel, GT coupe, rally hatch, muscle, prototype,
// kart, drift coupe, buggy) with its own top speed, acceleration, grip and
// drift character, plus a 12-paint palette for the field.

const CAR_MODELS = [
  { id: "apex-f1",   name: "Apex F1",       shape: "openwheel", topSpeed: 64, accel: 15.5, grip: 1.18, drift: 0.55, length: 5.2, width: 2.0, blurb: "Downforce monster: fastest everywhere, hates dirt." },
  { id: "gt-coupe",  name: "Vantage GT",    shape: "gt",        topSpeed: 60, accel: 13.0, grip: 1.06, drift: 0.75, length: 4.7, width: 2.0, blurb: "Balanced grand tourer, kind to beginners." },
  { id: "rally",     name: "Rally Hatch",   shape: "hatch",     topSpeed: 55, accel: 12.5, grip: 1.02, drift: 1.25, length: 4.2, width: 1.9, blurb: "Loose and happy: built for dirt and ice." },
  { id: "muscle",    name: "V8 Muscle",     shape: "muscle",    topSpeed: 62, accel: 14.5, grip: 0.92, drift: 1.10, length: 4.9, width: 2.05, blurb: "All engine, some steering. Point and pray." },
  { id: "prototype", name: "LM Prototype",  shape: "proto",     topSpeed: 63, accel: 14.0, grip: 1.12, drift: 0.65, length: 4.8, width: 2.0, blurb: "Endurance aero: planted at any speed." },
  { id: "kart",      name: "Kart X",        shape: "kart",      topSpeed: 48, accel: 11.0, grip: 1.22, drift: 0.85, length: 2.6, width: 1.5, blurb: "Tiny, twitchy, impossible to unsettle." },
  { id: "drift",     name: "Drift Coupe",   shape: "coupe",     topSpeed: 58, accel: 13.5, grip: 0.98, drift: 1.45, length: 4.5, width: 1.95, blurb: "Sideways is a gear. Nitro loves a slide." },
  { id: "buggy",     name: "Dune Buggy",    shape: "buggy",     topSpeed: 52, accel: 12.0, grip: 0.95, drift: 1.05, length: 3.6, width: 1.9, blurb: "Long travel, short temper: eats rough ground." },
];

const CAR_PAINTS = [
  { name: "Ember Red", body: "#d64541", accent: "#f6e8ea" },
  { name: "Cobalt", body: "#2f6fd0", accent: "#dceeff" },
  { name: "Solar", body: "#f2b705", accent: "#3b2f0b" },
  { name: "Viper Green", body: "#2ea86a", accent: "#e6f7ec" },
  { name: "Violet Haze", body: "#7b5ea7", accent: "#f0e9ff" },
  { name: "Tangerine", body: "#ef7d1a", accent: "#fff3e2" },
  { name: "Glacier", body: "#7fd4e6", accent: "#173a45" },
  { name: "Magenta", body: "#d6336c", accent: "#ffe3ee" },
  { name: "Graphite", body: "#4b5563", accent: "#f3f4f6" },
  { name: "Ivory", body: "#ece5d3", accent: "#7a6a45" },
  { name: "Teal Storm", body: "#0f766e", accent: "#ccfbf1" },
  { name: "Crimson", body: "#9f1239", accent: "#ffe4e6" },
];

const CAR_COUNT = CAR_MODELS.length;
const PAINT_COUNT = CAR_PAINTS.length;

// Stat bars for the car-select screen, 0..1 against the fastest model.
function carStatBars(model) {
  return {
    speed: model.topSpeed / 64,
    accel: model.accel / 15.5,
    grip: model.grip / 1.22,
    drift: model.drift / 1.45,
  };
}

// Draw one car from above, facing +x, centred on the origin. Silhouette first:
// wings, cabins and wheels differ per model so the field reads at a glance.
function drawCarBody(ctx, model, paint, opts = {}) {
  const L = model.length, W = model.width;
  const body = paint.body, accent = paint.accent;
  ctx.save();
  if (opts.ghost) ctx.globalAlpha = 0.45;
  // shadow
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  roundRect(ctx, -L / 2 + 0.18, -W / 2 + 0.3, L, W, 0.5); ctx.fill();
  // wheels
  ctx.fillStyle = "#15171c";
  const ww = model.shape === "kart" ? 0.34 : 0.42, wl = model.shape === "kart" ? 0.55 : 0.8;
  for (const [wx, wy] of [[L * 0.32, -W / 2], [L * 0.32, W / 2], [-L * 0.34, -W / 2], [-L * 0.34, W / 2]]) {
    roundRect(ctx, wx - wl / 2, wy - ww / 2, wl, ww, 0.12); ctx.fill();
  }
  ctx.fillStyle = body;
  if (model.shape === "openwheel") {
    roundRect(ctx, -L / 2, -W * 0.18, L * 0.94, W * 0.36, 0.3); ctx.fill();           // nose + spine
    roundRect(ctx, -L * 0.28, -W * 0.34, L * 0.4, W * 0.68, 0.3); ctx.fill();          // sidepods
    ctx.fillStyle = accent;
    roundRect(ctx, L * 0.42, -W * 0.55, 0.28, W * 1.1, 0.1); ctx.fill();               // front wing
    roundRect(ctx, -L / 2 - 0.1, -W * 0.5, 0.3, W, 0.1); ctx.fill();                   // rear wing
    ctx.fillStyle = "#20242c";
    roundRect(ctx, -L * 0.05, -W * 0.16, L * 0.22, W * 0.32, 0.2); ctx.fill();         // cockpit
  } else if (model.shape === "proto") {
    roundRect(ctx, -L / 2, -W / 2, L, W, 0.55); ctx.fill();
    ctx.fillStyle = accent;
    roundRect(ctx, -L / 2, -W * 0.12, L, W * 0.24, 0.1); ctx.fill();                   // centre stripe
    roundRect(ctx, -L / 2 - 0.08, -W * 0.52, 0.26, W * 1.04, 0.08); ctx.fill();        // rear wing
    ctx.fillStyle = "#20242c";
    roundRect(ctx, -L * 0.12, -W * 0.3, L * 0.3, W * 0.6, 0.3); ctx.fill();            // canopy
  } else if (model.shape === "kart") {
    roundRect(ctx, -L / 2, -W * 0.32, L * 0.9, W * 0.64, 0.3); ctx.fill();
    ctx.fillStyle = accent;
    roundRect(ctx, L * 0.18, -W * 0.3, L * 0.3, W * 0.6, 0.2); ctx.fill();             // nose cone
    ctx.fillStyle = "#20242c";
    roundRect(ctx, -L * 0.3, -W * 0.28, L * 0.3, W * 0.56, 0.2); ctx.fill();           // seat
  } else if (model.shape === "buggy") {
    roundRect(ctx, -L / 2, -W * 0.4, L, W * 0.8, 0.35); ctx.fill();
    ctx.strokeStyle = "#20242c"; ctx.lineWidth = 0.14;
    ctx.strokeRect(-L * 0.22, -W * 0.3, L * 0.36, W * 0.6);                           // roll cage
    ctx.fillStyle = accent;
    roundRect(ctx, L * 0.3, -W * 0.34, L * 0.2, W * 0.68, 0.15); ctx.fill();           // nose plate
  } else {
    // gt / hatch / muscle / coupe: full body, cabin, spoiler by flavour
    roundRect(ctx, -L / 2, -W / 2, L, W, model.shape === "muscle" ? 0.28 : 0.5); ctx.fill();
    ctx.fillStyle = accent;
    if (model.shape === "muscle") {
      roundRect(ctx, -L * 0.05, -W * 0.14, L * 0.42, W * 0.28, 0.1); ctx.fill();       // hood scoop stripe
    } else {
      roundRect(ctx, -L / 2, -W * 0.1, L, W * 0.2, 0.08); ctx.fill();                  // racing stripe
    }
    ctx.fillStyle = "#20242c";
    const cabinX = model.shape === "hatch" ? -L * 0.3 : -L * 0.16;
    roundRect(ctx, cabinX, -W * 0.34, L * 0.34, W * 0.68, 0.25); ctx.fill();           // cabin
    ctx.fillStyle = body;
    if (model.shape === "gt" || model.shape === "coupe") {
      roundRect(ctx, -L / 2 - 0.06, -W * 0.5, 0.24, W, 0.08); ctx.fill();              // spoiler
    }
  }
  // headlights
  ctx.fillStyle = "rgba(255,244,180,0.95)";
  ctx.beginPath(); ctx.arc(L / 2 - 0.12, -W * 0.3, 0.13, 0, GP.TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(L / 2 - 0.12, W * 0.3, 0.13, 0, GP.TAU); ctx.fill();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

GP.CAR_MODELS = CAR_MODELS;
GP.CAR_PAINTS = CAR_PAINTS;
GP.CAR_COUNT = CAR_COUNT;
GP.PAINT_COUNT = PAINT_COUNT;
GP.carStatBars = carStatBars;
GP.drawCarBody = drawCarBody;
GP.roundRect = roundRect;
