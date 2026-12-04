import {useEffect, useRef, useState} from 'react';
import type {MetadataWindow} from '../metadata/hooks';
import {usePagedCatalog} from './usePagedCatalog';
import type {CatalogQuery} from '@skyplay/plugin-sdk';

export function useAddonSearch(query: string, enabled: boolean, mediaType?: CatalogQuery['mediaType'], serviceId?: string, window?: MetadataWindow) {
  const text = query.trim();
  const [settled, setSettled] = useState(text);
  useEffect(() => {const timer = setTimeout(() => setSettled(text), 300); return () => clearTimeout(timer);}, [text]);
  const page = usePagedCatalog({search: settled || undefined, sort: 'titre', mediaType}, enabled && settled === text, serviceId, window);
  const skipped = useRef({key: '', count: 0});
  const key = JSON.stringify([settled, mediaType, serviceId]);
  if (skipped.current.key !== key) skipped.current = {key, count: 0};
  const continuation = !!page.loaded && !page.items.length && page.hasMore && !page.failed?.length && skipped.current.count < 3;
  const {loading, loadMore} = page;
  useEffect(() => {
    if (!enabled || settled !== text || loading || !continuation) return;
    skipped.current.count++; loadMore();
  }, [enabled, settled, text, loading, loadMore, continuation]);
  const settling = settled !== text && !!page.hasSources;
  return {...page, settling, initialLoading: enabled && (settling || page.initialLoading || continuation || (!page.items.length && page.loading)), items: settling ? [] : page.items, hasMore: !settling && !page.initialLoading && page.hasMore};
}
