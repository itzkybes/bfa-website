// src/lib/api/sleeper.js
//
// Thin wrapper around Sleeper's public REST API for the browser. Everything
// here runs client-side (we use the global `fetch` and lean on the localStorage
// cache in `./cache.js`) — there's no Node-only code, and no env vars to set.
//
// The Sleeper API is read-only and unauthenticated, so it works just as well
// for a static deploy as it does for a dev box.

import { fetchWithCache } from './cache.js';
import { getSeasonFormat } from '../compute/seasonFormat.js';

const BASE = 'https://api.sleeper.app/v1';
const SLEEPER_CDN = 'https://sleepercdn.com';

// The "anchor" league this site was built around. `getSeasonsChain` walks
// the `previous_league_id` chain BACKWARDS from here to find historical
// seasons, AND also walks FORWARDS via Sleeper's user-leagues endpoint to
// pick up newly-created seasons (e.g. the 2026 league shows up automatically
// without anyone having to bump this constant).
export const BASE_LEAGUE_ID = '1219816671624048640';

const CACHE_60_SEC = 60 * 1000;
const CACHE_5_MIN = 5 * 60 * 1000;
const CACHE_10_MIN = 10 * 60 * 1000;
const CACHE_1_HOUR = 60 * 60 * 1000;

/** Coerce a value to a number; anything that doesn't parse becomes 0. */
export function safeNum(v) {
  const n = Number(v);
  return isNaN(n) ? 0 : n;
}

// ─── League ─────────────────────────────────────────────────────────────

/** League metadata: name, season, settings (playoff week, scoring, etc.). */
export async function getLeague(leagueId, ttl = CACHE_5_MIN) {
  return await fetchWithCache(`${BASE}/league/${encodeURIComponent(leagueId)}`, {}, ttl);
}

/** Raw roster array for a league — one entry per team with the owner_id. */
export async function getRosters(leagueId, ttl = CACHE_10_MIN) {
  return await fetchWithCache(`${BASE}/league/${encodeURIComponent(leagueId)}/rosters`, {}, ttl);
}

/** All users in a league, including their display name and avatar id. */
export async function getUsers(leagueId, ttl = CACHE_10_MIN) {
  return await fetchWithCache(`${BASE}/league/${encodeURIComponent(leagueId)}/users`, {}, ttl);
}

/**
 * Live matchup entries for schedule and matchup-participant context.
 *
 * Statistical scores and player performances shown by the site come from
 * saved `/static/season_matchups/{year}.json` snapshots. This endpoint is
 * not a fallback source for player-stat leaderboards; callers may use it
 * to identify live opponents or upcoming matchups only.
 *
 * Default TTL is 60 seconds so roster/schedule context stays fresh while
 * week navigation avoids repeated API requests.
 */
export async function getMatchupsForWeek(leagueId, week, ttl = CACHE_60_SEC) {
  return await fetchWithCache(
    `${BASE}/league/${encodeURIComponent(leagueId)}/matchups/${encodeURIComponent(week)}`,
    {},
    ttl
  );
}

// ─── Brackets ───────────────────────────────────────────────────────────

/**
 * Winners bracket — array of matches across rounds. Each entry looks like:
 * `{ r: round, m: match_id, t1, t2, w (winner roster_id), l (loser roster_id), p: placement, t1_from, t2_from }`
 * The match with `p === 1` is the championship game.
 */
export async function getWinnersBracket(leagueId, ttl = CACHE_10_MIN) {
  try {
    return await fetchWithCache(
      `${BASE}/league/${encodeURIComponent(leagueId)}/winners_bracket`,
      {},
      ttl
    );
  } catch (e) {
    return [];
  }
}

/**
 * Losers bracket — same shape as the winners bracket, but the team that keeps
 * winning each round advances toward last place (the "Toilet Bowl Champion").
 */
export async function getLosersBracket(leagueId, ttl = CACHE_10_MIN) {
  try {
    return await fetchWithCache(
      `${BASE}/league/${encodeURIComponent(leagueId)}/losers_bracket`,
      {},
      ttl
    );
  } catch (e) {
    return [];
  }
}

// ─── Players ────────────────────────────────────────────────────────────

/**
 * The full NBA player map keyed by Sleeper player id. The payload is ~5 MB so
 * we cache aggressively in localStorage — subsequent page loads read straight
 * from the cache without hitting Sleeper.
 */
export async function getPlayersNba(ttl = CACHE_1_HOUR) {
  return await fetchWithCache(`${BASE}/players/nba`, {}, ttl);
}

