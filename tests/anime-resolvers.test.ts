import {
  extractStream,
  unpackPlayer,
  resolvePlayer,
} from '../plugins/development/anime-sama/src/resolvers';
import {AnimeSamaPlugin} from '@skyplay/anime-sama-plugin';
import type {ProviderHttp} from '@skyplay/plugin-sdk';

test('resolvers extract HLS, Sendvid MP4 and relative stream paths without executing scripts', () => {
  expect(extractStream("sources:[{file:'https://cdn.example/real.m3u8'}]; }('0',2,1,'advert'.split('|'))", 'https://ansembed.net/a')?.url).toBe('https://cdn.example/real.m3u8');
  expect(
    extractStream(
      'file: "https://cdn.example/a.m3u8?token=x"',
      'https://ansembed.net/a',
    )?.format,
  ).toBe('hls');
  expect(
    extractStream('<source src="//cdn.example/a.mp4">', 'https://sendvid.com/a')
      ?.url,
  ).toBe('https://cdn.example/a.mp4');
  expect(
    extractStream('"hls4":"/a.m3u8"', 'https://smoothpre.com/a')?.url,
  ).toBe('https://smoothpre.com/a.m3u8');
  expect(
    extractStream('file:"javascript:alert(1)"', 'https://ansembed.net/a'),
  ).toBeNull();
});
test('packed players are decoded with bounded substitution', () => {
  const packed =
    "eval(function(p,a,c,k,e,d){}('0:\"1\"',2,2,'file|https://cdn.example/a.m3u8'.split('|'),0,{}))";
  expect(unpackPlayer(packed)).toBe('file:"https://cdn.example/a.m3u8"');
  expect(extractStream(packed, 'https://smoothpre.com/a')?.format).toBe('hls');
  expect(() => unpackPlayer(packed.replace(',2,2,', ',99,2,'))).toThrow(
    'Unsupported',
  );
});
test('unknown hosts and external literal redirects are not fetched', async () => {
  const getText = jest.fn(
    async () => "window.location.replace('https://unknown.example/a')",
  );
  const signal = new AbortController().signal;
  expect(
    await resolvePlayer(
      'https://unknown.example/a',
      {getText},
      signal,
      'https://anime-sama.to/',
    ),
  ).toBeNull();
  expect(getText).not.toHaveBeenCalled();
  expect(
    await resolvePlayer(
      'https://ansembed.net/a',
      {getText},
      signal,
      'https://anime-sama.to/',
    ),
  ).toBeNull();
  expect(getText).toHaveBeenCalledTimes(1);
});
test('public token references resolve through the API and a broken player does not hide a working one', async () => {
  const calls: string[] = [];
  const http: ProviderHttp = {
    getText: async (url) => {
      calls.push(url);
      if (url.includes('/saison1/'))
        return 'var eps1 = ["lien:1"];var eps2 = ["lien:2"];var epsJeton = "public-token";';
      if (url.includes('&l=1')) throw new Error('Player unavailable');
      if (url.includes('&l=2'))
        return JSON.stringify({u: 'https://ansembed.net/a'});
      return 'file:"https://cdn.example/episode.m3u8"';
    },
  };
  const plugin = new AnimeSamaPlugin();
  const signal = new AbortController().signal;
  await plugin.initialize({
    http,
    signal,
    locale: 'fr',
    instanceId: plugin.manifest.id,
  });
  const result = await plugin.resolveSources(
    {signal, locale: 'fr'},
    'frieren',
    '1:1',
  );
  expect(result).toHaveLength(1);
  expect(result[0]?.url).toBe('https://cdn.example/episode.m3u8');
  expect(result[0]?.referer).toBe('https://ansembed.net/a');
  expect(
    calls.some((url) => url.includes('/api/lien.php?j=public-token&l=2')),
  ).toBe(true);
  await plugin.dispose();
});
