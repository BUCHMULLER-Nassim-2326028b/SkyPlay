import {useEffect, useRef, useState} from 'react';
import type {CatalogItem} from '@skyplay/plugin-sdk';
import {addons} from './client';
import {addonMedia} from './catalog';

/** Local results stay visible while the installed services answer the current query. */
export function useAddonSearch(query: string, enabled: boolean) {
  const [results, setResults] = useState<CatalogItem[]>([]);
  const [revision, update] = useState(0);
  const serial = useRef(0);
  useEffect(() => addons.subscribe(() => update(value => value + 1)), []);
  useEffect(() => {
    const epoch = ++serial.current;
    let active = true;
    setResults([]);
    if (!enabled || !query.trim()) return;
    const timer = setTimeout(() => {
      (async () => {
        const installed = await addons.list();
        for (const addon of installed.filter(item => item.enabled && item.category === 'video')) {
          let cursor: string | undefined;
          const seen = new Set<string>();
          try {
            for (let page = 0; page < 100; page++) {
              if (!active || epoch !== serial.current) return;
              const result = await addons.search(addon.id, query.trim(), cursor);
              if (!active || epoch !== serial.current) return;
              setResults(old => [...new Map([...old, ...result.items.map(item => addonMedia(addon.id, item))].map(item => [item.key, item])).values()]);
              if (!result.nextCursor || seen.has(result.nextCursor)) break;
              seen.add(result.nextCursor);
              cursor = result.nextCursor;
            }
          } catch { /* A failed provider leaves the other search results available. */ }
        }
      })().catch(() => {});
    }, 350);
    return () => {active = false; clearTimeout(timer);};
  }, [query, enabled, revision]);
  return results;
}
