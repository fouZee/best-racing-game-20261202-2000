// weather.js — the 6 conditions of APEX CIRCUIT GP. A condition is not a
// filter: it changes grip, braking, visibility and what the road looks like,
// from a copper sunset to a headlights-only night race in the rain's cousin.

const CONDITIONS = [
  { id: "day",    name: "Midday",  grip: 1.00, light: 1.00, tint: "rgba(255,255,255,0)",    rain: 0, snow: 0, fog: 0, headlights: false, blurb: "Full grip, full sun." },
  { id: "sunset", name: "Sunset",  grip: 1.00, light: 0.92, tint: "rgba(255,140,60,0.10)",  rain: 0, snow: 0, fog: 0, headlights: false, blurb: "Golden hour, long shadows." },
  { id: "night",  name: "Night",   grip: 1.00, light: 0.34, tint: "rgba(10,16,48,0.42)",    rain: 0, snow: 0, fog: 0, headlights: true,  blurb: "Headlights and brake lights only." },
  { id: "rain",   name: "Rain",    grip: 0.80, light: 0.78, tint: "rgba(70,100,140,0.16)",  rain: 1, snow: 0, fog: 0.25, headlights: true, blurb: "Spray, puddles, longer braking." },
  { id: "snow",   name: "Snowfall",grip: 0.72, light: 0.88, tint: "rgba(220,235,255,0.12)", rain: 0, snow: 1, fog: 0.35, headlights: true, blurb: "Falling snow over a slick road." },
  { id: "fog",    name: "Fog",     grip: 0.96, light: 0.70, tint: "rgba(200,205,210,0.30)", rain: 0, snow: 0, fog: 1, headlights: true,  blurb: "Brake boards appear late. Trust them." },
];

const CONDITION_COUNT = CONDITIONS.length;

function conditionById(id) { return CONDITIONS.find((c) => c.id === id) || CONDITIONS[0]; }

// Effective grip for a car: surface × condition × tyre temperature proxy.
function effectiveGrip(surfaceGrip, condition, carGrip) {
  return surfaceGrip * condition.grip * carGrip;
}

GP.CONDITIONS = CONDITIONS;
GP.CONDITION_COUNT = CONDITION_COUNT;
GP.conditionById = conditionById;
GP.effectiveGrip = effectiveGrip;
