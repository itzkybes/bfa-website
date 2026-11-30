import test from 'node:test';
import assert from 'node:assert/strict';
import { getSeasonFormat } from '../src/lib/compute/seasonFormat.js';

const expectedHistorical = {
  2022: [19, 20, 6, 8],
  2023: [20, 21, 8, 6],
  2024: [20, 21, 8, 6],
  2025: [19, 20, 8, 6],
};

for (const [season, [regularSeasonWeeks, playoffStart, playoffTeams, toiletBowlTeams]] of Object.entries(expectedHistorical)) {
  test(`${season} keeps its verified historical BFA format`, () => {
    assert.deepEqual(getSeasonFormat(season), {
      regularSeasonWeeks,
      playoffStart,
      playoffTeams,
      toiletBowlTeams,
      playoffWeeks: 3,
      playoffEnd: playoffStart + 2,
    });
  });
}

test('current and future seasons are derived from their activated Sleeper league settings', () => {
  for (const [season, playoffWeekStart, playoffTeams, leagueSize] of [
    ['2026', 19, 8, 14],
    ['2027', 20, 8, 14],
    ['2035', 18, 6, 12],
  ]) {
    assert.deepEqual(
      getSeasonFormat(season, {
        playoff_week_start: playoffWeekStart,
        playoff_teams: playoffTeams,
        num_teams: leagueSize,
      }),
      {
        regularSeasonWeeks: playoffWeekStart - 1,
        playoffStart: playoffWeekStart,
        playoffTeams,
        toiletBowlTeams: leagueSize - playoffTeams,
        playoffWeeks: 3,
        playoffEnd: playoffWeekStart + 2,
      }
    );
  }
});

test('new seasons are not assigned a format before Sleeper activates playoff settings', () => {
  assert.equal(getSeasonFormat(2026), null);
  assert.equal(getSeasonFormat(2027, {}), null);
  assert.equal(getSeasonFormat(2027, { playoff_week_start: 19 }), null);
});

test('league size can come from Sleeper league metadata when settings omit num_teams', () => {
  assert.deepEqual(
    getSeasonFormat(2027, { playoff_week_start: 19, playoff_teams: 8 }, { total_rosters: 14 }),
    {
      regularSeasonWeeks: 18,
      playoffStart: 19,
      playoffTeams: 8,
      toiletBowlTeams: 6,
      playoffWeeks: 3,
      playoffEnd: 21,
    }
  );
});

test('unknown historical seasons fall back to valid Sleeper settings', () => {
  assert.deepEqual(getSeasonFormat(2021, {
    playoff_week_start: 18,
    playoff_teams: 4,
    num_teams: 12,
  }), {
    regularSeasonWeeks: 17,
    playoffStart: 18,
    playoffTeams: 4,
    toiletBowlTeams: 8,
    playoffWeeks: 3,
    playoffEnd: 20,
  });
});

test('invalid or incomplete Sleeper settings return null', () => {
  assert.equal(getSeasonFormat(2021, {}), null);
  assert.equal(getSeasonFormat(2021, { playoff_week_start: 0, playoff_teams: 8 }), null);
  assert.equal(getSeasonFormat(2021, { playoff_week_start: 19, playoff_teams: 0 }), null);
  assert.equal(getSeasonFormat(2021, { playoff_week_start: 19, playoff_teams: 16, num_teams: 14 }), null);
});
