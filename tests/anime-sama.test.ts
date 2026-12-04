import {cataloguePath} from '../plugins/development/anime-sama/src/catalogue';
import {
  AnimeSamaPlugin,
  parseCatalog,
  parsePlayers,
  parseSections,
} from '@skyplay/anime-sama-plugin';
import {RemoteProviderManager} from '@skyplay/plugin-manager';
import {readFileSync} from 'fs';
import {RemoteCatalogPageSchema} from '@skyplay/plugin-sdk';

const card = (id: string, type: string) =>
  `<div class="as-carte as-carte-oeuvre" data-url="/catalogue/${id}/" data-nom="Test &amp; title" data-img="https://example.com/image.jpg"><span class="as-badge as-badge-${type}">${type}</span></div>`;
test('catalogue excludes scans and webtoons, deduplicates titles and keeps server pagination', () => {
  const result = parseCatalog(
    JSON.stringify({
      liste:
        card('anime', 'anime') +
        card('anime', 'anime') +
        card('movie', 'film') +
        card('scan', 'scan'),
      total: 96,
    }),
    1,
  );
  expect(result.items.map((item) => item.id)).toEqual(['anime', 'movie']);
  expect(result.items[0]?.title).toBe('Test & title');
  expect(result.items[1]?.type).toBe('movie');
  expect(result.nextCursor).toBe('2');
  expect(result.items[0]?.year).toBeUndefined();
});
test('episode parser supports current declarative references and refuses executable expressions', () => {
  expect(parsePlayers('var eps1 = ["lien:123", "lien:456"];')).toEqual([
    ['lien:123', 'lien:456'],
  ]);
  expect(() => parsePlayers('var eps1 = [runCode()];')).toThrow('computed');
  expect(() => parsePlayers('<html>Verification</html>')).toThrow(
    'unavailable',
  );
});
test('mixed site titles preserve both media types and source filters do not relabel an unrelated title', () => {
  const raw = JSON.stringify({liste: card('mixed', 'anime') .replace('</div>', '<span class="as-badge-film">Film</span></div>') + card('series-only', 'anime') + card('film-only', 'film'), total: 3});
  expect(parseCatalog(raw, 1, 'movie').items.map(value => value.id)).toEqual(['mixed', 'film-only']);
  expect(parseCatalog(raw, 1, 'series').items.map(value => value.id)).toEqual(['mixed', 'series-only']);
  expect(parseCatalog(raw, 1).items[0]).toMatchObject({mediaTypes: ['series', 'movie'], genres: ['Anime']});
});
test('Film uses the visible badge text even when the site reuses its anime CSS class; dotted slugs remain valid', () => {
  const raw = JSON.stringify({liste: card('2.5-title', 'anime').replace('>anime<', '>Film<'), total: 1});
  expect(parseCatalog(raw, 1, 'movie').items[0]).toMatchObject({id: '2.5-title', type: 'movie', mediaTypes: ['movie']});
  expect(parseCatalog(raw, 1, 'series').items).toEqual([]);
});
test('declared movie and special section paths are used while commented examples are ignored', () => {
  expect(parseSections('/* panneauAnime("nom", "saison1/vostfr"); */ panneauFilm("Le film", "film/vf"); panneauAnime("Spécial", "oav/vostfr");')).toEqual([
    {title: 'Le film', path: 'film/vf', type: 'movie'},
    {title: 'Spécial', path: 'oav/vostfr', type: 'series'},
  ]);
});
test('season and version selection list only available episodes and resolve the selected VF/VOSTFR path', async () => {
  const provider = new AnimeSamaPlugin();
  const signal = new AbortController().signal;
  const getText = jest.fn(async (url: string) => {
    if (url.includes('/saison2/')) return 'var languesDispo=["vostfr"]; var eps1=[];';
    if (url.includes('/saison1/vf/')) return 'var languesDispo=["vostfr","vf"]; var eps1=["https://example.com/vf.mp4",null,"https://example.com/vf3.mp4"];';
    if (url.includes('/saison1/vostfr/')) return 'var languesDispo=["vostfr","vf"]; var eps1=["https://example.com/vostfr.mp4","","https://example.com/vostfr3.mp4"]; var eps2=["","https://example.com/vostfr2.mp4",null];';
    return '<script>panneauAnime("Saison 1","saison1/vostfr"); panneauAnime("Saison 2","saison2/vostfr");</script>';
  });
  await provider.initialize({signal, instanceId: provider.manifest.id, locale: 'fr', http: {getText}});
  const context = {signal, locale: 'fr' as const};
  const first = await provider.getEpisodes(context, 'title');
  expect(first.seasons?.map(season => season.id)).toEqual(['saison1', 'saison2']);
  expect(first.versions?.map(version => version.id)).toEqual(['vostfr', 'vf']);
  expect(first.total).toBe(3); expect(first.nextCursor).toBeNull();
  expect((await provider.resolveSources(context, 'title', first.items[0]!.id))[0]).toMatchObject({url: 'https://example.com/vostfr.mp4', language: 'ja'});
  const vf = await provider.getEpisodes(context, 'title', undefined, {seasonId: 'saison1', version: 'vf'});
  expect(vf.items.map(episode => episode.number)).toEqual([1, 3]); expect(vf.total).toBe(2);
  expect((await provider.resolveSources(context, 'title', vf.items[0]!.id))[0]).toMatchObject({url: 'https://example.com/vf.mp4', language: 'fr'});
  const empty = await provider.getEpisodes(context, 'title', undefined, {seasonId: 'saison2'});
  expect(empty.items).toEqual([]); expect(empty.total).toBe(0); expect(empty.versions?.map(version => version.id)).toEqual(['vostfr']);
  await expect(provider.getEpisodes(context, 'title', undefined, {seasonId: 'saison2', version: 'vf'})).rejects.toThrow('Version unavailable');
});
test('provider lists seasons and paginates large episode lists without running scripts', async () => {
  const plugin = new AnimeSamaPlugin();
  const signal = new AbortController().signal;
  const entries = Array.from({length: 120}, (_, i) => `"lien:${i}"`).join(',');
  await plugin.initialize({
    instanceId: plugin.manifest.id,
    locale: 'fr',
    signal,
    http: {
      getText: async (url) =>
        url.includes('saison1')
          ? `var eps1 = [${entries}];`
          : '<h1>Title</h1><script>panneauAnime("Saison 1", "saison1/vostfr");</script>',
    },
  });
  const first = await plugin.getEpisodes({signal, locale: 'fr'}, 'title');
  expect(first.items).toHaveLength(100);
  expect(first.nextCursor).toBe('0:100');
  const second = await plugin.getEpisodes(
    {signal, locale: 'fr'},
    'title',
    first.nextCursor!,
  );
  expect(second.items[0]?.number).toBe(101);
  expect(second.nextCursor).toBeNull();
  await expect(
    plugin.resolveSources({signal, locale: 'fr'}, 'title', '1:1'),
  ).rejects.toThrow('supported resolver');
  await expect(
    plugin.getDetails({signal, locale: 'fr'}, '../bad'),
  ).rejects.toThrow('Invalid');
  await plugin.dispose();
  await expect(plugin.getCatalogPage({signal, locale: 'fr'})).rejects.toThrow(
    'disabled',
  );
});
test('provider is usable through the real SDK manager and invalid upstream responses fail', async () => {
  const transport = jest.fn(
    async () =>
      ({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({liste: card('anime', 'anime'), total: 1}),
      } as Response),
  );
  const manager = new RemoteProviderManager(1000, transport);
  const plugin = new AnimeSamaPlugin();
  manager.register(plugin);
  await manager.setEnabled(plugin.manifest.id, true);
  const result = await manager.catalog(
    plugin.manifest.id,
    new AbortController().signal,
  );
  expect(RemoteCatalogPageSchema.parse(result).items[0]?.id).toBe('anime');
  expect(transport.mock.calls).toHaveLength(1);
  await manager.dispose();
});
test('movie sections and named legacy player arrays resolve only the requested item', async () => {
  const plugin = new AnimeSamaPlugin();
  const signal = new AbortController().signal;
  const getText = jest.fn(async (url: string) => url.endsWith('/film/vostfr/')
    ? 'var epsAS=["https://example.com/movie.mp4"];'
    : '<h1>Movie</h1><script>panneauAnime("Film", "film/vostfr");</script>');
  await plugin.initialize({signal, locale: 'fr', instanceId: plugin.manifest.id, http: {getText}});
  const sources = await plugin.resolveSources({signal, locale: 'fr'}, 'movie');
  expect(sources[0]).toMatchObject({url: 'https://example.com/movie.mp4', format: 'mp4'});
  expect(getText.mock.calls.map(call => call[0])).toEqual(['https://anime-sama.to/catalogue/movie/', 'https://anime-sama.to/catalogue/movie/film/vostfr/']);
});
// Optional local smoke check against files fetched from the real site. CI remains offline.
if (process.env.SKYPLAY_ANIME_SMOKE === '1') {
  test('observed live catalogue and season conform to the parser', () => {
    const catalogue = parseCatalog(
      readFileSync('artifacts/anime-sama/catalogue.json', 'utf8'),
      1,
    );
    expect(catalogue.items.length).toBeGreaterThan(0);
    const players = parsePlayers(
      readFileSync('artifacts/anime-sama/season.txt', 'utf8'),
    );
    expect(players[0]).toHaveLength(28);
    const search = parseCatalog(
      readFileSync('artifacts/anime-sama/search.json', 'utf8'),
      1,
    );
    expect(search.items.some((item) => /naruto/i.test(item.title))).toBe(true);
  });
}


