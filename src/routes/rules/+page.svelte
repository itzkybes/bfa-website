<!--
  src/routes/rules/+page.svelte — League rulebook.

  - Official BFA scoring values are maintained in `$lib/utils/scoringLabels.js`.
  - Roster position counts continue to come from the active Sleeper league.
  - House rules document the league's current dynasty, draft, FAAB, trade,
    playoff, and roster policies.
-->
<script>
  import { onMount } from 'svelte';
  import { getLeague, getSeasonsChain, pickActiveLeague, BASE_LEAGUE_ID } from '$lib/api';
  import {
    BFA_SCORING_RULES,
    labelForScoringKey,
    groupForScoringKey,
    GROUP_ORDER,
    GROUP_LABELS
  } from '$lib/utils/scoringLabels';
  import { getSeasonFormat } from '$lib/compute/seasonFormat';
  import SkeletonLoader from '$lib/components/SkeletonLoader.svelte';
  import ErrorBoundary from '$lib/components/ErrorBoundary.svelte';

  let loading = true;
  let error = null;
  let league = null;
  let groupedScoring = {};        // group -> [{ key, label, value }]
  let rosterSlots = [];
  let seasonFormat = null;

  $: numberOfTeams = Number(league?.settings?.num_teams);
  // The active season length comes from the shared season-format module;
  // the remaining league policies below are explicitly maintained BFA rules.
  $: houseRules = [
    {
      title: 'League Format',
      bullets: [
        Number.isInteger(numberOfTeams) && numberOfTeams > 0
          ? `${numberOfTeams}-team head-to-head NBA fantasy league.`
          : 'Head-to-head NBA fantasy league.',
        'Each weekly matchup is decided by the fantasy points scored by each team’s selected starting lineup.',
        'Owners select which player games count toward each week’s total through Sleeper’s game-selection feature.',
        seasonFormat
          ? `The regular season runs ${seasonFormat.regularSeasonWeeks} weeks.`
          : 'The regular-season length follows the active season’s Sleeper configuration.'
      ]
    },
    {
      title: 'Playoffs & Toilet Bowl',
      bullets: [
        'Eight teams qualify for the championship bracket.',
        'The other three teams compete in the Toilet Bowl to determine the league’s Biggest Loser.',
        'The playoffs consist of three rounds, with one week per round.',
        'Points For is the regular-season standings tiebreaker.'
      ]
    },
    {
      title: 'Dynasty & Keeper Format',
      bullets: [
        'BFA is a dynasty/keeper hybrid and operates as a dynasty league between keeper drafts.',
        'A keeper draft takes place every three years. Each team keeps five players plus one eligible rookie drafted in the league since the previous keeper draft.',
        'Example cycle (assuming a 2026 keeper draft): 2027 and 2028 are dynasty seasons, followed by the next keeper draft in 2029. At the 2029 draft, each team keeps five players plus one eligible rookie drafted during the 2026–2028 cycle.'
      ]
    },
    {
      title: 'Draft Process',
      bullets: [
        'Drafts are conducted asynchronously through Sleeper, with a 24-hour timer for each pick.'
      ]
    },
    {
      title: 'Free Agency & FAAB',
      bullets: [
        'Free agents are acquired through FAAB bidding.',
        'Every team starts with a $50 FAAB budget.'
      ]
    },
    {
      title: 'Trades',
      bullets: [
        'The trade deadline is Week 17.',
        'Once accepted, trades normally take three days to process.',
        'For a trade accepted at the deadline, the commissioner may push it through early once the league approves it.'
      ]
    },
    {
      title: 'Roster Management',
      bullets: [
        'Each team has two IR slots. Day-to-Day players are eligible to be placed in an IR slot.',
        'Each team has two taxi slots. Any player may be placed on taxi, provided the assignment is set before the season begins.',
        'The starting lineup and bench slot counts follow the active Sleeper roster-position configuration shown above.'
      ]
    },
    {
      title: 'Score Overrides',
      bullets: [
        'Sleeper’s scoring engine is the source of truth during the live season.',
        'For finalized seasons in this site, any manual correction (forfeit, fixed missed lock, etc.) is applied by editing `teamAScore` / `teamBScore` directly in `/static/season_matchups/{year}.json`.',
        'See `CONTRIBUTING.md` in the repo for the full data-lifecycle write-up.'
      ]
    }
  ];

  async function loadData() {
    loading = true; error = null;
    try {
      let leagueId = BASE_LEAGUE_ID;
      let discoveredSeason = null;
      try {
        const { seasons } = await getSeasonsChain(BASE_LEAGUE_ID);
        const active = pickActiveLeague(seasons);
        if (active?.league_id) {
          leagueId = String(active.league_id);
          discoveredSeason = active.season;
        }
      } catch (e) {
        // The anchor league remains a valid fallback if season discovery is unavailable.
      }

      league = await getLeague(leagueId);
      seasonFormat = getSeasonFormat(league?.season ?? discoveredSeason, league?.settings, league);
      groupedScoring = groupScoring();
      rosterSlots = parseRosterSlots(league?.roster_positions || []);
    } catch (err) {
      error = err;
      console.error('[Rules] load error:', err);
    } finally {
      loading = false;
    }
  }

  function groupScoring() {
    const groups = {};
    for (const rule of BFA_SCORING_RULES) {
      const key = rule.key;
      const value = Number(rule.value);
      if (!Number.isFinite(value) || value === 0) continue;
      const group = groupForScoringKey(key);
      if (!groups[group]) groups[group] = [];
      groups[group].push({ key, label: labelForScoringKey(key), value });
    }
    // Sort each group: positives first (desc), then negatives (asc).
    for (const g of Object.keys(groups)) {
      groups[g].sort((a, b) => {
        if ((a.value >= 0) !== (b.value >= 0)) return a.value >= 0 ? -1 : 1;
        return Math.abs(b.value) - Math.abs(a.value);
      });
    }
    return groups;
  }

  function parseRosterSlots(positions) {
    if (!Array.isArray(positions)) return [];
    const counts = {};
    for (const p of positions) counts[p] = (counts[p] || 0) + 1;
    const order = ['PG', 'SG', 'G', 'SF', 'PF', 'F', 'C', 'UTIL', 'BN', 'IR', 'TAXI'];
    return order
      .filter((p) => counts[p])
      .map((p) => ({ pos: p, count: counts[p] }))
      .concat(
        Object.keys(counts)
          .filter((p) => !order.includes(p))
          .map((p) => ({ pos: p, count: counts[p] }))
      );
  }

  function fmtVal(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '—';
    if (Number.isInteger(number)) return String(number);
    return number.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  }

  onMount(loadData);
