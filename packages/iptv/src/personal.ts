import type {
  AddonHost,
  IPTVSource,
  TVChannel,
  TVChannelQuery,
  TVGuide,
  TVProgram,
} from '@skyplay/plugin-sdk';
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const list = (value: unknown): Record<string, unknown>[] => {
  if (!Array.isArray(value) || value.length > 20000)
    throw new Error('TV_RESPONSE_INVALID');
  return value.map(object);
};
const str = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : '';
function decoded(value: unknown): string {
  const raw = str(value);
  if (!/^[a-zA-Z0-9+/]*={0,2}$/.test(raw)) return raw;
  const alphabet =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let bits = 0;
  let buffer = 0;
  let percent = '';
  for (const char of raw.replace(/=+$/, '')) {
    buffer = (buffer << 6) | alphabet.indexOf(char);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      percent += '%' + ('0' + ((buffer >> bits) & 255).toString(16)).slice(-2);
    }
  }
  try {
    return decodeURIComponent(percent);
  } catch {
    return raw;
  }
}
export function sourceFor(
  host: AddonHost,
  sourceId?: string,
): IPTVSource | undefined {
  if (!sourceId) return undefined;
  const source = host.sources?.list().find((value) => value.id === sourceId);
  if (!source) throw new Error('TV_SOURCE_MISSING');
  return source;
}
export function xtream(
  host: AddonHost,
  source: Extract<IPTVSource, {type: 'xtream'}>,
) {
  const base = source.url
    .replace(/\/(?:player_api\.php|get\.php)\/?$/, '')
    .replace(/\/+$/, '');
  const credentials = `username=${encodeURIComponent(
    source.username,
  )}&password=${encodeURIComponent(source.password)}`;
  const get = (action = '', extra = '', cacheSeconds = 300): unknown =>
    JSON.parse(
      host.http.get(
        `${base}/player_api.php?${credentials}${
          action ? '&action=' + action : ''
        }${extra}`,
        {cacheSeconds},
      ),
    );
  const authenticate = () => {
    const user = object(object(get('', '', 120)).user_info);
    if (Number(user.auth) !== 1 || (user.status && user.status !== 'Active'))
      throw new Error('TV_AUTH_FAILED');
  };
  const categories = () => {
    authenticate();
    const rows = list(get('get_live_categories', '', 3600)).filter((row) =>
      /^[0-9]+$/.test(str(row.category_id)),
    );
    const groups = rows.map((row) => ({
      id: str(row.category_id),
      name: (str(row.category_name) || str(row.category_id)).slice(0, 60),
    }));
    return groups.map((row) => ({
      ...row,
      name:
        groups.filter((value) => value.name === row.name).length > 1
          ? `${row.name} · ${row.id}`.slice(0, 80)
          : row.name,
    }));
  };
  return {
    authenticate,
    channels(query: TVChannelQuery) {
      const groups = categories();
      const filtered = query.group
        ? groups.filter((row) => row.name === query.group)
        : groups;
      const match = /^(\d+):(\d+)$/.exec(query.cursor ?? '0:0');
      if (!match) throw new Error('TV_QUERY_INVALID');
      let category = Number(match[1]);
      let offset = Number(match[2]);
      let tries = 0;
      while (category < filtered.length && tries++ < 3) {
        const selected = filtered[category]!;
        const rows = list(
          get(
            'get_live_streams',
            '&category_id=' + encodeURIComponent(selected.id),
            1800,
          ),
        ).filter(
          (row) =>
            /^[0-9]+$/.test(str(row.stream_id)) &&
            (!row.stream_type || row.stream_type === 'live'),
        );
        const items: TVChannel[] = rows
          .slice(offset, offset + 40)
          .map((row) => {
            const streamId = str(row.stream_id);
            const logo = str(row.stream_icon);
            const streams = (['hls', 'mpegts'] as const).map((format) => ({
              format,
              url: `${base}/live/${encodeURIComponent(
                source.username,
              )}/${encodeURIComponent(source.password)}/${streamId}.${
                format === 'hls' ? 'm3u8' : 'ts'
              }`,
            }));
            return {
              id: 'xc-' + streamId,
              sourceId: source.id,
              country: source.country,
              name: (str(row.name) || streamId).slice(0, 150),
              groups: [selected.name],
              ...(/^https:\/\//.test(logo) ? {logo} : {}),
              streams,
            };
          });
        const nextCursor =
          offset + 40 < rows.length
            ? `${category}:${offset + 40}`
            : category + 1 < filtered.length
            ? `${category + 1}:0`
            : null;
        if (items.length || !nextCursor)
          return {
            items,
            groups: groups.map((row) => row.name).slice(0, 500),
            nextCursor,
            total: Math.min(20000, rows.length),
          };
        category++;
        offset = 0;
      }
      return {
        items: [],
        groups: groups.map((row) => row.name).slice(0, 500),
        total: 0,
        nextCursor: category < filtered.length ? `${category}:0` : null,
      };
    },
    guide(ids: string[]): TVGuide {
      let successes = 0;
      const channels = ids.map((id) => {
        const programs: TVProgram[] = [];
        if (!/^xc-\d+$/.test(id)) return {id, programs};
        try {
          const data = object(
            get(
              'get_short_epg',
              '&stream_id=' + id.slice(3) + '&limit=12',
              300,
            ),
          );
          for (const row of list(data.epg_listings ?? [])) {
            const startsAt = Number(row.start_timestamp) * 1000;
            const endsAt =
              Number(row.stop_timestamp ?? row.end_timestamp) * 1000;
            if (
              !Number.isFinite(startsAt) ||
              !Number.isFinite(endsAt) ||
              startsAt < 0 ||
              endsAt <= startsAt
            )
              continue;
            programs.push({
              id: String(startsAt),
              title: (decoded(row.title) || '—').slice(0, 150),
              startsAt,
              endsAt,
              description: decoded(row.description).slice(0, 800),
            });
          }
          successes++;
        } catch {
          /* Missing EPG does not make the channel unavailable. */
        }
        const ordered: TVProgram[] = [];
        for (const program of programs.sort((a, b) => a.startsAt - b.startsAt))
          if (
            !ordered.length ||
            ordered[ordered.length - 1]!.endsAt <= program.startsAt
          )
            ordered.push(program);
        return {id, programs: ordered};
      });
      return {channels, unavailable: successes === 0};
    },
  };
}
