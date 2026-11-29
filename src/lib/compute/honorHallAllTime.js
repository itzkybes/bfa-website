import { aggregatePlayerPoints, aggregateFinalsMvpPoints } from './scoring.js';

function text(value) {
  return String(value ?? '').trim();
}

function ownerIdentity(meta = {}, rosterId = '') {
  const label = meta.owner_username || meta.owner_name || meta.team_name || `Roster ${rosterId}`;
  return text(label).toLowerCase();
}

function getMeta(rosterMap, rosterId) {
  return rosterMap?.[String(rosterId)] || {};
}

function isRegularSeasonComplete(result, playoffStart) {
  return result?.seasonStatus === 'complete' ||
    Number(result?.completedThroughWeek) >= playoffStart - 1;
}

function playerName(playersMap, playerId) {
  const player = playersMap?.[String(playerId)] || {};
  return player.full_name ||
    `${player.first_name ?? ''} ${player.last_name ?? ''}`.trim() ||
    player.display_name ||
    String(playerId);
}

function seasonWinners(aggregated) {
  const players = Object.values(aggregated || {})
    .filter((player) => Number.isFinite(Number(player.points)) && Number(player.points) > 0);
  if (!players.length) return [];
  const max = Math.max(...players.map((player) => Number(player.points)));
  return players.filter((player) => Number(player.points) === max);
}

/**
 * Aggregate the main achievements and player awards across completed BFA
 * seasons. Regular-season titles and regular MVPs are awarded only after the
 * regular season is complete; playoff awards require a completed bracket.
 *
 * Team score totals are not rebuilt here. Player MVP points intentionally use
 * the selected-starter arrays via aggregatePlayerPoints.
 */
