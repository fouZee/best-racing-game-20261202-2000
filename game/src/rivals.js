// rivals.js — the 24 rival racers of APEX CIRCUIT GP. Every rival has a name,
// a nation, a home car and three driving traits (skill, aggression,
// consistency) that the AI turns into braking points, overtakes and mistakes.
// Twelve cars start each race: you plus eleven of these twenty-four.

const RIVAL_RACERS = [
  { name: "Mikael Strand",  code: "STR", nation: "NOR", skill: 0.985, aggression: 0.55, consistency: 0.96, car: "apex-f1",   paint: 1 },
  { name: "Yuki Tanaka",    code: "TAN", nation: "JPN", skill: 0.978, aggression: 0.72, consistency: 0.90, car: "prototype", paint: 7 },
  { name: "Sofia Marino",   code: "MAR", nation: "ITA", skill: 0.972, aggression: 0.64, consistency: 0.93, car: "gt-coupe",  paint: 0 },
  { name: "Diego Fuentes",  code: "FUE", nation: "ESP", skill: 0.965, aggression: 0.88, consistency: 0.82, car: "drift",     paint: 5 },
  { name: "Anya Petrova",   code: "PET", nation: "UKR", skill: 0.958, aggression: 0.48, consistency: 0.95, car: "apex-f1",   paint: 6 },
  { name: "Lars Johansson", code: "JOH", nation: "SWE", skill: 0.951, aggression: 0.60, consistency: 0.91, car: "rally",     paint: 2 },
  { name: "Priya Nair",     code: "NAI", nation: "IND", skill: 0.947, aggression: 0.52, consistency: 0.94, car: "prototype", paint: 4 },
  { name: "Tomás Rivera",   code: "RIV", nation: "MEX", skill: 0.940, aggression: 0.81, consistency: 0.80, car: "muscle",    paint: 11 },
  { name: "Elise Dubois",   code: "DUB", nation: "FRA", skill: 0.936, aggression: 0.58, consistency: 0.92, car: "gt-coupe",  paint: 9 },
  { name: "Kenji Mori",     code: "MOR", nation: "JPN", skill: 0.931, aggression: 0.66, consistency: 0.88, car: "drift",     paint: 3 },
  { name: "Zara Ahmed",     code: "AHM", nation: "EGY", skill: 0.927, aggression: 0.74, consistency: 0.85, car: "apex-f1",   paint: 10 },
  { name: "Finn O'Connell", code: "OCO", nation: "IRL", skill: 0.921, aggression: 0.79, consistency: 0.78, car: "rally",     paint: 3 },
  { name: "Greta Lindqvist",code: "LIN", nation: "SWE", skill: 0.918, aggression: 0.44, consistency: 0.93, car: "gt-coupe",  paint: 6 },
  { name: "Mateo Rossi",    code: "ROS", nation: "ITA", skill: 0.913, aggression: 0.83, consistency: 0.76, car: "muscle",    paint: 0 },
  { name: "Hana Kim",       code: "KIM", nation: "KOR", skill: 0.909, aggression: 0.62, consistency: 0.89, car: "prototype", paint: 8 },
  { name: "Omar Haddad",    code: "HAD", nation: "LBN", skill: 0.904, aggression: 0.70, consistency: 0.84, car: "drift",     paint: 4 },
  { name: "Ivy Chen",       code: "CHE", nation: "TWN", skill: 0.899, aggression: 0.57, consistency: 0.90, car: "kart",      paint: 7 },
  { name: "Bruno Silva",    code: "SIL", nation: "BRA", skill: 0.894, aggression: 0.86, consistency: 0.73, car: "muscle",    paint: 2 },
  { name: "Nadia Benali",   code: "BEN", nation: "MAR", skill: 0.889, aggression: 0.63, consistency: 0.87, car: "rally",     paint: 5 },
  { name: "Viktor Horvat",  code: "HOR", nation: "HRV", skill: 0.884, aggression: 0.68, consistency: 0.83, car: "gt-coupe",  paint: 8 },
  { name: "Aiko Sato",      code: "SAT", nation: "JPN", skill: 0.879, aggression: 0.51, consistency: 0.91, car: "kart",      paint: 9 },
  { name: "Leo Fischer",    code: "FIS", nation: "GER", skill: 0.874, aggression: 0.59, consistency: 0.86, car: "prototype", paint: 1 },
  { name: "Maya Okafor",    code: "OKA", nation: "NGA", skill: 0.869, aggression: 0.77, consistency: 0.79, car: "buggy",     paint: 10 },
  { name: "Rudi Santoso",   code: "SAN", nation: "IDN", skill: 0.864, aggression: 0.65, consistency: 0.84, car: "rally",     paint: 11 },
];

const RIVAL_COUNT = RIVAL_RACERS.length;
const FIELD_SIZE = 12;   // you plus eleven rivals on every grid

// Draw this race's eleven rivals from the roster, seeded so the same seed
// always brings the same field. Championship rounds keep one fixed field.
function drawField(seed, keepOrder) {
  const rng = GP.rngStream(seed, "field");
  const order = keepOrder ? RIVAL_RACERS.slice() : GP.rngShuffle(rng, RIVAL_RACERS);
  return order.slice(0, FIELD_SIZE - 1);
}

// A rival's pace on this surface: rally and buggy drivers gain on loose
// ground, open-wheel drivers pay for it. Keeps the field honest per track.
function rivalSurfacePace(rival, surfaceId) {
  if (surfaceId === "asphalt") return 1;
  const loose = { rally: 1.045, buggy: 1.04, drift: 1.02, kart: 0.99, "gt-coupe": 0.985, coupe: 0.985, muscle: 0.97, prototype: 0.965, "apex-f1": 0.94 };
  return loose[rival.car] || 1;
}

GP.RIVAL_RACERS = RIVAL_RACERS;
GP.RIVAL_COUNT = RIVAL_COUNT;
GP.FIELD_SIZE = FIELD_SIZE;
GP.drawField = drawField;
GP.rivalSurfacePace = rivalSurfacePace;
