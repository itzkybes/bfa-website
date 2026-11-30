/**
 * Build an all-time league record book from completed BFA standings snapshots.
 * Team scores use the saved final total first, then Sleeper team-level
 * custom_points / points. Player starter points are never added into team
 * totals. Playoff weekly records use only the seeded championship field.
 */
import { getSeasonFormat } from './seasonFormat.js';

function readTeamScore(entry) {
  if (!entry || typeof entry !== 'object') return null;
  for (const key of ['__final_score', 'custom_points', 'points']) {
    const raw = entry[key];
    if (raw == null || raw === '') continue;
    const value = Number(raw);
    if (Number.isFinite(value)) return round(value);
  }
  return null;
}

function round(value) {
  return Math.round(value * 100) / 100;
}

function teamInfo(entry, rosterMap, season, week) {
  const rosterId = String(entry?.roster_id ?? entry?.rosterId ?? '');
  const meta = rosterMap?.[rosterId] || {};
  return {
    rosterId,
    team: meta.team_name || entry?.__team_name || `Roster ${rosterId || '—'}`,
    owner: meta.owner_name || entry?.__owner_name || null,
    avatar: meta.team_avatar || meta.owner_avatar || null,
    season,
    week: Number(week),
    points: readTeamScore(entry),
  };
}

function completedRegularSeason(result, playoffStart) {
  return result?.seasonStatus === 'complete' ||
    Number(result?.completedThroughWeek) >= playoffStart - 1;
}

function collectMatchupRecords(target, entries, rosterMap, season, week) {
  const byMatchup = {};
  for (const entry of Array.isArray(entries) ? entries : []) {
    const id = entry?.matchup_id ?? entry?.matchupId;
    if (id == null) continue;
    (byMatchup[String(id)] ||= []).push(entry);
  }

  for (const matchupEntries of Object.values(byMatchup)) {
    if (matchupEntries.length !== 2) continue;
    const [a, b] = matchupEntries;
    const teamA = teamInfo(a, rosterMap, season, week);
    const teamB = teamInfo(b, rosterMap, season, week);
    // Missing team-level totals are unknown; never fabricate them from player points.
    if (!teamA.rosterId || !teamB.rosterId || teamA.points == null || teamB.points == null) continue;

    const combined = round(teamA.points + teamB.points);
    target.scores.push(teamA, teamB);
    target.combined.push({
      season, week, combined,
      teamA: teamA.team, teamB: teamB.team,
      teamAOwner: teamA.owner, teamBOwner: teamB.owner,
      teamAAvatar: teamA.avatar, teamBAvatar: teamB.avatar,
      scoreA: teamA.points, scoreB: teamB.points,
    });

    if (teamA.points === teamB.points) continue;
    const winner = teamA.points > teamB.points ? teamA : teamB;
    const loser = teamA.points > teamB.points ? teamB : teamA;
    target.margins.push({
      season, week, margin: round(winner.points - loser.points),
      winner: winner.team, loser: loser.team,
      winnerOwner: winner.owner, loserOwner: loser.owner,
      winnerAvatar: winner.avatar, loserAvatar: loser.avatar,
      winnerScore: winner.points, loserScore: loser.points,
    });
  }
}

