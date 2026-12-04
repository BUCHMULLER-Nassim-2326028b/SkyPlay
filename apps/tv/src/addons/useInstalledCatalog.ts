import {useEffect, useState} from 'react';
import type {InstalledAddon} from '@skyplay/plugin-sdk';
import {addons} from './client';
import {usePagedCatalog} from './usePagedCatalog';

/** Publish each validated page as it arrives, independently of demo-provider loading. */
export function useInstalledCatalog(enrich = true) {
  const [revision, update] = useState(0);
  const page = usePagedCatalog({sort: 'ajout'}, true, undefined, {start: 0, end: 6, lookahead: 0, active: enrich});
  const [enabledIds, setEnabled] = useState<string[]>([]);
  const [installedAddons, setInstalledAddons] = useState<InstalledAddon[]>([]);

  useEffect(() => addons.subscribe(() => update(value => value + 1)), []);
  useEffect(() => {
    let active = true;

    (async () => {
      let installed;
      try {installed = await addons.list();} catch {if (active) {setInstalledAddons([]); setEnabled([]);} return;}
      if (!active) return;
      setInstalledAddons(installed);
      setEnabled(installed.filter(addon => addon.enabled).map(addon => addon.id));
    })();
    return () => {active = false;};
  }, [revision]);
  return {items: page.items, enabledIds, installedAddons, failed: page.failed};
}
