import {usePagedCatalog} from './usePagedCatalog';
import type {CatalogQuery} from '@skyplay/plugin-sdk';

export function useAddonSearch(query: string, enabled: boolean, mediaType?: CatalogQuery['mediaType'], serviceId?: string) {
  return usePagedCatalog({search: query.trim() || undefined, sort: 'titre', mediaType}, enabled, serviceId);
}
