// modes.js — the 6 race modes of APEX CIRCUIT GP and the championship that
// ties them together: a 6-round season over six circuits, points for the top
// ten, and a standings table that remembers every round.

const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];   // P1..P10
const FASTEST_LAP_BONUS = 1;

const RACE_MODES = [
  { id: "grand-prix",  name: "Grand Prix",  laps: 3, field: true,  blurb: "Three laps, twelve cars, no excuses." },
  { id: "sprint",      name: "Sprint",      laps: 1, field: true,  blurb: "One lap. The start is the race." },
  { id: "endurance",   name: "Endurance",   laps: 8, field: true,  blurb: "Eight laps of traffic, tyres and nerve." },
  { id: "time-trial",  name: "Time Trial",  laps: 99, field: false, blurb: "You, the clock, and your own ghost." },
  { id: "championship",name: "Championship",laps: 3, field: true,  blurb: "Six rounds, one trophy. Points decide." },
  { id: "knockout",    name: "Knockout",    laps: 9, field: true,  blurb: "Last place is eliminated every lap." },
];

const MODE_COUNT = RACE_MODES.length;

// The championship calendar: six rounds chosen for contrast, finale at Summit.
const CHAMPIONSHIP_ROUNDS = [
  { track: "ember-coast",  condition: "sunset" },
  { track: "pinewood-ring",condition: "day" },
  { track: "glacier-pass", condition: "snow" },
  { track: "neon-bay",     condition: "night" },
  { track: "canyon-run",   condition: "rain" },
  { track: "summit-gp",    condition: "day" },
];

function modeById(id) { return RACE_MODES.find((m) => m.id === id) || RACE_MODES[0]; }
function pointsFor(position) { return position >= 1 && position <= POINTS_TABLE.length ? POINTS_TABLE[position - 1] : 0; }

// A fresh championship: every roster driver starts on zero, wins break ties.
function newChampionship(playerName) {
  const table = new Map();
  table.set("YOU", { code: "YOU", name: playerName, points: 0, wins: 0, podiums: 0, bestLapPoints: 0 });
  for (const r of GP.RIVAL_RACERS) {
    table.set(r.code, { code: r.code, name: r.name, points: 0, wins: 0, podiums: 0, bestLapPoints: 0 });
  }
  return { round: 0, table, history: [] };
}

// Bank one round's results into the standings; returns the sorted table.
function applyChampionshipRound(champ, results, fastestLapCode) {
  for (const row of results) {
    const entry = champ.table.get(row.code);
    if (!entry) continue;
    entry.points += pointsFor(row.position);
    if (row.position === 1) entry.wins++;
    if (row.position <= 3) entry.podiums++;
    if (row.code === fastestLapCode) { entry.points += FASTEST_LAP_BONUS; entry.bestLapPoints += FASTEST_LAP_BONUS; }
  }
  champ.history.push(results.map((r) => ({ code: r.code, position: r.position })));
  champ.round++;
  return championshipStandings(champ);
}

function championshipStandings(champ) {
  return [...champ.table.values()].sort((a, b) =>
    b.points - a.points || b.wins - a.wins || b.podiums - a.podiums || a.name.localeCompare(b.name));
}

GP.POINTS_TABLE = POINTS_TABLE;
GP.FASTEST_LAP_BONUS = FASTEST_LAP_BONUS;
GP.RACE_MODES = RACE_MODES;
GP.MODE_COUNT = MODE_COUNT;
GP.CHAMPIONSHIP_ROUNDS = CHAMPIONSHIP_ROUNDS;
GP.modeById = modeById;
GP.pointsFor = pointsFor;
GP.newChampionship = newChampionship;
GP.applyChampionshipRound = applyChampionshipRound;
GP.championshipStandings = championshipStandings;
