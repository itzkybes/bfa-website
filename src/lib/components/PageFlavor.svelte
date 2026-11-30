<script>
  import { page } from '$app/stores';

  const pageFlavors = [
    {
      match: (path) => path === '/',
      label: 'COURTSIDE DESK',
      message: 'The home court for every franchise: league movement, the names to know, and the stories behind each season.',
      stamp: 'BFA / LIVE',
      tone: 'court'
    },
    {
      match: (path) => path === '/standings',
      label: 'THE PLAYOFF PICTURE',
      message: 'Every win moves the line. Points For breaks ties; the top eight chase the title while the rest head to the Toilet Bowl.',
      stamp: 'SEASON RACE',
      tone: 'blue'
    },
    {
      match: (path) => path === '/matchups',
      label: 'THE WEEKLY TAPE',
      message: 'The box score tells you what happened. The recap shows who owned the week, who got blown out, and where it came down to the wire.',
      stamp: 'WEEKLY REPORT',
      tone: 'teal'
    },
    {
      match: (path) => path === '/power-rankings',
      label: 'FORM CHECK',
      message: 'The standings show where teams sit. Trends show how they are getting there: scoring pulse, rolling form, and streaks.',
      stamp: 'POWER INDEX',
      tone: 'teal'
    },
    {
      match: (path) => path === '/records-team',
      label: 'THE RECORD BOOK',
      message: 'Every franchise leaves a footprint. These marks cover the biggest nights, longest runs, and records that have stood the test of time.',
      stamp: 'ALL-TIME',
      tone: 'gold'
    },
    {
      match: (path) => path === '/records-player',
      label: 'PLAYER ARCHIVE',
      message: 'From season MVPs to franchise scoring legends, this is where individual performances become BFA history.',
      stamp: 'PLAYER LEGACY',
      tone: 'blue'
    },
    {
      match: (path) => path === '/rosters',
      label: 'FRANCHISE CONTROL',
      message: 'One team. Every season. Follow the career résumé, franchise records, lineup, and the schedule ahead.',
      stamp: 'OWNER FILE',
      tone: 'court'
    },
    {
      match: (path) => path === '/honor-hall',
      label: 'BANNERS & BRAGGING RIGHTS',
      message: 'Champions, award winners, and the finishers who made each season memorable. The final word belongs to the bracket.',
      stamp: 'THE HONOR ROLL',
      tone: 'gold'
    },
    {
      match: (path) => path === '/rules',
      label: 'THE LEAGUE CODE',
      message: 'The format, roster rules, and scoring values that define every matchup. The live scoring table comes straight from Sleeper.',
      stamp: 'RULEBOOK',
      tone: 'silver'
    },
    {
      match: (path) => path.startsWith('/team/'),
      label: 'RIVALRY DOSSIER',
      message: 'A franchise is measured by more than its record. Follow this team through its seasons, rivals, and weekly battles.',
      stamp: 'TEAM HISTORY',
      tone: 'blue'
    },
    {
      match: (path) => path.startsWith('/admin/generate-season-matchups'),
      label: 'DATA OPERATIONS',
      message: 'Build season snapshots deliberately. Preserve manual overrides, verify completed weeks, and copy only the JSON you intend to publish.',
      stamp: 'SNAPSHOT TOOL',
      tone: 'blue'
    },
    {
      match: (path) => path.startsWith('/admin/player-id-lookup'),
      label: 'SCOUTING DESK',
      message: 'Find the Sleeper player ID behind a name before editing historical starter-level scoring.',
      stamp: 'ID LOOKUP',
      tone: 'green'
    }
  ];

  $: currentPath = $page.url.pathname.replace(/\/+$/, '') || '/';
  $: flavor = pageFlavors.find((item) => item.match(currentPath)) || {
    label: 'BFA FIELD NOTES',
    message: 'Every season adds another chapter to the Badger Fantasy Association story.',
    stamp: 'BADGER BOWL',
    tone: 'court'
  };
</script>

