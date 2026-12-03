import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TokenBucketLimiter } from './rate-limit.js';

test('корзина маркеров ограничивает всплеск и восполняется со временем', () => {
  let now = 0;
  const limiter = new TokenBucketLimiter(3, 1, () => now);
  assert.ok(limiter.take('ip'));
  assert.ok(limiter.take('ip'));
  assert.ok(limiter.take('ip'));
  assert.ok(!limiter.take('ip'));
  assert.ok(limiter.take('other'));
  now = 1000;
  assert.ok(limiter.take('ip'));
  assert.ok(!limiter.take('ip'));
});
