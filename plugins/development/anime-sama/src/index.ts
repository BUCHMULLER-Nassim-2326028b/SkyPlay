import {PLAYER_DOMAINS, resolvePlayer} from './resolvers';
import {cataloguePath, parseFilters} from './catalogue';
import type {CatalogQuery} from '@skyplay/plugin-sdk';
import {
  HttpsUrlSchema,
  RemoteCatalogPageSchema,
  RemoteMediaSchema,
} from '@skyplay/plugin-sdk';
import type {
  RemoteProvider,
  ProviderHttp,
  PluginContext,
  RequestContext,
  RemoteMedia,
  RemoteManifest,
  RemotePlaybackSource,
  EpisodeSelection,
} from '@skyplay/plugin-sdk';

const BASE = 'https://anime-sama.to';
const slugPattern = /^(?!.*\.\.)[a-z0-9][a-z0-9.-]{0,119}$/;
const text = (value: string) =>
  value
    .replace(/<[^>]*>/g, ' ')
    .replace(
      /&(?:amp|quot|apos|lt|gt|#039|#39);/g,
      (entity) =>
        ({
          '&amp;': '&',
          '&quot;': '"',
          '&apos;': "'",
          '&lt;': '<',
          '&gt;': '>',
          '&#039;': "'",
          '&#39;': "'",
        }[entity] ?? entity),
    )
    .replace(/\s+/g, ' ')
    .trim();
function attr(html: string, name: string) {
  const match = new RegExp(`\\b${name}=(?:"([^"]*)"|'([^']*)')`).exec(html);
  return text(match?.[1] ?? match?.[2] ?? '');
}
function slug(id: string) {
  if (!slugPattern.test(id)) throw new Error('Invalid Anime-Sama ID');
  return id;
}
function pageNumber(cursor?: string) {
  if (cursor && !/^[1-9]\d{0,3}$/.test(cursor))
    throw new Error('Invalid Anime-Sama cursor');
  return Number(cursor ?? 1);
}

export function parseCatalog(
  raw: string,
  page: number,
  preferredType?: 'movie' | 'series',
) {
  const payload: unknown = JSON.parse(raw);
  if (
    !payload ||
    typeof payload !== 'object' ||
    !('liste' in payload) ||
    typeof payload.liste !== 'string' ||
    !('total' in payload) ||
    typeof payload.total !== 'number' ||
    !Number.isSafeInteger(payload.total) ||
    payload.total < 0
  )
    throw new Error('Unsupported Anime-Sama catalogue response');
  const items = new Map<string, RemoteMedia>();
  for (const card of payload.liste
    .split(/<div\b(?=[^>]*\bclass=["'][^"']*\bas-carte-oeuvre\b)/i)
    .slice(1)) {
    const badges = [
      ...card.matchAll(
        /<span\b[^>]*class=["'][^"']*\bas-badge\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi,
      ),
    ].map((match) => text(match[1]!).toLowerCase());
    const mediaTypes: Array<'movie' | 'series'> = [];
    if (badges.includes('anime') || badges.includes('autres')) mediaTypes.push('series');
    if (badges.includes('film')) mediaTypes.push('movie');
    if (!mediaTypes.length) continue;
    if (preferredType && !mediaTypes.includes(preferredType)) continue;
    const path = attr(card, 'data-url');
    const id = /^\/catalogue\/([a-z0-9.-]+)\/$/.exec(path)?.[1];
    if (!id || !slugPattern.test(id)) continue;
    const poster = HttpsUrlSchema.safeParse(attr(card, 'data-img'));
    const item = RemoteMediaSchema.parse({
      id,
      title: attr(card, 'data-nom'),
      type: preferredType ?? (mediaTypes.includes('series') ? 'series' : 'movie'),
      mediaTypes,
      sourceTypes: badges.filter(value => ['anime', 'film', 'autres'].includes(value)).map(value => value === 'anime' ? 'Anime' : value === 'film' ? 'Film' : 'Autres'),
      languages: [...new Set([...card.matchAll(/<img\b[^>]*\balt=["'](VOSTFR|VF|VA)["']/gi)].map(match => match[1]!.toUpperCase()))],
      genres: badges.includes('anime') ? ['Anime'] : [],
      ...(poster.success ? {posterUrl: poster.data} : {}),
    });
    items.set(id, item);
  }
  if (payload.total > 0 && !items.size && !preferredType) throw new Error('Catalogue markup unavailable');
  return RemoteCatalogPageSchema.parse({
    items: [...items.values()],
    nextCursor: page * 48 < payload.total ? String(page + 1) : null,
  });
}

/** Declarative URL arrays only. No remote script is executed. */
export function parsePlayers(script: string): string[][] {
  const players: string[][] = [];
  for (const match of script.matchAll(
    /\b(?:var|let|const)\s+eps\w+\s*=\s*\[([^\]]*)\]\s*;/g,
  )) {
    const list: string[] = [];
    const body = match[1] ?? '';
    const literals = /["']((?:https:\/\/[^"'\s]+)|(?:lien:\d+)|)["']|\bnull\b/g;
    const remainder = body.replace(literals, '').replace(/[\s,]/g, '');
    if (remainder) throw new Error('Unsupported computed episode list');
    for (const entry of body.matchAll(literals))
      list.push(
        !entry[1] || entry[1].startsWith('lien:')
          ? entry[1] ?? ''
          : HttpsUrlSchema.parse(entry[1]),
      );
    players.push(list);
  }
  if (!players.length)
    throw new Error('Anime-Sama episode list unavailable or changed');
  return players;
}

export function parseSections(html: string) {
  const script = html
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[\r\n])\s*\/\/[^\r\n]*/g, '$1');
  const sections: Array<{
    title: string;
    path: string;
    type: 'movie' | 'series';
  }> = [];
  for (const match of script.matchAll(
    /panneau(Anime|Film)\s*\(\s*(["'])(.*?)\2\s*,\s*(["'])(.*?)\4\s*\)/g,
  )) {
    const path = match[5]!.replace(/^\/+|\/+$/g, '');
    const title = text(match[3]!);
    if (
      /^(?:nom|url)$/i.test(title) ||
      path === 'url' ||
      path.length > 90 ||
      !/^[a-z0-9-]+(?:\/[a-z0-9-]+){0,4}$/.test(path)
    )
      continue;
    sections.push({
      title,
      path: /\/(?:vostfr|vf\d*|vastfr|vcn|vqc|vkr|vj|va|var)$/.test(path)
        ? path
        : path + '/vostfr',
      type: match[1] === 'Film' ? 'movie' : 'series',
    });
  }
  return sections;
}

export class AnimeSamaPlugin implements RemoteProvider {
  readonly manifest: RemoteManifest = {
    id: 'org.skyplay.anime-sama',
    sdkVersion: '0.2.0',
    name: 'Anime-Sama',
    version: '0.4.0',
    license: 'GPL-3.0-only',
    domains: ['anime-sama.to', ...PLAYER_DOMAINS],
  };
  private http?: ProviderHttp;
  private includeOthers = true;
  private known = new Map<string, RemoteMedia>();
  async initialize(
    context: PluginContext & {http: ProviderHttp; signal: AbortSignal},
  ) {
    if (context.signal.aborted) throw new Error('Request aborted');
    this.http = context.http;
    this.includeOthers = context.settings?.get('include_others') !== false;
  }
  async dispose() {
    this.http = undefined;
    this.known.clear();
  }
  private read(path: string, context: RequestContext) {
    if (!this.http) throw new Error('Anime-Sama disabled');
    return this.http.getText(`${BASE}${path}`, context.signal);
  }
  async getCatalogPage(
    context: RequestContext,
    cursor?: string,
    query: CatalogQuery = {},
  ) {
    const types = [...new Set(query.mediaType === 'movie' ? ['Film'] : query.mediaType === 'series' ? ['Anime', 'Autres'] : query.types?.filter(type => ['Anime', 'Film', 'Autres'].includes(type)) ?? ['Anime', 'Film', 'Autres'])];
    if (!this.includeOthers) {const index = types.indexOf('Autres'); if (index >= 0) types.splice(index, 1);}
    if (!types.length) return {items: [], nextCursor: null};
    let index = 0;
    let pages = types.map(() => 1);
    if (cursor?.startsWith('u1:')) {
      const match = /^u1:([0-2]):([0-9,]+)$/.exec(cursor);
      if (!match) throw new Error('Invalid union cursor');
      index = Number(match[1]); pages = match[2]!.split(',').map(Number);
      if (pages.length !== types.length || index >= types.length || pages.some(value => !Number.isSafeInteger(value) || value < 0 || value > 9999) || !pages[index]) throw new Error('Invalid union cursor');
    } else if (cursor) pages[0] = pageNumber(cursor);
    const page = pages[index]!;
    const result = parseCatalog(await this.read(cataloguePath(page, {...query, mediaType: undefined, types: [types[index]!]}), context), page, query.mediaType);
    pages[index] = result.nextCursor ? page + 1 : 0;
    let next = -1;
    for (let step = 1; step <= types.length; step++) {const candidate = (index + step) % types.length; if (pages[candidate]) {next = candidate; break;}}
    return this.remember({...result, nextCursor: next < 0 ? null : `u1:${next}:${pages.join(',')}`});
  }

  async getFilters(context: RequestContext) {
    return parseFilters(await this.read('/catalogue/', context));
  }
  async getNew(
    context: RequestContext,
    cursor?: string,
    query: CatalogQuery = {},
  ) {
    return this.getCatalogPage(context, cursor, {
      ...query,
      sort: query.sort ?? 'ajout',
    });
  }
  async getRecent(
    context: RequestContext,
    cursor?: string,
    query: CatalogQuery = {},
  ) {
    return this.getCatalogPage(context, cursor, {
      ...query,
      sort: query.sort ?? 'recent',
    });
  }
  async getTop(
    context: RequestContext,
    cursor?: string,
    query: CatalogQuery = {},
  ) {
    return this.getCatalogPage(context, cursor, {
      ...query,
      sort: query.sort ?? 'note',
    });
  }
  async getMovies(
    context: RequestContext,
    cursor?: string,
    query: CatalogQuery = {},
  ) {
    return this.getCatalogPage(context, cursor, {...query, mediaType: 'movie'});
  }
  async getSeries(
    context: RequestContext,
    cursor?: string,
    query: CatalogQuery = {},
  ) {
    return this.getCatalogPage(context, cursor, {
      ...query,
      mediaType: 'series',
    });
  }
  async search(context: RequestContext, query: string, cursor?: string) {
    if (!query.trim() || query.length > 200) throw new Error('Invalid search');
    return this.getCatalogPage(context, cursor, {search: query, sort: 'titre'});
  }
  private remember(page: ReturnType<typeof parseCatalog>) {
    for (const item of page.items) this.known.set(item.id, item);
    while (this.known.size > 300)
      this.known.delete(this.known.keys().next().value!);
    return page;
  }
  async getDetails(context: RequestContext, mediaId: string) {
    const id = slug(mediaId);
    const html = await this.read(`/catalogue/${id}/`, context);
    const title = text(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? '');
    if (!title) throw new Error('Anime-Sama detail format changed');
    const description = text(
      /<p\b[^>]*id="synopsisText"[^>]*>([\s\S]*?)<\/p>/i.exec(html)?.[1] ?? '',
    );
    return RemoteMediaSchema.parse({
      id,
      title,
      type:
        this.known.get(id)?.type ??
        (parseSections(html).some((section) => section.type === 'series')
          ? 'series'
          : 'movie'),
      ...(this.known.get(id)?.posterUrl
        ? {posterUrl: this.known.get(id)!.posterUrl}
        : {}),
      genres: this.known.get(id)?.genres ?? [],
      mediaTypes: [
        ...new Set(parseSections(html).map((section) => section.type)),
      ].length
        ? [...new Set(parseSections(html).map((section) => section.type))]
        : undefined,
      ...(description ? {description} : {}),
    });
  }
  private async seasonPage(
    context: RequestContext,
    mediaId: string,
    section: string,
    allowEmpty = false,
  ) {
    const pageUrl = `${BASE}/catalogue/${slug(mediaId)}/${section}/`;
    let html = await this.read(
      `/catalogue/${slug(mediaId)}/${section}/`,
      context,
    );
    if (!/\b(?:var|let|const)\s+eps\w+\s*=\s*\[/.test(html)) {
      const script =
        /<script\b[^>]*src=["']([^"']*episodes\.js[^"']*)["']/i.exec(html)?.[1];
      if (script) {
        const url = new URL(script, pageUrl);
        if (
          url.hostname !== 'anime-sama.to' ||
          url.protocol !== 'https:' ||
          !this.http
        )
          throw new Error('Unsupported episode script URL');
        html +=
          '\n' +
          (await this.http.getText(url.href, context.signal, {
            referer: pageUrl,
          }));
      }
    }
    let players: string[][];
    try {
      players = parsePlayers(html);
    } catch (error) {
      if (
        !allowEmpty ||
        !(error instanceof Error) ||
        !error.message.includes('episode list unavailable')
      )
        throw error;
      players = [];
    }
    return {html, pageUrl, players};
  }
  async getEpisodes(
    context: RequestContext,
    mediaId: string,
    cursor?: string,
    selection: EpisodeSelection = {},
  ) {
    const html = await this.read(`/catalogue/${slug(mediaId)}/`, context);
    const declared = parseSections(html).filter(
      (section) => section.type === 'series',
    );
    const root = (path: string) =>
      path.replace(/\/(?:vostfr|vf\d*|vastfr|vcn|vqc|vkr|vj|va|var)$/, '');
    const groups = new Map<string, {id: string; title: string; path: string}>();
    for (const section of declared) {
      const id = root(section.path);
      if (!groups.has(id))
        groups.set(id, {id, title: section.title, path: section.path});
    }
    const seasons = [...groups.values()];
    const selected = selection.seasonId
      ? groups.get(selection.seasonId)
      : seasons[0];
    if (!selected) {
      if (selection.seasonId) throw new Error('Unknown season');
      return {items: [], nextCursor: null, seasons: [], versions: [], total: 0};
    }
    let page = await this.seasonPage(context, mediaId, selected.path, true);
    const raw = /\b(?:var|let|const)\s+languesDispo\s*=\s*(\[[^;]*\])\s*;/.exec(
      page.html,
    )?.[1];
    let languages: string[] = [];
    if (raw) {
      const value: unknown = JSON.parse(raw);
      if (Array.isArray(value))
        languages = value.filter(
          (item): item is string =>
            typeof item === 'string' &&
            /^(?:vostfr|vf\d*|vastfr|vcn|vqc|vkr|vj|va|var)$/.test(item),
        );
    }
    if (raw && !languages.length)
      return {
        items: [],
        nextCursor: null,
        seasons: seasons.map((item) => ({id: item.id, title: item.title})),
        versions: [],
        selectedSeasonId: selected.id,
        total: 0,
      };
    if (!languages.length) languages = [selected.path.split('/').pop()!];
    const version =
      selection.version ??
      (languages.includes('vostfr') ? 'vostfr' : languages[0]!);
    if (!languages.includes(version)) throw new Error('Version unavailable');
    const path = `${selected.id}/${version}`;
    if (path !== selected.path)
      page = await this.seasonPage(context, mediaId, path, true);
    const count = Math.max(0, ...page.players.map((list) => list.length));
    const availableIndices = Array.from(
      {length: count},
      (_, index) => index,
    ).filter((index) => page.players.some((list) => !!list[index]));
    if (cursor && !/^0:\d{1,6}$/.test(cursor))
      throw new Error('Invalid episode cursor');
    const start = Number(cursor?.split(':')[1] ?? 0);
    const season = Number(
      /saison(\d+)/.exec(selected.id)?.[1] ??
        seasons.findIndex((item) => item.id === selected.id) + 1,
    );
    return {
      items: availableIndices.slice(start, start + 100).map((index) => ({
        id: `${path}#${index + 1}`,
        title: `Episode ${index + 1}`,
        season,
        number: index + 1,
      })),
      nextCursor:
        start + 100 < availableIndices.length ? `0:${start + 100}` : null,
      seasons: seasons.map((item) => ({id: item.id, title: item.title})),
      versions: languages.map((id) => ({id, label: id.toUpperCase()})),
      selectedSeasonId: selected.id,
      selectedVersion: version,
      total: availableIndices.length,
    };
  }
  async resolveSources(
    context: RequestContext,
    mediaId: string,
    episodeId?: string,
  ): Promise<RemotePlaybackSource[]> {
    let seasonPath: string;
    let number: number;
    if (!episodeId) {
      const details = await this.read(`/catalogue/${slug(mediaId)}/`, context);
      const section = parseSections(details).find(
        (value) => value.type === 'movie' || /film|movie/i.test(value.title),
      );
      if (!section) throw new Error('Select an Anime-Sama episode first');
      seasonPath = section.path;
      number = 1;
    } else {
      const match = /^([a-z0-9-]+(?:\/[a-z0-9-]+){1,4})#([1-9]\d{0,5})$/.exec(
        episodeId,
      );
      const legacy = /^([1-9]\d{0,3}):([1-9]\d{0,5})$/.exec(episodeId);
      if (!match && !legacy) throw new Error('Invalid episode');
      seasonPath = match?.[1] ?? `saison${legacy![1]}/vostfr`;
      number = Number(match?.[2] ?? legacy![2]);
    }
    const {html, pageUrl, players} = await this.seasonPage(
      context,
      mediaId,
      seasonPath,
    );
    const token = /(?:var|let|const)\s+epsJeton\s*=\s*["']([^"']+)["']/.exec(
      html,
    )?.[1];
    const http = this.http;
    if (!http) throw new Error('Anime-Sama disabled');
    const result: RemotePlaybackSource[] = [];
    let blocked = false;
    const seen = new Set<string>();
    const metadata: unknown = (() => {
      try {
        return JSON.parse(
          /\b(?:var|let|const)\s+epsMeta\s*=\s*(\{[^;]*\})\s*;/.exec(
            html,
          )?.[1] ?? '{}',
        );
      } catch {
        return {};
      }
    })();
    const hint = (entry?: string) => {
      if (!entry?.startsWith('lien:')) return entry ?? '';
      if (!metadata || typeof metadata !== 'object') return '';
      const value: unknown = (metadata as Record<string, unknown>)[
        entry.slice(5)
      ];
      return Array.isArray(value) && typeof value[0] === 'string'
        ? value[0]
        : '';
    };
    const priority = (value: string) =>
      /ansembed|movembed/.test(value)
        ? 0
        : /smoothpre|vidhide|streamwish|vidmoly/.test(value)
        ? 1
        : /sendvid/.test(value)
        ? 2
        : 3;
    const order = players
      .map((entries, index) => ({
        index,
        rank: priority(hint(entries[number - 1])),
      }))
      .sort((a, b) => a.rank - b.rank || a.index - b.index);
    for (const candidate of order.slice(0, 20)) {
      const index = candidate.index;
      if (context.signal.aborted) throw new Error('Request aborted');
      try {
        let entry = players[index]?.[number - 1];
        if (!entry) continue;
        if (entry.startsWith('lien:')) {
          if (!token) continue;
          const raw: unknown = JSON.parse(
            await http.getText(
              `${BASE}/api/lien.php?j=${encodeURIComponent(
                token,
              )}&l=${encodeURIComponent(entry.slice(5))}`,
              context.signal,
              {referer: pageUrl},
            ),
          );
          if (
            !raw ||
            typeof raw !== 'object' ||
            !('u' in raw) ||
            typeof raw.u !== 'string'
          )
            continue;
          entry = HttpsUrlSchema.parse(raw.u);
        }
        const source = await resolvePlayer(
          entry,
          http,
          context.signal,
          pageUrl,
        );
        if (source && !seen.has(source.url)) {
          seen.add(source.url);
          result.push({
            id: `player-${index}`,
            label: `Lecteur ${index + 1}`,
            language: /\/vf\d*$/.test(seasonPath) ? 'fr' : 'ja',
            ...source,
          });
          return result; // Match the API: return a supported source before slow fallbacks exhaust the native deadline.
        }
      } catch (error) {
        if (String(error).includes('HTTP_403')) blocked = true;
        if (context.signal.aborted) throw new Error('Request aborted');
        // A broken player must not discard other available players.
      }
    }
    if (!result.length)
      throw new Error(
        blocked
          ? 'HTTP_403'
          : 'No supported resolver returned a playable source',
      );
    return result;
  }
}
