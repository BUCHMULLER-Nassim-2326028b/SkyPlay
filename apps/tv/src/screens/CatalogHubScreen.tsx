import React, { useEffect, useRef, useState } from 'react';
import {
  DeviceEventEmitter,
  findNodeHandle,
  StyleSheet,
  View,
  useTVEventHandler,
} from 'react-native';
import {
  HubPanorama,
  MetroIcon,
  MetroTile,
  theme,
  playCategorySound,
} from '@skyplay/metro-ui';
import type {
  FocusMemory,
  FocusNavigator,
  RailCameraHandle,
} from '@skyplay/metro-ui';
import type { CatalogItem, InstalledAddon } from '@skyplay/plugin-sdk';
import type { PluginInfo } from '@skyplay/plugin-manager';
import { Copy, MediaCard } from '../components/Primitives';
import { fr } from '../configuration/strings';
import { CategoryRailBar } from '../navigation/CategoryRailBar';
import { nativeCategoryBar } from '../navigation/NativeCategoryBar';
import { collectionItems } from './collectionModel';
import type { CollectionType } from './collectionModel';

export const CATALOG_PAGES = [
  'catalog-movies',
  'catalog-series',
  'catalog-services',
] as const;
export type CatalogCategory = (typeof CATALOG_PAGES)[number];
const labels: Record<CatalogCategory, string> = {
  'catalog-movies': fr.movies,
  'catalog-series': fr.seriesPlural,
  'catalog-services': fr.videoServices,
};
export function CatalogHubScreen({
  items,
  recentItems,
  plugins,
  installedAddons,
  open,
  search,
  genres,
  collection,
  manage,
  active,
  select,
  memory,
  navigator,
  barRef,
  onBarFocus,
  enabled,
  entries,
}: {
  items: CatalogItem[];
  recentItems: CatalogItem[];
  open: (item: CatalogItem) => void;
  search: () => void;
  genres: (type: CollectionType) => void;
  plugins: PluginInfo[];
  installedAddons: InstalledAddon[];
  collection: (type: CollectionType, genre?: string) => void;
  manage: (instanceId?: string, add?: boolean) => void;
  active: CatalogCategory;
  select: (category: CatalogCategory) => void;
  memory: FocusMemory;
  navigator: React.RefObject<FocusNavigator | null>;
  barRef: React.RefObject<View | null>;
  onBarFocus: () => void;
  enabled: boolean;
  entries: React.RefObject<Partial<Record<CatalogCategory, string>>>;
}) {
  const [revision, setRevision] = useState(0);
  const seen = useRef(0);
  const barFocused = useRef(false);
  const pressed = useRef(new Set<string>());
  const camera = useRef<RailCameraHandle>(null);
  const current = useRef({ select, enabled });
  current.current = { select, enabled };
  useEffect(() => {
    const listener = DeviceEventEmitter.addListener(
      'skyplayCategoryChanged',
      (value: unknown) => {
        if (!value || typeof value !== 'object') return;
        const { group, revision: next } = value as Record<string, unknown>;
        if (
          typeof next !== 'number' ||
          !Number.isSafeInteger(next) ||
          next <= seen.current ||
          !CATALOG_PAGES.some(page => page === group)
        )
          return;
        seen.current = next;
        setRevision(next);
        if (current.current.enabled)
          current.current.select(group as CatalogCategory);
      },
    );
    return () => listener.remove();
  }, []);
  const initialFor = (page: CatalogCategory) =>
    page === 'catalog-services' ? 'catalog-add-service' : `${page}-new`;
  const frame = (page: CatalogCategory) => {
    const target = navigator.current?.target(
      entries.current[page] ?? initialFor(page),
    );
    const tag = target ? findNodeHandle(target) : null;
    if (tag !== null) camera.current?.frameTarget(tag);
    select(page);
  };
  useTVEventHandler(event => {
    if (nativeCategoryBar || !enabled || !barFocused.current) return;
    if (event.eventType === 'down') {
      if (event.eventKeyAction === 1 && pressed.current.delete('down')) return;
      if (event.eventKeyAction === 0) pressed.current.add('down');
      navigator.current?.request(entries.current[active] ?? initialFor(active));
      return;
    }
    if (event.eventKeyAction === 1 && pressed.current.delete(event.eventType))
      return;
    if (event.eventKeyAction === 0) pressed.current.add(event.eventType);
    const step =
      event.eventType === 'right' ? 1 : event.eventType === 'left' ? -1 : 0;
    const next = CATALOG_PAGES[CATALOG_PAGES.indexOf(active) + step];
    if (step && next) {
      playCategorySound(
        CATALOG_PAGES.indexOf(active),
        CATALOG_PAGES.indexOf(next),
      );
      frame(next);
    }
  });
  const focused = (page: CatalogCategory, id: string) => {
    barFocused.current = false;
    entries.current[page] = id;
    if (page !== active) select(page);
  };
  const down = navigator.current?.target(
    entries.current[active] ?? initialFor(active),
  );
  return (
    <View style={styles.page} testID="catalog-landing">
      <CategoryRailBar
        pages={CATALOG_PAGES}
        labels={labels}
        active={active}
        barRef={barRef}
        revision={revision}
        entryIds={CATALOG_PAGES.map(
          page =>
            entries.current[page] ??
            (page === active ? memory.current.catalog : undefined) ??
            initialFor(page),
        )}
        nextFocusDown={down ? findNodeHandle(down) ?? undefined : undefined}
        enabled={enabled}
        onSelect={frame}
        onBlur={() => {
          barFocused.current = false;
          pressed.current.clear();
        }}
        onFocus={() => {
          barFocused.current = true;
          onBarFocus();
        }}
      />
      <HubPanorama
        pages={CATALOG_PAGES}
        active={active}
        cameraRef={camera}
        pageHeight={440}
        renderPage={page => {
          if (page === 'catalog-services')
            return (
              <View style={styles.mediaPage}>
                <Copy style={styles.heading}>{fr.videoServices}</Copy>
                <View style={styles.mediaRow}>
                  <MetroTile
                    id="catalog-add-service"
                    label={fr.addService}
                    onPress={() => manage(undefined, true)}
                    onFocused={() => focused(page, 'catalog-add-service')}
                    style={styles.add}
                  >
                    <Copy style={styles.plus}>＋</Copy>
                    <Copy style={styles.actionTitle}>{fr.addService}</Copy>
                  </MetroTile>
                  {installedAddons
                    .filter(addon => addon.category === 'video')
                    .map(addon => (
                      <MetroTile
                        key={addon.id}
                        id={`service-addon-${addon.id}`}
                        label={addon.name}
                        onPress={() => manage(addon.id)}
                        onFocused={() =>
                          focused(page, `service-addon-${addon.id}`)
                        }
                        style={styles.service}
                      >
                        <View style={styles.serviceIcon}>
                          <MetroIcon name="apps" size={48} />
                        </View>
                        <Copy lines={2} style={styles.serviceName}>
                          {addon.name}
                        </Copy>
                        <Copy style={styles.status}>
                          {addon.enabled ? fr.enabled : fr.disabled}
                        </Copy>
                      </MetroTile>
                    ))}
                  {plugins
                    .filter(plugin =>
                      plugin.manifest.capabilities.includes('catalog'),
                    )
                    .map(plugin => (
                      <MetroTile
                        key={plugin.instanceId}
                        id={`service-${plugin.instanceId}`}
                        label={plugin.manifest.name}
                        onPress={() => manage(plugin.instanceId)}
                        onFocused={() =>
                          focused(page, `service-${plugin.instanceId}`)
                        }
                        style={styles.service}
                      >
                        <View style={styles.serviceIcon}>
                          <MetroIcon name="apps" size={48} />
                        </View>
                        <Copy lines={2} style={styles.serviceName}>
                          {plugin.manifest.name}
                        </Copy>
                        <Copy style={styles.status}>
                          {plugin.status === 'ready'
                            ? fr.enabled
                            : plugin.status === 'error'
                            ? fr.pluginError
                            : fr.disabled}
                        </Copy>
                      </MetroTile>
                    ))}
                </View>
              </View>
            );
          const type = page === 'catalog-movies' ? 'movies' : 'series';
          const eligible = collectionItems(items, type);
          const featured = eligible[0];
          const recommendations = recentItems
            .filter(
              item =>
                item.type === (type === 'movies' ? 'movie' : 'series') &&
                item.key !== featured?.key,
            )
            .slice(0, 2);
          return (
            <View style={styles.mediaPage}>
              <Copy style={styles.heading}>{fr.catalogFeatured}</Copy>
              <View style={styles.mediaRow}>
                <View style={styles.commands}>
                  <MetroTile
                    id={`${page}-genres`}
                    label={fr.genres}
                    onPress={() => genres(type)}
                    onFocused={() => focused(page, `${page}-genres`)}
                    style={styles.command}
                  >
                    <View style={styles.commandIcon}>
                      <MetroIcon name="guide" size={42} />
                    </View>
                    <Copy style={styles.actionTitle}>{fr.genres}</Copy>
                  </MetroTile>
                  <MetroTile
                    id={`${page}-search`}
                    label={fr.search}
                    onPress={search}
                    onFocused={() => focused(page, `${page}-search`)}
                    style={styles.command}
                  >
                    <View style={styles.commandIcon}>
                      <MetroIcon name="search" size={42} />
                    </View>
                    <Copy style={styles.actionTitle}>{fr.search}</Copy>
                  </MetroTile>
                </View>
                {featured && (
                  <MediaCard
                    item={featured}
                    portrait
                    onPress={() => open(featured)}
                    onFocused={() => focused(page, featured.key)}
                  />
                )}
                {recommendations.map(item => (
                  <MediaCard
                    key={item.key}
                    item={item}
                    portrait
                    onPress={() => open(item)}
                    onFocused={() => focused(page, item.key)}
                  />
                ))}
                <MetroTile
                  id={`${page}-new`}
                  label={fr.newReleases}
                  onPress={() => collection(type)}
                  onFocused={() => focused(page, `${page}-new`)}
                  style={styles.newReleases}
                >
                  <View style={styles.commandIcon}>
                    <MetroIcon name="film" size={46} />
                  </View>
                  <Copy style={styles.actionTitle}>{fr.newReleases}</Copy>
                </MetroTile>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1 },
  mediaPage: { padding: 8 },
  heading: {
    fontSize: 22,
    fontWeight: '300',
    color: theme.colors.muted,
    height: 44,
  },
  mediaRow: { flexDirection: 'row', gap: 12 },
  commands: { width: 168, gap: 12 },
  command: { height: 165, backgroundColor: theme.colors.surfaceLight },
  commandIcon: { position: 'absolute', top: 24, left: 22 },
  newReleases: { width: 168, height: 342, backgroundColor: theme.colors.blue },
  actionTitle: {
    position: 'absolute',
    bottom: 18,
    left: 18,
    right: 12,
    fontSize: 21,
    fontWeight: '300',
  },
  add: { width: 230, height: 242, backgroundColor: theme.colors.blue },
  plus: {
    fontSize: 68,
    fontWeight: '200',
    position: 'absolute',
    top: 22,
    left: 24,
  },
  service: { width: 230, height: 242, backgroundColor: theme.colors.surface },
  serviceIcon: { position: 'absolute', top: 26, left: 24 },
  serviceName: {
    position: 'absolute',
    left: 20,
    right: 16,
    bottom: 56,
    fontSize: 25,
    fontWeight: '300',
  },
  status: {
    position: 'absolute',
    left: 20,
    bottom: 25,
    fontSize: 12,
    color: theme.colors.muted,
  },
});
