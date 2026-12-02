import {PLAYER_DOMAINS, resolvePlayer} from './resolvers';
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
} from '@skyplay/plugin-sdk';

const BASE = 'https://anime-sama.to';
const slugPattern = /^[a-z0-9][a-z0-9-]{0,119}$/;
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
  return text(new RegExp(`\\b${name}=["']([^"']*)["']`).exec(html)?.[1] ?? '');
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

export function parseCatalog(raw: string, page: number) {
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
    .split(/<div\s+class="as-carte as-carte-oeuvre"/)
    .slice(1)) {
    if (!/as-badge-(?:anime|film)\b/.test(card)) continue;
    const path = attr(card, 'data-url');
    const id = /^\/catalogue\/([a-z0-9-]+)\/$/.exec(path)?.[1];
    if (!id || !slugPattern.test(id)) continue;
    const poster = HttpsUrlSchema.safeParse(attr(card, 'data-img'));
    const item = RemoteMediaSchema.parse({
      id,
      title: attr(card, 'data-nom'),
      type: /as-badge-film\b/.test(card) ? 'movie' : 'series',
      genres: [],
      ...(poster.success ? {posterUrl: poster.data} : {}),
    });
    items.set(id, item);
  }
  return RemoteCatalogPageSchema.parse({
    items: [...items.values()],
    nextCursor: page * 48 < payload.total ? String(page + 1) : null,
  });
}

/** Declarative URL arrays only. No remote script is executed. */
export function parsePlayers(script: string): string[][] {
  const players: string[][] = [];
  for (const match of script.matchAll(
    /\b(?:var|let|const)\s+eps\d+\s*=\s*\[([^\]]*)\]\s*;/g,
  )) {
    const list: string[] = [];
    const body = match[1] ?? '';
    const literals = /["']((?:https:\/\/[^"'\s]+)|(?:lien:\d+))["']/g;
    const remainder = body.replace(literals, '').replace(/[\s,]/g, '');
    if (remainder) throw new Error('Unsupported computed episode list');
    for (const entry of body.matchAll(literals))
      list.push(
        entry[1]!.startsWith('lien:')
          ? entry[1]!
          : HttpsUrlSchema.parse(entry[1]),
      );
    players.push(list);
  }
  if (!players.length)
    throw new Error('Anime-Sama episode list unavailable or changed');
  return players;
}

export class AnimeSamaPlugin implements RemoteProvider {
  readonly manifest: RemoteManifest = {
    id: 'org.skyplay.anime-sama',
    sdkVersion: '0.2.0',
    name: 'Anime-Sama',
    version: '0.1.0',
    license: 'GPL-3.0-only',
    domains: ['anime-sama.to', ...PLAYER_DOMAINS],
  };
  private http?: ProviderHttp;
  private known = new Map<string, RemoteMedia>();
  async initialize(
    context: PluginContext & {http: ProviderHttp; signal: AbortSignal},
  ) {
    if (context.signal.aborted) throw new Error('Request aborted');
    this.http = context.http;
  }
  async dispose() {
    this.http = undefined;
    this.known.clear();
  }
  private read(path: string, context: RequestContext) {
    if (!this.http) throw new Error('Anime-Sama disabled');
    return this.http.getText(`${BASE}${path}`, context.signal);
  }
  async getCatalogPage(context: RequestContext, cursor?: string) {
    const page = pageNumber(cursor);
    return this.remember(
      parseCatalog(
        await this.read(`/catalogue/fragment.php?page=${page}`, context),
        page,
      ),
    );
  }
  async search(context: RequestContext, query: string, cursor?: string) {
    if (!query.trim() || query.length > 200) throw new Error('Invalid search');
    const page = pageNumber(cursor);
    return this.remember(
      parseCatalog(
        await this.read(
          `/catalogue/fragment.php?page=${page}&search=${encodeURIComponent(
            query,
          )}`,
          context,
        ),
        page,
      ),
    );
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
        (/panneauAnime\(\s*["']Saison /i.test(html) ? 'series' : 'movie'),
      ...(this.known.get(id)?.posterUrl
        ? {posterUrl: this.known.get(id)!.posterUrl}
        : {}),
      genres: [],
      ...(description ? {description} : {}),
    });
  }
  private async season(context: RequestContext, id: string, season: number) {
    return parsePlayers(
      await this.read(
        `/catalogue/${slug(id)}/saison${season}/vostfr/`,
        context,
      ),
    );
  }
  async getEpisodes(context: RequestContext, mediaId: string, cursor?: string) {
    // Only observed seasons are requested; arbitrary guessed seasons are not enumerated.
    const html = await this.read(`/catalogue/${slug(mediaId)}/`, context);
    const seasons = [
      ...new Set(
        [
          ...html.matchAll(/panneauAnime\([^)]*["']saison(\d+)\/vostfr["']/g),
        ].map((match) => Number(match[1])),
      ),
    ].sort((a, b) => a - b);
    if (cursor && !/^\d{1,4}:\d{1,6}$/.test(cursor))
      throw new Error('Invalid episode cursor');
    const [offset = 0, start = 0] = (cursor ?? '0:0').split(':').map(Number);
    const season = seasons[offset];
    if (!season) return {items: [], nextCursor: null};
    const players = await this.season(context, mediaId, season);
    const count = Math.max(...players.map((list) => list.length));
    return {
      items: Array.from(
        {length: Math.min(100, Math.max(0, count - start))},
        (_, index) => ({
          id: `${season}:${start + index + 1}`,
          title: `Episode ${start + index + 1}`,
          season,
          number: start + index + 1,
        }),
      ),
      nextCursor:
        start + 100 < count
          ? `${offset}:${start + 100}`
          : offset + 1 < seasons.length
          ? `${offset + 1}:0`
          : null,
    };
  }
  async resolveSources(
    context: RequestContext,
    mediaId: string,
    episodeId?: string,
  ): Promise<RemotePlaybackSource[]> {
    const match = /^(\d+):(\d+)$/.exec(episodeId ?? '');
    if (!match) throw new Error('Select an Anime-Sama episode first');
    const season = Number(match[1]);
    const number = Number(match[2]);
    if (
      !Number.isSafeInteger(season) ||
      season < 1 ||
      !Number.isSafeInteger(number) ||
      number < 1
    )
      throw new Error('Invalid episode');
    const pageUrl = `${BASE}/catalogue/${slug(
      mediaId,
    )}/saison${season}/vostfr/`;
    const html = await this.read(
      `/catalogue/${slug(mediaId)}/saison${season}/vostfr/`,
      context,
    );
    const players = parsePlayers(html);
    const token = /(?:var|let|const)\s+epsJeton\s*=\s*["']([^"']+)["']/.exec(
      html,
    )?.[1];
    const http = this.http;
    if (!http) throw new Error('Anime-Sama disabled');
    const result: RemotePlaybackSource[] = [];
    let blocked = false;
    const seen = new Set<string>();
    for (let index = 0; index < players.length && index < 20; index++) {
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
            language: 'ja',
            ...source,
          });
        }
      } catch (error) {
        if (String(error).includes('HTTP_403')) blocked = true;
        if (context.signal.aborted) throw new Error('Request aborted');
        // A broken player must not discard other available players.
      }
    }
    if (!result.length) throw new Error(blocked ? 'HTTP_403' : 'No supported resolver returned a playable source');
    return result;
  }
}