</script>

<div class="page wrap">
  <header class="page-head rise">
    <div class="eyebrow">League · Documentation</div>
    <h1 class="page-title">Rules &amp; Scoring</h1>
    <p class="page-sub">Official BFA scoring values, roster configuration, and league rules.</p>
  </header>

  {#if loading}
    <SkeletonLoader variant="text" count={8} />
  {:else if error}
    <ErrorBoundary {error} onRetry={loadData} context="rules" />
  {:else}
    <!-- ROSTER ──────────────────────────────────────────────── -->
    {#if rosterSlots.length}
      <section class="block" data-testid="rules-roster">
        <div class="block-head">
          <h2 class="block-title">Roster Configuration</h2>
          <div class="meta-line">{league?.settings?.num_teams ?? '?'} owners · {league?.name ?? 'Badger Bowl'}</div>
        </div>
        <div class="slots">
          {#each rosterSlots as s}
            <div class="slot" data-testid={`roster-slot-${s.pos}`}>
              <span class="slot-pos">{s.pos}</span>
              <span class="slot-count">×{s.count}</span>
            </div>
          {/each}
        </div>
        <p class="slot-note">
          The current weekly lineup uses nine starters; the exact position mix and bench depth follow the active Sleeper league settings. Each team also has two IR slots (Day-to-Day players are eligible) and two taxi slots; taxi assignments must be set before the season begins.
        </p>
      </section>
    {/if}

    <!-- SCORING (data-driven) ──────────────────────────────── -->
    <section class="block" data-testid="rules-scoring">
      <div class="block-head">
        <h2 class="block-title">Scoring System</h2>
        <div class="meta-line">Official BFA values</div>
      </div>

      <div class="scoring-grid">
        {#each GROUP_ORDER as g}
          {#if groupedScoring[g]?.length}
            <div class="scoring-group" data-testid={`scoring-group-${g}`}>
              <div class="group-title">{GROUP_LABELS[g]}</div>
              <table class="bfa-table scoring-table" aria-label={`${GROUP_LABELS[g]} scoring values`}>
                <thead>
                  <tr>
                    <th scope="col">Category</th>
                    <th scope="col" class="points-heading">Points</th>
                  </tr>
                </thead>
                <tbody>
                  {#each groupedScoring[g] as row}
                    <tr class:negative={row.value < 0}>
                      <td class="lbl">{row.label}</td>
                      <td class="val">
                        <span class="points-value" class:negative-value={row.value < 0}>
                          {row.value > 0 ? '+' : ''}{Number(row.value).toFixed(2)}
                        </span>
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        {/each}
      </div>
    </section>

    <!-- HOUSE RULES ─────────────────────────────────────────── -->
    <div class="rules-grid" data-testid="rules-grid">
      {#each houseRules as section, i}
        <section class="block rule-card" data-testid={`house-rule-${i}`}>
          <div class="block-head">
            <h2 class="block-title">{section.title}</h2>
          </div>
          <ul class="rules-list">
            {#each section.bullets as b}
              <li>{b}</li>
            {/each}
          </ul>
        </section>
      {/each}
    </div>

    <!-- Footer note -->
    <p class="footer-note">
      Rules questions? Ping the commish in the league chat. To edit this page, see <code>src/routes/rules/+page.svelte</code>.
    </p>
  {/if}
</div>

<style>
  .page { padding: 1.6rem 0 3rem; }

  .page-head { margin-bottom: 1.25rem; }

  .page-title {
    font-family: var(--font-display);
    font-size: clamp(2.2rem, 4.5vw, 3.4rem);
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--text-primary);
    margin: 0.25rem 0 0.75rem;
  }

  .page-sub {
    color: var(--text-secondary);
    font-size: 0.94rem;
    max-width: 72ch;
    line-height: 1.5;
    margin: 0;
  }

  .block {
    background: var(--surface-1);
    border: 1px solid var(--border-subtle);
    border-radius: var(--r-sm);
    margin-bottom: 0.85rem;
    padding: 1.1rem 1.2rem;
  }

  .block-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem;
    flex-wrap: wrap;
    margin-bottom: 0.7rem;
    padding-bottom: 0.55rem;
    border-bottom: 1px solid var(--border-subtle);
  }

  .block-title {
    font-family: var(--font-display);
    font-size: 1.2rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--text-primary);
    margin: 0;
  }

  .meta-line {
    color: var(--text-tertiary);
    font-size: 0.75rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    font-weight: 700;
  }

  /* Roster slots */
  .slots {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }

  .slot {
    display: inline-flex;
    align-items: baseline;
    gap: 0.4rem;
    padding: 0.38rem 0.65rem;
    background: var(--surface-2);
    border: 1px solid var(--border-subtle);
    border-radius: var(--r-sm);
  }

  .slot-pos {
    font-family: var(--font-display);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--accent);
    font-size: 0.95rem;
  }

  .slot-count {
    color: var(--text-secondary);
    font-weight: 600;
    font-size: 0.85rem;
  }

  .slot-note {
    margin: 0.7rem 0 0;
    color: var(--text-secondary);
    font-size: 0.84rem;
    line-height: 1.5;
  }

  /* Scoring */
  .scoring-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
  }

  .scoring-group {
    background: var(--surface-2);
    border: 1px solid var(--border-subtle);
    border-radius: var(--r-sm);
    padding: 0.7rem 0.85rem 0.75rem;
  }

  .group-title {
    font-family: var(--font-body);
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.16em;
    font-size: 0.7rem;
    color: var(--brand);
    margin-bottom: 0.35rem;
    padding-bottom: 0.35rem;
    border-bottom: 1px solid var(--border-subtle);
  }

  .scoring-table {
    width: 100%;
    table-layout: fixed;
    font-size: 0.84rem;
  }

  .scoring-table thead th {
    padding: 0.32rem 0.5rem;
    background: transparent;
    font-size: 0.62rem;
    letter-spacing: 0.09em;
  }

  .scoring-table thead .points-heading {
    width: 5.2rem;
    text-align: right;
  }

  .scoring-table tbody td {
    padding: 0.4rem 0.5rem;
    line-height: 1.25;
  }

  .scoring-table tbody tr:last-child td { border-bottom: 0; }

  .scoring-table .lbl {
    color: var(--text-secondary);
    font-size: 0.84rem;
  }

  .scoring-table .val {
    width: 5.2rem;
    text-align: right;
    white-space: nowrap;
  }

  .points-value {
    display: inline-block;
    min-width: 3.6rem;
    color: var(--text-primary);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.84rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  .points-value.negative-value { color: #fca5a5; }

  .rules-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 0.85rem;
  }

  .rule-card {
    margin: 0 0 0.85rem;
    padding: 1rem 1.1rem;
  }

  /* Rules lists */
  .rules-list {
    margin: 0;
    padding-left: 1.3rem;
    list-style: square;
  }

  .rules-list li {
    color: var(--text-secondary);
    padding: 0.2rem 0;
    line-height: 1.45;
    font-size: 0.88rem;
  }

  .rules-list li :global(code) {
    background: var(--surface-2);
    color: var(--accent);
    padding: 0.1rem 0.35rem;
    border-radius: var(--r-sm);
    font-size: 0.85em;
  }

  .footer-note {
    color: var(--text-tertiary);
    font-size: 0.85rem;
    margin-top: 2rem;
    padding-top: 1rem;
    border-top: 1px dashed var(--border-subtle);
  }

  .footer-note code {
    background: var(--surface-2);
    color: var(--accent);
    padding: 0.1rem 0.35rem;
    border-radius: var(--r-sm);
    font-size: 0.9em;
  }

  @media (max-width: 760px) {
    .scoring-grid,
    .rules-grid { grid-template-columns: 1fr; }
  }

  @media (max-width: 640px) {
    .block { padding: 0.95rem; }
    .block-title { font-size: 1.1rem; }
    .meta-line { font-size: 0.66rem; }
  }
</style>
