# Badger Fantasy Association

A modern web companion for the BFA fantasy basketball league. Pulls every stat,
matchup, roster, and bracket from the [Sleeper](https://sleeper.com) public API,
slices it across every season the league has ever played, and renders it in a
single dark, brand-themed SvelteKit app.

Live on Vercel. No login or application server. League data is fetched directly
from Sleeper and cached in the browser.

---

## What's in here

| Route             | What you'll find                                                |
| ----------------- | --------------------------------------------------------------- |
| `/`               | BFA hero, "Rando Player" spotlight, and filterable Recent Transactions (trades, waivers, free agents) |
| `/rosters`        | Single-team **Owner Hub** — career stats, Franchise Records, starters / bench / IR / taxi |
| `/standings`      | Regular-season + playoff records with weekly PF trend sparklines and the Regular Season MVP Race |
| `/matchups`       | **Weekly Recap** — Top 3 Performances, Biggest Blowout, Closest Game, Highest-Scoring Matchup, Bust of the Week, plus head-to-head cards |
| `/power-rankings` | Rolling four-week form: W-L, average score, margin, score trend, and movement |
| `/team/[username]`| Per-roster matchup history — H2H summary, opponent records, and weekly results |
| `/records-team`   | All-time team records, biggest blowouts/nailbiters, and head-to-head matrix |
| `/records-player` | Season MVPs, All-Time MVP Awards, All-Time Best Player by Team, and cumulative Regular Season / Playoffs scoring leaders by franchise |
| `/honor-hall`     | Champions, Biggest Loser, three MVPs, and final standings |
| `/rules`          | Official BFA scoring values, live roster-slot layout, and league rules |
| `/admin/generate-season-matchups` | Browser-based season snapshot utility |

### Site map

Every page in the box is one click away in the header nav. The two admin tools
are reachable only from the footer. Arrows show the other links between pages;
`/team/[username]` is reached from anywhere a team name is listed.

```mermaid
flowchart LR
    subgraph nav ["Header nav (also repeated in the footer)"]
        direction TB
        home["/<br/>Home"]
        rosters["/rosters<br/>Owner Hub"]
        matchups["/matchups<br/>Weekly Recap"]
        standings["/standings"]
        power["/power-rankings"]
        subgraph records ["Records menu"]
            direction TB
            rteam["/records-team"]
            rplayer["/records-player"]
        end
        honor["/honor-hall"]
        rules["/rules"]
    end

    subgraph footer ["Footer only"]
        direction TB
        gen["/admin/generate-season-matchups"]
        lookup["/admin/player-id-lookup"]
    end

    team["/team/[username]<br/>Head-to-Head + history"]

    home -- "hero buttons" --> rosters
    home -- "hero buttons" --> standings
    home -- "Recent transactions: team links" --> team
    power -- "Power Rankings: team names" --> team
    rplayer -- "Player Records: team names" --> team
    team -- "rival / opponent names" --> team
    team -- "opponent has no username → Owner Hub" --> rosters

    classDef admin stroke-dasharray: 4 3
    class gen,lookup admin
```

## Official BFA league rules

### Scoring values

The Rules page displays the official BFA fantasy-points values below. Positive values add to a player's score; negative values subtract from it. These are the documented BFA values; Sleeper still applies the live league scoring configuration, which is not changed by this documentation update.

**Common box-score events (roughly most frequent first)**

| Category | Points |
| --- | ---: |
| Points scored | +0.70 |
| Rebound | +1.00 |
| Assist | +1.00 |
| Field goal made | +0.25 |
| 3-point shot made | +0.50 |
| Turnover | -1.50 |
| Personal foul | -0.25 |
| Free throw missed | -0.05 |
| Steal | +2.00 |
| Block | +2.00 |

**Milestone bonuses (more attainable before rarer thresholds)**

| Category | Points |
| --- | ---: |
| Double-double | +2.00 |
| 40+ points bonus | +2.00 |
| Triple-double | +3.00 |
| 50+ points bonus | +3.00 |
| 20+ rebounds bonus | +4.00 |
| 14+ assists bonus | +4.00 |

**Rare foul events**

| Category | Points |
| --- | ---: |
| Technical foul | +0.69 |
| Flagrant foul | -1.00 |

### League format and playoffs

- BFA is a head-to-head fantasy basketball league. Weekly matchups are decided by the combined fantasy points from each team's selected starting lineup.
- **Current format (2023 onward):** Eight teams qualify for the championship bracket and the other six enter the Toilet Bowl. Together, the two brackets determine every team's final placement.
- **Championship bracket:** Four opening-round matchups lead to two semifinals. The final round decides 1st/2nd and 3rd/4th; the first-round teams outside the semifinals play through placement games that decide 5th–8th.
- **Six-team Toilet Bowl:** The six teams outside the championship bracket compete in a separate three-round bracket. Teams that lose move on through the next round of the Toilet Bowl path. The bracket determines all six final placements, 9th through 14th, with the last-place finisher named the league's Biggest Loser.
- Each bracket runs for three rounds, with one week per round. The Honor Hall page shows each season's championship bracket, Toilet Bowl, and consolation / placement games.
- **Toilet Bowl scoring:** Each Toilet Bowl matchup uses the team's best possible valid lineup for that week: the highest-scoring legal combination of lineup-eligible players on its roster, rather than only the manager-submitted starters. Regular-season and Championship Bracket matchups continue to use the manager's selected starters.
- **Postseason ties:** In a Championship Bracket tie, the higher regular-season seed advances or receives the better placement. In a Toilet Bowl tie, the higher regular-season seed receives the better final placement (closer to 9th than 14th) instead of advancing deeper toward last place.
- **Historical exception:** 2022 used a six-team championship bracket and an eight-team Toilet Bowl. Honor Hall retains that season's original format.
- Points For is the regular-season standings tiebreaker.

### Dynasty and keeper format

BFA is a dynasty/keeper hybrid. The league operates as a dynasty league, with a keeper draft held every three years. At each keeper draft, every team keeps five players plus one eligible rookie who was drafted in the league since the previous keeper draft.

The commissioner announces the keeper submission deadline before each keeper draft. Managers must submit their five keepers and one eligible rookie by that deadline; late or missing selections are handled by the commissioner before the draft begins. Rookie eligibility is based on the player's original BFA draft year during the keeper cycle. A player remains eligible if acquired by trade, provided the original BFA draft year falls within that cycle.

**Example three-year cycle (2022 is the first keeper draft):**

| Year | Format |
| --- | --- |
| 2022 | First keeper draft; establishes the starting point for this example cycle. |
| 2023–2024 | Dynasty seasons; teams build and maintain their rosters. |
| 2025 | Next keeper draft. Each team keeps five players plus one eligible rookie drafted during 2022–2024. |
| 2026–2027 | Dynasty seasons; teams build and maintain their rosters. |
| 2028 | Next keeper draft. Each team keeps five players plus one eligible rookie drafted during 2025–2027. |

Drafts are conducted asynchronously through Sleeper, with a 24-hour timer for each pick.

### Free agency and trades

- Free agents are acquired through FAAB bidding. Every team starts with a $50 FAAB budget.
- The trade deadline is Week 17.
- Once accepted, trades normally take three days to process.
- A player may be traded between the same two teams only once during a given season/offseason; a second trade involving that player and the same pair of teams is not allowed until the next season.
- For a trade accepted at the deadline, the commissioner may push it through early once the league approves it.

### Roster setup

- Each team's weekly starting lineup uses nine starters. The exact position slots and bench depth follow the active Sleeper roster-position configuration and are displayed on the Rules page.
- Every team has two IR slots. Day-to-Day players are eligible to be placed in an IR slot. If a player loses IR eligibility, the manager must move them to the active roster or drop them before making additional roster moves.
- Every team has two taxi slots. Any player may be assigned to taxi before the season begins. Taxi assignments lock when the season starts; a player may be promoted to the active roster, but cannot be returned to taxi during that season.

### Three different MVPs, three different definitions

The league has three MVP awards per season and they're easy to confuse, so:

- **Regular Season MVP** — top cumulative scorer across the regular season ONLY
  (no playoff points). Surfaces on the Honor Hall page and Records-Player.
- **Playoffs MVP** — top cumulative scorer across just the playoff window,
  filtered to only count rosters that actually made the playoffs (seeds 1–8
  via `leagueMeta.settings.playoff_teams`). So a toilet-bowl scorer can't
  steal this trophy.
- **Finals MVP** — top scorer in the single championship game, counting players
  from **both** finalists. So if you lose the final but drop 60, you still take
  home the trophy.

### Scoring rules and weekly recap

All team matchup scores used by standings and season-wide matchup records come
from the checked-in per-season files at
`static/season_matchups/{year}.json`. Each season is maintained independently
(e.g. `2022.json`, `2023.json`, …, `2026.json`).

For every team in a matchup, the file stores:
- Sleeper roster ID, team name, and owner label
- The selected starter player IDs (`starters`)
- The corresponding player scores in `starters_points`, in the same order

Each matchup row stores explicit `teamAScore` and `teamBScore` totals. These
are the authoritative team scores used by standings, Weekly Recap, and other
team-level stats. Team-score precedence is: a saved BFA historical override,
Sleeper `custom_points`, Sleeper `points`, then the aligned `starters_points`
sum only when Sleeper does not provide a team total. The app does not
recalculate a saved total when one is present. Player-level statistics still
use `starters` zipped to the matching `starters_points` array; bench players
and raw `player_points` / `players_points` are never included. The 2023 early-
season BFA corrections are stored directly in `2023.json` with a
`bfa_historical_override` source marker—there is no separate early-2023 file.

**Manual BFA score overrides are protected.** Values marked
`bfa_historical_override`, along with unmarked legacy scores, are always
preserved by both full-season and single-week generation. Automatically
generated Sleeper totals carry a source marker and can be refreshed when
Sleeper posts scoring corrections. The destructive `--refresh-scores` option
has been removed. Team totals and selected-starter player scores remain
separate sources; the generators do not repeatedly enforce equality between
them.

Player-level weekly stats (such as Top Performances and Bust of the Week) also
use the selected starters and their aligned `starters_points` values. Raw
`player_points` / `players_points` are not used: they can include unselected
games when a manager uses Sleeper's manual game-selection feature.

The site applies one shared completed-week cutoff to every stats page:
Standings, Trends / Power Rankings, Team Records, Player Records, Honor Hall,
Owner Hub, and team matchup history. During an active season, only weeks before
Sleeper's current `settings.leg` are eligible. The in-progress week is never
counted. A fantasy week runs Monday at 3:00 AM through the following Monday at
2:59 AM Eastern.

Completed seasons are capped at that season's configured final playoff week;
pre-draft, drafting, and unknown seasons expose no weekly stats. The Owner Hub
uses the same completed matchup snapshots for scores and results. Its live
schedule lookup is used only to label upcoming opponents, never to count an
upcoming week as a played result.

### Owner Hub (rosters page)

`/rosters` is a single-team view controlled by a top-of-page dropdown. Pick a
team and the page shows that owner's **Owner Hub** — a 10-stat career snapshot
built by aggregating `computeStandingsForLeague()` across every season in the
chain, keyed by `owner_username` so re-themes and avatar swaps don't break
continuity:

- Titles 🏆
- Playoff Appearances
- Finals Appearances
- Best Finish (with year)
- Career Wins / Losses / Win %
- Career PF / PA
- Best Season PF (with year)

Below the Owner Hub the page lists **Franchise Records** (best single game,
best playoff game, highest / lowest week, biggest blowout win + loss, longest
win + lose streak, best season record) followed by the picked team's current
**Starters**, **Bench**, and **Taxi Squad**.

### Head-to-Head (`/team/[username]`)

Each team-history page leads with an **H2H block**:

- **Biggest Rival** — most-played opponent across the entire league chain.
- **Longest H2H Win Streak** — longest run of consecutive wins vs any single
  opponent, computed chronologically (regular + playoff games combined).
- **Per-opponent table** — GP · W-L · Win% · PF · PA · Last 3 results.

---

## Architecture (the short version)

```
src/
├── lib/
│   ├── api/
│   │   ├── sleeper.js             Sleeper REST wrapper, season-chain discovery, BASE_LEAGUE_ID
│   │   ├── cache.js               TTL cache: localStorage for small responses, IndexedDB for large data
│   │   ├── staticSeasons.js       Loader for /static/season_matchups/{year}.json snapshots
│   │   └── index.js               Barrel — `import { … } from '$lib/api'`
│   ├── compute/
│   │   ├── scoring.js             computeParticipantPoints, starterPointsByPid, aggregatePlayerPoints
│   │   ├── standings.js           Season standings, MVPs, snapshot-only scoring
│   │   ├── matchups.js            Weekly matchup rows
│   │   ├── brackets.js            Final standings + championship game from brackets
│   │   ├── avatars.js             Overlay each owner's latest team art on historical seasons
│   │   ├── streaks.js             Win/lose streak helper
│   │   └── index.js               Barrel — `import { … } from '$lib/compute'`
│   ├── components/
│   │   ├── Header.svelte          Sticky top nav
│   │   ├── Sparkline.svelte       SVG sparkline (standings + power-rankings)
│   │   ├── ErrorBoundary.svelte   Friendly error UI with retry
│   │   └── SkeletonLoader.svelte  Loading skeletons for tables/cards/rows
│   └── utils/
│       ├── format.js              formatNumber, avatarOrPlaceholder, playerDisplayName
│       ├── positions.js           Expand `fantasy_positions` to full slot eligibility (PG→PG,G,UTIL …)
│       ├── scoringLabels.js       Display labels for scoring categories
│       ├── dominantColor.js       Optional canvas-based dominant-color extractor (unused at the moment)
│       └── vitals.js              Web Vitals → Vercel Analytics
├── routes/                        One folder per page (+ /admin)
├── app.css                        BFA color tokens + global type/layout
└── app.html                       SvelteKit shell
static/
├── bfa-logo.png                   Brand mark used in header + footer
├── season_matchups/{year}.json    Per-season starter/points snapshots (2022 onward)
└── week-ranges.json               "Which week are we in right now" calendar
scripts/
├── regenerate-season-matchups.mjs Node script that rebuilds each season JSON
└── test-auto-discovery.mjs        Sanity-checks the season chain walk
```

### How the code fits together

Pages never talk to Sleeper directly; they go through `$lib/api` (network +
cache) and `$lib/compute` (pure scoring logic). The `compute` layer is where
"static snapshot vs live API" gets decided, so every page agrees on the numbers.

```mermaid
flowchart TB
    subgraph routes ["src/routes — every page fetches in onMount"]
        direction LR
        apionly["/ · /rules<br/>/admin/player-id-lookup<br/><i>$lib/api only</i>"]
        hub["/rosters · /standings<br/>/power-rankings<br/>/team/[username]<br/><i>computeStandingsForLeague</i>"]
        rteam["/records-team<br/><i>computeStandingsForLeague<br/>computeParticipantPoints</i>"]
        mvp["/honor-hall · /records-player<br/><i>computeStandingsForLeague<br/>aggregatePlayerPoints</i>"]
        mu["/matchups<br/><i>computeMatchupsForLeagueWeek<br/>starterPointsByPid</i>"]
        gen["/admin/generate-season-matchups<br/><i>computeParticipantPoints</i>"]
    end

    subgraph compute ["src/lib/compute — pure scoring logic"]
        direction LR
        cs["standings.js<br/>computeStandingsForLeague<br/><i>also uses brackets.js,<br/>streaks.js, avatars.js</i>"]
        cm["matchups.js<br/>computeMatchupsForLeagueWeek<br/><i>also uses avatars.js</i>"]
        sc["scoring.js<br/>computeParticipantPoints<br/>starterPointsByPid<br/>aggregatePlayerPoints"]
    end

    subgraph api ["src/lib/api — network + cache"]
        direction LR
        sl["sleeper.js"]
        st["staticSeasons.js"]
        ca["cache.js<br/>localStorage + IndexedDB + TTL"]
    end

    sleeper[("Sleeper API<br/>api.sleeper.app/v1")]
    snap[("static/season_matchups/<br/>{year}.json")]

    routes --> compute
    routes -- "getSeasonsChain, getPlayersNba,<br/>getRosterMapWithOwners …" --> api
    compute --> api

    cs --> sc
    cm --> sc

    sl --> ca
    ca --> sleeper
    st --> snap
```

Shared display helpers (`formatNumber`, `avatarOrPlaceholder`,
`playerDisplayName`) live in `src/lib/utils/format.js` and are imported by the
pages directly.

### Everything runs in the browser

The first version of this site rendered standings server-side. That blew up on
Vercel because Sleeper's `/players/nba` response is ~5 MB — every page view
became a serverless cold start that timed out reading static files. The app
renders every route as a static HTML shell and fetches Sleeper data in the
browser. Small responses use a TTL-based `localStorage` cache; large responses
such as the NBA player directory use IndexedDB, with an in-memory cache and
request deduplication for the current page session.

In practice that means:

- Every `+page.svelte` does its data fetch in `onMount`.
- Every `+page.js` ships with `ssr = false`, `prerender = false`.
- No `+page.server.js` files anywhere. (Do not add one. It will 500 on Vercel.)

### Logos stay current across seasons

Owners keep the same Sleeper username across seasons, but roster IDs and team
art change every year. So when you look at the 2022 standings, you see each
owner's **current** logo, not the one they had three years ago. That overlay
lives in `getLatestOwnerAvatars()` (in `src/lib/compute/avatars.js`) and runs
once per page load.

### New seasons show up automatically

`getSeasonsChain()` walks the `previous_league_id` chain **backwards** to find
every historical season, then walks **forwards** via Sleeper's
`/user/{user_id}/leagues/nba/{season}` endpoint to pick up new seasons whose
`previous_league_id` chains back to a known league. So when the commissioner
spins up next year's league in Sleeper, every page (standings dropdown,
records, the home page's "current week" matchups, the latest team logos)
flips over with zero code changes. The anchor `BASE_LEAGUE_ID` only needs to
move if the chain itself is ever broken.

You can sanity-check the discovery against the live API with:

```bash
node scripts/test-auto-discovery.mjs
```

---

## Running it locally

```bash
yarn install
yarn dev          # http://localhost:5173
```

You don't need any environment variables. The league ID is baked into
`src/lib/api/sleeper.js` — `BASE_LEAGUE_ID` is just the anchor
`getSeasonsChain` starts from; new seasons after it are picked up
automatically via forward-discovery (see above), and historical seasons via
the backwards `previous_league_id` walk. You only need to touch the constant
if the league chain is ever broken (e.g. someone re-creates a season without
linking it back to the previous one).

## Production build

```bash
yarn build        # outputs to .svelte-kit/output
yarn preview      # serve the build locally to sanity-check
```

The Vercel adapter is pinned to `nodejs22.x` (Vercel's current default). Older
versions of `@sveltejs/adapter-vercel` rejected Node 22 — if you ever see
"Unsupported Node.js version" on a deploy, make sure
`@sveltejs/adapter-auto` is **not** in `package.json` (it can pull in a stale
adapter).

## Deploying

Push to GitHub and connect the repo to Vercel. Defaults are fine.

**Important**: `.vercel/output/` and `.svelte-kit/` are git-ignored on
purpose. If they ever land in the repo, Vercel treats `.vercel/output/` as a
precomputed build and skips `yarn build` entirely — so every source change
silently fails to deploy. The `.gitignore` already excludes them; just don't
commit them.

---

## Per-season scoring files

The files in `static/season_matchups/` are the canonical source for team
scoring across all seasons. The app does not fall back to live Sleeper matchup
totals when a season file or week is missing. Only weeks present in the
season's JSON are available to the scoring pipeline.
Each generated season is capped at its configured final playoff week (`playoffEnd`).

### File structure

Each year has its own file, for example:

```text
static/season_matchups/
├── 2022.json
├── 2023.json
├── 2024.json
├── 2025.json
└── 2026.json
```

A season file contains season playoff metadata and week-keyed matchup arrays.
Each matchup row includes a `matchup_id`, `week`, and two team objects
(`teamA` and `teamB`). A team object contains `rosterId`, `name`,
`ownerName`, `starters`, and `starters_points`. The two starter arrays are
positionally aligned: index 0 in `starters` identifies the player whose score
is at index 0 in `starters_points`.

Each matchup row stores `teamAScore` / `teamBScore` and a source marker when
the total was generated automatically. Explicit historical corrections are
stored directly in the same year file and always take precedence in the app.

### Regenerating the files

The Admin page at `/admin/generate-season-matchups` remains the manual
full-season generator. It produces copyable JSON but does not write files.
It refreshes generated Sleeper totals while preserving BFA overrides and
unmarked legacy scores. It only fetches weeks through each season's configured
final playoff week.

The Node generator can also rebuild all discovered seasons or selected years:

```bash
node scripts/regenerate-season-matchups.mjs
node scripts/regenerate-season-matchups.mjs 2025 2026
```

Use the per-week mode when you only want to update one completed week:

```bash
node scripts/regenerate-season-matchups.mjs --week 2026 5
```

### Automatic weekly refresh

The **Sync season matchup files** GitHub Actions workflow runs every Monday at
09:20 UTC, after the BFA week closes at 2:59 AM Eastern. It runs
`node scripts/regenerate-season-matchups.mjs --current-week`, which reads
Sleeper's current `settings.leg`, refreshes only the immediately preceding
completed week, and leaves every other week untouched.

The Actions workflow can also be started manually. Supply `year` and `week`
to regenerate one completed week, or supply `years` to run the manual
full-season generator. BFA historical overrides and unmarked legacy scores
are always preserved; generated Sleeper totals can refresh. The generator no
longer performs a repeated starter-sum-to-team-total comparison.

The workflow commits changed files under `static/season_matchups/`, and the
connected Vercel project deploys from the repository as usual.
## Credits

Built with [SvelteKit 2](https://kit.svelte.dev) + [Svelte 5](https://svelte.dev),
deployed on [Vercel](https://vercel.com), powered by the
[Sleeper API](https://docs.sleeper.app/). NBA headshots via Sleeper's CDN.
Type set in Bebas Neue + Outfit.
