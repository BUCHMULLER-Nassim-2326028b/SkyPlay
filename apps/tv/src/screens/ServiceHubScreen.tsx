import React, { useEffect, useRef, useState } from 'react';
import {
  DeviceEventEmitter,
  findNodeHandle,
  StyleSheet,
  View,
  useTVEventHandler,
} from 'react-native';
import { HubPanorama, MetroIcon, MetroTile, theme } from '@skyplay/metro-ui';
import type { FocusNavigator, RailCameraHandle } from '@skyplay/metro-ui';
import type { CatalogItem, CatalogQuery } from '@skyplay/plugin-sdk';
import { usePagedCatalog } from '../addons/usePagedCatalog';
import { Copy, MediaCard } from '../components/Primitives';
import {ArtworkScope} from '../components/Artwork';
import { CategoryRailBar } from '../navigation/CategoryRailBar';
import { nativeCategoryBar } from '../navigation/NativeCategoryBar';
import type { HubPosition } from '../navigation/rail';
import type { CollectionType } from './collectionModel';
import { fr } from '../configuration/strings';

type Category = NonNullable<HubPosition['serviceCategory']>;
const allCategories: Category[] = ['series', 'movies', 'top', 'recent'];
const labels: Record<Category, string> = {
  series: fr.seriesPlural,
  movies: fr.movies,
  top: fr.catalogSorts.note,
  recent: fr.catalogSorts.recent,
};
export const serviceQuery = (category: Category): CatalogQuery => ({
  mediaType:
    category === 'movies'
      ? 'movie'
      : category === 'series'
      ? 'series'
      : undefined,
  sort:
    category === 'top' ? 'note' : category === 'recent' ? 'recent' : 'ajout',
});
export function ServiceHubScreen({
  id,
  position,
  items,
  enabled,
  navigator,
  open,
  genres,
  search,
  collection,
  manage,
  sorts,
}: {
  id: string;
  sorts?: string[];
  position: HubPosition;
  items: CatalogItem[];
  enabled: boolean;
  navigator: React.RefObject<FocusNavigator | null>;
  open: (item: CatalogItem) => void;
  genres: (type?: CollectionType) => void;
  search: () => void;
  collection: (type?: CollectionType, sort?: HubPosition['catalogSort']) => void;
  manage: () => void;
}) {
  const categories = React.useMemo(() => allCategories.filter(category => !sorts || category === 'series' || category === 'movies' || sorts.includes(category === 'top' ? 'note' : 'recent')), [sorts]);
  const [active, setActive] = useState<Category>(
    categories.includes(position.serviceCategory ?? 'series') ? position.serviceCategory ?? 'series' : 'series',
  );
  const [revision, setRevision] = useState(0);
  const camera = useRef<RailCameraHandle>(null);
  const bar = useRef<View>(null);
  const focusedBar = useRef(false);
  const pressed = useRef(new Set<string>());
  const entries = useRef<Record<string, string>>(position.serviceEntries ?? {});
  position.serviceEntries = entries.current;
  const seen = useRef(0);
  const pages = categories.map(category => `${id}-${category}`);
  const labelMap = Object.fromEntries(
    categories.map(category => [`${id}-${category}`, labels[category]]),
  );
  const choose = (category: Category) => {
    position.serviceCategory = category;
    setActive(category);
  };
  const state = useRef({ enabled, active });
  state.current = { enabled, active };
  useEffect(() => {
    const listener = DeviceEventEmitter.addListener(
      'skyplayCategoryChanged',
      (value: unknown) => {
        if (!state.current.enabled || !value || typeof value !== 'object')
          return;
        const event = value as Record<string, unknown>;
        const category = categories.find(
          item => event.group === `${id}-${item}`,
        );
        if (!category || typeof event.revision !== 'number' || event.revision <= seen.current) return;
        seen.current = event.revision;
        position.serviceCategory = category;
        setActive(category);
        setRevision(event.revision);
      },
    );
    return () => listener.remove();
  }, [id, position, categories]);
  const frame = (page: string) => {
    const category = categories.find(item => page === `${id}-${item}`);
    if (!category) return;
    const target = navigator.current?.target(
      entries.current[page] ?? `${page}-new`,
    );
    const tag = target ? findNodeHandle(target) : null;
    if (tag !== null) camera.current?.frameTarget(tag);
    choose(category);
  };
  useTVEventHandler(event => {
    if (nativeCategoryBar || !enabled || !focusedBar.current) return;
    if (event.eventKeyAction === 1 && pressed.current.delete(event.eventType))
      return;
    if (event.eventKeyAction === 0) pressed.current.add(event.eventType);
    if (event.eventType === 'down') {
      navigator.current?.request(
        entries.current[`${id}-${active}`] ?? `${id}-${active}-new`,
      );
      return;
    }
    const step =
      event.eventType === 'right' ? 1 : event.eventType === 'left' ? -1 : 0;
    const next = categories[categories.indexOf(active) + step];
    if (step && next) frame(`${id}-${next}`);
  });
  const target = navigator.current?.target(
    entries.current[`${id}-${active}`] ?? `${id}-${active}-new`,
  );
  return (
    <View style={styles.page} testID="service-landing">
      <CategoryRailBar
        testID="service-bar"
        pages={pages}
        labels={labelMap}
        active={`${id}-${active}`}
        barRef={bar}
        enabled={enabled}
        revision={revision}
        entryIds={pages.map(page => entries.current[page] ?? `${page}-new`)}
        nextFocusDown={target ? findNodeHandle(target) ?? undefined : undefined}
        onSelect={frame}
        onFocus={() => {
          focusedBar.current = true;
        }}
        onBlur={() => {
          focusedBar.current = false;
          pressed.current.clear();
        }}
      />
      <HubPanorama
        pages={pages}
        active={`${id}-${active}`}
        cameraRef={camera}
        pageHeight={440}
        renderPage={page => {
          const category = categories.find(item => page === `${id}-${item}`)!;
          return (
            <ArtworkScope value={category === active ? true : Math.abs(categories.indexOf(category) - categories.indexOf(active)) === 1 ? 'preview' : false}><ServicePage
              id={id}
              page={page}
              category={category}
              active={enabled && category === active}
              items={items}
              open={open}
              search={search}
              genres={genres}
              collection={collection}
              manage={manage}
              focused={tile => {
                focusedBar.current = false;
                entries.current[page] = tile;
                position.focusId = tile;
                choose(category);
              }}
            /></ArtworkScope>
          );
        }}
      />
    </View>
  );
}
function ServicePage({
  id,
  page,
  category,
  active,
  items,
  open,
  search,
  genres,
  collection,
  manage,
  focused,
}: {
  id: string;
  page: string;
  category: Category;
  active: boolean;
  items: CatalogItem[];
  open: (item: CatalogItem) => void;
  search: () => void;
  genres: (type?: CollectionType) => void;
  collection: (type?: CollectionType, sort?: HubPosition['catalogSort']) => void;
  manage: () => void;
  focused: (id: string) => void;
}) {
  const query = serviceQuery(category);
  const remote = usePagedCatalog(query, active, id, {start: 0, end: 3, lookahead: 0});
  const type =
    category === 'movies' || category === 'series' ? category : undefined;
  const local = items.filter(
    item =>
      item.instanceId === id &&
      (!query.mediaType || item.type === query.mediaType),
  );
  const posters = [...local, ...remote.items].slice(0, 3);
  return (
    <View style={styles.inner}>
      <Copy style={styles.heading}>
        {category === 'movies' || category === 'series'
          ? fr.catalogFeatured
          : labels[category]}
      </Copy>
      <View style={styles.row}>
        <View style={styles.commands}>
          <MetroTile
            id={`${page}-genres`}
            label={fr.genres}
            style={styles.command}
            onPress={() => genres(type)}
            onFocused={() => focused(`${page}-genres`)}
          >
            <View style={styles.commandBody}>
              <MetroIcon name="guide" size={40} />
              <Copy style={styles.label}>{fr.genres}</Copy>
            </View>
          </MetroTile>
          <MetroTile
            id={`${page}-search`}
            label={fr.search}
            style={styles.command}
            onPress={search}
            onFocused={() => focused(`${page}-search`)}
          >
            <View style={styles.commandBody}>
              <MetroIcon name="search" size={40} />
              <Copy style={styles.label}>{fr.search}</Copy>
            </View>
          </MetroTile>
        </View>
        {posters.map(item => (
          <MediaCard
            key={item.key}
            id={`${page}-${item.key}`}
            item={item}
            portrait
            onPress={() => open(item)}
            onFocused={() => focused(`${page}-${item.key}`)}
          />
        ))}
        <MetroTile
          id={`${page}-new`}
          label={fr.newReleases}
          style={styles.new}
          onPress={() => collection(type, category === 'top' ? 'note' : category === 'recent' ? 'recent' : 'ajout')}
          onFocused={() => focused(`${page}-new`)}
        >
          <View style={styles.commandBody}>
            <MetroIcon name="film" size={42} />
            <Copy style={styles.label}>{fr.newReleases}</Copy>
          </View>
        </MetroTile>
      </View>
      <View style={styles.footer}>
        <Copy style={styles.hint}>
          {remote.loading
            ? fr.addonBusy
            : remote.failed.length
            ? fr.addonError
            : ''}
        </Copy>
        <MetroTile
          id={`${page}-manage`}
          variant="control"
          label={fr.addonManageService}
          onPress={manage}
          onFocused={() => focused(`${page}-manage`)}
          style={styles.manage}
        >
          <Copy>{fr.addonManageService}</Copy>
        </MetroTile>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1 },
  inner: { padding: 8 },
  heading: {
    fontSize: 22,
    fontWeight: '300',
    height: 44,
    color: theme.colors.muted,
  },
  row: { flexDirection: 'row', gap: 12 },
  commands: { width: 168, gap: 12 },
  command: { height: 165, backgroundColor: theme.colors.surfaceLight },
  commandBody: { flex: 1, padding: 20, justifyContent: 'space-between' },
  label: { fontSize: 21, fontWeight: '300' },
  new: { width: 168, height: 342, backgroundColor: theme.colors.blue },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  hint: { fontSize: 13, color: theme.colors.muted },
  manage: { padding: 10 },
});