export function buildAllTimeHonorRoll(seasonResults, seasonChain = [], playersMap = {}) {
  const owners = new Map();
  const awards = {
    regularMvp: new Map(),
    playoffMvp: new Map(),
    finalsMvp: new Map(),
  };
  let seasonsIncluded = 0;

  function ensureOwner(meta, rosterId, season) {
    const key = ownerIdentity(meta, rosterId);
    if (!key) return null;
    if (!owners.has(key)) {
      owners.set(key, {
        key,
        owner: meta.owner_name || meta.owner_username || meta.team_name || `Roster ${rosterId}`,
        avatar: meta.team_avatar || meta.owner_avatar || null,
        championships: 0,
        playoffAppearances: 0,
        regularSeasonTitles: 0,
        championshipSeasons: [],
        playoffSeasons: [],
        regularSeasonTitleSeasons: [],
      });
    }
    const owner = owners.get(key);
    if (meta.owner_name && (!owner.owner || owner.owner === owner.key)) owner.owner = meta.owner_name;
    if (meta.team_avatar || meta.owner_avatar) owner.avatar = meta.team_avatar || meta.owner_avatar;
    return owner;
  }

  function addPlayerAwards(category, winners, rosterMap, season) {
    for (const winner of winners) {
      const playerId = String(winner.playerId ?? winner.player_id ?? '');
      if (!playerId) continue;
      const meta = getMeta(rosterMap, winner.rosterId);
      const current = awards[category].get(playerId) || {
        playerId,
        player: playerName(playersMap, playerId),
        awards: 0,
        seasons: [],
        owner: meta.owner_name || meta.owner_username || null,
        team: meta.team_name || null,
        avatar: meta.team_avatar || meta.owner_avatar || null,
      };
      current.awards += 1;
      current.seasons.push(String(season));
      if (meta.owner_name) current.owner = meta.owner_name;
      if (meta.team_name) current.team = meta.team_name;
      if (meta.team_avatar || meta.owner_avatar) current.avatar = meta.team_avatar || meta.owner_avatar;
      awards[category].set(playerId, current);
    }
  }

  const results = Array.isArray(seasonResults) ? seasonResults : [];
  for (let index = 0; index < results.length; index++) {
    const result = results[index];
    if (!result) continue;
    const seasonMeta = seasonChain[index] || {};
    const season = String(seasonMeta.season ?? result.season ?? result.leagueSeason ?? '—');
    const rosterMap = result.rosterMap || {};
    const playoffStart = Number(result.playoffStart) || 19;
    const playoffEnd = Number(result.playoffEnd) || playoffStart + 2;
    const regularComplete = isRegularSeasonComplete(result, playoffStart);
    if (regularComplete) seasonsIncluded += 1;

    // Verified league champion.
    if (result.bracketComplete && result.bracketChampionId != null) {
      const rosterId = String(result.bracketChampionId);
      const owner = ensureOwner(getMeta(rosterMap, rosterId), rosterId, season);
      if (owner) {
        owner.championships += 1;
        owner.championshipSeasons.push(season);
      }
    }

    // Final playoff placements are authoritative only when the bracket is complete.
    if (result.bracketComplete) {
      for (const row of result.finalStandings || []) {
        if (!row?.isPlayoff) continue;
        const rosterId = String(row.rosterId ?? row.roster_id ?? '');
        if (!rosterId) continue;
        const owner = ensureOwner(getMeta(rosterMap, rosterId), rosterId, season);
        if (owner && !owner.playoffSeasons.includes(season)) {
          owner.playoffAppearances += 1;
          owner.playoffSeasons.push(season);
        }
      }
    }

    // Regular-season title is only awarded after the final regular-season week.
    if (regularComplete && Array.isArray(result.regularStandings) && result.regularStandings.length) {
      const first = result.regularStandings[0];
      const rosterId = String(first.rosterId ?? first.roster_id ?? '');
      if (rosterId) {
        const owner = ensureOwner(getMeta(rosterMap, rosterId), rosterId, season);
        if (owner) {
          owner.regularSeasonTitles += 1;
          owner.regularSeasonTitleSeasons.push(season);
        }
      }

      const regularEntries = [];
      for (const [weekKey, entries] of Object.entries(result.collectedMatchups || {})) {
        const week = Number(weekKey);
        if (Number.isInteger(week) && week >= 1 && week < playoffStart) regularEntries.push(...(entries || []));
      }
      addPlayerAwards('regularMvp', seasonWinners(aggregatePlayerPoints(regularEntries)), rosterMap, season);
    }

    // Playoff MVPs are only awarded from completed championship-playoff matchups.
    if (result.bracketComplete) {
      const playoffEntries = [];
      for (const [weekKey, entries] of Object.entries(result.playoffMatchups || {})) {
        const week = Number(weekKey);
        if (Number.isInteger(week) && week >= playoffStart && week <= playoffEnd) playoffEntries.push(...(entries || []));
      }
      addPlayerAwards('playoffMvp', seasonWinners(aggregatePlayerPoints(playoffEntries)), rosterMap, season);

      const championshipWeek = result.championshipGame?.week;
      const finalists = result.championshipGame?.rosterIds || [];
      if (championshipWeek != null && finalists.length) {
        const championshipEntries = result.playoffMatchups?.[String(championshipWeek)] || [];
        const finalsScorers = aggregateFinalsMvpPoints(championshipEntries, finalists);
        addPlayerAwards('finalsMvp', seasonWinners(finalsScorers), rosterMap, season);
      }
    }
  }

  const ownersList = [...owners.values()];
  const byCount = (key) => (a, b) => b[key] - a[key] || a.owner.localeCompare(b.owner);
  const playerLeaders = (category) => [...awards[category].values()]
    .sort((a, b) => b.awards - a.awards || a.player.localeCompare(b.player))
    .slice(0, 10);

  return {
    seasonsIncluded,
    repeatChampions: ownersList.filter((row) => row.championships >= 2).sort(byCount('championships')).slice(0, 10),
    playoffAppearanceLeaders: ownersList.filter((row) => row.playoffAppearances > 0).sort(byCount('playoffAppearances')).slice(0, 10),
    regularSeasonTitleLeaders: ownersList.filter((row) => row.regularSeasonTitles > 0).sort(byCount('regularSeasonTitles')).slice(0, 10),
    regularMvpLeaders: playerLeaders('regularMvp'),
    playoffMvpLeaders: playerLeaders('playoffMvp'),
    finalsMvpLeaders: playerLeaders('finalsMvp'),
  };
}
