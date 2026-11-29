<!-- src/routes/admin/generate-season-matchups/+page.svelte (client-side fetched) -->
<script>
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { getSeasonsChain, getRosterMapWithOwners, BASE_LEAGUE_ID } from '$lib/api';
  import { computeParticipantPoints } from '$lib/compute';
  import { getSeasonFormat } from '$lib/compute/seasonFormat';
  import SkeletonLoader from '$lib/components/SkeletonLoader.svelte';
  import ErrorBoundary from '$lib/components/ErrorBoundary.svelte';

  let loading = true;
  let error = null;
  let messages = [];
  let outputs = [];

  const AUTO_SCORE_SOURCES = new Set([
    'sleeper_custom_points',
    'sleeper_points',
    'starter_fallback'
  ]);

  function teamScoreSource(entry) {
    for (const [field, source] of [
      ['custom_points', 'sleeper_custom_points'],
      ['points', 'sleeper_points']
    ]) {
      const value = entry?.[field];
      if (value == null || value === '') continue;
      if (Number.isFinite(Number(value))) return source;
    }
    const starters = Array.isArray(entry?.starters) ? entry.starters : [];
    const points = Array.isArray(entry?.starters_points) ? entry.starters_points : [];
    return starters.length > 0 && points.length === starters.length ? 'starter_fallback' : null;
  }

  function applySavedScore(row, previousRow, side, score, source, completed) {
    const scoreKey = side === 'A' ? 'teamAScore' : 'teamBScore';
    const sourceKey = side === 'A' ? 'teamAScoreSource' : 'teamBScoreSource';
    const hasPrevious = previousRow && Object.prototype.hasOwnProperty.call(previousRow, scoreKey);
    // BFA-marked overrides and older unmarked scores are manual and are always preserved.
    if (hasPrevious && !AUTO_SCORE_SOURCES.has(previousRow[sourceKey])) {
      row[scoreKey] = previousRow[scoreKey];
      if (previousRow[sourceKey]) row[sourceKey] = previousRow[sourceKey];
      return;
    }
    if (completed && source && Number.isFinite(Number(score))) {
      row[scoreKey] = Number(score);
      row[sourceKey] = source;
      return;
    }
    if (hasPrevious) {
      row[scoreKey] = previousRow[scoreKey];
      if (previousRow[sourceKey]) row[sourceKey] = previousRow[sourceKey];
    }
  }

  async function fetchLeagueFresh(leagueId) {
    const url = 'https://api.sleeper.app/v1/league/' + encodeURIComponent(leagueId);
    const response = await fetch(url, { headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error('Sleeper league request failed for ' + leagueId + ': HTTP ' + response.status + ' ' + response.statusText);
    return response.json();
  }

  async function fetchMatchupsFresh(leagueId, week) {
    const url = 'https://api.sleeper.app/v1/league/' + encodeURIComponent(leagueId) + '/matchups/' + week;
    const response = await fetch(url, { headers: { accept: 'application/json' } });
    if (response.status === 404) return [];
    if (!response.ok) {
      throw new Error('Sleeper request failed for league ' + leagueId + ', week ' + week + ': HTTP ' + response.status + ' ' + response.statusText);
    }
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Sleeper returned an invalid matchup payload for league ' + leagueId + ', week ' + week + '.');
    return data;
  }

  async function loadExistingSnapshot(year) {
    const response = await fetch('/season_matchups/' + year + '.json');
    if (response.status === 404) return {};
    if (!response.ok) {
      throw new Error('Could not read existing ' + year + '.json (HTTP ' + response.status + '). Refusing to overwrite unverified overrides.');
    }
    const snapshot = await response.json();
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
      throw new Error('Existing ' + year + '.json is not a valid object. Refusing to overwrite it.');
    }
    return snapshot;
  }

  function copyJSON(jsonStr) {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(jsonStr).then(
        () => alert('JSON copied to clipboard — paste into GitHub file.'),
        (err) => alert('Copy failed: ' + String(err))
      );
    } else {
      window.prompt('Copy the JSON below (Ctrl+C / Cmd+C):', jsonStr);
    }
  }

  async function generate() {
    loading = true; error = null; messages = []; outputs = [];
    try {
      const yearsParam = $page.url.searchParams.get('years');
      const { seasons } = await getSeasonsChain(BASE_LEAGUE_ID);
      // Default = every completed season. Use ?years=2025,2026 to select seasons.
      const completedYears = seasons
        .filter((s) => s.status === 'complete' && s.season)
        .map((s) => String(s.season));
      const years = yearsParam
        ? yearsParam.split(',').map(y => y.trim()).filter(Boolean)
        : completedYears;
      messages = [`Requested years: ${years.join(', ') || '(none — all seasons appear in-progress)'}`];
      for (const yr of years) {
        const target = seasons.find(s => String(s.season) === yr);
        if (!target) { messages = [...messages, `Skip ${yr}: no league found in chain`]; continue; }
        messages = [...messages, `Processing ${yr} (league ${target.league_id})…`];

        const league = await fetchLeagueFresh(target.league_id);
        const seasonFormat = getSeasonFormat(yr, league?.settings);
        if (!seasonFormat) throw new Error('No BFA season format is configured for ' + yr + '.');
        const { playoffStart, playoffEnd, playoffTeams, toiletBowlTeams } = seasonFormat;
        const rosterMap = await getRosterMapWithOwners(target.league_id);
        const previous = await loadExistingSnapshot(yr);
        const currentLeg = Number(league?.settings?.leg);
        const completedThroughWeek = league?.status === 'complete'
          ? playoffEnd
          : Number.isInteger(currentLeg) && currentLeg > 1 ? Math.min(currentLeg - 1, playoffEnd) : 0;
        const weeks = {};
        for (let week = 1; week <= playoffEnd; week++) {
          const raw = await fetchMatchupsFresh(target.league_id, week);
          const previousWeekRows = Array.isArray(previous[String(week)]) ? previous[String(week)] : [];
          if (!Array.isArray(raw) || !raw.length) {
            if (previousWeekRows.length) weeks[String(week)] = previousWeekRows;
            continue;
          }
          const byM = {};
          for (let i = 0; i < raw.length; i++) {
            const m = raw[i];
            const mid = m.matchup_id ?? m.matchupId ?? ('auto'+i);
            if (!byM[mid]) byM[mid] = [];
            byM[mid].push(m);
          }
          const weekRows = Object.entries(byM).map(([mid, arr]) => {
            if (arr.length !== 2) return null;
            const [a, b] = arr;
            const aId = String(a.roster_id ?? '');
            const bId = String(b.roster_id ?? '');
            const aMeta = rosterMap[aId] || {};
            const bMeta = rosterMap[bId] || {};
            const teamA = {
              rosterId: aId, name: aMeta.team_name, ownerName: aMeta.owner_name,
              avatar: aMeta.team_avatar, starters: a.starters || [], starters_points: a.starters_points
            };
            const teamB = {
              rosterId: bId, name: bMeta.team_name, ownerName: bMeta.owner_name,
              avatar: bMeta.team_avatar, starters: b.starters || [], starters_points: b.starters_points
            };
            const row = { matchup_id: Number(mid) || mid, week, teamA, teamB };
            const previousRow = (previous[String(week)] || []).find(
              (candidate) => String(candidate.matchup_id) === String(row.matchup_id)
            );
            const sourceA = teamScoreSource(a);
            const sourceB = teamScoreSource(b);
            applySavedScore(row, previousRow, 'A', sourceA ? computeParticipantPoints(a) : null, sourceA, week <= completedThroughWeek);
            applySavedScore(row, previousRow, 'B', sourceB ? computeParticipantPoints(b) : null, sourceB, week <= completedThroughWeek);
            return row;
          }).filter(Boolean);
          const rebuiltMatchupIds = new Set(weekRows.map((row) => String(row.matchup_id)));
          for (const previousRow of previousWeekRows) {
            if (!rebuiltMatchupIds.has(String(previousRow.matchup_id))) weekRows.push(previousRow);
          }
          if (weekRows.length) weeks[String(week)] = weekRows;
        }
        outputs = [...outputs, {
          year: yr,
          meta: {
            playoff_week_start: playoffStart,
            playoff_week_end: playoffEnd,
            playoff_teams: playoffTeams,
            toilet_bowl_teams: toiletBowlTeams
          },
          weeks
        }];
        messages = [...messages, `Done ${yr}: ${Object.keys(weeks).length} weeks`];
      }
    } catch (e) {
      console.error('[Admin] failed', e);
      error = e;
    } finally {
      loading = false;
    }
  }

  onMount(generate);
