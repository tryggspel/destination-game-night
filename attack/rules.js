export const TEAM_COLORS = ['#ffc056', '#77c9ff', '#ff8594', '#91e5a5'];
export const ROLES = [
  { title: 'Spelfördelare', prompt: 'Var slår ni passningen?', verb: 'PASSNING' },
  { title: 'Försvarare', prompt: 'Vilken väg stänger ni?', verb: 'BRYTNING' },
  { title: 'Anfallare', prompt: 'Var placerar ni skottet?', verb: 'SKOTT' },
  { title: 'Målvakt', prompt: 'Vilket hörn täcker ni?', verb: 'RÄDDNING' },
];
export const LANES = ['Vänster', 'Mitten', 'Höger'];
export const DECISION_MS = 15_000;
export const REPLAY_MS = 4_000;
export const ROUND_COUNT = 4;

export function createMatch(names = []) {
  return {
    teams: TEAM_COLORS.map((color, id) => ({
      id, color, name: String(names[id] || 'Lag ' + (id + 1)).trim().slice(0, 24) || 'Lag ' + (id + 1),
      score: 0,
    })),
    phase: 'lobby', round: -1, picks: {}, replay: null, deadline: null,
  };
}

export const roleIndex = (id, round) => (id - round + ROUND_COUNT) % ROUND_COUNT;

export function startRound(match, now, timed = true) {
  if (!['lobby', 'replay'].includes(match.phase)) return false;
  match.round++;
  match.picks = {};
  match.replay = null;
  match.phase = match.round < ROUND_COUNT ? 'turn' : 'finished';
  match.deadline = match.phase === 'turn' && timed ? now + DECISION_MS : null;
  return true;
}

export function lockPick(match, id, lane, round, now) {
  if (match.phase !== 'turn' || match.round !== round || !match.teams[id] ||
      !Number.isInteger(id) || !Number.isInteger(lane) || !LANES[lane] ||
      Object.hasOwn(match.picks, id) || (match.deadline !== null && now >= match.deadline)) return false;
  match.picks[id] = lane;
  return true;
}

export function resolveRound(match, now) {
  if (match.phase !== 'turn' ||
      (Object.keys(match.picks).length < ROUND_COUNT && (match.deadline === null || now < match.deadline))) return false;
  const [passer, defender, shooter, keeper] = match.teams.map((_, i) => (match.round+i)%ROUND_COUNT);
  const [pass, block, shot, save] = [passer, defender, shooter, keeper].map(id => match.picks[id] ?? null);
  let result = 'miss';
  const award = {};
  if (pass !== null && pass === block) {
    result = 'block';
    award[defender] = 2;
  } else if (pass !== null && shot !== null) {
    if (shot === save) {
      result = 'save';
      award[keeper] = 2;
    } else {
      result = 'goal';
      award[passer] = 1;
      award[shooter] = 2;
    }
  }
  for (const team of match.teams) team.score += award[team.id] || 0;
  match.phase = 'replay';
  match.deadline = now + REPLAY_MS;
  match.replay = { result, pass, block, shot, save, award };
  return true;
}

export function publicView(match, now) {
  const {picks, ...visible} = match;
  return { ...visible, locked: Object.keys(picks).map(Number), now };
}