/** CDN URL for an NBA player's headshot, or an empty string if no pid. */
export function playerHeadshot(pid) {
  return pid ? `${SLEEPER_CDN}/content/nba/players/${pid}.jpg` : '';
}

// ─── Roster + owner enrichment ──────────────────────────────────────────

/**
 * Build a `{ rosterId: { team_name, owner_name, team_avatar, owner_avatar, ... } }`
 * map for a league. This is the "give me everything I need to render a team
 * card" helper — it joins rosters with users and resolves avatar URLs.
 */
export async function getRosterMapWithOwners(leagueId, ttl = CACHE_10_MIN) {
  const [rosters, users] = await Promise.all([getRosters(leagueId, ttl), getUsers(leagueId, ttl)]);

  const usersById = {};
  if (Array.isArray(users)) {
    for (const u of users) {
      const id = u.user_id ?? u.id ?? u.userId;
      if (id != null) usersById[String(id)] = u;
    }
  }

  const map = {};
  if (!Array.isArray(rosters)) return map;

  for (const r of rosters) {
    const rid = r.roster_id ?? r.id ?? r.rosterId;
    if (rid == null) continue;
    const ownerId = r.owner_id ?? r.ownerId ?? r.user_id ?? null;
    const uobj = ownerId != null ? usersById[String(ownerId)] : null;

    // Team name preference: explicit roster metadata > user metadata > derived
    // from display name > fallback "Roster N".
    let teamName = null;
    try {
      if (r.metadata && r.metadata.team_name) teamName = r.metadata.team_name;
    } catch (e) {}
    if (!teamName && uobj) {
      try {
        if (uobj.metadata && uobj.metadata.team_name) teamName = uobj.metadata.team_name;
        else if (uobj.display_name) teamName = `${uobj.display_name}'s Team`;
        else if (uobj.username) teamName = `${uobj.username}'s Team`;
      } catch (e) {}
    }
    if (!teamName) teamName = 'Roster ' + String(rid);

    // Sleeper stores avatars as either a full URL or a CDN key — normalize both
    // to absolute URLs so the UI never has to think about it.
    let teamAvatar = null;
    try {
      if (r.metadata && r.metadata.team_avatar) {
        const c = String(r.metadata.team_avatar);
        teamAvatar = c.indexOf('http') === 0 ? c : SLEEPER_CDN + '/avatars/' + c;
      }
    } catch (e) {}

    let ownerAvatar = null;
    if (uobj) {
      const tryAvatar = (val) => {
        if (!val) return null;
        const s = String(val);
        return s.indexOf('http') === 0 ? s : SLEEPER_CDN + '/avatars/' + s;
      };
      ownerAvatar =
        tryAvatar(uobj.metadata?.team_avatar) ||
        tryAvatar(uobj.metadata?.avatar) ||
        tryAvatar(uobj.avatar);
    }

    map[String(rid)] = {
      roster_id: String(rid),
      owner_id: ownerId != null ? String(ownerId) : null,
      team_name: teamName,
      owner_name: uobj ? uobj.display_name || uobj.username || null : null,
      // Sleeper privacy settings can null out `username`. For our purposes the
      // `display_name` is the stable handle (it's what owners are known by in
      // the league chat and what the URLs use), so fall back to it.
      owner_username: uobj ? uobj.username || uobj.display_name || null : null,
      team_avatar: teamAvatar,
      owner_avatar: ownerAvatar,
      roster_raw: r,
      user_raw: uobj || null,
    };
  }
  return map;
}

// ─── Seasons chain (auto-discovery) ─────────────────────────────────────

/**
 * List every NBA league a given user is in for a given season year.
 * Used by `getSeasonsChain` to discover future seasons whose
 * `previous_league_id` chains back into our known set.
 *
 * Returns `[]` on any error — Sleeper sometimes 404s for empty user/season
 * combos and we don't want one bad request to break season discovery.
 */
export async function getUserLeaguesForSeason(userId, season, ttl = CACHE_10_MIN) {
  if (!userId || !season) return [];
  try {
    const data = await fetchWithCache(
      `${BASE}/user/${encodeURIComponent(userId)}/leagues/nba/${encodeURIComponent(season)}`,
      {},
      ttl
    );
    return Array.isArray(data) ? data : [];
  } catch (e) {
    return [];
  }
}

