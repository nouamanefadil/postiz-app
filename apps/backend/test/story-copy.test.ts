// Tayra Social regression test, run by CI (.github/workflows/ci.yml).
// Instagram stories copied to TikTok: off by default, each story becomes one
// draft (never two) with a video TikTok takes, and nothing is published or sent.
// No network, no database: Meta and the services are stubbed. Dummy data only.
// The conversions are real: needs ffmpeg.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
const withFetch = async <T>(
  answer: (url: string) => Response,
  run: () => Promise<T>
) => {
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string) => answer(String(url))) as any;
  try {
    return await run();
  } finally {
    globalThis.fetch = original;
  }
};
const meta = <T>(status: number, body: object, run: () => Promise<T>) =>
  withFetch(() => new Response(JSON.stringify(body), { status }), run);

// The files behind the stories, and the media library
const dir = mkdtempSync(join(tmpdir(), 'story-test-'));
process.env.STORAGE_PROVIDER = 'local';
process.env.UPLOAD_DIRECTORY = join(dir, 'uploads');
process.env.FRONTEND_URL = 'https://app.example.test';
const make = (command: string) =>
  execFileSync('ffmpeg', ['-v', 'error', ...command.split(' ')], { cwd: dir });
const H264 = '-c:v libx264 -pix_fmt yuv420p';
const SOUND = '-f lavfi -i sine=d=3 -c:a aac';
make(`-f lavfi -i testsrc=s=360x640:r=30:d=3 ${SOUND} ${H264} usual.mp4`);
// how Instagram stores a photo with sound
make(`-f lavfi -i testsrc=s=360x640:r=1:d=3 ${SOUND} ${H264} still.mp4`);
make(`-f lavfi -i testsrc=s=360x640:r=120:d=1 ${H264} fast.mp4`);
make('-f lavfi -i testsrc=s=361x641 -frames:v 1 photo.jpg');
// a playlist posing as a video, to make ffmpeg read another file
writeFileSync(
  join(dir, 'playlist.mp4'),
  [
    '#EXTM3U',
    '#EXT-X-TARGETDURATION:3',
    '#EXTINF:3,',
    `file://${join(dir, 'usual.mp4')}`,
    '#EXT-X-ENDLIST',
  ].join('\n')
);

const stored = (path: string) =>
  path.replace('https://app.example.test/uploads', join(dir, 'uploads'));
const details = (path: string) => {
  const { streams, format } = JSON.parse(
    execFileSync('ffprobe', [
      ...'-v error -show_streams -show_format -of json'.split(' '),
      stored(path),
    ]).toString()
  );
  const video = streams.find((p: any) => p.codec_type === 'video');
  const audio = streams.find((p: any) => p.codec_type === 'audio');
  return [
    `${video.codec_name} ${video.pix_fmt} ${video.width}x${video.height}`,
    video.avg_frame_rate,
    `${Math.round(+format.duration)}s`,
    audio?.codec_name,
  ].join(', ');
};
// The average colour of 16 areas (4 x 4), as a player shows them
const colours = (file: string) => {
  const rgb = execFileSync('ffmpeg', [
    ...['-v', 'error', '-i', file],
    ...'-frames:v 1 -vf scale=360:640 -f rawvideo -pix_fmt rgb24 -'.split(' '),
  ]);
  const totals = Array(48).fill(0);
  rgb.forEach((value, i) => {
    const x = Math.floor(i / 3) % 360;
    const y = Math.floor(i / 3 / 360);
    const area = Math.floor(x / 90) + 4 * Math.floor(y / 160);
    totals[area * 3 + (i % 3)] += value;
  });
  return totals.map((p) => p / (90 * 160));
};
// what the service leaves behind in the temporary folder
const leftovers = () =>
  readdirSync(tmpdir()).filter((p) => /^story-(?!test-)/.test(p));

