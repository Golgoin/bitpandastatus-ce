import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encodeAssetSettings, decodeAssetSettings } from '../lib/asset-transport.ts';
import { formatUpdateAge, formatUpdateTimestamp, updateTimestamp } from '../lib/update-time.ts';

import { statusToText } from '../lib/status.ts';

test('margin updates identify the direction even when disabled', () => {
  assert.equal(statusToText([
    { key: 'margin', value: 0 },
    { key: 'margin_enabled', value: false },
    { key: 'short_margin', value: 2.5 },
  ]), 'Long margin: x0\nLong Margin: false\nShort margin: x2.5');
});

test('availability updates use concise labels', () => {
  assert.equal(statusToText([
    { key: 'limit_order_enabled', value: true },
    { key: 'is_fusion_enabled', value: false },
    { key: 'is_margin_enabled', value: true },
  ]), 'Limit order: true\nFusion: false\nLong Margin: true');
});

const feeds = {
  '/settings': [{ pid: 'fixture', name: 'Fixture Asset', symbol: 'FXT' }],
  '/updates': [{ id: 42, component_name: 'Trading', changed_at: '2026-01-01T00:00:00Z' }],
  '/new': { data: [{ pid: 'fixture' }] },
};

async function setup(t, fixture = feeds) {
  const urls = {
    STATUS_API_SETTINGS_URL: 'https://fixture.invalid/settings',
    STATUS_API_UPDATES_URL: 'https://fixture.invalid/updates',
    BITPANDA_NEW_ASSETS_URL: 'https://fixture.invalid/new',
  };
  for (const [key, value] of Object.entries(urls)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }

  // Each test starts with an empty module-level cache.
  const { getAssetData, startAssetRefresh } = await import(`../lib/api.ts?test=${encodeURIComponent(t.name)}`);
  let now = 1_000_000;
  const failures = new Set();
  const calls = [];
  t.mock.method(Date, 'now', () => now);
  t.mock.method(console, 'warn', () => {});
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(options.signal instanceof AbortSignal);
    const { pathname } = new URL(url);
    calls.push(pathname);
    if (failures.has(pathname)) return new Response(null, { status: 503 });
    return Response.json(fixture[pathname]);
  });

  return { getAssetData, startAssetRefresh, failures, calls, advance: (ms) => { now += ms; } };
}

test('long and short leverage survive normalization and the SSR transport', async (t) => {
  const { getAssetData } = await setup(t, {
    ...feeds,
    '/settings': [
      { pid: 'both', max_leverage: 10, max_short_leverage: 2.5 },
      { pid: 'short-only', max_short_leverage: 5 },
      { pid: 'long-only', max_leverage: 3 },
      { pid: 'not-shortable', max_short_leverage: 0 },
    ],
  });
  const { settings } = await getAssetData();
  const encoded = encodeAssetSettings(settings);
  assert.deepEqual(encoded.map(tuple => tuple.length), [10, 10, 9, 9]);
  const decoded = decodeAssetSettings(encoded);
  decoded.forEach(({ rowKey, ...fields }, index) => {
    assert.ok(rowKey);
    assert.deepEqual({ ...fields, pid: settings[index].pid }, settings[index]);
  });
  assert.deepEqual(settings.map(asset => [asset.margin, asset.short_margin]), [
    [10, 2.5], [0, 5], [3, undefined], [0, undefined],
  ]);
});

test('new-assets failure does not hide assets or updates', async (t) => {
  const { getAssetData, failures } = await setup(t);
  failures.add('/new');

  const data = await getAssetData();
  assert.equal(data.isStale, false);
  assert.equal(data.settings[0].name, 'Fixture Asset');
  assert.equal(data.settings[0].isNew, false);
  assert.equal(data.updates[0].update_id, 42);
});

test('concurrent cold and expired reads each share one refresh', async (t) => {
  const { getAssetData, calls, advance } = await setup(t);
  const loadBurst = () => Promise.all(Array.from({ length: 4 }, () => getAssetData()));

  const cold = await loadBurst();
  assert.deepEqual(calls, ['/settings', '/updates', '/new']);
  assert.ok(cold.every(data => data.settings[0].isNew && !data.isStale));

  advance(59_999);
  assert.equal((await getAssetData()).isStale, false);
  assert.equal(calls.length, 3);

  advance(1);
  const refreshed = await loadBurst();
  assert.ok(refreshed.every(data => !data.isStale));
  assert.deepEqual(calls.slice(3), ['/settings', '/updates']);
});

test('core failure serves a stale snapshot and backs off before retrying', async (t) => {
  const { getAssetData, failures, calls, advance } = await setup(t);
  const initial = await getAssetData();
  failures.add('/updates');
  advance(60_000);

  const stale = await getAssetData();
  assert.deepEqual(stale, { ...initial, isStale: true });
  assert.equal(calls.length, 5);
  failures.clear();
  advance(9_999);
  assert.deepEqual(await getAssetData(), stale);
  assert.equal(calls.length, 5);
  advance(1);
  assert.deepEqual(await getAssetData(), initial);
  assert.equal(calls.length, 7);
});

test('core failure returns no data on a cold start or once the snapshot is too old', async (t) => {
  const { getAssetData, failures, calls, advance } = await setup(t);
  failures.add('/settings');
  assert.equal(await getAssetData(), null);
  assert.equal(await getAssetData(), null);
  assert.equal(calls.length, 3);

  advance(10_000);
  failures.clear();
  assert.equal((await getAssetData()).isStale, false);
  failures.add('/settings');
  advance(15 * 60_000 - 1);
  assert.equal((await getAssetData()).isStale, true);
  advance(1);
  assert.equal(await getAssetData(), null);
});

