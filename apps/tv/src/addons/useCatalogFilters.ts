import {useMetadataSettings} from '../metadata/hooks';
import {metadataGenres} from '../metadata/client';
import {metadataPolicy} from '@skyplay/plugin-manager';
import { useEffect, useState } from 'react';
import type { CatalogFilters } from '@skyplay/plugin-sdk';
import { addons } from './client';

const cache = new Map<string, { time: number; value: CatalogFilters }>();
addons.subscribe(() => cache.clear());
export function useCatalogFilters(serviceId?: string) {
  const metadata = useMetadataSettings();
  const [genres, setGenres] = useState<string[]>([]);
  const [filters, setFilters] = useState<CatalogFilters>();
  const [revision, update] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setGenres([]); setFilters(undefined); setFailed(false);
    (async () => {
      const installed = await addons.list();
      const names = new Set<string>();
      const enrichedSources = installed.filter(source => source.category === 'video' && source.enabled && (!serviceId || source.id === serviceId) && metadata.genres && metadataPolicy(metadata, source.id) !== 'source');
      if (enrichedSources.length) {
        try {const values = await metadataGenres(controller.signal); if (!active) return; values.forEach(value => names.add(value)); setGenres([...names]);} catch {if (active) setFailed(true);}
      }
      for (const source of installed.filter(
        item => item.category === 'video' && item.enabled && (!serviceId || item.id === serviceId) && !enrichedSources.some(enriched => enriched.id === item.id),
      )) {
        if (!active) return;
        if (!serviceId && source.scopedGenres) {
          source.globalGenres?.forEach(genre => names.add(genre));
          setGenres([...names].sort((a, b) => a.localeCompare(b, 'fr')));
          continue;
        }
        if (!source.catalogQuery) continue;
        try {
          const cached = cache.get(source.id);
          const value =
            cached && Date.now() - cached.time < 3600000
              ? cached.value
              : await addons.filters(source.id);
          if (!active) return;
          cache.set(source.id, { time: Date.now(), value });
          if (serviceId) setFilters(value);
          value.genres.forEach(genre => names.add(genre));
          setGenres([...names].sort((a, b) => a.localeCompare(b, 'fr')));
        } catch {
          if (active) setFailed(true);
        }
      }
    })().catch(() => {});
    return () => {active = false; controller.abort();};
  }, [serviceId, revision, metadata]);
  useEffect(() => addons.subscribe(() => update(value => value + 1)), []);
  return { genres, failed, filters };
}