<div class="page-flavor-wrap">
  <aside class={`page-flavor tone-${flavor.tone}`} aria-label={flavor.label}>
    <div class="flavor-label">
      <span class="flavor-live-dot" aria-hidden="true"></span>
      <span>{flavor.label}</span>
    </div>
    <p class="flavor-message">{flavor.message}</p>
    <div class="flavor-stamp" aria-hidden="true">{flavor.stamp}</div>
    <div class="flavor-court-mark" aria-hidden="true"><span></span></div>
  </aside>
</div>

<style>
  .page-flavor-wrap {
    width: 100%;
    max-width: 1240px;
    margin: 0 auto;
    padding: 1.15rem 1.5rem 0;
  }

  .page-flavor {
    --flavor-accent: #d27a3a;
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template-columns: minmax(150px, 0.8fr) minmax(0, 2.4fr) auto;
    align-items: center;
    gap: 1.25rem;
    min-height: 86px;
    padding: 1rem 1.3rem;
    overflow: hidden;
    border: 1px solid rgba(121, 148, 180, 0.2);
    border-left: 3px solid var(--flavor-accent);
    border-radius: 6px;
    background: linear-gradient(105deg, rgba(20, 27, 39, 0.96), rgba(12, 17, 27, 0.92));
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.16);
  }

  .page-flavor.tone-blue { --flavor-accent: #4c8ce5; }
  .page-flavor.tone-teal { --flavor-accent: #4aa99a; }
  .page-flavor.tone-gold { --flavor-accent: #d7a94b; }
  .page-flavor.tone-silver { --flavor-accent: #a9b6c8; }
  .page-flavor.tone-green { --flavor-accent: #58a77c; }

  .flavor-label {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 0.55rem;
    color: var(--flavor-accent);
    font-size: 0.66rem;
    font-weight: 800;
    letter-spacing: 0.16em;
    line-height: 1.4;
    text-transform: uppercase;
  }

  .flavor-live-dot {
    width: 7px;
    height: 7px;
    flex: 0 0 7px;
    border-radius: 50%;
    background: var(--flavor-accent);
    box-shadow: 0 0 12px rgba(210, 122, 58, 0.35);
  }

  .flavor-message {
    position: relative;
    z-index: 1;
    max-width: 680px;
    color: #c4cedb;
    font-size: 0.92rem;
    line-height: 1.55;
  }

  .flavor-stamp {
    position: relative;
    z-index: 1;
    padding-left: 1.2rem;
    border-left: 1px solid rgba(169, 182, 200, 0.18);
    color: rgba(230, 237, 246, 0.72);
    font-family: var(--font-display);
    font-size: clamp(1.25rem, 2.2vw, 1.8rem);
    letter-spacing: 0.08em;
    line-height: 1;
    white-space: nowrap;
  }

  .flavor-court-mark {
    position: absolute;
    z-index: 0;
    top: -55px;
    right: 7%;
    width: 190px;
    height: 190px;
    border: 1px solid rgba(188, 204, 224, 0.07);
    border-radius: 50%;
    pointer-events: none;
  }

  .flavor-court-mark::before,
  .flavor-court-mark::after,
  .flavor-court-mark span {
    position: absolute;
    content: '';
    border: 1px solid rgba(188, 204, 224, 0.07);
  }

  .flavor-court-mark::before {
    top: 0;
    bottom: 0;
    left: 50%;
    border-width: 0 0 0 1px;
  }

  .flavor-court-mark::after {
    top: 50%;
    left: 0;
    right: 0;
    border-width: 1px 0 0;
  }

  .flavor-court-mark span {
    top: 50%;
    left: 50%;
    width: 62px;
    height: 62px;
    border-radius: 50%;
    transform: translate(-50%, -50%);
  }

  @media (max-width: 700px) {
    .page-flavor-wrap { padding: 0.9rem 1rem 0; }

    .page-flavor {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 0.55rem 0.85rem;
      min-height: 0;
      padding: 0.9rem 1rem;
    }

    .flavor-message {
      grid-column: 1 / -1;
      grid-row: 2;
      font-size: 0.84rem;
    }

    .flavor-stamp {
      grid-column: 2;
      grid-row: 1;
      padding-left: 0.8rem;
      font-size: 1.1rem;
    }

    .flavor-label { font-size: 0.62rem; }
    .flavor-court-mark { right: 3%; opacity: 0.55; }
  }
</style>