test('one background timer warms separate route bundles and reuses badges for five minutes', async (t) => {
  const fixture = { ...feeds };
  const { startAssetRefresh, getAssetData, advance, calls } = await setup(t, fixture);
  const route = await import('../lib/api.ts?route');
  t.after(() => { delete globalThis.bitpandaStatusCache; });
  t.mock.timers.enable({ apis: ['setInterval'] });
  startAssetRefresh();
  route.startAssetRefresh();
  assert.deepEqual(calls, ['/settings', '/updates', '/new']);
  const initial = await route.getAssetData();
  assert.ok(initial.settings[0].isNew);
  fixture['/settings'] = [{ ...feeds['/settings'][0], name: 'Updated' }];
  fixture['/new'] = { data: [] };
  const tick = async () => {
    advance(50_000);
    t.mock.timers.tick(50_000);
    await new Promise(resolve => setImmediate(resolve));
  };
  await tick();
  assert.equal((await getAssetData()).settings[0].name, 'Updated');
  for (let i = 0; i < 4; i++) await tick();
  assert.ok((await route.getAssetData()).settings[0].isNew);
  assert.equal(calls.filter(path => path === '/new').length, 1);
  await tick();
  assert.equal((await route.getAssetData()).settings[0].isNew, false);
  assert.equal(calls.filter(path => path === '/new').length, 2);
  assert.equal(calls.filter(path => path === '/settings').length, 7);
});

test('pending background refresh leaves the previous snapshot readable and marks it stale at 60s', async (t) => {
  const { startAssetRefresh, getAssetData, advance, calls } = await setup(t);
  t.after(() => { delete globalThis.bitpandaStatusCache; });
  t.mock.timers.enable({ apis: ['setInterval'] });
  startAssetRefresh();
  const initial = await getAssetData();
  const pending = Promise.withResolvers();
  globalThis.fetch.mock.mockImplementationOnce(() => pending.promise);
  advance(50_000);
  t.mock.timers.tick(50_000);
  assert.deepEqual(await getAssetData(), initial);
  advance(10_000);
  assert.deepEqual(await getAssetData(), { ...initial, isStale: true });
  assert.equal(calls.filter(path => path === '/updates').length, 2);
  pending.resolve(Response.json(feeds['/settings']));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(await getAssetData(), initial);
});

test('asset IDs stay server-side; row keys distinguish duplicates before filtering', async (t) => {
  const base = { name: 'A:B', symbol: 'C', asset_type: 'equity', asset_group: 'stock' };
  const { getAssetData } = await setup(t, {
    ...feeds,
    '/settings': [
      { ...base, pid: 'private-1' },
      { ...base, pid: 'private-2', buy_active: true },
      { ...base, pid: 'private-3', asset_type: 'fund' },
      { ...base, pid: 'private-4', asset_group: 'etf' },
      { ...base, pid: 'private-5', name: 'B', symbol: 'C:A' },
    ],
    '/new': { data: [{ pid: 'private-2' }] },
  });
  const { settings } = await getAssetData();
  const wire = JSON.stringify(encodeAssetSettings(settings));
  assert.ok(!wire.includes('private-'));
  const decoded = decodeAssetSettings(JSON.parse(wire));
  const keys = decoded.map(asset => asset.rowKey);
  assert.equal(new Set(keys).size, settings.length);
  assert.ok(decoded.every(asset => !('pid' in asset)));
  assert.deepEqual(decoded.filter(asset => asset.isNew).map(asset => asset.rowKey), [keys[1]]);
  const refreshed = settings.map(asset => ({ ...asset, buy_active: false, isNew: false }));
  assert.deepEqual(decodeAssetSettings(encodeAssetSettings(refreshed)).map(asset => asset.rowKey), keys);
});

test('normalization orders updates newest first and preserves source order for ties', async (t) => {
  const { getAssetData } = await setup(t, {
    ...feeds,
    '/updates': [
      { id: 1, changed_at: '2026-01-01T08:30:00+02:00' },
      { id: 2, changed_at: '2026-01-01T07:00:00Z' },
      { id: 3, changed_at: '2026-01-01T08:00:00+01:00' },
    ],
  });
  assert.deepEqual((await getAssetData()).updates.map(update => update.update_id), [2, 3, 1]);
});

test('ages use completed minutes, hours and days, switching at 1h and 48h', () => {
  for (const [seconds, age] of [
    [-1, '<1 min'], [59, '<1 min'], [60, '1 min'], [300, '5 mins'], [3599, '59 mins'],
    [3600, '1 hr'], [7200, '2 hrs'], [172799, '47 hrs'], [172800, '2 days'], [259200, '3 days'],
  ]) assert.equal(formatUpdateAge(0, seconds * 1000), age);
  assert.equal(formatUpdateAge(updateTimestamp('invalid'), 0), '—');
});

test('update tooltips use local time including seconds and UTC offset', () => {
  const instant = updateTimestamp('2026-10-25T02:30:45+02:00');
  assert.equal(instant, Date.parse('2026-10-25T00:30:45Z'));
  assert.equal(instant, updateTimestamp('2026-10-25 00:30:45'));
  assert.equal(formatUpdateTimestamp(instant), new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    second: '2-digit', timeZoneName: 'shortOffset',
  }).format(instant));
});
