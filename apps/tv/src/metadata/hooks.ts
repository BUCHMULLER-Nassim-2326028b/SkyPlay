import {useEffect, useMemo, useRef, useReducer, useSyncExternalStore} from 'react';
import type {CatalogItem, MetadataRecord, MetadataSettings} from '@skyplay/plugin-sdk';
import {mergeMetadata, metadataPolicy} from '@skyplay/plugin-manager';
import {metadataManager, metadataSettings, metadataRevision} from './client';

export function useMetadataSettings() {
  const settings = useSyncExternalStore(metadataSettings.subscribe, metadataSettings.getSnapshot);
  useEffect(() => {metadataSettings.initialize();}, []);
  return settings;
}
const memory = new Map<string, {value: MetadataRecord | null; expires: number}>();
const keyFor = (provider: string, item: CatalogItem) => JSON.stringify([metadataRevision, provider, item.key]);
function remember(key: string, value: MetadataRecord | null) {
  memory.set(key, {value, expires: Date.now() + 300000});
  if (memory.size > 512) memory.delete(memory.keys().next().value!);
}
function peek(key: string) {const entry = memory.get(key); return entry && entry.expires > Date.now() ? entry.value : undefined;}
export type MetadataWindow = {start: number; end: number; keys?: string[]; lookahead?: number; active?: boolean};
const unavailable = new Map<string, number>();
/** Only visible rows and a short lookahead may schedule metadata work. */
export function useMetadataItems(items: CatalogItem[], enabled = true, window?: MetadataWindow) {
  const settings = useMetadataSettings();
  const presentations = useRef(new Map<string, {source: CatalogItem; record: MetadataRecord | null | undefined; settings: MetadataSettings; waiting: boolean; result: CatalogItem}>());
  const [records, update] = useReducer(() => new Map(memory), new Map(memory));
  const active = enabled && window?.active !== false;
  const windowStart = window?.start; const windowEnd = window?.end; const windowKeys = window?.keys; const lookahead = window?.lookahead ?? 8;
  const candidates = useMemo(() => {
    if (windowStart === undefined || windowEnd === undefined) return items;
    if (windowKeys?.length) {
      const indices = new Map(items.map((item, index) => [item.key, index]));
      const visible = windowKeys.flatMap(key => {const index = indices.get(key); return index === undefined ? [] : [index];});
      if (visible.length) {
        const start = Math.min(...visible); const end = Math.max(...visible) + 1;
        return [...visible.map(index => items[index]!), ...items.slice(end, end + lookahead), ...items.slice(Math.max(0, start - 4), start)];
      }
    }
    const start = Math.max(0, windowStart); const end = Math.min(items.length, windowEnd);
    return [...items.slice(start, end), ...items.slice(end, end + lookahead), ...items.slice(Math.max(0, start - 4), start)];
  }, [items, windowStart, windowEnd, windowKeys, lookahead]);
  const wanted = candidates.filter(item => item.addonId && metadataPolicy(settings, item.addonId) !== 'source');
  const signature = JSON.stringify(wanted.map(item => [item.key, item.title, item.type, item.year]));
  const admission = useRef({signature, items: wanted});
  if (admission.current.signature !== signature) admission.current = {signature, items: wanted};
  const eligible = admission.current.items;
  useEffect(() => {
    if (!active || !settings.enabled || !settings.configured) return;
    const controller = new AbortController();
    (async () => {
      const missing: CatalogItem[] = [];
      await Promise.all(eligible.map(async item => {
        const key = keyFor(settings.providerId, item);
        if (peek(key) !== undefined || (unavailable.get(key) ?? 0) > Date.now()) return;
        try {
          const cached = await metadataManager.readCached(item, controller.signal);
          if (controller.signal.aborted) return;
          if (cached !== undefined) remember(key, cached); else missing.push(item);
        } catch {if (!controller.signal.aborted) unavailable.set(key, Date.now() + 30000);}
      }));
      if (controller.signal.aborted) return;
      update();
      // Preserve catalogue order after parallel local-cache reads.
      const wantedKeys = new Set(missing.map(item => item.key));
      for (const item of eligible.filter(value => wantedKeys.has(value.key))) {
        if (controller.signal.aborted) return;
        try {
          const record = await metadataManager.resolve(item, controller.signal);
          if (controller.signal.aborted) return;
          remember(keyFor(settings.providerId, item), record);
          update();
        } catch {
          if (!controller.signal.aborted) {
            // A transport failure is not a permanent "no match" for all remaining titles.
            for (const pending of missing) if (peek(keyFor(settings.providerId, pending)) === undefined) unavailable.set(keyFor(settings.providerId, pending), Date.now() + 30000);
            while (unavailable.size > 512) unavailable.delete(unavailable.keys().next().value!);
            update();
          }
          return;
        }
      }
    })();
    return () => controller.abort();
  }, [eligible, active, settings]);
  return useMemo(() => {
    const keep = new Set<string>();
    const result = items.map(item => {
      const policy = metadataPolicy(settings, item.addonId ?? item.pluginId);
      const key = keyFor(settings.providerId, item);
      keep.add(key);
      const entry = records.get(key);
      const record = entry && entry.expires > Date.now() ? entry.value : peek(key);
      const waitingForPoster = item.addonId && policy !== 'source' && settings.artwork && (policy === 'prefer' || !item.artwork) && record === undefined && (unavailable.get(key) ?? 0) <= Date.now();
      const waiting = !!waitingForPoster;
      const previous = presentations.current.get(key);
      if (previous && previous.source === item && previous.record === record && previous.settings === settings && previous.waiting === waiting) return previous.result;
      const presented = waiting ? {...item, artwork: null} : mergeMetadata(item, record ?? null, settings);
      presentations.current.set(key, {source: item, record, settings, waiting, result: presented});
      return presented;
    });
    for (const key of presentations.current.keys()) if (!keep.has(key)) presentations.current.delete(key);
    return result;
  }, [items, settings, records]);
}
