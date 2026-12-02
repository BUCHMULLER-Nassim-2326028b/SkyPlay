import {MediaSchema} from '@skyplay/plugin-sdk';
import type {RemoteMedia, CatalogItem} from '@skyplay/plugin-sdk';

export function addonMedia(addonId: string, media: RemoteMedia): CatalogItem {
  return {...MediaSchema.parse({...media, addonId, year: media.year ?? null, durationMinutes: media.durationMinutes ?? null, description: media.description ?? '', artwork: media.posterUrl ? {uri: media.posterUrl} : null, sources: []}), pluginId: addonId, instanceId: `addon:${addonId}`, key: `addon:${addonId}/${media.id}`};
}
