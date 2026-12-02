import {
  RemoteCatalogPageSchema,
  RemotePlaybackSourceSchema,
} from '@skyplay/plugin-sdk';

test('real catalog pages accept unknown metadata and reject duplicates and unsafe images', () => {
  const media = {id: 'example', title: 'Example', type: 'series', genres: []};
  expect(
    RemoteCatalogPageSchema.safeParse({items: [media], nextCursor: null})
      .success,
  ).toBe(true);
  expect(
    RemoteCatalogPageSchema.safeParse({items: [media, media], nextCursor: null})
      .success,
  ).toBe(false);
  expect(
    RemoteCatalogPageSchema.safeParse({
      items: [{...media, posterUrl: 'http://example.com/a'}],
      nextCursor: null,
    }).success,
  ).toBe(false);
});

test('playback sources reject URLs with credentials or unsupported protocols', () => {
  const source = {id: 's', label: 'HD', format: 'hls'};
  expect(
    RemotePlaybackSourceSchema.safeParse({
      ...source,
      url: 'https://example.com/video.m3u8',
    }).success,
  ).toBe(true);
  expect(
    RemotePlaybackSourceSchema.safeParse({
      ...source,
      url: 'https://user:pass@example.com/video',
    }).success,
  ).toBe(false);
  expect(
    RemotePlaybackSourceSchema.safeParse({...source, url: 'file:///video.mp4'})
      .success,
  ).toBe(false);
});