export function buildLeagueRecordBook(seasonResults) {
  const regularScores = [];
  const playoffScores = [];
  const regularMargins = [];
  const regularCombined = [];
  const seasonWins = [];
  const seasonPointsFor = [];
  const champions = [];

  for (const result of Array.isArray(seasonResults) ? seasonResults : []) {
    if (!result) continue;
    const season = String(result.season ?? result.leagueSeason ?? '—');
    const rosterMap = result.rosterMap || {};
    const format = getSeasonFormat(season);
    const resultPlayoffStart = Number(result.playoffStart);
    const resultPlayoffEnd = Number(result.playoffEnd);
    const playoffStart = Number.isInteger(resultPlayoffStart) && resultPlayoffStart > 1
      ? resultPlayoffStart
      : format?.playoffStart;
    const playoffEnd = Number.isInteger(resultPlayoffEnd) && resultPlayoffEnd >= playoffStart
      ? resultPlayoffEnd
      : format?.playoffEnd;
    const isRegularComplete = Number.isInteger(playoffStart)
      ? completedRegularSeason(result, playoffStart)
      : result?.seasonStatus === 'complete';

    if (isRegularComplete) {
      for (const row of result.regularStandings || []) {
        const wins = Number(row.wins) || 0;
        const losses = Number(row.losses) || 0;
        const ties = Number(row.ties) || 0;
        const games = wins + losses + ties;
        const pf = round(Number(row.pf) || 0);
        const pa = round(Number(row.pa) || 0);
        const record = {
          team: row.team_name || rosterMap[String(row.rosterId)]?.team_name || 'Unknown team',
          owner: row.owner_name || rosterMap[String(row.rosterId)]?.owner_name || null,
          avatar: row.avatar || rosterMap[String(row.rosterId)]?.team_avatar ||
            rosterMap[String(row.rosterId)]?.owner_avatar || null,
          season,
          wins, losses, ties,
          winPct: games ? round(((wins + ties * 0.5) / games) * 100) : 0,
          pf, pa, diff: round(pf - pa),
        };
        seasonWins.push(record);
        seasonPointsFor.push(record);
      }
    }

    if (result.bracketComplete && result.bracketChampionId != null) {
      const meta = rosterMap[String(result.bracketChampionId)] || {};
      champions.push({
        season,
        team: meta.team_name || `Roster ${result.bracketChampionId}`,
        owner: meta.owner_name || null,
        avatar: meta.team_avatar || meta.owner_avatar || null,
      });
    }

    // Completed W-L / PF totals and titles above remain usable even if a
    // custom season has no known playoff boundary. Weekly phase-specific
    // records must be skipped rather than classified against a guessed week.
    if (!Number.isInteger(playoffStart) || !Number.isInteger(playoffEnd) || playoffEnd < playoffStart) continue;

    const regular = { scores: regularScores, margins: regularMargins, combined: regularCombined };
    for (const [weekKey, entries] of Object.entries(result.collectedMatchups || {})) {
      const week = Number(weekKey);
      if (!Number.isInteger(week) || week < 1 || week >= playoffStart) continue;
      collectMatchupRecords(regular, entries, rosterMap, season, week);
    }

    // playoffMatchups is already filtered to the championship playoff field.
    // Never include Toilet Bowl or consolation-only teams in playoff records.
    for (const [weekKey, entries] of Object.entries(result.playoffMatchups || {})) {
      const week = Number(weekKey);
      if (!Number.isInteger(week) || week < playoffStart || week > playoffEnd) continue;
      const byMatchup = {};
      for (const entry of Array.isArray(entries) ? entries : []) {
        const id = entry?.matchup_id ?? entry?.matchupId;
        if (id == null) continue;
        (byMatchup[String(id)] ||= []).push(entry);
      }
      for (const matchupEntries of Object.values(byMatchup)) {
        if (matchupEntries.length !== 2) continue;
        const [a, b] = matchupEntries;
        const teamA = teamInfo(a, rosterMap, season, week);
        const teamB = teamInfo(b, rosterMap, season, week);
        if (!teamA.rosterId || !teamB.rosterId || teamA.points == null || teamB.points == null) continue;
        playoffScores.push(teamA, teamB);
      }
    }
  }

  const descending = (key) => (a, b) => b[key] - a[key];
  const ascending = (key) => (a, b) => a[key] - b[key];
  return {
    highestRegularWeek: regularScores.slice().sort(descending('points')).slice(0, 10),
    lowestRegularWeek: regularScores.slice().sort(ascending('points')).slice(0, 10),
    highestPlayoffWeek: playoffScores.slice().sort(descending('points')).slice(0, 10),
    largestRegularMargins: regularMargins.slice().sort(descending('margin')).slice(0, 10),
    closestRegularMargins: regularMargins.slice().sort(ascending('margin')).slice(0, 10),
    highestCombinedRegular: regularCombined.sort(descending('combined')).slice(0, 10),
    mostRegularSeasonWins: seasonWins.slice().sort((a, b) => descending('wins')(a, b) || descending('winPct')(a, b) || descending('pf')(a, b)).slice(0, 10),
    mostRegularSeasonPoints: seasonPointsFor.slice().sort(descending('pf')).slice(0, 10),
    champions: champions.sort((a, b) => Number(b.season) - Number(a.season)),
  };
}
