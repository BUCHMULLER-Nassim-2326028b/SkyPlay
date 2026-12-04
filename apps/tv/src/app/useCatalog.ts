import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CatalogSnapshot, PluginManager } from '@skyplay/plugin-manager';
import {useInstalledCatalog} from '../addons/useInstalledCatalog';

const empty: CatalogSnapshot = { items: [], channels: [], failed: [] };
export function useCatalog(manager: PluginManager, enrich = true) {
  const installed = useInstalledCatalog(enrich);
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState(empty);
  const [loading, setLoading] = useState(true);
  const serial = useRef(0);
  const firstSeen = useRef(new Map<string, number>());
  const additionSequence = useRef(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => manager.subscribe(refresh), [manager, refresh]);
  useEffect(() => {
    const request = ++serial.current;
    let active = true;
    setLoading(true);
    // Drop disabled providers synchronously rather than showing stale availability.
    const activeInstances = manager
      .list()
      .filter(p => p.status === 'ready')
      .map(p => p.instanceId);
    setSnapshot(old => ({
      ...old,
      items: old.items.filter(i => activeInstances.includes(i.instanceId)),
      channels: old.channels.filter(c =>
        activeInstances.includes(c.instanceId),
      ),
    }));
    manager
      .catalog()
      .then(next => {
        if (active && request === serial.current) {
          next.items.forEach(item => {
            if (!firstSeen.current.has(item.key))
              firstSeen.current.set(item.key, ++additionSequence.current);
          });
          setSnapshot(next);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active && request === serial.current) {
          setSnapshot(empty);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [manager, revision]);
  const recentItems = useMemo(
    () =>
      [...snapshot.items].sort(
        (a, b) =>
          (firstSeen.current.get(b.key) ?? 0) -
          (firstSeen.current.get(a.key) ?? 0),
      ),
    [snapshot.items],
  );
  const combined = useMemo(() => ({...snapshot, items: [...snapshot.items, ...installed.items], failed: [...snapshot.failed, ...installed.failed]}), [snapshot, installed.items, installed.failed]);
  return {
    snapshot: combined,
    recentItems: [...installed.items, ...recentItems],
    enabledAddonIds: installed.enabledIds,
    installedAddons: installed.installedAddons,
    loading,
    refresh,
    plugins: manager.list(),
  };
}
