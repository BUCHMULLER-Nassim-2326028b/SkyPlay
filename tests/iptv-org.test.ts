import type {AddonHost} from '@skyplay/plugin-sdk';
import {
  AddonManifestSchema,
  TVChannelPageSchema,
  TVGuideSchema,
} from '@skyplay/plugin-sdk';
import {readFileSync} from 'fs';
import {
  createIptvAddon,
  parseGuide,
  parsePlaylist,
  xmltvTime,
} from '../packages/iptv/src/index';

const host = (get: (url: string) => string): AddonHost => ({
  http: {get},
  url(value, base) {
    const url = new URL(value, base);
    return {
      href: url.href,
      hostname: url.hostname,
      protocol: url.protocol,
      pathname: url.pathname,
      username: url.username,
      password: url.password,
      port: url.port,
    };
  },
});
const playlist =
  '#EXTM3U\n' +
  Array.from(
    {length: 82},
    (_, i) =>
      `#EXTINF:-1 tvg-id="TV${i}@HD" tvg-logo="https://images.example/${i}.png" group-title="${
        i % 2 ? 'Kids;Animation' : 'General'
      }",TV ${String(i).padStart(3, '0')}\nhttps://streams.example/${i}.m3u8`,
  ).join('\n');

test('the embedded IPTV engine and paginates a single country playlist', () => {
  expect(
    AddonManifestSchema.parse(
      JSON.parse(
        readFileSync('apps/tv/android/app/src/main/assets/iptv/manifest.json', 'utf8'),
      ),
    ).category,
  ).toBe('live-tv');
  const get = jest.fn((url: string) =>
    url.includes('/countries/') ? playlist : '',
  );
  const addon = createIptvAddon(host(get));
  const page = TVChannelPageSchema.parse(addon.tvChannels({country: 'FR'}));
  expect(page.items).toHaveLength(40);
  expect(page.nextCursor).toBe('40');
  expect(page.groups).toEqual(['Animation', 'General', 'Kids']);
  expect(addon.tvChannels({country: 'FR', cursor: '80'}).items).toHaveLength(2);
  const kids = addon.tvChannels({country: 'FR', group: 'Kids'});
  expect(kids.total).toBe(41);
  expect(kids.items.every((channel) => channel.groups.includes('Kids'))).toBe(
    true,
  );
  expect(
    get.mock.calls.every(([url]) => url.endsWith('/countries/fr.m3u')),
  ).toBe(true);
  expect(() => addon.tvChannels({country: '../'})).toThrow('TV_QUERY_INVALID');
});
test('M3U preserves feed IDs and headers, merges alternate streams and rejects incompatible URLs', () => {
  const raw =
    '#EXTM3U\n#EXTINF:-1 tvg-id="X.fr@HD" group-title="Kids",TV &amp; Kids\n#EXTVLCOPT:http-referrer=https://example.org/\n#EXTVLCOPT:http-user-agent=Custom Agent\nhttps://stream.example/a.m3u8\n#EXTINF:-1 tvg-id="X.fr@HD" group-title="Animation",TV Kids\nhttps://stream.example/b.m3u8\n#EXTINF:-1,HTTP only\nhttp://stream.example/c.m3u8\n#EXTINF:-1,Credential\nhttps://user:pass@stream.example/c.m3u8\n#EXTINF:-1,Radio\nhttps://stream.example/a.mp3';
  const channels = parsePlaylist(
    raw,
    'FR',
    host(() => ''),
  );
  expect(channels).toHaveLength(1);
  expect(channels[0]).toMatchObject({
    id: 'X.fr@HD',
    name: 'TV & Kids',
    groups: ['Kids', 'Animation'],
  });
  expect(channels[0]!.streams).toHaveLength(2);
  expect(channels[0]!.streams[0]).toMatchObject({
    referer: 'https://example.org/',
    userAgent: 'Custom Agent',
  });
  expect(
    parsePlaylist(
      "#EXTM3U\n#EXTINF:-1 tvg-id='quoted' tvg-logo='https://images.example/a,b.png' group-title='Kids',Show, live\nhttps://streams.example/live.m3u8",
      'FR',
      host(() => ''),
    )[0]!.name,
  ).toBe('Show, live');
  expect(() =>
    parsePlaylist(
      '<html>error</html>',
      'FR',
      host(() => ''),
    ),
  ).toThrow();
});
test('XMLTV matches exact feed IDs, handles timezones, images and missing schedules without fabrication', () => {
  const now = Date.UTC(2026, 11, 4, 20);
  const raw =
    '<tv><programme channel="X.fr@HD" start="20261204203000 +0100" stop="20261204220000 +0100"><title>Film &amp; suite</title><desc>Résumé</desc><category>Cinéma</category><icon src="https://images.example/current.jpg" /></programme><programme channel="X.fr@HD" start="20261204200000 +0000" stop="20261204190000 +0000"><title>Invalid</title></programme><programme channel="OTHER" start="20261204200000 +0000" stop="20261204220000 +0000"><title>Other</title></programme></tv>';
  const guide = TVGuideSchema.parse(
    parseGuide(raw, ['X.fr@HD', 'X.fr@SD'], now),
  );
  expect(guide.channels[0]!.programs).toEqual([
    expect.objectContaining({
      title: 'Film & suite',
      startsAt: now - 30 * 60000,
      endsAt: now + 60 * 60000,
      imageUrl: 'https://images.example/current.jpg',
    }),
  ]);
  expect(guide.channels[1]!.programs).toEqual([]);
  expect(xmltvTime('20261204200000 -0330')).toBe(Date.UTC(2026, 11, 4, 23, 30));
  expect(Number.isNaN(xmltvTime('missing offset'))).toBe(true);
  expect(Number.isNaN(xmltvTime('20261304200000 +0000'))).toBe(true);
  expect(
    createIptvAddon(
      host(() => {
        throw new Error('offline');
      }),
    ).tvGuide({ids: ['X.fr@HD']}),
  ).toEqual({channels: [{id: 'X.fr@HD', programs: []}], unavailable: true});
});
