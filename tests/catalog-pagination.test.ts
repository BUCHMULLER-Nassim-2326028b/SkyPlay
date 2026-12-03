import {CatalogQuerySchema} from '@skyplay/plugin-sdk';
import {CatalogSession} from '../apps/tv/src/addons/pagination';
import {
  cataloguePath,
  parseFilters,
} from '../plugins/development/anime-sama/src/catalogue';
import {
  AnimeSamaPlugin,
  parsePlayers,
  parseCatalog,
} from '@skyplay/anime-sama-plugin';
import {readFileSync} from 'fs';

const source = {id: 'org.example.video', catalogQuery: true};
const item = (id: string) => ({
  id,
  title: id,
  type: 'movie' as const,
  genres: [],
});
test('one page per service per request, deduplicated and fairly assembled; no recursive catalogue crawl', async () => {
  const fetch = jest.fn(
    async (
      provider: {id: string; catalogQuery?: boolean},
      cursor?: string,
    ) => ({
      items: [item(`${provider.id}-${cursor ?? 'first'}`)],
      nextCursor: cursor ? null : '2',
    }),
  );
  const session = new CatalogSession(
    [source, {...source, id: 'org.example.other'}],
    {sort: 'ajout'},
    fetch,
  );
  await Promise.all([session.loadMore(), session.loadMore()]);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(session.getSnapshot().items.map((value) => value.id)).toEqual([
    'org.example.video-first',
    'org.example.other-first',
  ]);
  expect(session.getSnapshot().hasMore).toBe(true);
  await session.loadMore();
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(session.getSnapshot().items.map((value) => value.id)).toEqual([
    'org.example.video-first',
    'org.example.other-first',
    'org.example.video-2',
    'org.example.other-2',
  ]);
  expect(session.getSnapshot().hasMore).toBe(false);
});
test('provider failures do not block healthy sources; stale results after invalidation are rejected', async () => {
  const session = new CatalogSession(
    [source, {...source, id: 'org.example.other'}],
    {},
    async (provider) => {
      if (provider.id === source.id) throw new Error('offline');
      return {items: [item('healthy')], nextCursor: null};
    },
  );
  await session.loadMore();
  expect(session.getSnapshot().items[0]?.id).toBe('healthy');
  expect(session.getSnapshot().failed).toEqual([source.id]);
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  const stale = new CatalogSession([source], {}, async () => {
    await wait;
    return {items: [item('stale')], nextCursor: null};
  });
  const request = stale.loadMore();
  stale.invalidate();
  release();
  await request;
  expect(stale.getSnapshot().items).toEqual([]);
});
test('an empty filtered page retains the server cursor; repeated cursor terminates safely', async () => {
  const fetch = jest.fn(async () => ({items: [], nextCursor: '2'}));
  const session = new CatalogSession([source], {}, fetch);
  await session.loadMore();
  expect(session.getSnapshot().hasMore).toBe(true);
  await session.loadMore();
  expect(session.getSnapshot().hasMore).toBe(false);
});
test('all v2 catalogue filters map to native parameters and invalid bounds are rejected', () => {
  const path = new URL(
    cataloguePath(2, {
      mediaType: 'movie',
      types: ['Scans'],
      languages: ['VF'],
      genres: ['Science-fiction', 'Action'],
      statuses: ['En cours'],
      sort: 'note',
      yearMin: 2020,
      yearMax: 2026,
      episodesMin: 0,
      episodesMax: 24,
      chaptersMin: 1,
      chaptersMax: 9,
      scoreMin: 8,
    }),
    'https://anime-sama.to',
  );
  expect(path.searchParams.get('type[]')).toBe('Film');
  expect(path.searchParams.getAll('genre[]')).toEqual([
    'Science-fiction',
    'Action',
  ]);
  expect(path.searchParams.get('langue[]')).toBe('VF');
  expect(path.searchParams.get('note_min')).toBe('8');
  expect(path.searchParams.get('chapitres_max')).toBe('9');
  expect(path.searchParams.get('episodes_min')).toBe('0');
  expect(
    CatalogQuerySchema.safeParse({yearMin: 2026, yearMax: 2020}).success,
  ).toBe(false);
  expect(CatalogQuerySchema.safeParse({scoreMin: Infinity}).success).toBe(
    false,
  );
});
test('dynamic filters preserve source values without inventing media metadata', () => {
  const filters = parseFilters(
    '<input name="type[]" value="Anime"><input value="Action" name="genre[]"><input name="genre[]" value="Action"><input name="annee_min" min="1900" max="2099"><select name="tri"><option value="ajout">Derniers ajouts</option></select>',
  );
  expect(filters.genres).toEqual(['Action']);
  expect(filters.limits.year_min).toEqual({min: 1900, max: 2099});
  expect(() => parseFilters('<html>Verification</html>')).toThrow(
    'unavailable',
  );
  expect(parsePlayers('var epsAS=["lien:123"];')).toEqual([['lien:123']]);
});
test('new/recent/top/movies/series use one fragment request with their respective sorts and types', async () => {
  const plugin = new AnimeSamaPlugin();
  const signal = new AbortController().signal;
  const getText = jest.fn(async (_url: string) =>
    JSON.stringify({liste: '', total: 0}),
  );
  await plugin.initialize({
    signal,
    locale: 'fr',
    instanceId: plugin.manifest.id,
    http: {getText},
  });
  const context = {signal, locale: 'fr' as const};
  await plugin.getNew(context);
  await plugin.getRecent(context);
  await plugin.getTop(context);
  await plugin.getMovies(context);
  await plugin.getSeries(context);
  const params = getText.mock.calls.map(
    (call) => new URL(call[0]).searchParams,
  );
  expect(params.map((value) => value.get('tri'))).toEqual([
    'ajout',
    'recent',
    'note',
    'pertinence',
    'pertinence',
  ]);
  expect(params[3]?.get('type[]')).toBe('Film');
  expect(params[4]?.get('type[]')).toBe('Anime');
});
if (process.env.SKYPLAY_BETTER_ANIME_SMOKE === '1') {
  test.each(['movies', 'series'])('observed %s filter matches the hosted API and retains mixed titles', kind => {
    const observed = JSON.parse(readFileSync(`artifacts/anime-diagnosis/${kind}.json`, 'utf8'));
    const direct = parseCatalog(readFileSync(`artifacts/anime-diagnosis/source-${kind}.txt`, 'utf8'), 1, kind === 'movies' ? 'movie' : 'series');
    expect(direct.items.map(value => value.id)).toEqual(observed.results.map((value: {id: string}) => value.id));
  });
  test('direct filter parser matches the hosted API values observed in the same session', () => {
    const observed = JSON.parse(
      readFileSync(
        'artifacts/better-anime-api/live-filters.json',
        'utf8',
      ).replace(/^\uFEFF/, ''),
    );
    const direct = parseFilters(
      readFileSync('artifacts/better-anime-api/source-filters.txt', 'utf8'),
    );
    expect(direct).toEqual(observed);
  });
  test('direct nouveautés cards preserve the hosted endpoint order and pagination', () => {
    const observed = JSON.parse(
      readFileSync('artifacts/better-anime-api/live-new.json', 'utf8'),
    );
    const direct = parseCatalog(
      readFileSync('artifacts/better-anime-api/source-new.txt', 'utf8'),
      1,
    );
    const videos = observed.results.filter(
      (value: {types: string[]}) =>
        value.types.includes('Anime') || value.types.includes('Film'),
    );
    expect(direct.items.map((value) => value.id)).toEqual(
      videos.map((value: {id: string}) => value.id),
    );
    expect(!!direct.nextCursor).toBe(observed.has_next);
  });
}
