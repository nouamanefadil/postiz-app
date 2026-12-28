// Tayra Social regression test, run by CI (.github/workflows/ci.yml).
// Instagram stories copied to TikTok: off by default, each video story becomes
// one draft (never two), and nothing is published or sent.
// No network, no database: Meta and the services are stubbed. Dummy data only.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { IntegrationManager } from '@gitroom/nestjs-libraries/integrations/integration.manager';
import { InstagramProvider } from '@gitroom/nestjs-libraries/integrations/social/instagram.provider';
import { COPY_STORIES_SETTING } from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';
import { RefreshToken } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { IntegrationService } from '@gitroom/nestjs-libraries/database/prisma/integrations/integration.service';
import { StoryCopyService } from '@gitroom/nestjs-libraries/database/prisma/integrations/story.copy.service';
import { TikTokDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/tiktok.dto';

const manager = new IntegrationManager();
const meta = async <T>(status: number, body: object, run: () => Promise<T>) => {
  const original = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify(body), { status })) as any;
  try {
    return await run();
  } finally {
    globalThis.fetch = original;
  }
};

(async () => {
  // Meta lists the newest first; photos and videos without a file are left out
  const instagram = new InstagramProvider();
  const read = () => instagram.stories('1', 'dummy___user');
  const video = (id: string, more = {}) => ({
    id,
    media_type: 'VIDEO',
    media_url: `https://cdn.example.test/${id}.mp4`,
    ...more,
  });
  assert.deepEqual(
    await meta(
      200,
      {
        data: [
          video('4', { caption: 'a <b> & c' }),
          { id: '3', media_type: 'VIDEO' },
          { ...video('2'), media_type: 'IMAGE' },
          video('1'),
        ],
      },
      read
    ),
    [
      { id: '1', url: 'https://cdn.example.test/1.mp4', caption: undefined },
      { id: '4', url: 'https://cdn.example.test/4.mp4', caption: 'a <b> & c' },
    ]
  );
  assert.deepEqual(await meta(200, {}, read), []);
  await assert.rejects(
    meta(
      400,
      {
        error: {
          message: 'Error validating access token: Session has expired',
          type: 'OAuthException',
          code: 190,
        },
      },
      read
    ),
    RefreshToken
  );
  // Another error is not a reason to reconnect
  await assert.rejects(
    meta(500, { error: { message: 'try later', code: 2 } }, read),
    (err) => !(err instanceof RefreshToken)
  );

  // The switch shows on channels connected before it existed, off
  const settings = (saved?: string | null, provider = 'instagram') =>
    JSON.parse(manager.additionalSettings(provider, saved));
  for (const saved of ['[]', null, undefined, 'not json', 'null']) {
    assert.deepEqual(
      settings(saved).map((p: any) => [p.title, p.value]),
      [[COPY_STORIES_SETTING, false]]
    );
  }
  const on = JSON.stringify([{ title: COPY_STORIES_SETTING, value: true }]);
  assert.deepEqual(settings(on), JSON.parse(on));
  assert.equal(manager.additionalSettings('facebook', null), '[]');
  assert.equal(manager.additionalSettings('x', on), on);

  // Only the channels that saved it as on are read
  const off = JSON.stringify([{ title: COPY_STORIES_SETTING, value: false }]);
  const channels = await IntegrationService.prototype.getStoryChannels.call({
    _integrationRepository: {
      getChannelsWithSetting: async () => [
        { id: 'on', additionalSettings: on },
        { id: 'off', additionalSettings: off },
        { id: 'broken', additionalSettings: 'not json' },
      ],
    },
  } as any);
  assert.deepEqual(
    channels.map((p: any) => p.id),
    ['on']
  );

  // The service, with a memory of what it handled
  const handled = new Set<string>();
  const drafts: any[] = [];
  const notifications: string[] = [];
  const refreshed: string[] = [];
  let targets: any[] = [];
  let live: string[] = [];
  let brokenFile = '';
  let rejected = false;
  let reads = 0;
  const service = new StoryCopyService(
    {
      getStoryChannels: async () => [
        {
          id: 'ig',
          organizationId: 'org',
          name: 'Shop',
          providerIdentifier: 'instagram',
        },
      ],
      getIntegrationsList: async () => targets,
      loadExisingData: async (_: string, __: string, ids: string[]) =>
        ids.filter((p) => !handled.has(p)),
      saveExisingData: async (_: string, __: string, ids: string[]) =>
        ids.forEach((p) => handled.add(p)),
    } as any,
    {
      getSocialIntegration: (identifier: string) =>
        identifier === 'instagram'
          ? {
              stories: async () => {
                reads++;
                if (rejected) throw new RefreshToken('stories', '{}', '{}');
                return live.map((id) => ({ id, url: id, caption: '<i>&' }));
              },
            }
          : manager.getSocialIntegration(identifier),
    } as any,
    {
      refresh: async (channel: any) => {
        refreshed.push(channel.id);
        return false;
      },
    } as any,
    {
      uploadFromUrl: async (_: string, url: string) => {
        if (url === brokenFile) throw new Error('Failed to fetch URL');
        return { id: `m${url}`, path: `https://app.example.test/${url}.mp4` };
      },
    } as any,
    {
      createPost: async (_: string, body: any, method: string) =>
        drafts.push({ ...body, method }),
    } as any,
    {
      inAppNotification: async (_: string, __: string, message: string) =>
        notifications.push(message),
    } as any
  );
  const errors = console.error;
  console.error = () => {};
  const tiktok = { id: 'tt', providerIdentifier: 'tiktok' };

  // No channel to copy to: the stories are not read, nor marked as handled
  live = ['s1'];
  targets = [
    { id: 'fb', providerIdentifier: 'facebook' },
    { ...tiktok, disabled: true },
    { ...tiktok, refreshNeeded: true },
    { ...tiktok, inBetweenSteps: true },
  ];
  await service.copyStories();
  assert.equal(reads, 0);
  assert.equal(drafts.length, 0);

  // One draft per story, on the TikTok channel only
  targets.push(tiktok);
  live = ['s1', 's2'];
  await service.copyStories();
  assert.equal(drafts.length, 2);
  for (const draft of drafts) {
    assert.equal(draft.type, 'draft');
    assert.equal(draft.method, 'AUTOPOST');
    assert.deepEqual(
      draft.posts.map((p: any) => p.integration.id),
      ['tt']
    );
    const [{ settings: tt, value }] = draft.posts;
    assert.equal(tt.__type, 'tiktok');
    // UPLOAD never publishes, even once the user posts the draft
    assert.equal(tt.content_posting_method, 'UPLOAD');
    assert.deepEqual(await validate(plainToInstance(TikTokDto, tt)), []);
    assert.equal(value[0].content, '<p>&lt;i&gt;&amp;</p>');
    assert.equal(value[0].image.length, 1);
  }
  assert.match(notifications[0], /^2 new stories from Shop ready as drafts/);

  // Same stories again: nothing new
  await service.copyStories();
  assert.equal(drafts.length, 2);
  assert.equal(notifications.length, 1);

  // A file that can't be fetched is tried again later, the others go on
  live = ['s1', 's2', 's3', 's4'];
  brokenFile = 's3';
  await service.copyStories();
  assert.equal(drafts.length, 3);
  assert.match(notifications[1], /^1 new story from Shop ready as a draft/);
  brokenFile = '';
  await service.copyStories();
  assert.equal(drafts.length, 4);

  // Rejected token: the channel goes through the usual reconnect flow
  assert.deepEqual(refreshed, []);
  rejected = true;
  await service.copyStories();
  assert.deepEqual(refreshed, ['ig']);
  assert.equal(drafts.length, 4);
  console.error = errors;

  console.log('story-copy: OK');
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
