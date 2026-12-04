import {metadataPolicy} from '@skyplay/plugin-manager';
import type {MetadataWindow} from '../metadata/hooks';
import {metadataSettings} from '../metadata/client';
import {useMetadataSettings, useMetadataItems} from '../metadata/hooks';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { CatalogItem, CatalogQuery, InstalledAddon, MetadataSettings } from '@skyplay/plugin-sdk';
import { addons } from './client';
import { CatalogSession } from './pagination';

const sessions = new Map<string, { session: CatalogSession; time: number }>();
const previousPages = new Map<string, CatalogItem[]>();
addons.subscribe(reason => {
  previousPages.clear();
  if (reason === 'catalogue') sessions.forEach((entry, key) => {if (entry.session.getSnapshot().items.length) previousPages.set(key, entry.session.getSnapshot().items);});
  sessions.forEach(entry => entry.session.invalidate());
  sessions.clear();
});
// Serialize catalogue HTTP jobs; there is no parallel flood on a TV's add-on worker.
let pending: Promise<unknown> = Promise.resolve();
const fetchPage = (
  source: Pick<InstalledAddon, 'id' | 'catalogQuery' | 'scopedGenres' | 'globalGenres' | 'catalogueSnapshot'> & {serviceScoped?: boolean},
  cursor: string | undefined,
  query: CatalogQuery,
  isCurrent: () => boolean,
  signal?: AbortSignal,
) => {
  const run = async () => {
      if (!isCurrent()) throw new Error('ADDON_REQUEST_OBSOLETE');
      const active = (await addons.list()).some(
        item => item.id === source.id && item.enabled,
      );
      if (!active || !isCurrent()) throw new Error('ADDON_DISABLED');
      const useMetadataGenres = metadataSettings.getSnapshot().genres && metadataPolicy(metadataSettings.getSnapshot(), source.id) !== 'source';
      const requestQuery = (source.scopedGenres && !source.serviceScoped) || useMetadataGenres ? {...query, genres: undefined} : query;
      return source.catalogQuery
        ? addons.catalog(source.id, cursor, requestQuery, signal)
        : query.search
        ? addons.search(source.id, query.search, cursor, signal)
        : addons.catalog(source.id, cursor, undefined, signal);
    };
  if (source.catalogueSnapshot) return run();
  const task = pending.catch(() => {}).then(run);
  pending = task;
  return task;
};
function sessionFor(sources: InstalledAddon[], query: CatalogQuery, serviceScoped: boolean, metadata: MetadataSettings) {
  sources = sources.filter(source => (metadata.genres && metadataPolicy(metadata, source.id) !== 'source') || serviceScoped || !source.scopedGenres || !query.genres?.length || query.genres.every(genre => source.globalGenres?.includes(genre)));
  const key = JSON.stringify([
    sources.map(source => [source.id, source.version, source.configurationRevision, source.catalogQuery]),
    query, serviceScoped, sources.map(source => !!query.genres?.length && metadata.genres && metadataPolicy(metadata, source.id) !== 'source'),
  ]);
  const cached = sessions.get(key);
  if (cached && Date.now() - cached.time < 300000) return cached.session;
  const session = new CatalogSession(sources.map(source => ({...source, serviceScoped})), query, fetchPage, previousPages.get(key));
  previousPages.delete(key);
  sessions.set(key, { session, time: Date.now() });
  if (sessions.size > 24) sessions.delete(sessions.keys().next().value!);
  return session;
}
export function usePagedCatalog(
  query: CatalogQuery,
  enabled = true,
  serviceId?: string,
  metadataWindow?: MetadataWindow,
) {
  const metadata = useMetadataSettings();
  const [sourcesLoading, setSourcesLoading] = useState(true);
  const [sources, setSources] = useState<InstalledAddon[]>([]);
  const [revision, update] = useState(0);
  useEffect(() => addons.subscribe(() => update(value => value + 1)), []);
  useEffect(() => {
    let active = true;
    setSourcesLoading(true);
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
      }).finally(() => {if (active) setSourcesLoading(false);});
    return () => {
      active = false;
    };
  }, [revision, serviceId]);
  const key = JSON.stringify(query);
  const session = useMemo(
    () => sessionFor(sources, JSON.parse(key) as CatalogQuery, !!serviceId, metadata),
    [sources, key, serviceId, metadata],
  );
  const subscribe = useCallback((listener: () => void) => enabled ? session.subscribe(listener) : () => {}, [session, enabled]);
  const state = useSyncExternalStore(subscribe, session.getSnapshot);
  useEffect(() => {
    if (!enabled) return;
    // Search typing is debounced; ordinary lists load their first page immediately.
    const timer = setTimeout(
      () => {
        if (!session.getSnapshot().loaded) session.loadMore();
      },
      0,
    );
    return () => clearTimeout(timer);
  }, [session, enabled, query.search]);
  const enriched = useMetadataItems(state.items, enabled, metadataWindow);
  const filtered = useMemo(() => enriched.filter(item => !query.genres?.length || !metadata.genres || metadataPolicy(metadata, item.addonId ?? item.pluginId) === 'source' || query.genres.every(genre => item.genres.includes(genre))), [enriched, query.genres, metadata]);
  const loadMore = useCallback(async () => {
    if (state.failed.length) await Promise.all(sources.filter(source => source.catalogueSnapshot && state.failed.includes(source.id)).map(source => addons.refreshSnapshot(source.id)));
    await session.loadMore();
  }, [session, sources, state.failed]);
  return { ...state, hasSources: sourcesLoading || sources.length > 0, initialLoading: enabled && ((state.pending && !state.items.length) || sourcesLoading || (!state.loaded && (state.loading || state.hasMore))), hasMore: state.loaded && !sourcesLoading && state.hasMore, items: filtered, sourceItems: state.items, loadMore };
}
