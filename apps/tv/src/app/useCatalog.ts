import { useCallback, useEffect, useRef, useState } from 'react';
import type { CatalogSnapshot, PluginManager } from '@skyplay/plugin-manager';

const empty: CatalogSnapshot = { items: [], channels: [], failed: [] };
export function useCatalog(manager: PluginManager) {
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState(empty);
  const [loading, setLoading] = useState(true);
  const serial = useRef(0);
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
  return { snapshot, loading, refresh, plugins: manager.list() };
}