test('video discovery includes Autres and excludes scans/webtoons without labelling cartoons as anime', () => {
  const query = new URLSearchParams(cataloguePath(1).split('?')[1]);
  expect(query.getAll('type[]')).toEqual(['Anime']);
  expect(new URLSearchParams(cataloguePath(1, {mediaType: 'series'}).split('?')[1]).getAll('type[]')).toEqual(['Anime']);
  const videoCard = (name: string, badge: string) => `<div class="as-carte-oeuvre" data-url="/catalogue/${name}/" data-nom="${name}"><span class="as-badge">${badge}</span></div>`;
  const page = parseCatalog(JSON.stringify({liste: videoCard('cartoon', 'Autres') + videoCard('scan', 'Scans') + videoCard('webtoon', 'Webtoon'), total: 3}), 1);
  expect(page.items.map(item => item.id)).toEqual(['cartoon']);
  expect(page.items[0]).toMatchObject({type: 'series', genres: []});
});


test('series paginate Anime and Autres separately because the site intersects type checkboxes', async () => {
  const plugin = new AnimeSamaPlugin();
  const getText = jest.fn(async (url: string) => {
    const types = new URL(url).searchParams.getAll('type[]');
    expect(types).toHaveLength(1);
    const name = types[0] === 'Autres' ? 'cartoon' : 'anime';
    return JSON.stringify({total: 1, liste: `<div class="as-carte-oeuvre" data-url="/catalogue/${name}/" data-nom="${name}"><span class="as-badge">${types[0]}</span></div>`});
  });
  const context = {signal: new AbortController().signal, locale: 'fr' as const};
  await plugin.initialize({...context, instanceId: 'test', http: {getText}});
  const first = await plugin.getCatalogPage(context, undefined, {mediaType: 'series'});
  expect(first.items.map(item => item.id)).toEqual(['anime']);
  expect(first.nextCursor).not.toBeNull();
  const second = await plugin.getCatalogPage(context, first.nextCursor!, {mediaType: 'series'});
  expect(second.items.map(item => item.id)).toEqual(['cartoon']);
  expect(second.nextCursor).toBeNull();
});


test('the installed provider can disable Autres with its declared setting', async () => {
  const plugin = new AnimeSamaPlugin();
  const context = {signal: new AbortController().signal, locale: 'fr' as const};
  const getText = jest.fn(async (_url: string) => JSON.stringify({total: 0, liste: ''}));
  await plugin.initialize({...context, instanceId: 'test', settings: {get: () => false}, http: {getText}});
  const result = await plugin.getCatalogPage(context, undefined, {mediaType: 'series'});
  expect(result.nextCursor).toBeNull();
  expect(new URL(getText.mock.calls[0]![0]).searchParams.getAll('type[]')).toEqual(['Anime']);
});
