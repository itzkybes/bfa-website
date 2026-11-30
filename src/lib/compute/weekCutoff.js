// Shared cutoff for completed fantasy weeks across every BFA stat page.
// BFA weeks roll over Monday at 3:00 a.m. America/New_York. During an active
// season Sleeper's settings.leg is the current scoring week, so only the
// preceding leg is complete. A finished season exposes only its configured
// season weeks; pre-draft, drafting, and unknown seasons expose no stats.
import { getSeasonFormat } from './seasonFormat.js';

export function getCompletedWeekForLeague(leagueMeta, seasonEndWeek = null) {
  const endWeek = Number(seasonEndWeek);
  const configuredEnd = Number.isInteger(endWeek) && endWeek > 0
    ? endWeek
    : getSeasonFormat(leagueMeta?.season, leagueMeta?.settings, leagueMeta)?.playoffEnd;
  const sleeperStart = Number(leagueMeta?.settings?.playoff_week_start);
  const sleeperLastScored = Number(leagueMeta?.settings?.last_scored_leg);
  const sleeperCurrentLeg = Number(leagueMeta?.settings?.leg);
  const inferredEnd = Number.isInteger(sleeperStart) && sleeperStart > 1
    ? sleeperStart + 2
    : sleeperLastScored > 0
      ? sleeperLastScored
      : sleeperCurrentLeg > 0
        ? sleeperCurrentLeg
        : 0;
  const maxWeek = Number.isInteger(configuredEnd) && configuredEnd > 0
    ? configuredEnd
    : inferredEnd;

  if (!leagueMeta) return 0;
  if (leagueMeta.status === 'complete') return maxWeek;
  if (leagueMeta.status !== 'in_season') return 0;

  const currentWeek = Number(leagueMeta?.settings?.leg);
  if (!Number.isInteger(currentWeek) || currentWeek < 1) return 0;

  return Math.max(0, Math.min(currentWeek - 1, maxWeek));
}
