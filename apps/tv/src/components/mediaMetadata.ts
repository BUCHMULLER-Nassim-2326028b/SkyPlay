import type {CatalogItem} from '@skyplay/plugin-sdk';
import {fr} from '../configuration/strings';

export function mediaMetadata(item: CatalogItem, detailed = false): string {
  return [
    item.type === 'movie' ? fr.movie : fr.series,
    item.year,
    ...(detailed ? item.genres.slice(0, 3) : item.genres.slice(0, 1)),
    detailed && item.durationMinutes ? `${item.durationMinutes} ${fr.min}` : null,
  ].filter(value => value !== null && value !== undefined && value !== '').join(' · ');
}
