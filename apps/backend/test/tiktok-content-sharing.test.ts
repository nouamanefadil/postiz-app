// Tayra Social regression test, run by CI (.github/workflows/ci.yml).
// TikTok Content Sharing Guidelines: the settings rules that block a post
// (TikTokDto), the creator_info dashboard function and the access token expiry.
// No network: fetch is stubbed with canned TikTok responses. Dummy tokens only.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TikTokDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/tiktok.dto';
import { IntegrationManager } from '@gitroom/nestjs-libraries/integrations/integration.manager';
import { TiktokProvider } from '@gitroom/nestjs-libraries/integrations/social/tiktok.provider';
import { RefreshToken } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { IntegrationsController } from '../src/api/routes/integrations.controller';

const base = {
  title: '',
  privacy_level: 'SELF_ONLY',
  duet: false,
  stitch: false,
  comment: false,
  autoAddMusic: 'no',
  brand_content_toggle: false,
  brand_organic_toggle: false,
  content_posting_method: 'DIRECT_POST',
};

const errorsOf = async (settings: object) =>
  (
    await validate(plainToInstance(TikTokDto, { ...base, ...settings }))
  ).flatMap((e) => Object.values(e.constraints || {}));

(async () => {
  // A plain private post is valid.
  assert.deepEqual(await errorsOf({}), []);

  // Disclosure on without a choice is blocked; either choice unblocks it.
  assert.deepEqual(await errorsOf({ disclose: true }), [
    'You need to indicate if your content promotes yourself, a third party, or both.',
  ]);
  assert.deepEqual(
    await errorsOf({ disclose: true, brand_organic_toggle: true }),
    []
  );
  // UPLOAD ignores every setting, so it is not blocked.
  assert.deepEqual(
    await errorsOf({ disclose: true, content_posting_method: 'UPLOAD' }),
    []
  );

  // UPLOAD never shows the privacy select, so a blank value must not block it;
  // Direct Post still needs an explicit choice.
  assert.deepEqual(
    await errorsOf({ privacy_level: '', content_posting_method: 'UPLOAD' }),
    []
  );
  assert.equal((await errorsOf({ privacy_level: '' })).length, 1);

  // Branded content cannot be private.
  assert.deepEqual(await errorsOf({ brand_content_toggle: true }), [
    'Branded content visibility cannot be set to private.',
  ]);
  assert.deepEqual(
    await errorsOf({
      brand_content_toggle: true,
      privacy_level: 'PUBLIC_TO_EVERYONE',
    }),
    []
  );

  // The posting screen's block reason stops the post with its own message.
  assert.deepEqual(await errorsOf({ blocked_reason: 'Too long' }), [
    'Too long',
  ]);
  assert.deepEqual(await errorsOf({ blocked_reason: '' }), []);

  // creatorInfo is callable from the dashboard and maps TikTok's answer.
  const provider = new TiktokProvider();
  assert.equal(
    new IntegrationManager().isDashboardCallable(provider, 'creatorInfo'),
    true
  );

  const realFetch = globalThis.fetch;
  const stub = (body: object) => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify(body))) as typeof fetch;
  };

  stub({
    data: {
      creator_nickname: 'Maison Tayra',
      creator_username: 'maisontayra',
      creator_avatar_url: 'https://example.com/a.jpg',
      privacy_level_options: ['SELF_ONLY'],
      comment_disabled: true,
      duet_disabled: false,
      stitch_disabled: true,
      max_video_post_duration_sec: 300,
    },
    error: { code: 'ok', message: '' },
  });
  assert.deepEqual(await provider.creatorInfo('dummy-token'), {
    nickname: 'Maison Tayra',
    username: 'maisontayra',
    avatar: 'https://example.com/a.jpg',
    privacyLevelOptions: ['SELF_ONLY'],
    commentDisabled: true,
    duetDisabled: false,
    stitchDisabled: true,
    maxVideoPostDurationSec: 300,
  });

  stub({
    data: {},
    error: {
      code: 'spam_risk_too_many_posts',
      message: 'The user has reached the daily post limit',
    },
  });
  const blocked = await provider.creatorInfo('dummy-token');
  assert.ok('error' in blocked && /cannot post right now/.test(blocked.error));

  // An expired access token is not "cannot post": the screen refreshes the
  // token and asks TikTok again.
  const expired = {
    data: {},
    error: { code: 'access_token_invalid', message: 'The token is invalid' },
  };
  stub(expired);
  await assert.rejects(provider.creatorInfo('expired-token'), RefreshToken);

  const refreshed: string[] = [];
  const integration = {
    id: 'channel-1',
    internalId: 'open-id',
    providerIdentifier: 'tiktok',
    token: 'expired-token',
  };
  const controller = Object.assign(
    Object.create(IntegrationsController.prototype),
    {
      _integrationManager: new IntegrationManager(),
      _integrationService: {
        getIntegrationById: async () => integration,
        // TikTok has no pages to select
        needsPageSelection: () => false,
      },
      _refreshIntegrationService: {
        refresh: async () => {
          refreshed.push(integration.token);
          integration.token = 'fresh-token';
          return { accessToken: integration.token };
        },
      },
    }
  );
  globalThis.fetch = (async (_: string, init: RequestInit) =>
    new Response(
      JSON.stringify(
        (init.headers as Record<string, string>).Authorization ===
          'Bearer fresh-token'
          ? {
              data: { creator_nickname: 'Maison Tayra' },
              error: { code: 'ok' },
            }
          : expired
      )
    )) as typeof fetch;
  const afterRefresh = await controller.functionIntegration(
    { id: 'org-1' },
    { id: 'channel-1', name: 'creatorInfo' }
  );
  assert.equal(afterRefresh.nickname, 'Maison Tayra');
  assert.deepEqual(refreshed, ['expired-token']);

  // The stored expiry is TikTok's own (2 hours), never longer, on connect and
  // on refresh.
  for (const [expires_in, stored] of [
    [7200, 7200],
    [3600, 3600],
    [86400, 7200],
    [undefined, 7200],
  ]) {
    stub({
      access_token: 'a',
      refresh_token: 'r',
      expires_in,
      scope: provider.scopes.join(','),
      data: { user: { open_id: 'open-id', display_name: 'Maison Tayra' } },
    });
    const connected = await provider.authenticate({
      code: 'code',
      codeVerifier: 'verifier',
    });
    assert.equal(connected.expiresIn, stored);
    assert.equal((await provider.refreshToken('r')).expiresIn, stored);
  }

  globalThis.fetch = realFetch;
  console.log('tiktok-content-sharing: ok');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