/**
 * Walk a league's `previous_league_id` chain to enumerate every season.
 * Returns `{ seasons, prevChain }` sorted oldest → newest, so the most
 * recent season is always `seasons[seasons.length - 1]`.
 *
 * Walks in BOTH directions:
 *  1. Backwards via `previous_league_id` (handles 2022 → 2025 history).
 *  2. Forwards via `/user/{user_id}/leagues/nba/{season}` against a few
 *     seed users from the anchor league, so when a new season is created
 *     in Sleeper (e.g. 2026, 2027, …) it shows up here automatically with
 *     zero code changes.
 */
export async function getSeasonsChain(baseLeagueId, maxSteps = 50) {
  const seasons = [];
  const prevChain = [];
  let mainLeague = null;
  try {
    mainLeague = await getLeague(baseLeagueId);
  } catch (e) {
    return { seasons, prevChain, error: e?.message };
  }
  if (!mainLeague) return { seasons, prevChain };

  const anchorId = String(mainLeague.league_id || baseLeagueId);
  const seenLeagueIds = new Set([anchorId]);
  seasons.push({
    league_id: anchorId,
    season: mainLeague.season || null,
    name: mainLeague.name || null,
    status: mainLeague.status || null,
  });
  prevChain.push(anchorId);

  // Walk backwards using Sleeper's explicit previous_league_id chain.
  let curr = mainLeague.previous_league_id ? String(mainLeague.previous_league_id) : null;
  let steps = 0;
  while (curr && steps < maxSteps && !seenLeagueIds.has(curr)) {
    steps++;
    try {
      const prev = await getLeague(curr);
      if (!prev) break;
      const previousId = String(prev.league_id || curr);
      if (seenLeagueIds.has(previousId)) break;
      seenLeagueIds.add(previousId);
      seasons.push({
        league_id: previousId,
        season: prev.season || null,
        name: prev.name || null,
        status: prev.status || null,
      });
      prevChain.push(previousId);
      curr = prev.previous_league_id ? String(prev.previous_league_id) : null;
    } catch (e) {
      break;
    }
  }

  // Discover newly activated seasons through users in the most recent linked
  // league. Query the user-league endpoint year by year until Sleeper has no
  // league linked to the current tail. This follows the ID chain indefinitely
  // (bounded only by maxSteps), rather than maintaining a hard-coded list of
  // future years or expecting a manual site update.
  let seedUserIds = [];
  try {
    const anchorUsers = await getUsers(anchorId);
    if (Array.isArray(anchorUsers)) {
      seedUserIds = [...new Set(anchorUsers
        .map((user) => user && (user.user_id || user.id || user.userId))
        .filter(Boolean)
        .map(String))];
    }
  } catch (e) {
    // The backwards-only season history is still usable.
  }

  if (seedUserIds.length > 0) {
    const anchorSeason = Number(mainLeague.season);
    let year = Number.isInteger(anchorSeason) && anchorSeason > 0
      ? anchorSeason + 1
      : new Date().getUTCFullYear() + 1;
    let latestId = anchorId;

    for (let forwardStep = 0; forwardStep < maxSteps; forwardStep++, year++) {
      const lists = await Promise.all(
        seedUserIds.map((userId) => getUserLeaguesForSeason(userId, String(year)))
      );
      const leaguesById = new Map();
      for (const list of lists) {
        for (const league of list || []) {
          if (!league?.league_id) continue;
          const id = String(league.league_id);
          if (!leaguesById.has(id)) leaguesById.set(id, league);
        }
      }

      const next = [...leaguesById.values()].find((league) =>
        String(league.previous_league_id || '') === latestId
      );
      // There is no activated next season yet. Stop here; the next call will
      // probe this year again after Sleeper creates and links the league.
      if (!next) break;

      const nextId = String(next.league_id);
      if (seenLeagueIds.has(nextId)) break;
      seenLeagueIds.add(nextId);
      seasons.push({
        league_id: nextId,
        season: next.season || String(year),
        name: next.name || null,
        status: next.status || null,
      });
      prevChain.push(nextId);
      latestId = nextId;

      // Add owners from each newly activated league so future links still
      // resolve if the original anchor owners have left the league.
      try {
        const nextUsers = await getUsers(nextId);
        for (const user of Array.isArray(nextUsers) ? nextUsers : []) {
          const userId = user && (user.user_id || user.id || user.userId);
          if (userId != null && !seedUserIds.includes(String(userId))) {
            seedUserIds.push(String(userId));
          }
        }
      } catch (e) {
        // Existing seed users remain available for the next year probe.
      }
    }
  }

  // Sort old → new so dropdowns and all-time aggregations stay chronological.
  seasons.sort((a, b) => {
    if (a.season == null && b.season == null) return 0;
    if (a.season == null) return 1;
    if (b.season == null) return -1;
    const first = Number(a.season);
    const second = Number(b.season);
    if (Number.isFinite(first) && Number.isFinite(second)) return first - second;
    return String(a.season).localeCompare(String(b.season));
  });

  return { seasons, prevChain };
}