(async () => {
  // Meta lists the newest first; a story without a file is left out
  const instagram = new InstagramProvider();
  const read = () => instagram.stories('1', 'dummy___user');
  const story = (id: string, media_type: string, more = {}) => ({
    id,
    media_type,
    media_url: `https://cdn.example.test/${id}`,
    ...more,
  });
  assert.deepEqual(
    await meta(
      200,
      {
        data: [
          story('4', 'VIDEO', { caption: 'a <b> & c' }),
          { id: '3', media_type: 'VIDEO' },
          story('2', 'IMAGE'),
          story('1', 'SOMETHING_NEW'),
          story('0', 'VIDEO'),
        ],
      },
      async () => (await read()).map((p) => [p.id, p.url, p.photo, p.caption])
    ),
    [
      ['0', 'https://cdn.example.test/0', false, undefined],
      ['2', 'https://cdn.example.test/2', true, undefined],
      ['4', 'https://cdn.example.test/4', false, 'a <b> & c'],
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
  // Saved: it keeps its value but shows the current text, others are untouched
  const other = { title: 'Other', description: 'kept', value: 1 };
  const on = JSON.stringify([
    { title: COPY_STORIES_SETTING, description: 'old text', value: true },
    other,
  ]);
  const [untouched, copy] = settings(on);
  assert.deepEqual(untouched, other);
  assert.deepEqual([copy.title, copy.value], [COPY_STORIES_SETTING, true]);
  assert.equal(copy.description, settings()[0].description);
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

  // The service, with a memory of what it handled. A story is named after its file
  const handled = new Set<string>();
  const drafts: any[] = [];
  const notifications: string[] = [];
  const refreshed: string[] = [];
  const thumbnails: Record<string, string> = {};
  let targets: any[] = [];
  let live: string[] = [];
  let missingFile = '';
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
                return live.map((id) => ({
                  id,
                  url: `https://cdn.example.test/${id.split(' ')[0]}`,
                  photo: id.startsWith('photo'),
                  caption: '<i>&',
                }));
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
      saveFile: async (_: string, name: string, path: string) => ({
        id: name,
        path,
      }),
      saveMediaInformation: async (_: string, media: any) => {
        thumbnails[media.id] = media.thumbnail;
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
  const copyStories = () =>
    withFetch(
      (url) => {
        const file = url.split('/').pop()!;
        return file === missingFile
          ? new Response('gone', { status: 404 })
          : new Response(readFileSync(join(dir, file)));
      },
      () => service.copyStories()
    );
  const mediaOf = (draft: any) => draft.posts[0].value[0].image[0];
  const videoOf = (draft: any) => mediaOf(draft).path;
  const errors = console.error;
  console.error = () => {};
  const before = leftovers();
  const tiktok = { id: 'tt', providerIdentifier: 'tiktok' };

  // No channel to copy to: the stories are not read, nor marked as handled
  live = ['usual.mp4'];
  targets = [
    { id: 'fb', providerIdentifier: 'facebook' },
    { ...tiktok, disabled: true },
    { ...tiktok, refreshNeeded: true },
    { ...tiktok, inBetweenSteps: true },
  ];
  await copyStories();
  assert.equal(reads, 0);
  assert.equal(drafts.length, 0);

  // One draft per story, on the TikTok channel only
  targets.push(tiktok);
  live = ['usual.mp4', 'still.mp4', 'photo.jpg', 'fast.mp4'];
  await copyStories();
  assert.equal(drafts.length, 4);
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
    assert.match(videoOf(draft), /\.mp4$/);
  }
  assert.match(notifications[0], /^4 new stories from Shop ready as drafts/);

  // A usual video is kept as it is, the others become one TikTok takes
  assert.ok(
    readFileSync(stored(videoOf(drafts[0]))).equals(
      readFileSync(join(dir, 'usual.mp4'))
    )
  );
  assert.deepEqual(
    drafts.slice(1).map((p) => details(videoOf(p))),
    [
      'h264 yuv420p 360x640, 30/1, 3s, aac',
      'h264 yuv420p 360x640, 30/1, 5s, aac',
      'h264 yuv420p 360x640, 30/1, 1s, ',
    ]
  );

  // Each has a small picture for the calendar, kept with the video in the library
  for (const media of drafts.map(mediaOf)) {
    assert.equal(thumbnails[media.id], media.thumbnail);
    assert.match(details(media.thumbnail), /^mjpeg yuvj420p 720x1280, /);
    assert.ok(readFileSync(stored(media.thumbnail)).length < 150_000);
  }

  // A photo keeps its colours
  const photo = colours(join(dir, 'photo.jpg'));
  const asVideo = colours(stored(videoOf(drafts[2])));
  const shift = Math.max(...photo.map((p, i) => Math.abs(p - asVideo[i])));
  assert.ok(shift <= 8, `colours differ by up to ${shift} of 255`);

  // Same stories again: nothing new
  await copyStories();
  assert.equal(drafts.length, 4);
  assert.equal(notifications.length, 1);

  // A file that can't be fetched is tried again later, the others go on
  live = ['still.mp4 again', 'usual.mp4 again'];
  missingFile = 'still.mp4';
  await copyStories();
  assert.equal(drafts.length, 5);
  assert.match(notifications[1], /^1 new story from Shop ready as a draft/);
  missingFile = '';
  await copyStories();
  assert.equal(drafts.length, 6);

  // A file that is not what it says makes no draft
  live = ['playlist.mp4', 'photo.jpg as a video'];
  await copyStories();
  assert.equal(drafts.length, 7);

  // Without its small picture a story is still a draft
  const upload = (service as any).upload;
  (service as any).upload = (folder: string, file: string) =>
    file === 'picture.jpg'
      ? Promise.reject(new Error('no space left'))
      : upload.call(service, folder, file);
  live = ['usual.mp4 without picture'];
  await copyStories();
  assert.equal(drafts.length, 8);
  assert.deepEqual(Object.keys(mediaOf(drafts[7])), ['id', 'path']);

  // Rejected token: the channel goes through the usual reconnect flow
  assert.deepEqual(refreshed, []);
  rejected = true;
  await copyStories();
  assert.deepEqual(refreshed, ['ig']);
  assert.equal(drafts.length, 8);

  assert.deepEqual(leftovers(), before);
  console.error = errors;
  rmSync(dir, { recursive: true, force: true });

  console.log('story-copy: OK');
  process.exit(0);
})().catch((err) => {
  // console.error can be silenced at this point
  console.log(err);
  rmSync(dir, { recursive: true, force: true });
  process.exit(1);
});
