// Tayra Social regression test, run by CI (.github/workflows/ci.yml).
// Instagram analytics: a rejected token must flag the channel for reconnection
// instead of looking like an account without data.
// No network: fetch is stubbed with canned Meta responses. Dummy tokens only.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { InstagramProvider } from '@gitroom/nestjs-libraries/integrations/social/instagram.provider';
import { RefreshToken } from '@gitroom/nestjs-libraries/integrations/social.abstract';

const series = {
  data: ['follower_count', 'reach'].map((name) => ({
    name,
    values: [{ value: 7, end_time: '2026-12-24' }],
  })),
};
const totals = { data: [{ name: 'likes', total_value: { value: 3 } }] };
const failed = (code: number) => ({ error: { code, message: `error ${code}` } });

const load = async (first: object, second: object) => {
  const original = globalThis.fetch;
  const warn = console.warn;
  console.warn = () => {};
  globalThis.fetch = (async (url: string) => ({
    json: async () =>
      // the extra metrics and breakdowns (separate requests) are left empty
      String(url).includes('metric=likes,views,comments,shares,saves,replies&')
        ? second
        : String(url).includes('total_value')
        ? { data: [] }
        : first,
  })) as any;
  try {
    const metrics = await new InstagramProvider().analytics('1', 'dummy', 7);
    // Nothing is compared with a previous period: 0 shows no trend
    assert.ok(metrics.every((p) => p.percentageChange === 0));
    // Reach counts unique accounts per day: adding the days would overstate it
    const reach = metrics.find((p) => p.label === 'Reach');
    assert.ok(!reach || reach.aggregation === 'average');
    return metrics.map((p) => p.label);
  } finally {
    globalThis.fetch = original;
    console.warn = warn;
  }
};

(async () => {
  assert.deepEqual(await load(series, totals), [
    'New followers',
    'Reach',
    'Likes',
  ]);

  // Expired or revoked token
  await assert.rejects(load(failed(190), failed(190)), RefreshToken);
  await assert.rejects(load(series, failed(190)), RefreshToken);

  // One rejected request keeps the metrics of the other
  assert.deepEqual(await load(series, failed(100)), [
    'New followers',
    'Reach',
  ]);
  assert.deepEqual(await load(failed(100), totals), ['Likes']);

  // Both rejected: throws, so the empty result is not cached for an hour,
  // and it does not ask to reconnect a valid token
  await assert.rejects(
    load(failed(100), failed(100)),
    (err) => !(err instanceof RefreshToken) && /error 100/.test(String(err))
  );

  // Unified Login can store the account id as the login's id too: that channel
  // is finished and must be able to post
  const provider = new InstagramProvider();
  delete process.env.INSTAGRAM_UNIFIED_CONFIG_ID;
  assert.equal(provider.isPageId('17841400000000000'), false);
  process.env.INSTAGRAM_UNIFIED_CONFIG_ID = 'dummy';
  assert.equal(provider.isPageId('17841400000000000'), true);
  assert.equal(provider.isPageId('122100000000000000'), false);

  console.log('instagram-analytics: OK');
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