/**
 * Pick the "live" league out of a seasons chain — the one we should default
 * to for current-week matchups, power rankings, trade ledger, etc.
 *
 * Priority:
 *   1. Newest league with status === 'in_season' (live games being played)
 *   2. Newest league with status === 'complete'   (last season's final results)
 *   3. Newest league overall                       (any state)
 *
 * Returns the matching `{ league_id, season, name, status }` entry — or
 * `null` if the chain is empty.
 */
export function pickActiveLeague(chain) {
  if (!Array.isArray(chain) || chain.length === 0) return null;
  // Walk newest → oldest.
  const reversed = [...chain].reverse();
  let inSeason = null,
    complete = null;
  for (const s of reversed) {
    if (!inSeason && s.status === 'in_season') inSeason = s;
    if (!complete && s.status === 'complete') complete = s;
    if (inSeason && complete) break;
  }
  return inSeason || complete || reversed[0];
}

/**
 * Find the most recent fantasy week with non-trivial scoring for a given
 * league. We first read `settings.last_scored_leg` from league metadata
 * (Sleeper's own canonical answer to "which week was last scored"), then
 * fall back to scanning backward from the configured season end (or the
 * live league leg when no BFA season format is available).
 *
 * Returns `{ week, avgPoints }` or `null` if nothing matches.
 */
export async function getCurrentWeekForLeague(leagueId, { maxWeek = null, minAvg = 20 } = {}) {
  let meta = null;
  try {
    meta = await getLeague(leagueId);
  } catch (e) {
    /* Fall back to an explicit maxWeek or a one-week probe. */
  }

  const seasonFormat = getSeasonFormat(meta?.season, meta?.settings, meta);
  const configuredStart = Number(meta?.settings?.playoff_week_start);
  const lastScored = Number(meta?.settings?.last_scored_leg);
  const currentLeg = Number(meta?.settings?.leg);
  const requestedMax = Number(maxWeek);
  const maxWeekToScan = Number.isInteger(requestedMax) && requestedMax > 0
    ? requestedMax
    : seasonFormat?.playoffEnd ??
      (Number.isInteger(configuredStart) && configuredStart > 1
        ? configuredStart + 2
        : (lastScored > 0 ? lastScored : currentLeg > 0 ? currentLeg : 1));

  // Prefer Sleeper's own last_scored_leg when its matchup payload is available.
  const lastNum = Number(meta?.settings?.last_scored_leg);
  if (lastNum > 0 && lastNum <= maxWeekToScan) {
    const m = await getMatchupsForWeek(leagueId, lastNum).catch(() => null);
    if (Array.isArray(m) && m.length > 0) {
      let total = 0;
      for (const e of m) total += Number(e?.points ?? 0) || 0;
      const avg = total / m.length;
      if (avg >= minAvg) return { week: lastNum, avgPoints: avg };
    }
  }

  for (let wk = maxWeekToScan; wk >= 1; wk--) {
    const m = await getMatchupsForWeek(leagueId, wk).catch(() => null);
    if (!Array.isArray(m) || m.length === 0) continue;
    let total = 0,
      count = 0;
    for (const e of m) {
      const pts = Number(e?.points ?? 0) || 0;
      total += pts;
      count += 1;
    }
    const avg = count ? total / count : 0;
    if (avg >= minAvg) return { week: wk, avgPoints: avg };
  }
  return null;
}

// ─── Transactions / Trades ──────────────────────────────────────────────

/** Resolve the season's actual final fantasy week instead of assuming 25. */
async function resolveTransactionWeekEnd(leagueId, requestedWeekTo = null) {
  const requested = Number(requestedWeekTo);
  if (Number.isInteger(requested) && requested > 0) return requested;

  try {
    const league = await getLeague(leagueId);
    const format = getSeasonFormat(league?.season, league?.settings, league);
    if (Number.isInteger(format?.playoffEnd) && format.playoffEnd > 0) return format.playoffEnd;

    const playoffStart = Number(league?.settings?.playoff_week_start);
    if (Number.isInteger(playoffStart) && playoffStart > 1) return playoffStart + 2;

    const lastScored = Number(league?.settings?.last_scored_leg);
    const currentLeg = Number(league?.settings?.leg);
    if (lastScored > 0) return lastScored;
    if (currentLeg > 0) return currentLeg;
  } catch (e) {
    console.warn('[Transactions] unable to resolve season week range', e);
  }

  return 1;
}