</script>

<div class="page wrap">
  <header class="page-head rise">
    <div class="eyebrow">Admin · Tooling</div>
    <h1 class="page-title">Generate Season Matchups JSON</h1>
    <p class="page-sub">Manually regenerates full season snapshots, capped at each season’s configured final playoff week. Files are NOT written — copy the JSON into GitHub. BFA overrides and unmarked legacy scores are preserved; generated Sleeper totals can refresh. Pass <code>?years=2022,2023,2024</code> in the URL.</p>
  </header>

  {#if loading}
    <SkeletonLoader variant="text" count={6} />
  {:else if error}
    <ErrorBoundary {error} onRetry={generate} context="admin tool" />
  {:else}
    <section class="block">
      <div class="block-head"><h2 class="block-title">Messages</h2></div>
      {#if messages.length}
        <ol class="msg-list">{#each messages as m}<li>{m}</li>{/each}</ol>
      {:else}<div class="empty-card">No messages.</div>{/if}
    </section>

    {#each outputs as out}
      <section class="block">
        <div class="block-head">
          <div>
            <h2 class="block-title">Season {out.year}</h2>
            <div class="meta-line">Playoffs: <strong>Weeks {out.meta.playoff_week_start}–{out.meta.playoff_week_end}</strong> · Qualifiers: <strong>{out.meta.playoff_teams}</strong> · Toilet Bowl: <strong>{out.meta.toilet_bowl_teams ?? 'Sleeper setting'}</strong> · Weeks: <strong>{Object.keys(out.weeks).length}</strong></div>
          </div>
          <button class="btn primary sm" on:click={() => copyJSON(JSON.stringify({ ...out.meta, ...out.weeks }, null, 2))} data-testid={`admin-copy-${out.year}`}>Copy JSON</button>
        </div>
        <div class="block-body"><pre class="jsonblob">{JSON.stringify(out.weeks, null, 2)}</pre></div>
      </section>
    {/each}
  {/if}
</div>

<style>
  .page { padding: 2.5rem 0 4rem; }
  .page-head { margin-bottom: 2rem; }
  .page-title { font-family: var(--font-display); font-size: clamp(2rem, 5vw, 3.5rem); line-height: 1; text-transform: uppercase; margin: 0.4rem 0 0.5rem; }
  .page-sub { color: var(--text-secondary); max-width: 70ch; }
  .page-sub code { background: var(--surface-2); color: var(--accent); padding: 0.1rem 0.4rem; border-radius: var(--r-sm); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.85rem; }
  .block { background: var(--surface-1); border: 1px solid var(--border-subtle); border-radius: var(--r-sm); overflow: hidden; margin-bottom: 1rem; }
  .block-head { display: flex; justify-content: space-between; align-items: center; padding: 1rem 1.25rem; border-bottom: 1px solid var(--border-subtle); gap: 1rem; flex-wrap: wrap; }
  .block-title { font-family: var(--font-display); font-size: 1.3rem; text-transform: uppercase; letter-spacing: 0.05em; margin: 0; }
  .meta-line { color: var(--text-tertiary); font-size: 0.85rem; margin-top: 0.25rem; }
  .meta-line strong { color: var(--accent); }
  .block-body { padding: 1rem 1.25rem; }
  .msg-list { padding: 1rem 2.25rem; margin: 0; color: var(--text-secondary); font-size: 0.9rem; display: flex; flex-direction: column; gap: 0.4rem; }
  .jsonblob { background: var(--bg-base); color: var(--text-secondary); border: 1px solid var(--border-subtle); border-radius: var(--r-sm); padding: 1rem; overflow: auto; max-height: 480px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.8rem; line-height: 1.5; }
  .empty-card { padding: 1.5rem; text-align: center; color: var(--text-secondary); }
</style>
