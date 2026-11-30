// Canonical BFA season format.
//
// Historical seasons keep their verified BFA rules here. New seasons are
// discovered through Sleeper's league-ID chain and their playoff format is
// read from that activated league's settings. Do not add a yearly constant
// just to make a newly-created Sleeper season appear in the site.
const HISTORICAL_SEASON_FORMATS = {
  2022: { regularSeasonWeeks: 19, playoffStart: 20, playoffTeams: 6, toiletBowlTeams: 8 },
  2023: { regularSeasonWeeks: 20, playoffStart: 21, playoffTeams: 8, toiletBowlTeams: 6 },
  2024: { regularSeasonWeeks: 20, playoffStart: 21, playoffTeams: 8, toiletBowlTeams: 6 },
  2025: { regularSeasonWeeks: 19, playoffStart: 20, playoffTeams: 8, toiletBowlTeams: 6 },
};

const PLAYOFF_WEEKS = 3;

function positiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

/**
 * Resolve the BFA format for a season.
 *
 * Verified historical formats intentionally win over live settings so an old
 * Sleeper league edit cannot rewrite BFA history. For every other season
 * (including the current and future seasons), use the activated Sleeper
 * league's actual playoff start/count and league size.
 */
export function getSeasonFormat(season, sleeperSettings = {}, leagueMeta = {}) {
  const year = Number(season);
  let format = Number.isInteger(year) ? HISTORICAL_SEASON_FORMATS[year] : null;

  if (!format) {
    const playoffStart = positiveInteger(sleeperSettings?.playoff_week_start);
    const playoffTeams = positiveInteger(sleeperSettings?.playoff_teams);
    const leagueSize =
      positiveInteger(sleeperSettings?.num_teams) ??
      positiveInteger(leagueMeta?.total_rosters);

    // Never silently invent the length or playoff field of a new season.
    if (!playoffStart || !playoffTeams || playoffTeams > (leagueSize ?? Number.MAX_SAFE_INTEGER)) {
      return null;
    }

    format = {
      regularSeasonWeeks: playoffStart - 1,
      playoffStart,
      playoffTeams,
      toiletBowlTeams: leagueSize == null ? null : leagueSize - playoffTeams,
    };
  }

  return {
    ...format,
    playoffWeeks: PLAYOFF_WEEKS,
    playoffEnd: format.playoffStart + PLAYOFF_WEEKS - 1,
  };
}