/**
 * Fetch transactions (trades + waivers + free agent moves) for one round
 * (a.k.a. week) of a league. A short cache keeps completed trades current.
 */
export async function getTransactionsForWeek(leagueId, week, ttl = CACHE_60_SEC) {
  try {
    const d = await fetchWithCache(
      `${BASE}/league/${encodeURIComponent(leagueId)}/transactions/${encodeURIComponent(week)}`,
      {},
      ttl
    );
    return Array.isArray(d) ? d : [];
  } catch (e) {
    return [];
  }
}

/**
 * Pull completed transactions across a range of weeks. `limit` is applied
 * independently to each transaction type so high-volume waivers do not hide
 * less frequent trades from the category filters. Results are globally sorted.
 */
export async function getRecentTransactions(
  leagueId,
  { weekFrom = 1, weekTo = null, limit = 18, onProgress } = {}
) {
  // Scan newest weeks first so the newest activity can be rendered before
  // older weeks have finished loading. The upper bound follows the selected
  // league's own season format unless a caller explicitly supplies one.
  const resolvedWeekTo = await resolveTransactionWeekEnd(leagueId, weekTo);
  const firstWeek = Math.max(1, Number.isInteger(Number(weekFrom)) ? Number(weekFrom) : 1);
  const weeks = [];
  for (let week = resolvedWeekTo; week >= firstWeek; week--) weeks.push(week);

  const byType = new Map();
  const batchSize = 4;

  // Keep a recent window for each category so frequent waiver activity cannot
  // crowd completed trades out before the user selects the Trades filter.
  const buildRecent = () => {
    const recent = [];
    for (const entries of byType.values()) {
      const sorted = entries.slice().sort((a, b) =>
        Number(b.status_updated || b.created || 0) - Number(a.status_updated || a.created || 0)
      );
      recent.push(...sorted.slice(0, limit));
    }
    return recent.sort((a, b) =>
      Number(b.status_updated || b.created || 0) - Number(a.status_updated || a.created || 0)
    );
  };

  for (let offset = 0; offset < weeks.length; offset += batchSize) {
    const batch = weeks.slice(offset, offset + batchSize);
    const lists = await Promise.all(
      batch.map((week) => getTransactionsForWeek(leagueId, week))
    );

    for (let i = 0; i < lists.length; i++) {
      for (const transaction of lists[i] || []) {
        if (!transaction || String(transaction.status || '').toLowerCase() !== 'complete') continue;
        const type = String(transaction.type || 'other').toLowerCase();
        const entries = byType.get(type) || [];
        entries.push({ ...transaction, type, _week: batch[i] });
        byType.set(type, entries);
      }
    }

    // Allow the home page to show discovered transactions as each small
    // batch completes instead of waiting for every week endpoint.
    if (typeof onProgress === 'function') {
      try { onProgress(buildRecent()); }
      catch (error) { console.warn('[Transactions] progress callback failed:', error); }
    }
  }

  return buildRecent();
}

/** Backwards-compatible trade-only helper for existing callers. */
export async function getRecentTrades(leagueId, { weekFrom = 1, weekTo = null, limit = 20 } = {}) {
  const resolvedWeekTo = await resolveTransactionWeekEnd(leagueId, weekTo);
  const firstWeek = Math.max(1, Number.isInteger(Number(weekFrom)) ? Number(weekFrom) : 1);
  const weeks = [];
  for (let week = firstWeek; week <= resolvedWeekTo; week++) weeks.push(week);
  const lists = await Promise.all(weeks.map((week) => getTransactionsForWeek(leagueId, week)));
  const trades = [];
  for (let i = 0; i < lists.length; i++) {
    for (const transaction of lists[i] || []) {
      if (transaction?.type === 'trade' && transaction.status === 'complete') {
        trades.push({ ...transaction, _week: weeks[i] });
      }
    }
  }
  trades.sort((a, b) => Number(b.status_updated || b.created || 0) - Number(a.status_updated || a.created || 0));
  return trades.slice(0, limit);
}
