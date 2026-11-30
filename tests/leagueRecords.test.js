import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLeagueRecordBook } from '../src/lib/compute/leagueRecords.js';

const rosterMap = {
  '1': { team_name: 'Badgers', owner_name: 'Alex' },
  '2': { team_name: 'Wolves', owner_name: 'Blair' },
  '3': { team_name: 'Hawks', owner_name: 'Casey' },
  '4': { team_name: 'Foxes', owner_name: 'Drew' },
};

test('record book separates regular season and seeded playoff weekly scores', () => {
  const records = buildLeagueRecordBook([{
    season: '2025',
    seasonStatus: 'complete',
    playoffStart: 20,
    playoffEnd: 22,
    completedThroughWeek: 22,
    rosterMap,
    regularStandings: [
      { rosterId: '1', team_name: 'Badgers', wins: 15, losses: 4, pf: 2100 },
      { rosterId: '2', team_name: 'Wolves', wins: 12, losses: 7, pf: 1980 },
    ],
    collectedMatchups: {
      19: [
        { roster_id: '1', matchup_id: 1, __final_score: 150 },
        { roster_id: '2', matchup_id: 1, __final_score: 120 },
      ],
      20: [
        { roster_id: '3', matchup_id: 9, __final_score: 350 },
        { roster_id: '4', matchup_id: 9, __final_score: 325 },
      ],
    },
    playoffMatchups: {
      20: [
        { roster_id: '1', matchup_id: 2, __final_score: 180 },
        { roster_id: '2', matchup_id: 2, __final_score: 175 },
      ],
    },
  }]);

  assert.equal(records.highestRegularWeek[0].points, 150);
  assert.equal(records.highestRegularWeek[0].team, 'Badgers');
  assert.equal(records.highestPlayoffWeek[0].points, 180);
  assert.equal(records.highestPlayoffWeek.length, 2);
  assert.equal(records.largestRegularMargins[0].margin, 30);
  assert.equal(records.highestCombinedRegular[0].combined, 270);
  assert.equal(records.mostRegularSeasonWins[0].wins, 15);
  assert.equal(records.mostRegularSeasonPoints[0].pf, 2100);
});

test('custom_points and points are team-total fallbacks; starter points are never added', () => {
  const records = buildLeagueRecordBook([{
    season: '2024',
    seasonStatus: 'complete',
    playoffStart: 21,
    playoffEnd: 23,
    completedThroughWeek: 23,
    rosterMap,
    collectedMatchups: {
      1: [
        { roster_id: '1', matchup_id: 1, custom_points: 88, points: 77, starters_points: [100] },
        { roster_id: '2', matchup_id: 1, points: 75, starters_points: [40, 35] },
      ],
      2: [
        { roster_id: '3', matchup_id: 2, starters_points: [99] },
        { roster_id: '4', matchup_id: 2, starters_points: [50] },
      ],
    },
  }]);

  assert.equal(records.highestRegularWeek[0].points, 88);
  assert.equal(records.highestRegularWeek[1].points, 75);
  assert.equal(records.highestCombinedRegular[0].combined, 163);
  assert.equal(records.highestRegularWeek.length, 2);
});

test('incomplete regular seasons are excluded from single-season standings records', () => {
  const records = buildLeagueRecordBook([{
    season: '2026',
    seasonStatus: 'in_season',
    playoffStart: 19,
    playoffEnd: 21,
    completedThroughWeek: 12,
    rosterMap,
    regularStandings: [
      { rosterId: '1', wins: 12, losses: 0, pf: 1200 },
    ],
  }]);

  assert.deepEqual(records.mostRegularSeasonWins, []);
  assert.deepEqual(records.mostRegularSeasonPoints, []);
});

test('incomplete brackets do not fabricate champions and unmatched or unscored entries are ignored', () => {
  const records = buildLeagueRecordBook([{
    season: '2026',
    seasonStatus: 'complete',
    playoffStart: 19,
    playoffEnd: 21,
    completedThroughWeek: 21,
    rosterMap,
    bracketComplete: false,
    bracketChampionId: '1',
    collectedMatchups: {
      1: [{ roster_id: '1', matchup_id: 7, points: 99 }],
      2: [
        { roster_id: '1', matchup_id: 8, points: 0, starters_points: [25] },
        { roster_id: '2', matchup_id: 8, starters_points: [15] },
      ],
    },
  }]);

  assert.deepEqual(records.champions, []);
  assert.deepEqual(records.highestRegularWeek, []);
});


test('unknown seasons never receive a guessed playoff boundary', () => {
  const records = buildLeagueRecordBook([{
    season: '2019',
    seasonStatus: 'complete',
    rosterMap,
    regularStandings: [
      { rosterId: '1', team_name: 'Badgers', wins: 10, losses: 5, pf: 1400 },
    ],
    collectedMatchups: {
      18: [
        { roster_id: '1', matchup_id: 1, __final_score: 160 },
        { roster_id: '2', matchup_id: 1, __final_score: 150 },
      ],
    },
  }]);

  // League-level standings records remain useful, but week-phase records
  // must not be classified against an assumed Week 19 boundary.
  assert.equal(records.mostRegularSeasonWins[0].wins, 10);
  assert.deepEqual(records.highestRegularWeek, []);
  assert.deepEqual(records.highestPlayoffWeek, []);
});
