// src/lib/utils/scoringLabels.js
//
// Sleeper exposes scoring settings as short keys (pts, reb, ast, ...) but
// only the keys are stable — labels and groupings are something we own
// here so the Rules page never has to guess.

/** Pretty label for one Sleeper scoring key. Falls back to the raw key. */
export function labelForScoringKey(key) {
  return LABELS[key] || key.replace(/_/g, ' ');
}

/** Bucket BFA scoring keys into the order managers usually encounter them. */
export function groupForScoringKey(key) {
  if (COMMON_EVENTS.has(key)) return 'common';
  if (BONUSES.has(key) || key.startsWith('bonus_')) return 'bonuses';
  if (RARE_FOULS.has(key)) return 'rare';
  return 'other';
}

/** Common box-score events lead, followed by milestone bonuses and rare fouls. */
export const GROUP_ORDER = ['common', 'bonuses', 'rare', 'other'];

/** Pretty heading for one group. */
export const GROUP_LABELS = {
  common: 'Common Box-Score Events',
  bonuses: 'Milestone Bonuses',
  rare: 'Rare Foul Events',
  other: 'Other',
};

/**
 * Canonical BFA scoring values displayed on the Rules page.
 * These are documentation values; the live league's scoring engine remains
 * configured in Sleeper.
 */
export const BFA_SCORING_RULES = [
  // Common box-score events, ordered roughly from most frequent to less frequent.
  { key: 'pts', value: 0.7 },
  { key: 'reb', value: 1 },
  { key: 'ast', value: 1 },
  { key: 'fgm', value: 0.25 },
  { key: 'tpm', value: 0.5 },
  { key: 'to', value: -1.5 },
  { key: 'pf', value: -0.25 },
  { key: 'ftmi', value: -0.05 },
  { key: 'stl', value: 2 },
  { key: 'blk', value: 2 },
  // Milestone bonuses, from more attainable to rarer thresholds.
  { key: 'dd', value: 2 },
  { key: 'bonus_pt_40p', value: 2 },
  { key: 'td', value: 3 },
  { key: 'bonus_pt_50p', value: 3 },
  { key: 'bonus_reb_20p', value: 4 },
  { key: 'bonus_ast_14p', value: 4 },
  // Rare foul events.
  { key: 'tf', value: 0.69 },
  { key: 'ff', value: -1 }
];

// ─── internals ──────────────────────────────────────────────────────────

const LABELS = {
  // Basics
  pts: 'Points Scored',
  reb: 'Rebound',
  oreb: 'Offensive Rebound',
  dreb: 'Defensive Rebound',
  ast: 'Assist',
  stl: 'Steal',
  blk: 'Block',
  to: 'Turnover',
  // Shooting
  fgm: 'Field Goal Made',
  fga: 'Field Goal Attempt',
  fgmi: 'Field Goal Missed',
  ftm: 'Free Throw Made',
  fta: 'Free Throw Attempt',
  ftmi: 'Free Throw Missed',
  tpm: '3-Pointer Made',
  tpa: '3-Pointer Attempt',
  tpmi: '3-Pointer Missed',
  // Penalties
  pf: 'Personal Foul',
  tf: 'Technical Foul',
  ff: 'Flagrant Foul',
  // Bonuses
  dd: 'Double-Double',
  td: 'Triple-Double',
  qd: 'Quadruple-Double',
  bonus_pt_40p: '40+ Point Game',
  bonus_pt_50p: '50+ Point Game',
  bonus_reb_20p: '20+ Rebound Game',
  bonus_ast_14p: '14+ Assist Game',
  bonus_ast_15p: '15+ Assist Game',
  bonus_blk_10p: '10+ Block Game',
  bonus_stl_10p: '10+ Steal Game',
  // Other
  sp: 'Game Start',
  min: 'Minute Played',
  gp: 'Game Played',
};

const COMMON_EVENTS = new Set([
  'pts', 'reb', 'oreb', 'dreb', 'ast', 'fgm', 'tpm', 'to', 'pf', 'ftmi', 'stl', 'blk'
]);
const BONUSES = new Set(['dd', 'td', 'qd']);
const RARE_FOULS = new Set(['tf', 'ff']);
