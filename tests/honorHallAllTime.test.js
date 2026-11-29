import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAllTimeHonorRoll } from '../src/lib/compute/honorHallAllTime.js';

function entry(rosterId, matchupId, playerId, points) {
  return {
    roster_id: String(rosterId),
    matchup_id: matchupId,
    starters: [String(playerId)],
    starters_points: [points],
  };
}

const players = {
  p1: { full_name: 'Player One' },
  p2: { full_name: 'Player Two' },
  p3: { full_name: 'Player Three' },
};

test('all-time roll counts repeat champions, playoff appearances, and regular-season titles only when verified', () => {
  const chain = [{ season: '2024' }, { season: '2025' }, { season: '2026' }];
  const results = [
    {
      season: '2024',
      seasonStatus: 'complete',
      playoffStart: 21,
      playoffEnd: 23,
      completedThroughWeek: 23,
      bracketComplete: true,
      bracketChampionId: '1',
      regularStandings: [{ rosterId: '1', wins: 17, pf: 2100 }],
      finalStandings: [
        { rosterId: '1', isPlayoff: true },
        { rosterId: '2', isPlayoff: true },
      ],
      rosterMap: {
        1: { owner_username: 'owner-one', owner_name: 'Owner One', team_name: 'One' },
        2: { owner_username: 'owner-two', owner_name: 'Owner Two', team_name: 'Two' },
      },
      collectedMatchups: { 1: [entry(1, 1, 'p1', 10), entry(2, 1, 'p2', 9)] },
      playoffMatchups: { 21: [entry(1, 2, 'p1', 25), entry(2, 2, 'p2', 10)] },
      championshipGame: { week: 23, rosterIds: ['1', '2'] },
    },
    {
      season: '2025',
      seasonStatus: 'complete',
      playoffStart: 20,
      playoffEnd: 22,
      completedThroughWeek: 22,
      bracketComplete: true,
      bracketChampionId: '1',
      regularStandings: [{ rosterId: '1', wins: 18, pf: 2200 }],
      finalStandings: [{ rosterId: '1', isPlayoff: true }],
      rosterMap: { 1: { owner_username: 'owner-one', owner_name: 'Owner One', team_name: 'One' } },
      collectedMatchups: { 1: [entry(1, 1, 'p1', 10)] },
      playoffMatchups: { 20: [entry(1, 2, 'p1', 30)] },
      championshipGame: { week: 22, rosterIds: ['1'] },
    },
    {
      season: '2026',
      seasonStatus: 'in_season',
      playoffStart: 19,
      playoffEnd: 21,
      completedThroughWeek: 10,
      bracketComplete: false,
      bracketChampionId: null,
      regularStandings: [{ rosterId: '1', wins: 10, pf: 1100 }],
      rosterMap: { 1: { owner_username: 'owner-one', owner_name: 'Owner One', team_name: 'One' } },
    },
  ];

  const roll = buildAllTimeHonorRoll(results, chain, players);
  assert.equal(roll.seasonsIncluded, 2);
  assert.equal(roll.repeatChampions[0].owner, 'Owner One');
  assert.equal(roll.repeatChampions[0].championships, 2);
  assert.equal(roll.playoffAppearanceLeaders[0].playoffAppearances, 2);
  assert.equal(roll.regularSeasonTitleLeaders[0].regularSeasonTitles, 2);
});

test('MVP leaderboards count selected starter scoring and require completed award windows', () => {
  const results = [{
    season: '2025',
    seasonStatus: 'complete',
    playoffStart: 20,
    playoffEnd: 22,
    completedThroughWeek: 22,
    bracketComplete: true,
    championshipGame: { week: 22, rosterIds: ['1', '2'] },
    regularStandings: [{ rosterId: '1', wins: 16, pf: 2000 }],
    finalStandings: [{ rosterId: '1', isPlayoff: true }, { rosterId: '2', isPlayoff: true }],
    rosterMap: {
      1: { owner_username: 'owner-one', owner_name: 'Owner One', team_name: 'One' },
      2: { owner_username: 'owner-two', owner_name: 'Owner Two', team_name: 'Two' },
    },
    collectedMatchups: {
      1: [entry(1, 1, 'p1', 30), entry(2, 1, 'p2', 10)],
      19: [entry(1, 2, 'p1', 5), entry(2, 2, 'p2', 8)],
    },
    playoffMatchups: {
      20: [entry(1, 3, 'p1', 12), entry(2, 3, 'p2', 18)],
      22: [entry(1, 4, 'p1', 9), entry(2, 4, 'p2', 20)],
    },
  }];

  const roll = buildAllTimeHonorRoll(results, [{ season: '2025' }], players);
  assert.equal(roll.regularMvpLeaders[0].player, 'Player One');
  assert.equal(roll.regularMvpLeaders[0].awards, 1);
  assert.equal(roll.playoffMvpLeaders[0].player, 'Player Two');
  assert.equal(roll.finalsMvpLeaders[0].player, 'Player Two');
});

test('incomplete seasons and brackets cannot create regular season or playoff awards', () => {
  const roll = buildAllTimeHonorRoll([{
    season: '2026',
    seasonStatus: 'in_season',
    playoffStart: 19,
    playoffEnd: 21,
    completedThroughWeek: 8,
    bracketComplete: false,
    regularStandings: [{ rosterId: '1', wins: 8, pf: 900 }],
    rosterMap: { 1: { owner_username: 'owner-one' } },
    collectedMatchups: { 1: [entry(1, 1, 'p1', 99)] },
    playoffMatchups: {},
  }], [{ season: '2026' }], players);

  assert.equal(roll.seasonsIncluded, 0);
  assert.deepEqual(roll.repeatChampions, []);
  assert.deepEqual(roll.regularSeasonTitleLeaders, []);
  assert.deepEqual(roll.regularMvpLeaders, []);
  assert.deepEqual(roll.playoffMvpLeaders, []);
  assert.deepEqual(roll.finalsMvpLeaders, []);
});
