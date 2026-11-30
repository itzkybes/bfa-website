import test from 'node:test';
import assert from 'node:assert/strict';
import { getRecentTransactions, getSeasonsChain } from './sleeper.js';

test('recent transactions emit progressive results while scanning newest weeks first', async () => {
  const originalFetch = globalThis.fetch;
  const requestedWeeks = [];
  const updates = [];

  globalThis.fetch = async (url) => {
    const week = Number(String(url).split('/').pop());
    requestedWeeks.push(week);
    const payload = week === 5
      ? [{ transaction_id: 'newest-trade', type: 'trade', status: 'complete', status_updated: 500 }]
      : week === 1
        ? [{ transaction_id: 'older-waiver', type: 'waiver', status: 'complete', status_updated: 100 }]
        : [];
    return { ok: true, json: async () => payload };
  };

  try {
    const result = await getRecentTransactions('progressive-test-league', {
      weekFrom: 1,
      weekTo: 5,
      limit: 18,
      onProgress: (partial) => updates.push(partial)
    });

    assert.deepEqual(requestedWeeks, [5, 4, 3, 2, 1]);
    assert.equal(updates.length, 2);
    assert.ok(updates[0].some((item) => item.transaction_id === 'newest-trade'));
    assert.ok(!updates[0].some((item) => item.transaction_id === 'older-waiver'));
    assert.ok(updates[1].some((item) => item.transaction_id === 'older-waiver'));
    assert.equal(result.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('recent transactions retain recent trades even when other activity is more frequent', async () => {
  const originalFetch = globalThis.fetch;
  const weekOne = [
    { transaction_id: 'trade-old', type: 'trade', status: 'complete', status_updated: 100 },
    { transaction_id: 'trade-new', type: 'trade', status: 'complete', status_updated: 200 },
    { transaction_id: 'waiver-old', type: 'waiver', status: 'complete', status_updated: 150 }
  ];
  const weekTwo = [
    ...Array.from({ length: 8 }, (_, index) => ({
      transaction_id: 'waiver-' + index,
      type: 'waiver',
      status: 'complete',
      status_updated: 300 + index
    })),
    ...Array.from({ length: 8 }, (_, index) => ({
      transaction_id: 'free-agent-' + index,
      type: 'free_agent',
      status: 'complete',
      status_updated: 400 + index
    })),
    { transaction_id: 'pending-trade', type: 'trade', status: 'pending', status_updated: 999 }
  ];

  globalThis.fetch = async (url) => {
    const week = Number(String(url).split('/').pop());
    const payload = week === 1 ? weekOne : weekTwo;
    return { ok: true, json: async () => payload };
  };

  try {
    const result = await getRecentTransactions('test-league', {
      weekFrom: 1,
      weekTo: 2,
      limit: 2
    });

    assert.equal(result.filter((item) => item.type === 'trade').length, 2);
    assert.equal(result.filter((item) => item.type === 'waiver').length, 2);
    assert.equal(result.filter((item) => item.type === 'free_agent').length, 2);
    assert.ok(!result.some((item) => item.transaction_id === 'pending-trade'));
    assert.deepEqual(
      result.map((item) => item.status_updated),
      [...result.map((item) => item.status_updated)].sort((a, b) => b - a)
    );
    assert.equal(result.find((item) => item.transaction_id === 'trade-new')._week, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('recent transactions derive the scan limit from the selected season format', async () => {
  const originalFetch = globalThis.fetch;
  const requestedWeeks = [];

  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.endsWith('/league/format-test-league')) {
      return {
        ok: true,
        json: async () => ({
          league_id: 'format-test-league',
          season: '2026',
          settings: { playoff_week_start: 19, playoff_teams: 8 }
        })
      };
    }

    const week = Number(value.split('/').pop());
    requestedWeeks.push(week);
    return { ok: true, json: async () => [] };
  };

  try {
    const result = await getRecentTransactions('format-test-league', { limit: 5 });
    assert.deepEqual(requestedWeeks, Array.from({ length: 21 }, (_, index) => 21 - index));
    assert.deepEqual(result, []);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('newly activated Sleeper seasons appear automatically through the previous-league ID chain', async () => {
  const originalFetch = globalThis.fetch;
  const baseLeagueId = 'bfa-chain-activation-test-anchor';
  const nextLeagueId = 'bfa-chain-activation-test-2026';

  globalThis.fetch = async (url) => {
    const value = String(url);
    let payload = [];

    if (value.endsWith(`/league/${baseLeagueId}`)) {
      payload = {
        league_id: baseLeagueId,
        season: '2025',
        name: 'BFA 2025',
        status: 'complete',
        previous_league_id: null
      };
    } else if (value.endsWith(`/league/${baseLeagueId}/users`)) {
      payload = [{ user_id: 'bfa-chain-anchor-user' }];
    } else if (value.endsWith('/league/' + nextLeagueId)) {
      payload = {
        league_id: nextLeagueId,
        season: '2026',
        name: 'BFA 2026',
        status: 'pre_draft',
        previous_league_id: baseLeagueId
      };
    } else if (value.endsWith('/league/' + nextLeagueId + '/users')) {
      payload = [{ user_id: 'bfa-chain-future-user' }];
    } else if (value.includes('/user/bfa-chain-anchor-user/leagues/nba/2026')) {
      payload = [{
        league_id: nextLeagueId,
        season: '2026',
        name: 'BFA 2026',
        status: 'pre_draft',
        previous_league_id: baseLeagueId
      }];
    }

    return { ok: true, json: async () => payload };
  };

  try {
    const { seasons } = await getSeasonsChain(baseLeagueId);
    assert.deepEqual(
      seasons.map((season) => [season.season, season.league_id, season.status]),
      [
        ['2025', baseLeagueId, 'complete'],
        ['2026', nextLeagueId, 'pre_draft']
      ]
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
