import {useEffect, useRef, useState} from 'react';
import type {CatalogItem, InstalledAddon} from '@skyplay/plugin-sdk';
import {addons} from './client';
import {addonMedia} from './catalog';

/** Publish each validated page as it arrives, independently of demo-provider loading. */
export function useInstalledCatalog() {
  const [revision, update] = useState(0);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [enabledIds, setEnabled] = useState<string[]>([]);
  const [installedAddons, setInstalledAddons] = useState<InstalledAddon[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const serial = useRef(0);
  useEffect(() => addons.subscribe(() => update(value => value + 1)), []);
  useEffect(() => {
    const epoch = ++serial.current; let active = true;
    setItems([]); setFailed([]);
    (async () => {
      let installed;
      try {installed = await addons.list();} catch {if (active) {setInstalledAddons([]); setEnabled([]);} return;}
      if (!active) return;
      setInstalledAddons(installed);
      setEnabled(installed.filter(addon => addon.enabled).map(addon => addon.id));
      const enabled = installed.filter(addon => addon.enabled && addon.category === 'video');
      // One background operation at a time; foreground requests can interleave between pages.
      for (const addon of enabled) {
        let cursor: string | undefined; const seen = new Set<string>(); const media = new Map<string, CatalogItem>();
        try {
          for (let page = 0; page < 100; page++) {
            if (!active || epoch !== serial.current) return;
            const result = await addons.catalog(addon.id, cursor);
            if (!active || epoch !== serial.current) return;
            result.items.forEach(item => media.set(item.id, addonMedia(addon.id, item)));
            setItems(old => [...old.filter(item => item.addonId !== addon.id), ...media.values()]);
            if (!result.nextCursor) break;
            if (seen.has(result.nextCursor)) throw new Error('Repeated catalogue cursor');
            seen.add(result.nextCursor); cursor = result.nextCursor;
            await new Promise<void>(resolve => setTimeout(resolve, 150));
          }
        } catch {if (active) setFailed(old => [...old, addon.id]);}
      }
    })();
    return () => {active = false; serial.current++;};
  }, [revision]);
  return {items, enabledIds, installedAddons, failed};
}
