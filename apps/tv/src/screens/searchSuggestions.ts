import type { CatalogItem } from '@skyplay/plugin-sdk';
import { normalizeSearch } from './exploreCatalog';

/** Local completions only: no invented history, actors or provider ranking. */
export function searchSuggestions(
  items: readonly CatalogItem[],
  query: string,
) {
  const needle = normalizeSearch(query.trim());
  const values = needle
    ? items.flatMap(item => [item.title, ...item.genres])
    : items.flatMap(item => item.genres);
  const unique = new Map<string, string>();
  for (const value of values) {
    const key = normalizeSearch(value);
    if (key !== needle && key.includes(needle) && !unique.has(key))
      unique.set(key, value);
  }
  return [...unique.values()]
    .sort((a, b) => {
      const first =
        Number(normalizeSearch(b).startsWith(needle)) -
        Number(normalizeSearch(a).startsWith(needle));
      return first || a.localeCompare(b, 'fr');
    })
    .slice(0, 3);
}
