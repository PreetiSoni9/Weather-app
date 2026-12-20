import test from 'node:test';
import assert from 'node:assert/strict';
import { TtlCache } from '../src/lib/cache.js';

function clock(start = 1_000_000) {
  let now = start;
  return { now: () => now, advance: (ms) => { now += ms; } };
}

test('returns fresh values within the TTL and expires them afterwards', () => {
  const c = clock();
  const cache = new TtlCache({ ttlMs: 10_000, staleTtlMs: 60_000, now: c.now });
  cache.set('k', { v: 1 });
  assert.deepEqual(cache.get('k'), { v: 1 });

  c.advance(9_999);
  assert.deepEqual(cache.get('k'), { v: 1 });

  c.advance(2);
  assert.equal(cache.get('k'), undefined);
  // Still available as a stale fallback within the stale window.
  assert.deepEqual(cache.getStale('k'), { v: 1 });
});

test('drops entries after the stale window', () => {
  const c = clock();
  const cache = new TtlCache({ ttlMs: 1_000, staleTtlMs: 5_000, now: c.now });
  cache.set('k', 'value');
  c.advance(5_001);
  assert.equal(cache.getStale('k'), undefined);
});

test('evicts the oldest entries beyond maxEntries', () => {
  const cache = new TtlCache({ ttlMs: 60_000, maxEntries: 3 });
  cache.set('a', 1);
  cache.set('b', 2);
  cache.set('c', 3);
  cache.set('d', 4);
  assert.equal(cache.size, 3);
  assert.equal(cache.get('a'), undefined);
  assert.equal(cache.get('d'), 4);
});

test('overwriting a key does not evict unrelated entries', () => {
  const cache = new TtlCache({ ttlMs: 60_000, maxEntries: 2 });
  cache.set('a', 1);
  cache.set('b', 2);
  cache.set('a', 10);
  assert.equal(cache.get('a'), 10);
  assert.equal(cache.get('b'), 2);
});
