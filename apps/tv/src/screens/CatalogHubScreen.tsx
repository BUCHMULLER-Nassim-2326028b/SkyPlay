import React, { useEffect, useRef, useState } from 'react';
import {
  DeviceEventEmitter,
  findNodeHandle,
  ScrollView,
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
import {ArtworkScope} from '../components/Artwork';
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
export const firstService = (addons: InstalledAddon[], plugins: PluginInfo[]) => {
  const addon = addons.find(item => item.category === 'video');
  const plugin = plugins.find(item => item.manifest.capabilities.includes('catalog'));
  return addon ? `service-addon-${addon.id}` : plugin ? `service-${plugin.instanceId}` : 'catalog-add-service';
};

function ServiceShelf({addons, plugins, service, manage, focused}: {
  addons: InstalledAddon[]; plugins: PluginInfo[];
  service: (id: string, name: string) => void;
  manage: (id?: string, add?: boolean) => void;
  focused: (id: string) => void;
}) {
  const list = useRef<ScrollView>(null);
  const entries = [
    ...addons.filter(item => item.category === 'video').map(item => ({id: `service-addon-${item.id}`, source: item.id, name: item.name, enabled: !!item.enabled, builtin: false})),
    ...plugins.filter(item => item.manifest.capabilities.includes('catalog')).map(item => ({id: `service-${item.instanceId}`, source: item.instanceId, name: item.manifest.name, enabled: item.status === 'ready', builtin: true})),
  ];
  return <ScrollView ref={list} testID="service-shelf" style={styles.serviceViewport} contentContainerStyle={styles.serviceGrid} focusable={false} removeClippedSubviews={false}>
    {entries.map((item, index) => <MetroTile key={item.id} id={item.id} label={`${item.name}, ${item.enabled ? fr.serviceOpenCatalog : fr.serviceActivate}`}
      intent="content" onPress={() => item.enabled ? service(item.source, item.name) : manage(item.source)}
      onFocused={() => {focused(item.id); list.current?.scrollTo({y: Math.max(0, Math.floor(index / 4) - 1) * 174, animated: false});}}
      style={styles.service}>
      <View style={styles.serviceContent}><View style={styles.serviceHeading}><MetroIcon name="apps" size={32} /><Copy style={styles.serviceState}>{item.enabled ? fr.enabled : fr.disabled}</Copy></View>
      <Copy lines={1} style={styles.serviceName}>{item.name}</Copy>
      <Copy style={styles.serviceHint}>{item.builtin ? fr.builtIn : item.enabled ? fr.serviceOpenCatalog : fr.serviceActivate}</Copy></View>
    </MetroTile>)}
    <MetroTile id="catalog-add-service" label={fr.addService} style={styles.add} onPress={() => manage(undefined, true)} onFocused={() => {focused('catalog-add-service'); list.current?.scrollTo({y: Math.max(0, Math.floor(entries.length / 4) - 1) * 174, animated: false});}}>
      <View style={styles.serviceContent}><MetroIcon name="apps" size={32} />
      <Copy style={styles.serviceName}>{fr.addService}</Copy>
      <Copy style={styles.serviceHint}>{fr.serviceInstallHint}</Copy></View>
    </MetroTile>
  </ScrollView>;
}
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
  service,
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
  service: (id: string, name: string) => void;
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
    page === 'catalog-services' ? firstService(installedAddons, plugins) : `${page}-new`;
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
                <ServiceShelf addons={installedAddons} plugins={plugins} service={service} manage={manage} focused={id => focused(page, id)} />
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
            <ArtworkScope value={page === active ? true : Math.abs(CATALOG_PAGES.indexOf(page) - CATALOG_PAGES.indexOf(active)) === 1 ? 'preview' : false}><View style={styles.mediaPage}>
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
            </View></ArtworkScope>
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
  serviceViewport: {height: 364},
  serviceGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 6, paddingBottom: 12},
  add: {width: 260, height: 162, padding: 18, gap: 12, backgroundColor: theme.colors.blue},
  service: {width: 260, height: 162, padding: 18, gap: 12, backgroundColor: theme.colors.surface},
  serviceContent: {flex: 1, gap: 12},
  serviceHeading: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  serviceName: {fontSize: 24, fontWeight: '300'},
  serviceState: {fontSize: 13, color: theme.colors.muted},
  serviceHint: {fontSize: 13, color: theme.colors.muted},
});
