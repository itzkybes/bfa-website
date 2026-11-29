# Scripts

## Regenerate season matchup files

The canonical snapshots live at `static/season_matchups/{year}.json`. The
generator discovers BFA seasons through Sleeper's previous-league chain and
keeps each season in its own file.

### Manual full-season generation

Use the full-season mode when intentionally rebuilding one or more seasons:

```bash
node scripts/regenerate-season-matchups.mjs
node scripts/regenerate-season-matchups.mjs 2025 2026
```

The first command regenerates every discovered season. Passing years limits the
run to those seasons. Full-season generation fetches only weeks 1 through that
season's configured final playoff week (`playoffEnd`); it never saves stray
Sleeper weeks beyond the BFA season format.

The browser Admin page at `/admin/generate-season-matchups` remains a manual
full-season generator. It displays the generated JSON for copying into GitHub;
it does not write repository files itself. It uses fresh Sleeper matchup
responses and merges the existing snapshot so manual scores are not lost.

### Scheduled and manual single-week generation

The GitHub Actions workflow **Sync season matchup files** runs every Monday at
09:20 UTC, after the BFA fantasy week closes at 2:59 AM Eastern. It runs:

```bash
node scripts/regenerate-season-matchups.mjs --current-week
```

That mode reads the current season's Sleeper `settings.leg`, then refreshes
only the immediately preceding completed week. It does not rebuild other
weeks. To manually regenerate one completed week:

```bash
node scripts/regenerate-season-matchups.mjs --week 2026 5
```

The same operation is available from the repository's Actions tab by entering
a season in `year` and a completed week in `week`. Leave both blank for the
scheduled/current-week mode. Use `years` to invoke manual full-season
generation from Actions.

### Scoring and override handling

Each saved matchup contains selected starter IDs and their matching
`starters_points` values. Player-level records use only these aligned starter
arrays. Team totals use Sleeper's `custom_points`, then Sleeper's `points`,
then the starter sum only when Sleeper supplies neither team-level total.

BFA score overrides (source `bfa_historical_override`) and older unmarked
saved totals are always preserved by both generators. Totals marked
`sleeper_custom_points`, `sleeper_points`, or `starter_fallback` are generated
values and can refresh from the latest Sleeper response. There is no
`--refresh-scores` option because it could overwrite commissioner corrections.

The generator does not repeatedly compare team totals against player starter
sums and does not block a refresh when they differ. The team total and
player-level starter values are stored as separate sources of truth; any
one-time comparison is diagnostic only. `player_points` and
`players_points` are never written as player scoring sources.

The 2023 weeks 1–3 BFA score corrections remain stored directly in
`static/season_matchups/2023.json` with `bfa_historical_override` source
markers. The 2026 Week 5 Emperors final team score override is also stored in
the 2026 snapshot and remains protected.
