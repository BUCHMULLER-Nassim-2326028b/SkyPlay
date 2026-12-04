import type {
  AddonHost,
  LiveTVAddonEntrypoint,
  TVChannel,
  TVGuide,
  TVProgram,
} from '@skyplay/plugin-sdk';
import {sourceFor, xtream} from './personal';

const root = 'https://iptv-org.github.io';
const attr = (value: string, name: string) => {
  const match = new RegExp(
    '(?:^|\\s)' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')',
    'i',
  ).exec(value);
  return match?.[1] ?? match?.[2];
};
const https = (value: string | undefined) =>
  value &&
  value.length <= 2048 &&
  /^https:\/\/[^/?#@\s"<>]+(?:[/?#][^\s"<>]*)?$/i.test(value)
    ? value
    : undefined;
function safeUrl(host: AddonHost, value: string | undefined, personal = false) {
  const url =
    personal &&
    value &&
    value.length <= 2048 &&
    /^https?:\/\/[^\s"<>]+$/i.test(value)
      ? value
      : https(value);
  if (!url) return undefined;
  try {
    const parsed = host.url(url);
    return parsed.username ||
      parsed.password ||
      (!personal && parsed.port && parsed.port !== '443')
      ? undefined
      : parsed.href;
  } catch {
    return undefined;
  }
}
const text = (value: string) =>
  value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(
      /&(?:amp|lt|gt|quot|apos);/g,
      (entity) =>
        ({'&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'"}[
          entity
        ]!),
    )
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (_, code: string) =>
      String.fromCodePoint(
        Math.min(
          0x10ffff,
          parseInt(
            code[0] === 'x' ? code.slice(1) : code,
            code[0] === 'x' ? 16 : 10,
          ),
        ),
      ),
    );

/** Country playlists already carry site groups; no global channel database scan. */
export function parsePlaylist(
  raw: string,
  country: string,
  host: AddonHost,
  personal = false,
): TVChannel[] {
  if (!raw.trim().startsWith('#EXTM3U')) throw new Error('TV_PLAYLIST_INVALID');
  const channels = new Map<string, TVChannel>();
  let info = '';
  let referer: string | undefined;
  let userAgent: string | undefined;
  for (const line of raw.split(/[\r\n]+/).map((value) => value.trim())) {
    if (line.startsWith('#EXTINF:')) {
      info = line;
      referer = attr(line, 'http-referrer') ?? attr(line, 'http-referer');
      userAgent = attr(line, 'http-user-agent');
      continue;
    }
    if (line.startsWith('#EXTVLCOPT:http-referrer=')) {
      referer = line.slice(line.indexOf('=') + 1);
      continue;
    }
    if (line.startsWith('#EXTVLCOPT:http-user-agent=')) {
      userAgent = line.slice(line.indexOf('=') + 1);
      continue;
    }
    if (!info || !line || line[0] === '#') continue;
    const url = safeUrl(host, line, personal);
    const meta = info;
    info = '';
    if (
      !url ||
      (!personal && !/\.m3u8(?:[?#]|$)/i.test(url)) ||
      /\.(?:mp3|aac|ogg|mp4)(?:[?#]|$)/i.test(url) ||
      /^#EXTINF:[1-9]/.test(meta)
    )
      continue;
    let quote = '';
    let separator = -1;
    for (let index = 0; index < meta.length; index++) {
      const character = meta[index]!;
      if (character === quote) quote = '';
      else if (!quote && (character === '"' || character === "'"))
        quote = character;
      else if (!quote && character === ',') {
        separator = index;
        break;
      }
    }
    if (separator < 0) continue;
    const name = text(meta.slice(separator + 1))
      .trim()
      .slice(0, 150);
    if (!name) continue;
    const providerId = attr(meta, 'tvg-id');
    // Keep feed suffixes: XMLTV commonly identifies a particular feed with @SD.
    const id = (providerId || name).slice(0, 150);
    const groups = (attr(meta, 'group-title') || '')
      .split(';')
      .map((value) => value.trim())
      .filter((value) => value && value !== 'Undefined')
      .slice(0, 12);
    const logo = safeUrl(host, attr(meta, 'tvg-logo'));
    const ref = safeUrl(host, referer, personal);
    const stream = {
      url,
      format: /\.m3u8(?:[?#]|$)/i.test(url)
        ? ('hls' as const)
        : ('mpegts' as const),
      ...(ref ? {referer: ref} : {}),
      ...(userAgent ? {userAgent: userAgent.slice(0, 512)} : {}),
    };
    const existing = channels.get(id);
    if (existing) {
      if (
        existing.streams.length < 5 &&
        !existing.streams.some((value) => value.url === url)
      )
        existing.streams.push(stream);
      existing.groups = [...new Set([...existing.groups, ...groups])].slice(
        0,
        12,
      );
    } else
      channels.set(id, {
        id,
        name,
        country,
        groups,
        ...(logo ? {logo} : {}),
        streams: [stream],
      });
  }
  return [...channels.values()].sort((a, b) => a.name.localeCompare(b.name));
}
export function xmltvTime(value: string): number {
  const match =
    /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\s*([+-])(\d{2})(\d{2})$/.exec(
      value,
    );
  if (!match) return NaN;
  if (
    +match[2]! < 1 ||
    +match[2]! > 12 ||
    +match[3]! < 1 ||
    +match[3]! > 31 ||
    +match[4]! > 23 ||
    +match[5]! > 59 ||
    +match[6]! > 59 ||
    +match[8]! > 23 ||
    +match[9]! > 59
  )
    return NaN;
  const utc = Date.UTC(
    +match[1]!,
    +match[2]! - 1,
    +match[3]!,
    +match[4]!,
    +match[5]!,
    +match[6]!,
  );
  return (
    utc - (match[7] === '+' ? 1 : -1) * (+match[8]! * 60 + +match[9]!) * 60000
  );
}
export function parseGuide(raw: string, ids: string[], now: number): TVGuide {
  if (!/<tv[\s>]/.test(raw)) throw new Error('TV_GUIDE_INVALID');
  const rows = new Map(ids.map((id) => [id, [] as TVProgram[]]));
  const tag = (body: string, name: string) =>
    text(
      new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>').exec(
        body,
      )?.[1] ?? '',
    ).trim();
  const pattern = /<programme\b([^>]*)>([\s\S]*?)<\/programme>/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(raw))) {
    const id = attr(match[1]!, 'channel');
    const programs = id ? rows.get(text(id)) : undefined;
    if (!programs || programs.length >= 288) continue;
    const startsAt = xmltvTime(attr(match[1]!, 'start') ?? '');
    const endsAt = xmltvTime(attr(match[1]!, 'stop') ?? '');
    if (
      !Number.isFinite(startsAt) ||
      !Number.isFinite(endsAt) ||
      endsAt <= startsAt ||
      endsAt <= now - 3 * 3600000 ||
      startsAt >= now + 24 * 3600000
    )
      continue;
    const title = tag(match[2]!, 'title').slice(0, 150);
    if (!title) continue;
    const imageUrl = https(
      attr(/<icon\b([^>]*)/.exec(match[2]!)?.[1] ?? '', 'src'),
    );
    programs.push({
      id: String(startsAt),
      title,
      startsAt,
      endsAt,
      description: tag(match[2]!, 'desc').slice(0, 1500),
      category: tag(match[2]!, 'category').slice(0, 80),
      ...(imageUrl ? {imageUrl: text(imageUrl)} : {}),
    });
  }
  return {
    channels: [...rows].map(([id, programs]) => {
      const ordered: TVProgram[] = [];
      for (const program of programs.sort((a, b) => a.startsAt - b.startsAt)) {
        if (
          !ordered.length ||
          ordered[ordered.length - 1]!.endsAt <= program.startsAt
        )
          ordered.push(program);
      }
      return {id, programs: ordered};
    }),
    unavailable: false,
  };
}
export function createIptvAddon(host: AddonHost): LiveTVAddonEntrypoint {
  const get = (url: string, cacheSeconds: number) =>
    host.http.get(url, {cacheSeconds});
  return {
    tvCountries(query) {
      const source = sourceFor(host, query?.sourceId);
      if (source) {
        if (source.type === 'xtream') xtream(host, source).authenticate();
        return [{code: source.country, name: source.name}];
      }
      const input: unknown = JSON.parse(
        get(`${root}/api/countries.json`, 86400),
      );
      if (!Array.isArray(input) || input.length > 300)
        throw new Error('TV_COUNTRIES_INVALID');
      const result: {code: string; name: string}[] = [];
      for (const item of input) {
        if (!item || typeof item !== 'object') continue;
        const row = item as Record<string, unknown>;
        if (
          typeof row.code === 'string' &&
          /^[A-Z]{2}$/.test(row.code) &&
          typeof row.name === 'string'
        )
          result.push({code: row.code, name: row.name.slice(0, 100)});
      }
      return result;
    },
    tvChannels(query) {
      const source = sourceFor(host, query.sourceId);
      if (source?.type === 'xtream')
        return xtream(host, source).channels(query);
      if (
        !/^[A-Z]{2}$/.test(query.country) ||
        (query.cursor && !/^\d{1,6}$/.test(query.cursor))
      )
        throw new Error('TV_QUERY_INVALID');
      const hours = Number(host.settings?.get('playlist_hours') ?? 6);
      const channels = parsePlaylist(
        get(
          source?.url ??
            `${root}/iptv/countries/${query.country.toLowerCase()}.m3u`,
          [6, 12, 24].includes(hours) ? hours * 3600 : 21600,
        ),
        query.country,
        host,
        !!source,
      );
      if (source)
        channels.forEach((channel) => {
          channel.sourceId = source.id;
        });
      const groups = [
        ...new Set(
          channels.reduce<string[]>(
            (all, channel) => all.concat(channel.groups),
            [],
          ),
        ),
      ].sort();
      const selected = query.group
        ? channels.filter((channel) => channel.groups.includes(query.group!))
        : channels;
      const start = Number(query.cursor ?? 0);
      const end = start + 40;
      return {
        items: selected.slice(start, end),
        groups,
        nextCursor: end < selected.length ? String(end) : null,
        total: selected.length,
      };
    },
    tvGuide(query) {
      const source = sourceFor(host, query.sourceId);
      if (source?.type === 'xtream')
        return xtream(host, source).guide(query.ids);
      if (
        !query.ids.length ||
        query.ids.length > 8 ||
        query.ids.some((id) => typeof id !== 'string' || id.length > 150)
      )
        throw new Error('TV_QUERY_INVALID');
      if (
        host.settings?.get('guide_enabled') === false ||
        (source && !source.epgUrl)
      )
        return {
          channels: query.ids.map((id) => ({id, programs: []})),
          unavailable: true,
        };
      try {
        const result = parseGuide(
          get(source?.epgUrl ?? 'https://broadcastatlas.com/guide.xml', 21600),
          query.ids,
          Date.now(),
        );
        // Keep Binder responses bounded even for verbose or five-minute guides.
        if (JSON.stringify(result).length > 230000)
          result.channels.forEach((channel) =>
            channel.programs.forEach((program) => {
              delete program.description;
            }),
          );
        if (JSON.stringify(result).length > 230000)
          result.channels.forEach((channel) =>
            channel.programs.forEach((program) => {
              delete program.imageUrl;
            }),
          );
        if (JSON.stringify(result).length > 230000)
          result.channels.forEach((channel) => {
            channel.programs = channel.programs
              .filter((program) => program.endsAt > Date.now())
              .slice(0, 48);
          });
        return result;
      } catch {
        return {
          channels: query.ids.map((id) => ({id, programs: []})),
          unavailable: true,
        };
      }
    },
  };
}
