// Tayra Social regression test, run by CI (.github/workflows/ci.yml).
// The calendar and its list view get one small picture of each post: the
// thumbnail of its first media, or its file, and never the whole media data.
// No network, no database: the repository is stubbed. Dummy data only.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import {
  expandPosts,
  expandPostsList,
} from '@gitroom/helpers/utils/posts.list.minify';
import { PostsService } from '@gitroom/nestjs-libraries/database/prisma/posts/posts.service';

const media = [
  [[{ path: 'a.mp4', thumbnail: 'a.jpg' }, { path: 'b.png' }], 'a.jpg'],
  [[{ path: 'b.png' }], 'b.png'],
  [[], ''],
] as const;
const posts = [
  ...media.map(([image, picture]) => [JSON.stringify(image), picture]),
  ['not json', ''],
  ['null', ''],
  [null, ''],
].map(([image, picture], i) => ({
  row: { id: `${i}`, content: 'text', integration: { picture: 'me' }, image },
  shown: {
    id: `${i}`,
    content: 'text',
    integration: { picture: 'me' },
    picture,
  },
}));

(async () => {
  const service = Object.create(PostsService.prototype);
  service._postRepository = {
    // without the media, which the public API shares this query for
    getPosts: async (_: string, __: object, withMedia = false) =>
      posts.map(({ row: { image, ...row } }) =>
        withMedia ? { ...row, image } : row
      ),
    getPostsList: async () => ({
      posts: posts.map((p) => p.row),
      total: posts.length,
      page: 0,
      limit: 20,
      hasMore: false,
    }),
  };

  const calendar = expandPosts(await service.getPostsMinified('org', {}));
  const list = expandPostsList(await service.getPostsList('org', {}));
  // tags are absent from these rows
  for (const { posts: received } of [calendar, list]) {
    assert.deepEqual(
      received.map(({ tags, ...post }: any) => post),
      posts.map((p) => p.shown)
    );
  }
  assert.equal(list.total, posts.length);

  // The public API answers as before, without a picture or the media
  const [post] = await service.getPosts('org', {});
  assert.deepEqual(Object.keys(post), ['id', 'content', 'integration']);

  console.log('calendar-picture: OK');
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
