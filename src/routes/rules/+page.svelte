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
    // BFA_SCORING_RULES is ordered for display: common events first,
    // followed by milestone bonuses and rare foul events. Preserve that order.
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
    <p class="page-sub">The BFA rulebook, from roster setup and scoring to the postseason and long-term team building.</p>
  </header>

  {#if loading}
    <SkeletonLoader variant="text" count={8} />
  {:else if error}
    <ErrorBoundary {error} onRetry={loadData} context="rules" />
  {:else}
    <section class="block" data-testid="rules-roster">
      <div class="section-heading">
        <div><span class="section-kicker">01 · Team setup</span><h2 class="block-title">Roster Configuration</h2></div>
        <span class="meta-line">Active Sleeper roster settings</span>
      </div>
      <p class="section-intro">Regular-season and Championship Bracket matchups use nine selected starters. Toilet Bowl matchup scores use each team's best possible valid lineup for the week, selected from all lineup-eligible players on that team's roster.</p>
      {#if rosterSlots.length}
        <div class="slots">
          {#each rosterSlots as s}
            <div class="slot" data-testid={`roster-slot-${s.pos}`}>
              <span class="slot-pos">{s.pos}</span><span class="slot-count">×{s.count}</span>
            </div>
          {/each}
        </div>
      {/if}
      <div class="roster-policies">
        <div class="policy-item"><span class="policy-count">2</span><div><span class="policy-title">IR slots</span><p>Day-to-Day players are eligible. If a player loses IR eligibility, the manager must move them to the active roster or drop them before making additional roster moves.</p></div></div>
        <div class="policy-item"><span class="policy-count">2</span><div><span class="policy-title">Taxi slots</span><p>Any player may be assigned before the season starts. Taxi assignments lock when the season begins; players can be promoted, but cannot be returned to taxi that season.</p></div></div>
      </div>
    </section>

    <section class="block" data-testid="rules-scoring">
      <div class="section-heading">
        <div><span class="section-kicker">02 · Earning points</span><h2 class="block-title">Scoring System</h2></div>
        <span class="meta-line">Official BFA values</span>
      </div>
      <p class="section-intro scoring-intro">Scoring categories are organized roughly by how often they occur: common box-score events first, milestone bonuses next, and rare foul events last.</p>
      <div class="scoring-grid">
        {#each GROUP_ORDER as g}
          {#if groupedScoring[g]?.length}
            <div class="scoring-group" class:wide-group={g === 'common'} data-testid={`scoring-group-${g}`}>
              <div class="group-title">{GROUP_LABELS[g]}</div>
              <table class="bfa-table scoring-table" aria-label={`${GROUP_LABELS[g]} scoring values`}>
                <thead><tr><th scope="col">Category</th><th scope="col" class="points-heading">Points</th></tr></thead>
                <tbody>
                  {#each groupedScoring[g] as row}
                    <tr>
                      <td class="lbl">{row.label}</td>
                      <td class="val"><span class="points-value" class:negative-value={row.value < 0}>{row.value > 0 ? '+' : ''}{Number(row.value).toFixed(2)}</span></td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        {/each}
      </div>
    </section>

    <section class="block" data-testid="rules-season">
      <div class="section-heading">
        <div><span class="section-kicker">03 · How the season works</span><h2 class="block-title">Regular Season &amp; Playoffs</h2></div>
        <span class="meta-line">{seasonFormat ? `${seasonFormat.regularSeasonWeeks}-week regular season` : 'Season length follows Sleeper settings'}</span>
      </div>
      <p class="section-intro">Teams compete head-to-head each week. Regular-season and Championship Bracket scores use the selected starters; Toilet Bowl matchup scores use each team's best possible valid lineup for that week.</p>
      <div class="competition-grid">
        <div class="competition-card" data-testid="championship-bracket">
          <span class="competition-number">8 teams</span><h3>Championship Bracket</h3>
          <p>Four opening-round matchups lead to two semifinals. The final week decides the championship and 3rd/4th place, while the opening-round teams outside the semifinals play through placement games to settle 5th–8th.</p>
          <span class="competition-foot">3 rounds · 1 week each · 1st–8th place</span>
        </div>
        <div class="competition-card" data-testid="toilet-bowl-bracket">
          <span class="competition-number">6 teams</span><h3>Toilet Bowl</h3>
          <p>The six teams outside the championship bracket compete in the Toilet Bowl. Teams that lose move on through the next round of the Toilet Bowl path, with the bracket settling every team's final position from 9th through 14th. The team that finishes last is crowned the Biggest Loser. Toilet Bowl scores are calculated using each team's best possible valid lineup: the highest-scoring legal combination of lineup-eligible players on its roster that week, not just the manager-submitted starters.</p>
          <span class="competition-foot">3 rounds · 1 week each · 9th–14th place</span>
        </div>
      </div>
      <p class="rules-note">Points For is the regular-season standings tiebreaker. If a Championship Bracket matchup ends tied, the higher regular-season seed advances or receives the better placement. If a Toilet Bowl matchup ends tied, the higher regular-season seed receives the better final placement (closer to 9th than 14th), rather than advancing deeper toward last place.</p>
      <p class="bracket-link-wrap"><a class="bracket-link" href="/honor-hall">Explore the season-by-season brackets in Honor Hall</a><span>See the championship path, Toilet Bowl, and consolation placement games.</span></p>
      <p class="history-note">Historical format: 2022 used a six-team championship bracket and an eight-team Toilet Bowl. The current 8/6 split has been in place since 2023; Honor Hall preserves each season’s bracket.</p>
    </section>

    <section class="block" data-testid="rules-keeper">
      <div class="section-heading">
        <div><span class="section-kicker">04 · Long-term team building</span><h2 class="block-title">Dynasty &amp; Keeper Draft</h2></div>
        <span class="meta-line">Every 3 years</span>
      </div>
      <p class="section-intro">BFA is a dynasty/keeper hybrid. Rosters carry forward as a dynasty between keeper drafts. At each keeper draft, teams keep five players plus one eligible rookie drafted in the league since the previous keeper draft.</p>
      <div class="cycle-table-wrap">
        <table class="bfa-table cycle-table" aria-label="Example BFA keeper draft cycle">
          <thead><tr><th scope="col">Year</th><th scope="col">Cycle stage</th><th scope="col">Keeper / rookie eligibility</th></tr></thead>
          <tbody>
            <tr><td>2022</td><td><span class="cycle-tag">First keeper draft</span></td><td>Starting point for this example cycle.</td></tr>
            <tr><td>2023–2024</td><td>Dynasty seasons</td><td>Teams build and maintain their rosters.</td></tr>
            <tr><td>2025</td><td><span class="cycle-tag">Keeper draft</span></td><td>Keep 5 players + 1 eligible rookie drafted during 2022–2024.</td></tr>
            <tr><td>2026–2027</td><td>Dynasty seasons</td><td>Teams build and maintain their rosters.</td></tr>
            <tr><td>2028</td><td><span class="cycle-tag">Keeper draft</span></td><td>Keep 5 players + 1 eligible rookie drafted during 2025–2027.</td></tr>
          </tbody>
        </table>
      </div>
      <div class="transactions-grid keeper-policy-grid">
        <div class="transaction-card"><span class="section-kicker">Keeper deadline</span><h3>Submit before the draft</h3><p>The commissioner announces the keeper submission deadline before each keeper draft. Managers must submit five keepers and one eligible rookie by that deadline; late or missing selections are handled by the commissioner before the draft begins.</p></div>
        <div class="transaction-card"><span class="section-kicker">Rookie eligibility</span><h3>Original BFA draft year</h3><p>An eligible rookie must have been drafted in the BFA league after the previous keeper draft and before the current keeper draft. Eligibility follows the player's original BFA draft year, so acquiring the player in a trade does not remove eligibility.</p></div>
      </div>
      <div class="draft-timer"><span class="timer-number">24h</span><div><span class="policy-title">Asynchronous draft clock</span><p>Drafts run through Sleeper. Each pick has a 24-hour timer, so managers do not need to be online at the same time.</p></div></div>
    </section>

    <section class="block" data-testid="rules-transactions">
      <div class="section-heading">
        <div><span class="section-kicker">05 · Managing your roster</span><h2 class="block-title">Free Agency &amp; Trades</h2></div>
      </div>
      <div class="transactions-grid">
        <div class="transaction-card"><span class="section-kicker">Free agency</span><h3>$50 FAAB budget</h3><p>Free agents are acquired through FAAB bidding. Every team starts each season with $50 to spend.</p></div>
        <div class="transaction-card"><span class="section-kicker">Trading</span><h3>Week 17 deadline</h3><p>Accepted trades normally take three days to process. At the deadline, the commissioner may push a trade through early after the league approves it. A player may be traded between the same two teams only once during a given season/offseason; a second trade involving that player and the same pair of teams is not allowed until the next season.</p></div>
      </div>
    </section>

    <p class="footer-note">Questions about a rule? Bring them to the commissioner in the league chat.</p>
  {/if}
</div>
<style>
  .page { padding: 1.5rem 0 3rem; }
  .page-head { margin-bottom: 1.2rem; }
  .page-title { font-family: var(--font-display); font-size: clamp(2.2rem,4.5vw,3.4rem); letter-spacing: .02em; text-transform: uppercase; color: var(--text-primary); margin: .25rem 0 .5rem; }
  .page-sub { color: var(--text-secondary); font-size: .94rem; max-width: 70ch; line-height: 1.5; margin: 0; }
  .section-heading { display: flex; justify-content: space-between; align-items: end; flex-wrap: wrap; gap: .5rem 1rem; margin-bottom: .7rem; }
  .section-kicker { display: block; color: var(--accent); font-size: .64rem; font-weight: 800; letter-spacing: .13em; line-height: 1.35; text-transform: uppercase; margin-bottom: .2rem; }
  .block-title { font-family: var(--font-display); font-size: 1.2rem; letter-spacing: .04em; text-transform: uppercase; color: var(--text-primary); margin: 0; }
  .meta-line { color: var(--text-tertiary); font-size: .67rem; letter-spacing: .1em; text-transform: uppercase; font-weight: 700; }
  .block { background: var(--surface-1); border: 1px solid var(--border-subtle); border-radius: var(--r-sm); margin-bottom: .8rem; padding: 1rem 1.1rem; }
  .section-intro, .rules-note { color: var(--text-secondary); font-size: .85rem; line-height: 1.48; margin: 0 0 .75rem; }
  .rules-note { margin: .75rem 0 0; }
  .slots { display: flex; flex-wrap: wrap; gap: .4rem; }
  .slot { display: inline-flex; align-items: baseline; gap: .34rem; padding: .32rem .58rem; background: var(--surface-2); border: 1px solid var(--border-subtle); border-radius: var(--r-sm); }
  .slot-pos { font-family: var(--font-display); font-weight: 600; text-transform: uppercase; letter-spacing: .06em; color: var(--accent); font-size: .9rem; }
  .slot-count { color: var(--text-secondary); font-size: .8rem; font-weight: 600; }
  .roster-policies { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: .6rem; margin-top: .7rem; }
  .policy-item, .draft-timer { display: flex; align-items: center; gap: .65rem; padding: .6rem .7rem; background: var(--surface-2); border: 1px solid var(--border-subtle); border-radius: var(--r-sm); min-width: 0; }
  .policy-count, .timer-number { flex: 0 0 auto; color: var(--accent); font-family: var(--font-display); font-size: 1.45rem; line-height: 1; }
  .policy-title { display: block; color: var(--text-primary); font-size: .82rem; font-weight: 700; }
  .policy-item p, .draft-timer p { color: var(--text-secondary); font-size: .77rem; line-height: 1.38; margin: .12rem 0 0; }
  .scoring-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: .65rem; }
  .scoring-group.wide-group { grid-column: 1 / -1; }
  .scoring-intro { margin-bottom: .65rem; }
  .scoring-group { background: var(--surface-2); border: 1px solid var(--border-subtle); border-radius: var(--r-sm); padding: .62rem .78rem .68rem; min-width: 0; }
  .group-title { color: var(--brand); font-size: .65rem; font-weight: 800; letter-spacing: .13em; text-transform: uppercase; border-bottom: 1px solid var(--border-subtle); padding-bottom: .35rem; margin-bottom: .28rem; }
  .scoring-table { width: 100%; table-layout: fixed; font-size: .81rem; }
  .scoring-table thead th { background: transparent; padding: .25rem .4rem; font-size: .58rem; letter-spacing: .08em; }
  .scoring-table thead .points-heading { width: 4.9rem; text-align: right; }
  .scoring-table tbody td { padding: .33rem .4rem; line-height: 1.2; }
  .scoring-table tbody tr:last-child td { border-bottom: 0; }
  .scoring-table .lbl { color: var(--text-secondary); font-size: .81rem; }
  .scoring-table .val { width: 4.9rem; text-align: right; white-space: nowrap; }
  .points-value { display: inline-block; min-width: 3.4rem; text-align: right; color: var(--text-primary); font-family: ui-monospace,SFMono-Regular,Menlo,monospace; font-size: .81rem; font-weight: 700; font-variant-numeric: tabular-nums; }
  .points-value.negative-value { color: #fca5a5; }
  .competition-grid, .transactions-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: .6rem; }
  .competition-card, .transaction-card { background: var(--surface-2); border: 1px solid var(--border-subtle); border-radius: var(--r-sm); padding: .7rem .8rem; min-width: 0; }
  .competition-number { color: var(--accent); font-family: var(--font-display); font-size: 1.2rem; text-transform: uppercase; }
  .competition-card h3, .transaction-card h3 { color: var(--text-primary); font-size: .88rem; margin: .12rem 0 .28rem; }
  .competition-card p, .transaction-card p { color: var(--text-secondary); font-size: .79rem; line-height: 1.42; margin: 0; }
  .competition-foot { display: block; color: var(--text-tertiary); font-size: .65rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; margin-top: .5rem; }
  .bracket-link-wrap { display: flex; flex-wrap: wrap; align-items: baseline; gap: .2rem .65rem; margin: .65rem 0 0; font-size: .76rem; }
  .bracket-link { color: var(--accent); font-weight: 800; text-decoration: none; }
  .bracket-link:hover { text-decoration: underline; text-underline-offset: 3px; }
  .bracket-link-wrap span, .history-note { color: var(--text-tertiary); }
  .history-note { font-size: .73rem; line-height: 1.4; margin: .55rem 0 0; }
  .cycle-table-wrap { overflow-x: auto; }
  .cycle-table { min-width: 550px; font-size: .79rem; }
  .cycle-table th, .cycle-table td { padding: .48rem .6rem; }
  .cycle-table th:first-child, .cycle-table td:first-child { width: 6.4rem; white-space: nowrap; }
  .cycle-tag { display: inline-block; color: var(--accent); background: var(--surface-2); border: 1px solid var(--border-subtle); border-radius: 999px; padding: .13rem .42rem; font-size: .67rem; font-weight: 700; white-space: nowrap; }
  .draft-timer { margin-top: .65rem; }
  .timer-number { font-size: 1.6rem; }
  .footer-note { color: var(--text-tertiary); font-size: .8rem; margin: .85rem 0 0; padding-top: .7rem; border-top: 1px dashed var(--border-subtle); }
  @media (max-width: 760px) {
      .scoring-grid { grid-template-columns: 1fr; }
  }
  @media (max-width: 560px) {
    .block { padding: .88rem; }
    .roster-policies, .competition-grid, .transactions-grid { grid-template-columns: 1fr; }
      .meta-line { font-size: .61rem; }
  }
</style>
