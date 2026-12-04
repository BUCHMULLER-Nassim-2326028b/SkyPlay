// Catalogue v2 mapping ported from BetterAnimeSamaApi/src/catalogue.py (GPL-3.0).
import {CatalogQuerySchema} from '@skyplay/plugin-sdk';
import type {CatalogFilters, CatalogQuery} from '@skyplay/plugin-sdk';

export function cataloguePath(page: number, input: CatalogQuery = {}) {
  const query = CatalogQuerySchema.parse(input);
  const params: Array<[string, string]> = [
    ['page', String(page)],
    ['tri', query.sort ?? 'pertinence'],
  ];
  const add = (key: string, value: string) => params.push([key, value]);
  ['watch', 'fav', 'vu', 'histo'].forEach((value) =>
    add('listes_src[]', value),
  );
  if (query.search) add('search', query.search);
  // The site intersects selected types: the provider paginates their union separately.
  const types = (query.mediaType ? [query.mediaType === 'movie' ? 'Film' : 'Anime'] : query.types?.filter(type => ['Anime', 'Film', 'Autres'].includes(type)) ?? ['Anime']).slice(0, 1);
  for (const [name, values] of [
    ['type[]', types],
    ['langue[]', query.languages],
    ['genre[]', query.genres],
    ['current[]', query.statuses],
  ] as const)
    values?.forEach((value) => add(name, value));
  for (const [name, value] of [
    ['annee_min', query.yearMin],
    ['annee_max', query.yearMax],
    ['episodes_min', query.episodesMin],
    ['episodes_max', query.episodesMax],
    ['chapitres_min', query.chaptersMin],
    ['chapitres_max', query.chaptersMax],
    ['note_min', query.scoreMin],
  ] as const)
    if (value !== undefined) add(name, String(value));
  return (
    '/catalogue/fragment.php?' +
    params
      .map(
        ([key, value]) =>
          `${encodeURIComponent(key)}=${encodeURIComponent(value)}`,
      )
      .join('&')
  );
}
const decode = (value: string) =>
  value
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
function attribute(tag: string, name: string) {
  return decode(
    new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)?.[1] ?? '',
  );
}
export function parseFilters(html: string): CatalogFilters {
  const tags = html.match(/<input\b[^>]*>/gi) ?? [];
  const values = (name: string) => [
    ...new Set(
      tags
        .filter((tag) => attribute(tag, 'name') === name)
        .map((tag) => attribute(tag, 'value'))
        .filter(Boolean),
    ),
  ];
  const select =
    /<select\b[^>]*name=["']tri["'][^>]*>([\s\S]*?)<\/select>/i.exec(
      html,
    )?.[1] ?? '';
  const sorts = [
    ...select.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/gi),
  ].map((match) => ({
    value: attribute(match[1]!, 'value'),
    label: decode(match[2]!.replace(/<[^>]*>/g, '').trim()),
  }));
  const limits: CatalogFilters['limits'] = {};
  for (const [key, name] of [
    ['year_min', 'annee_min'],
    ['year_max', 'annee_max'],
    ['episodes_min', 'episodes_min'],
    ['episodes_max', 'episodes_max'],
    ['chapters_min', 'chapitres_min'],
    ['chapters_max', 'chapitres_max'],
    ['score_min', 'note_min'],
  ]) {
    const tag = tags.find((value) => attribute(value, 'name') === name);
    if (!tag) continue;
    const number = (field: string) => {
      const raw = attribute(tag, field);
      return raw && Number.isFinite(Number(raw)) ? Number(raw) : null;
    };
    limits[key!] = {min: number('min'), max: number('max')};
  }
  const result = {
    types: values('type[]').filter(type => ['Anime', 'Film', 'Autres'].includes(type)),
    languages: values('langue[]'),
    genres: values('genre[]'),
    statuses: values('current[]'),
    sorts,
    limits,
  };
  if (!result.types.length || !sorts.length)
    throw new Error('Filter form unavailable');
  return result;
}
