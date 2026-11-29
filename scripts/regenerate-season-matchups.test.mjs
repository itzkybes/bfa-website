import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWeekRows, getLatestFinalizedWeek } from './regenerate-season-matchups.mjs';

const rosterMap = {
  '1': { team_name: 'Team One', owner_name: 'Owner One' },
  '2': { team_name: 'Team Two', owner_name: 'Owner Two' },
};

function makeEntry(rosterId, overrides = {}) {
  return {
    matchup_id: 1,
    roster_id: rosterId,
    starters: [`player-${rosterId}-1`, `player-${rosterId}-2`],
    starters_points: [12.5, 7.5],
    ...overrides,
  };
}

function generate(raw, options = {}) {
  return buildWeekRows(raw, {
    week: 5,
    completedThroughWeek: 5,
    rosterMap,
    ...options,
  });
}

test('full-season and one-week generation share the same Sleeper score precedence', () => {
  const raw = [
    makeEntry('1', { custom_points: 105.25, points: 99.5 }),
    makeEntry('2', { points: 88.75 }),
  ];

  const { rows } = generate(raw);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].teamAScore, 105.25);
  assert.equal(rows[0].teamBScore, 88.75);
  assert.equal(rows[0].teamA.name, 'Team One');
  assert.deepEqual(rows[0].teamA.starters, ['player-1-1', 'player-1-2']);
  assert.deepEqual(rows[0].teamA.starters_points, [12.5, 7.5]);
});

test('existing saved totals are preserved by default, matching full-season mode', () => {
  const previousRows = [{
    matchup_id: 1,
    teamAScore: 262.18,
    teamBScore: 77.77,
  }];
  const raw = [
    makeEntry('1', { custom_points: 105.25 }),
    makeEntry('2', { points: 88.75 }),
  ];

  const { rows } = generate(raw, { previousRows });
  assert.equal(rows[0].teamAScore, 262.18);
  assert.equal(rows[0].teamBScore, 77.77);
});

test('diagnostic refresh can ignore saved totals for the requested week', () => {
  const previousRows = [{
    matchup_id: 1,
    teamAScore: 262.18,
    teamBScore: 77.77,
  }];
  const raw = [
    makeEntry('1', { custom_points: 105.25 }),
    makeEntry('2', { points: 88.75 }),
  ];

  const { rows } = generate(raw, {
    previousRows,
    preservePreviousScores: false,
  });
  assert.equal(rows[0].teamAScore, 105.25);
  assert.equal(rows[0].teamBScore, 88.75);
});

test('starter-point fallback and unmatched saved matchups behave the same for either mode', () => {
  const unmatchedPrevious = { matchup_id: 2, week: 5, teamAScore: 10, teamBScore: 11 };
  const raw = [
    makeEntry('1'),
    makeEntry('2', { starters_points: [4.25, 3.5] }),
  ];

  const { rows, teamTotalsFromSleeper, teamTotalsFromStarterFallback } = generate(raw, {
    previousRows: [unmatchedPrevious],
  });

  assert.equal(rows[0].teamAScore, 20);
  assert.equal(rows[0].teamBScore, 7.75);
  assert.equal(rows[1], unmatchedPrevious);
  assert.equal(teamTotalsFromSleeper, 0);
  assert.equal(teamTotalsFromStarterFallback, 2);
});

test('incomplete API matchups do not count as rebuilt matchups', () => {
  const { rows, rebuiltMatchups } = generate(
    [makeEntry('1')],
    { previousRows: [{ matchup_id: 2, week: 5 }] },
  );

  assert.equal(rebuiltMatchups, 0);
  assert.deepEqual(rows, [{ matchup_id: 2, week: 5 }]);
});

test('the latest completed week is held for one additional fantasy week', () => {
  const format = { playoffEnd: 21 };

  // If Sleeper has moved to week 6, week 5 just ended and is still held back.
  assert.equal(getLatestFinalizedWeek({ status: 'in_season', current_leg: 6 }, format), 4);

  // Once Sleeper has moved to week 7, week 5 has had a full extra week to settle.
  assert.equal(getLatestFinalizedWeek({ status: 'in_season', current_leg: 7 }, format), 5);
});

test('completed seasons expose the final configured week for explicit manual refreshes', () => {
  const format = { playoffEnd: 21 };
  assert.equal(getLatestFinalizedWeek({ status: 'complete', current_leg: 21 }, format), 21);
});

test('unknown or too-early Sleeper legs do not make a week eligible', () => {
  const format = { playoffEnd: 21 };
  assert.equal(getLatestFinalizedWeek({ status: 'in_season', current_leg: 2 }, format), 0);
  assert.equal(getLatestFinalizedWeek({ status: 'in_season', current_leg: null }, format), 0);
});
