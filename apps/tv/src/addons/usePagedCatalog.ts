import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { CatalogQuery, InstalledAddon } from '@skyplay/plugin-sdk';
import { addons } from './client';
import { CatalogSession } from './pagination';

const sessions = new Map<string, { session: CatalogSession; time: number }>();
addons.subscribe(() => {
  sessions.forEach(entry => entry.session.invalidate());
  sessions.clear();
});
// Serialize catalogue HTTP jobs; there is no parallel flood on a TV's add-on worker.
let pending: Promise<unknown> = Promise.resolve();
const fetchPage = (
  source: Pick<InstalledAddon, 'id' | 'catalogQuery' | 'scopedGenres' | 'globalGenres'> & {serviceScoped?: boolean},
  cursor: string | undefined,
  query: CatalogQuery,
  isCurrent: () => boolean,
) => {
  const task = pending
    .catch(() => {})
    .then(async () => {
      if (!isCurrent()) throw new Error('ADDON_REQUEST_OBSOLETE');
      const active = (await addons.list()).some(
        item => item.id === source.id && item.enabled,
      );
      if (!active || !isCurrent()) throw new Error('ADDON_DISABLED');
      const requestQuery = source.scopedGenres && !source.serviceScoped ? {...query, genres: undefined} : query;
      return source.catalogQuery
        ? addons.catalog(source.id, cursor, requestQuery)
        : query.search
        ? addons.search(source.id, query.search, cursor)
        : addons.catalog(source.id, cursor);
    });
  pending = task;
  return task;
};
function sessionFor(sources: InstalledAddon[], query: CatalogQuery, serviceScoped: boolean) {
  sources = sources.filter(source => serviceScoped || !source.scopedGenres || !query.genres?.length || query.genres.every(genre => source.globalGenres?.includes(genre)));
  const key = JSON.stringify([
    sources.map(source => [source.id, source.version, source.catalogQuery]),
    query, serviceScoped,
  ]);
  const cached = sessions.get(key);
  if (cached && Date.now() - cached.time < 300000) return cached.session;
  const session = new CatalogSession(sources.map(source => ({...source, serviceScoped})), query, fetchPage);
  sessions.set(key, { session, time: Date.now() });
  if (sessions.size > 24) sessions.delete(sessions.keys().next().value!);
  return session;
}
export function usePagedCatalog(
  query: CatalogQuery,
  enabled = true,
  serviceId?: string,
) {
  const [sources, setSources] = useState<InstalledAddon[]>([]);
  const [revision, update] = useState(0);
  useEffect(() => addons.subscribe(() => update(value => value + 1)), []);
  useEffect(() => {
    let active = true;
    addons
      .list()
      .then(items => {
        if (active)
          setSources(
            items.filter(
              item =>
                item.enabled &&
                item.category === 'video' &&
                (!serviceId || item.id === serviceId),
            ),
          );
      })
      .catch(() => {
        if (active) setSources([]);
      });
    return () => {
      active = false;
    };
  }, [revision, serviceId]);
  const key = JSON.stringify(query);
  const session = useMemo(
    () => sessionFor(sources, JSON.parse(key) as CatalogQuery, !!serviceId),
    [sources, key, serviceId],
  );
  const subscribe = useCallback((listener: () => void) => enabled ? session.subscribe(listener) : () => {}, [session, enabled]);
  const state = useSyncExternalStore(subscribe, session.getSnapshot);
  useEffect(() => {
    if (!enabled) return;
    // Search typing is debounced; ordinary lists load their first page immediately.
    const timer = setTimeout(
      () => {
        if (!session.getSnapshot().items.length) session.loadMore();
      },
      query.search ? 350 : 0,
    );
    return () => clearTimeout(timer);
  }, [session, enabled, query.search]);
  return { ...state, loadMore: session.loadMore };
}
