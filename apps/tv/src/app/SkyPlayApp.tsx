import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  DeviceEventEmitter,
  StatusBar,
  StyleSheet,
  View,
  findNodeHandle,
  useTVEventHandler,
  useWindowDimensions,
} from 'react-native';
import {
  FocusScope,
  StartupEntrance,
  HubPanorama,
  MetroTile,
  MetroIcon,
  MotionProvider,
  Panorama,
  Turnstile,
  theme,
} from '@skyplay/metro-ui';
import type {
  FocusMemory,
  FocusNavigator,
  RailCameraHandle,
  TileRect,
} from '@skyplay/metro-ui';
import type { CatalogItem } from '@skyplay/plugin-sdk';
import { PluginManager } from '@skyplay/plugin-manager';
import { MockPlugin } from '@skyplay/mock-plugin';
import { Copy, common } from '../components/Primitives';
import { fr } from '../configuration/strings';
import { ScreenHeader } from '../components/ScreenHeader';
import type { Hub } from '../configuration/strings';
import { HomeScreen } from '../screens/HomeScreen';
import { LibraryScreen } from '../screens/LibraryScreen';
import { createLibraryState, libraryEntry } from '../screens/libraryModel';
import { CatalogResultsScreen } from '../screens/CatalogResultsScreen';
import { GenresScreen } from '../screens/GenresScreen';
import { genreCollections } from '../screens/collectionModel';
import { CollectionScreen } from '../screens/CollectionScreen';
import { collectionItems } from '../screens/collectionModel';
import type { CollectionType } from '../screens/collectionModel';
import { DiscoveryScreen } from '../screens/DiscoveryScreen';
import { CatalogHubScreen } from '../screens/CatalogHubScreen';
import type { CatalogCategory } from '../screens/CatalogHubScreen';
import { builtInServices } from './builtInServices';
import { DetailsScreen } from '../screens/DetailsScreen';
import { ExtensionsScreen } from '../screens/ExtensionsScreen';
import { LiveScreen } from '../screens/LiveScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { useCatalog } from './useCatalog';
import { HubBar } from '../navigation/HubBar';
import { GlobalNavigation } from '../navigation/GlobalNavigation';
import {
  nativeCategoryBar,
  parseCategorySelection,
} from '../navigation/NativeCategoryBar';
import type { CategorySelection } from '../navigation/NativeCategoryBar';
import { NativeTools, nativeToolNavigation } from '../navigation/NativeTools';
import { HUBS, HubRail, navigationEffect } from '../navigation/rail';
import type { FocusZone, HubPosition } from '../navigation/rail';
import { acceptsFocus } from '../navigation/focusIntent';
import type { FocusIntent } from '../navigation/focusIntent';

type Point = { x: number; y: number };
type Route = (
  | { kind: 'hub'; hub: Hub }
  | { kind: 'detail'; item: CatalogItem }
  | { kind: 'genres'; mediaType: CollectionType }
  | { kind: 'collection'; mediaType: CollectionType; genre?: string }
  | { kind: 'extensions'; tab?: 'installed' | 'available'; serviceId?: string }
  | { kind: 'guide' | 'settings' | 'catalog' | 'browse' }
) & { origin?: Point };
const hubs = HUBS;
const ToolsSurface = nativeToolNavigation ? NativeTools! : View;
const keyOfRoute = (route: Route) =>
  route.kind === 'hub'
    ? route.hub
    : route.kind === 'detail'
    ? 'detail-' + route.item.key
    : route.kind === 'genres'
    ? `genres-${route.mediaType}`
    : route.kind === 'collection'
    ? `collection-${route.mediaType}-${encodeURIComponent(route.genre ?? '')}`
    : route.kind;

function Clock() {
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  return (
    <View style={styles.clock}>
      <Copy style={styles.clockTime}>
        {time.toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
        })}
      </Copy>
      <Copy style={styles.clockDate}>
        {time.toLocaleDateString('fr-FR', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        })}
      </Copy>
    </View>
  );
}

export default function SkyPlayApp() {
  const [startupEntrance] = useState(() => new StartupEntrance('home'));
  const [manager] = useState(() => {
    const instance = new PluginManager();
    instance.register(new MockPlugin());
    return instance;
  });
  const { snapshot, recentItems, loading, plugins } = useCatalog(manager);
  const [routes, setRoutes] = useState<Route[]>([{ kind: 'hub', hub: 'home' }]);
  const [direction, setDirection] = useState(1);
  const [origin, setOrigin] = useState<Point>({ x: 576, y: 240 });
  const activationOrigin = useRef<Point | undefined>(undefined);
  const transitionCancel = useRef<(() => void) | null>(null);
  const contentRef = useRef<View>(null);
  const contentBounds = useRef<TileRect>({
    x: 0,
    y: 0,
    width: 1152,
    height: 490,
  });
  const [rail] = useState(() => new HubRail());
  const [searchRevision, setSearchRevision] = useState(0);
  const collectionPositions = useRef(new Map<string, HubPosition>());
  const [browsePosition] = useState<HubPosition>(() => ({
    genre: fr.all,
    query: '',
    scrollOffset: 0,
  }));
  const navigator = useRef<FocusNavigator | null>(null);
  const interaction = useRef(0);
  const barRef = useRef<View>(null);
  const menuButtonRef = useRef<View>(null);
  const searchButtonRef = useRef<View>(null);
  const settingsButtonRef = useRef<View>(null);
  const catalogBarRef = useRef<View>(null);
  const catalogBarFocused = useRef(false);
  const catalogEntries = useRef<Partial<Record<CatalogCategory, string>>>({});
  const [catalogCategory, setCatalogCategory] =
    useState<CatalogCategory>('catalog-movies');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuOpenRef = useRef(false);
  const menuReturn = useRef<{
    key: string;
    id: string;
    zone: FocusZone;
  } | null>(null);
  const closeMenuRef = useRef<() => void>(() => {});
  const toggleMenuRef = useRef<() => void>(() => {});
  const restoreTool = useRef<string | null>(null);
  const [focusLayer, setFocusLayer] = useState<FocusZone>('content');
  const [barRevision, setBarRevision] = useState(0);
  const barRevisionRef = useRef(0);
  const onNativeCategory = useRef<(selection: CategorySelection) => void>(
    () => {},
  );
  const pageNavigators = useRef(
    new Map(HUBS.map(page => [page, React.createRef<FocusNavigator>()])),
  );
  const cameraRef = useRef<RailCameraHandle>(null);
  const contentDestination = useRef<View | null>(null);
  const pendingFocus = useRef<FocusIntent | null>({
    group: 'home',
    zone: 'content',
    id: 'hero',
  });
  const barDestination = useRef<((tag?: number) => void) | null>(null);
  const setDownTarget = useCallback(
    (tag?: number) => barDestination.current?.(tag),
    [],
  );
  const [transition, setTransition] = useState<'panorama' | 'turnstile'>(
    'panorama',
  );
  const [favorites, setFavorites] = useState<Record<string, CatalogItem>>({});
  const [libraryState] = useState(createLibraryState);
  const [reduced, setReduced] = useState(false);
  const [debug, setDebug] = useState(false);
  const [focusedId, setFocusedId] = useState('hero');
  const memory = useRef<Record<string, string>>({}) as FocusMemory;
  const inputDirection = useRef('right');
  const { width, height } = useWindowDimensions();
  const scale = Math.min(width / 1280, height / 720);
  const route: Route = routes[routes.length - 1] ?? {
    kind: 'hub' as const,
    hub: 'home' as const,
  };
  const currentHub = [...routes].reverse().find(r => r.kind === 'hub');
  const hub = currentHub?.kind === 'hub' ? currentHub.hub : 'home';
  const routeKey = keyOfRoute(route);
  const activeRouteKey = useRef(routeKey);
  activeRouteKey.current = routeKey;
  const push = useCallback(
    (next: Route) => {
      startupEntrance.close();
      setFocusLayer('content');
      pendingFocus.current = {
        group: keyOfRoute(next),
        zone: 'content',
        id:
          next.kind === 'catalog'
            ? catalogEntries.current[catalogCategory] ??
              (catalogCategory === 'catalog-services'
                ? 'catalog-add-service'
                : `${catalogCategory}-new`)
            : undefined,
      };
      contentDestination.current = null;
      setDownTarget(undefined);
      barRef.current?.requestTVFocus?.();
      const source = activationOrigin.current;
      activationOrigin.current = undefined;
      setDirection(1);
      setTransition(
        navigationEffect(next.kind) === 'rotate' ? 'turnstile' : 'panorama',
      );
      if (source) {
        setOrigin(source);
      }
      setRoutes(old => [...old, { ...next, origin: source }]);
    },
    [setDownTarget, startupEntrance, catalogCategory],
  );
  const back = useCallback(() => {
    if (menuOpenRef.current) {
      closeMenuRef.current();
      return true;
    }
    if (transitionCancel.current) {
      transitionCancel.current();
      return true;
    }
    if (routes.length <= 1) {
      return false;
    }
    setDirection(-1);
    setFocusLayer('content');
    const previous = routes[routes.length - 2];
    pendingFocus.current = previous
      ? {
          group: keyOfRoute(previous),
          zone: 'content',
          id: memory.current[keyOfRoute(previous)],
        }
      : null;
    contentDestination.current = null;
    setDownTarget(undefined);
    barRef.current?.requestTVFocus?.();
    const outgoing = routes[routes.length - 1];
    const source = outgoing?.origin;
    setTransition(
      outgoing && navigationEffect(outgoing.kind) === 'rotate'
        ? 'turnstile'
        : 'panorama',
    );
    if (source) {
      setOrigin(source);
    }
    setRoutes(old => old.slice(0, -1));
    return true;
  }, [routes, setDownTarget]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', back);
    return () => sub.remove();
  }, [back]);
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('skyplayToggleNavigation', () =>
      toggleMenuRef.current(),
    );
    return () => sub.remove();
  }, []);
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(
      'skyplayCategoryChanged',
      (value: unknown) => {
        const selection = parseCategorySelection(value);
        if (selection) onNativeCategory.current(selection);
      },
    );
    return () => sub.remove();
  }, []);
  onNativeCategory.current = ({ group, revision }) => {
    if (revision <= barRevisionRef.current) return;
    barRevisionRef.current = revision;
    setBarRevision(revision);
    if (route.kind !== 'hub' || menuOpenRef.current) return;
    startupEntrance.close();
    pendingFocus.current = null;
    contentDestination.current = null;
    setDownTarget(undefined);
    setFocusLayer('bar');
    rail.focus(group, 'hub-bar', 'bar');
    // The native bar has already moved its label and camera. Only mirror state.
    setRoutes([{ kind: 'hub', hub: group }]);
  };
  useTVEventHandler(event => {
    if (event.eventType === 'menu' && event.eventKeyAction !== 0) {
      toggleMenuRef.current();
      return;
    }
    if (menuOpenRef.current) {
      return;
    }
    if (['up', 'down', 'left', 'right'].includes(event.eventType)) {
      inputDirection.current = event.eventType;
      interaction.current++;
    }
    if (route.kind !== 'hub' && rail.focused.zone !== 'bar') {
      rail.resetGesture();
      return;
    }
    if (
      rail.focused.zone === 'bar' &&
      !nativeCategoryBar &&
      (event.eventType === 'left' ||
        event.eventType === 'right' ||
        event.eventType === 'longLeft' ||
        event.eventType === 'longRight')
    ) {
      const directionKey = event.eventType.toLowerCase().includes('left')
        ? 'left'
        : 'right';
      const next = rail.key(directionKey, event.eventKeyAction, hub);
      if (next) {
        goHub(next, 'bar');
      }
    }
  });
  useEffect(() => {
    manager.list().forEach(plugin => {
      manager.setEnabled(plugin.instanceId, true);
    });
    return () => {
      manager.dispose();
    };
  }, [manager]);
  const extensions = () => push({ kind: 'extensions' });
  const open = (item: CatalogItem) => {
    push({ kind: 'detail', item });
  };
  const goHub = (next: Hub, zone: FocusZone = 'content') => {
    if (route.kind === 'hub' && next === hub) {
      return;
    }
    startupEntrance.close();
    setDirection(hubs.indexOf(next) >= hubs.indexOf(hub) ? 1 : -1);
    transitionCancel.current?.();
    activationOrigin.current = undefined;
    contentDestination.current = null;
    setFocusLayer(zone === 'bar' ? 'bar' : 'content');
    pendingFocus.current = {
      group: next,
      zone: zone === 'bar' ? 'bar' : 'content',
      id: memory.current[next] ?? rail.position(next).focusId,
    };
    setDownTarget(undefined);
    rail.focus(
      next,
      zone === 'bar' ? 'hub-bar' : rail.position(next).focusId ?? '',
      zone,
    );
    setTransition('panorama');
    setRoutes([{ kind: 'hub', hub: next }]);
    // Keep focus on a stable native node while the old page releases its tiles.
    barRef.current?.requestTVFocus?.();
  };
  const openSearch = () => {
    startupEntrance.close();
    setSearchRevision(value => value + 1);
    if (route.kind !== 'browse') push({ kind: 'browse' });
    setFocusLayer('content');
    pendingFocus.current = {
      group: 'browse',
      zone: 'content',
      id: 'explore-search',
    };
  };
  const openCatalog = (category: CatalogCategory) => {
    setCatalogCategory(category);
    push({ kind: 'catalog' });
    pendingFocus.current = {
      group: 'catalog',
      zone: 'content',
      id: catalogEntries.current[category] ?? `${category}-new`,
    };
  };
  const initialForHub = (page: Hub) => {
    if (page === 'home')
      return snapshot.items.length ? 'hero' : 'empty-extensions';
    if (page === 'live') return snapshot.channels[0]?.key ?? 'empty-extensions';
    if (page === 'explore') return snapshot.items[0]?.key ?? 'explore-services';
    return libraryEntry(Object.values(favorites), libraryState);
  };
  const initial =
    route.kind === 'detail'
      ? 'detail-primary'
      : route.kind === 'extensions'
      ? route.tab === 'available'
        ? 'extensions-available'
        : `toggle-${route.serviceId ?? plugins[0]?.instanceId}`
      : route.kind === 'settings'
      ? 'settings-motion'
      : route.kind === 'guide'
      ? snapshot.channels[0]?.key ?? 'empty-extensions'
      : route.kind === 'catalog'
      ? catalogCategory === 'catalog-services'
        ? 'catalog-add-service'
        : `${catalogCategory}-new`
      : route.kind === 'genres'
      ? genreCollections(snapshot.items, route.mediaType)[0]?.genre ??
        'empty-extensions'
      : route.kind === 'collection'
      ? collectionItems(snapshot.items, route.mediaType, route.genre)[0]?.key ??
        'empty-extensions'
      : route.kind === 'browse'
      ? 'explore-search'
      : initialForHub(hub);
  // A removed provider must not leave the preferred focus on a non-existent tile.
  if (
    !snapshot.items.length &&
    route.kind === 'hub' &&
    !loading &&
    hub !== 'library'
  ) {
    delete memory.current[routeKey];
  }
  const onFocused = (id: string) => {
    catalogBarFocused.current = false;
    if (activeRouteKey.current !== routeKey) {
      return;
    }
    const zone =
      id === 'header-search' || id === 'header-settings' || id === 'header-menu'
        ? 'tool'
        : 'content';
    pendingFocus.current = null;
    setFocusLayer(zone);
    rail.focus(hub, id, zone, route.kind === 'hub');
    if (debug) {
      setFocusedId(id);
    }
    updateContentDestination();
  };
  const allowFocus = (id: string) => {
    if (menuOpenRef.current) {
      return false;
    }
    if (activeRouteKey.current !== routeKey) {
      return false;
    }
    const tool =
      id === 'header-search' ||
      id === 'header-settings' ||
      id === 'header-menu';
    if (
      tool &&
      !nativeToolNavigation &&
      route.kind === 'hub' &&
      rail.focused.zone === 'content' &&
      !pendingFocus.current
    ) {
      // Tools are reached through the category bar, never as a lost-cell fallback.
      pageNavigators.current
        .get(rail.focused.hub)
        ?.current?.request(rail.focused.id);
      return false;
    }
    return acceptsFocus(
      pendingFocus.current,
      routeKey,
      id,
      tool ? 'tool' : 'content',
    );
  };
  const updateContentDestination = () => {
    if (menuOpenRef.current) {
      return;
    }
    const nav =
      route.kind === 'hub'
        ? pageNavigators.current.get(hub)?.current
        : navigator.current;
    if (activeRouteKey.current !== routeKey || nav?.group !== routeKey) {
      return;
    }
    const requested =
      pendingFocus.current?.zone === 'content'
        ? pendingFocus.current.id
        : undefined;
    const entry = nav.resolve(requested ?? memory.current[routeKey], initial);
    if (!entry) {
      if (initial === 'hub-bar' && pendingFocus.current?.group === routeKey) {
        pendingFocus.current = null;
        barRef.current?.requestTVFocus?.();
        rail.focus(hub, 'hub-bar', 'bar');
      }
      return;
    }
    const target = entry.target;
    if (contentDestination.current !== target) {
      contentDestination.current = target;
      const tag = findNodeHandle(target);
      setDownTarget(tag ?? undefined);
    }
    const intent = pendingFocus.current;
    if (
      !intent ||
      intent.group !== routeKey ||
      (route.kind === 'hub' && loading)
    ) {
      return;
    }
    if (intent.zone === 'bar') {
      const tag = findNodeHandle(target);
      if (tag !== null) {
        cameraRef.current?.frameTarget(tag);
      }
      pendingFocus.current = null;
      barRef.current?.requestTVFocus?.();
    } else {
      intent.id = entry.id;
      nav.request(entry.id);
    }
  };
  const updateDestination = useRef(updateContentDestination);
  updateDestination.current = updateContentDestination;
  useEffect(() => {
    updateDestination.current();
  }, [routeKey, loading, searchRevision]);
  const onWorldFocus = (page: Hub, id: string) => {
    pendingFocus.current = null;
    setFocusLayer('content');
    rail.focus(
      page,
      id,
      'content',
      !id.startsWith('genre-') &&
        !id.startsWith('type-') &&
        !id.startsWith('library-filter-') &&
        id !== 'explore-search',
    );
    if (debug) {
      setFocusedId(id);
    }
    if (page !== hub) {
      contentDestination.current = null;
      setDownTarget(undefined);
      setRoutes([{ kind: 'hub', hub: page }]);
    } else {
      updateDestination.current();
    }
  };
  const toolRef = (id: string) =>
    id === 'header-menu'
      ? menuButtonRef
      : id === 'header-search'
      ? searchButtonRef
      : settingsButtonRef;
  const openMenu = () => {
    transitionCancel.current?.();
    const nav =
      route.kind === 'hub'
        ? pageNavigators.current.get(hub)?.current
        : navigator.current;
    const current = rail.focused;
    const entry = nav?.resolve(current.id, memory.current[routeKey] ?? initial);
    menuReturn.current = {
      key: routeKey,
      zone:
        current.zone === 'bar' && route.kind === 'hub'
          ? 'bar'
          : current.zone === 'tool' && toolRef(current.id).current
          ? 'tool'
          : 'content',
      id:
        route.kind === 'catalog' && catalogBarFocused.current
          ? 'catalog-bar'
          : current.zone === 'tool' && toolRef(current.id).current
          ? current.id
          : entry?.id ?? initial,
    };
    pendingFocus.current = null;
    menuOpenRef.current = true;
    setMenuOpen(true);
  };
  const closeMenu = () => {
    const previous = menuReturn.current;
    menuReturn.current = null;
    if (previous?.key === routeKey) {
      if (previous.zone === 'tool' || previous.id === 'catalog-bar') {
        restoreTool.current = previous.id;
        setFocusLayer(previous.zone);
        pendingFocus.current = null;
      } else {
        pendingFocus.current = {
          group: routeKey,
          zone: previous.zone === 'bar' ? 'bar' : 'content',
          id: previous.id,
        };
      }
    }
    menuOpenRef.current = false;
    setMenuOpen(false);
  };
  closeMenuRef.current = closeMenu;
  toggleMenuRef.current = () => {
    menuOpenRef.current ? closeMenu() : openMenu();
  };
  useEffect(() => {
    if (!menuOpen && restoreTool.current) {
      const id = restoreTool.current;
      restoreTool.current = null;
      if (id === 'catalog-bar') {
        catalogBarRef.current?.requestTVFocus?.();
      } else {
        toolRef(id).current?.requestTVFocus?.();
      }
    }
  }, [menuOpen]);
  const menuSelect = (next: Hub) => {
    menuReturn.current = null;
    restoreTool.current = null;
    menuOpenRef.current = false;
    setMenuOpen(false);
    if (route.kind === 'hub' && next === hub) {
      setFocusLayer('content');
      pendingFocus.current = {
        group: hub,
        zone: 'content',
        id: memory.current[hub],
      };
    } else {
      goHub(next);
    }
  };
  const menuPush = (kind: 'search' | 'settings' | 'extensions') => {
    menuReturn.current = null;
    restoreTool.current = null;
    menuOpenRef.current = false;
    setMenuOpen(false);
    if (kind === 'search') openSearch();
    else push({ kind });
  };
  const activateFromTile = (_id: string, rect?: TileRect) => {
    const bounds = contentBounds.current;
    activationOrigin.current = rect
      ? {
          x: Math.max(
            0,
            Math.min(
              bounds.width / scale,
              (rect.x + rect.width / 2 - bounds.x) / scale,
            ),
          ),
          y: Math.max(
            0,
            Math.min(
              bounds.height / scale,
              (rect.y + rect.height / 2 - bounds.y) / scale,
            ),
          ),
        }
      : undefined;
  };
  let content: React.ReactNode;
  if (route.kind === 'detail') {
    const { item } = route;
    content = (
      <DetailsScreen
        item={item}
        favorite={!!favorites[item.key]}
        available={snapshot.items.some(i => i.key === item.key)}
        toggleFavorite={() =>
          setFavorites(old => {
            const next = { ...old };
            if (next[item.key]) {
              delete next[item.key];
            } else {
              next[item.key] = item;
            }
            return next;
          })
        }
      />
    );
  } else if (route.kind === 'extensions') {
    content = (
      <ExtensionsScreen
        manager={manager}
        plugins={plugins}
        initialTab={route.tab}
        initialId={route.serviceId}
        available={builtInServices.map(service => service.manifest)}
        add={async id => {
          const service = builtInServices.find(
            value => value.manifest.id === id,
          );
          if (!service) throw new Error('Unknown built-in service');
          if (!manager.list().some(value => value.manifest.id === id))
            manager.register(service.create());
          await manager.setEnabled(`${id}.default`, true);
          memory.current.extensions = `toggle-${id}.default`;
          if (activeRouteKey.current === 'extensions' && !menuOpenRef.current)
            pendingFocus.current = null;
        }}
      />
    );
  } else if (route.kind === 'settings') {
    content = (
      <SettingsScreen
        reduced={reduced}
        debug={debug}
        toggleMotion={() => setReduced(v => !v)}
        toggleDebug={() => setDebug(v => !v)}
        extensions={extensions}
      />
    );
  } else if (route.kind === 'guide') {
    content = (
      <LiveScreen channels={snapshot.channels} guide extensions={extensions} />
    );
  } else if (route.kind === 'catalog') {
    content = (
      <CatalogHubScreen
        items={snapshot.items}
        plugins={plugins}
        recentItems={recentItems}
        open={open}
        search={openSearch}
        genres={mediaType => push({ kind: 'genres', mediaType })}
        collection={(mediaType, genre) =>
          push({ kind: 'collection', mediaType, genre })
        }
        manage={(serviceId, add) =>
          push({
            kind: 'extensions',
            serviceId,
            tab: add ? 'available' : 'installed',
          })
        }
        active={catalogCategory}
        entries={catalogEntries}
        select={setCatalogCategory}
        memory={memory}
        navigator={navigator}
        barRef={catalogBarRef}
        onBarFocus={() => {
          catalogBarFocused.current = true;
          pendingFocus.current = null;
        }}
        enabled={!menuOpen}
      />
    );
  } else if (route.kind === 'genres') {
    let position = collectionPositions.current.get(routeKey);
    if (!position) {
      position = { genre: fr.all, query: '', scrollOffset: 0 };
      collectionPositions.current.set(routeKey, position);
    }
    content = (
      <GenresScreen
        items={snapshot.items}
        type={route.mediaType}
        position={position}
        choose={genre =>
          push({ kind: 'collection', mediaType: route.mediaType, genre })
        }
        services={extensions}
      />
    );
  } else if (route.kind === 'collection') {
    let position = collectionPositions.current.get(routeKey);
    if (!position) {
      position = { genre: route.genre ?? fr.all, query: '', scrollOffset: 0 };
      collectionPositions.current.set(routeKey, position);
    }
    content = (
      <CollectionScreen
        items={snapshot.items}
        type={route.mediaType}
        genre={route.genre}
        position={position}
        open={open}
        services={extensions}
      />
    );
  } else if (route.kind === 'browse') {
    content = (
      <CatalogResultsScreen
        items={snapshot.items}
        canInput={() =>
          activeRouteKey.current === 'browse' && !menuOpenRef.current
        }
        position={browsePosition}
        open={open}
        enabled={!menuOpen}
        restoreFocus={() => {
          pendingFocus.current = {
            group: 'browse',
            zone: 'content',
            id: 'explore-search',
          };
        }}
      />
    );
  } else {
    content = (
      <HubPanorama
        pages={HUBS}
        active={hub}
        cameraRef={cameraRef}
        renderPage={page => (
          <FocusScope
            memory={memory}
            group={page}
            initial={initialForHub(page)}
            direction={inputDirection}
            enabled={!menuOpen}
            nativeGeometry
            startupEntrance={startupEntrance}
            autoRestore={false}
            navigatorRef={pageNavigators.current.get(page)!}
            onGeometry={() => {
              if (page === hub) {
                updateDestination.current();
              }
            }}
            onFocus={id => onWorldFocus(page, id)}
            acceptFocus={id =>
              HUBS.some(value => value === activeRouteKey.current) &&
              acceptsFocus(pendingFocus.current, page, id, 'content')
            }
            transitionCancel={transitionCancel}
            onActivate={activateFromTile}
          >
            <View style={{ flex: 1 }}>{renderHub(page)}</View>
          </FocusScope>
        )}
      />
    );
  }

  const renderHub = (page: Hub) => {
    if (loading) {
      return (
        <View style={styles.loading}>
          <ActivityIndicator color={theme.colors.accent} size="large" />
          <Copy style={common.subtitle}>{fr.loading}</Copy>
        </View>
      );
    } else if (page === 'home') {
      return (
        <HomeScreen
          active={page === hub}
          items={snapshot.items}
          channels={snapshot.channels}
          open={open}
          extensions={extensions}
          guide={() => push({ kind: 'guide' })}
          live={() => goHub('live')}
          pluginCount={plugins.filter(p => p.status === 'ready').length}
          movies={() => openCatalog('catalog-movies')}
          series={() => openCatalog('catalog-series')}
          explore={() => goHub('explore')}
          search={() => openSearch()}
        />
      );
    } else if (page === 'live') {
      return (
        <LiveScreen
          channels={snapshot.channels}
          guide={false}
          extensions={extensions}
          onGuide={() => push({ kind: 'guide' })}
        />
      );
    } else if (page === 'explore') {
      return (
        <DiscoveryScreen
          items={snapshot.items}
          recentItems={recentItems}
          open={open}
          services={extensions}
          catalog={() => push({ kind: 'catalog' })}
        />
      );
    } else {
      return (
        <LibraryScreen
          items={Object.values(favorites)}
          activeItems={snapshot.items}
          state={libraryState}
          browse={() => goHub('explore')}
          restoreFocus={id => {
            pendingFocus.current = { group: 'library', zone: 'content', id };
          }}
          open={open}
        />
      );
    }
  };

  return (
    <View style={styles.viewport}>
      <StatusBar hidden />
      <MotionProvider reduced={reduced}>
        <View
          style={[
            styles.canvas,
            {
              left: (width - 1280) / 2,
              top: (height - 720) / 2,
              transform: [{ scale }],
            },
          ]}
        >
          <FocusScope
            memory={memory}
            group={routeKey}
            initial={initial}
            direction={inputDirection}
            enabled={!menuOpen}
            nativeGeometry
            onFocus={onFocused}
            acceptFocus={allowFocus}
            rail={false}
            autoRestore={false}
            interaction={interaction}
            navigatorRef={route.kind === 'hub' ? undefined : navigator}
            onGeometry={
              route.kind === 'hub' ? undefined : updateContentDestination
            }
            transitionCancel={transitionCancel}
            onActivate={activateFromTile}
          >
            <View
              style={styles.shell}
              pointerEvents={menuOpen ? 'none' : 'auto'}
              importantForAccessibility={
                menuOpen ? 'no-hide-descendants' : 'auto'
              }
            >
              {route.kind === 'hub' ? (
                <>
                  <View style={styles.header}>
                    <View style={styles.brand}>
                      <Copy style={styles.brandName}>skyplay</Copy>
                    </View>
                    <ToolsSurface
                      testID="header-tools"
                      style={styles.tools}
                      {...(nativeToolNavigation
                        ? { navigationEnabled: !menuOpen }
                        : {})}
                    >
                      <MetroTile
                        id="header-menu"
                        focusRef={menuButtonRef}
                        variant="text"
                        rememberFocus={false}
                        focusable={
                          nativeToolNavigation || focusLayer !== 'content'
                        }
                        label={fr.navigation}
                        onPress={openMenu}
                        style={styles.tool}
                      >
                        <View style={styles.toolContent}>
                          <MetroIcon name="menu" size={24} />
                          <Copy style={styles.toolLabel}>{fr.menu}</Copy>
                        </View>
                      </MetroTile>
                      <MetroTile
                        id="header-search"
                        focusRef={searchButtonRef}
                        focusable={
                          nativeToolNavigation || focusLayer !== 'content'
                        }
                        variant="text"
                        rememberFocus={false}
                        label={fr.search}
                        onPress={() => openSearch()}
                        style={styles.tool}
                      >
                        <View style={styles.toolContent}>
                          <MetroIcon name="search" size={24} />
                          <Copy style={styles.toolLabel}>
                            {fr.search.toLocaleLowerCase('fr')}
                          </Copy>
                        </View>
                      </MetroTile>
                      <MetroTile
                        id="header-settings"
                        focusRef={settingsButtonRef}
                        focusable={
                          nativeToolNavigation || focusLayer !== 'content'
                        }
                        variant="text"
                        rememberFocus={false}
                        label={fr.settings}
                        onPress={() => push({ kind: 'settings' })}
                        style={styles.tool}
                      >
                        <View style={styles.toolContent}>
                          <MetroIcon name="settings" size={24} />
                          <Copy style={styles.toolLabel}>
                            {fr.settings.toLocaleLowerCase('fr')}
                          </Copy>
                        </View>
                      </MetroTile>
                      <Clock />
                    </ToolsSurface>
                  </View>
                  <HubBar
                    enabled={!menuOpen}
                    active={hub}
                    revision={barRevision}
                    entryIds={HUBS.map(
                      page =>
                        memory.current[page] ??
                        rail.position(page).focusId ??
                        initialForHub(page),
                    )}
                    barRef={barRef}
                    preferred={initial === 'hub-bar'}
                    destinationRef={barDestination}
                    onSelect={next => goHub(next, 'bar')}
                    onFocus={() => {
                      if (
                        !acceptsFocus(
                          pendingFocus.current,
                          routeKey,
                          'hub-bar',
                          'bar',
                        )
                      ) {
                        return;
                      }
                      pendingFocus.current = null;
                      setFocusLayer('bar');
                      rail.focus(hub, 'hub-bar', 'bar');
                    }}
                  />
                </>
              ) : (
                <ScreenHeader
                  hasCategoryRail={route.kind === 'catalog'}
                  title={
                    route.kind === 'browse'
                      ? fr.search
                      : route.kind === 'detail'
                      ? route.item.title
                      : route.kind === 'catalog'
                      ? fr.exploreCatalog
                      : route.kind === 'genres'
                      ? fr.genres
                      : route.kind === 'collection'
                      ? route.genre ?? fr.newReleases
                      : route.kind === 'settings'
                      ? fr.settings
                      : route.kind === 'guide'
                      ? fr.guide
                      : fr.extensions
                  }
                  back={back}
                  menu={openMenu}
                  menuRef={menuButtonRef}
                  search={
                    route.kind === 'genres' || route.kind === 'collection'
                      ? openSearch
                      : undefined
                  }
                />
              )}
              <View
                ref={contentRef}
                style={styles.content}
                onLayout={() =>
                  contentRef.current?.measureInWindow(
                    (x, y, measuredWidth, measuredHeight) => {
                      contentBounds.current = {
                        x,
                        y,
                        width: measuredWidth,
                        height: measuredHeight,
                      };
                    },
                  )
                }
              >
                {route.kind === 'hub' ? (
                  content
                ) : transition === 'panorama' ? (
                  <Panorama key={routeKey} direction={direction}>
                    {content}
                  </Panorama>
                ) : (
                  <Turnstile
                    key={routeKey}
                    direction={direction}
                    origin={origin}
                  >
                    {content}
                  </Turnstile>
                )}
              </View>
            </View>
            {menuOpen && (
              <GlobalNavigation
                active={hub}
                close={closeMenu}
                select={menuSelect}
                search={() => menuPush('search')}
                settings={() => menuPush('settings')}
                services={() => menuPush('extensions')}
              />
            )}
            {debug && (
              <View pointerEvents="none" style={styles.debug}>
                <Copy style={{ fontSize: 13 }}>
                  Focus : {focusedId} · Groupe : {routeKey} · Direction :{' '}
                  {inputDirection.current}
                </Copy>
              </View>
            )}
          </FocusScope>
        </View>
      </MotionProvider>
    </View>
  );
}
const styles = StyleSheet.create({
  viewport: {
    flex: 1,
    backgroundColor: theme.colors.background,
    overflow: 'hidden',
  },
  canvas: {
    position: 'absolute',
    width: 1280,
    height: 720,
    backgroundColor: theme.colors.background,
  },
  shell: { flex: 1, paddingHorizontal: 48, paddingTop: 30, paddingBottom: 34 },
  header: {
    height: theme.layout.headerHeight,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandName: { fontSize: 28, fontWeight: '200', letterSpacing: -1 },
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.layout.commandGap,
  },
  tool: {
    height: theme.layout.commandHeight,
    minWidth: 44,
    justifyContent: 'center',
  },
  toolContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.layout.commandIconGap,
    paddingHorizontal: theme.layout.commandPadding,
  },
  toolLabel: { fontSize: 16, fontWeight: '300', lineHeight: 26 },
  clock: {
    alignItems: 'flex-end',
    minWidth: 112,
    paddingLeft: 24,
    marginLeft: 16,
    borderLeftWidth: 1,
    borderLeftColor: theme.colors.line,
  },
  clockTime: {
    fontSize: 28,
    fontWeight: '300',
    lineHeight: 30,
    fontVariant: ['tabular-nums'],
  },
  clockDate: { fontSize: 14, lineHeight: 14, color: theme.colors.dim },
  navigation: {
    flexDirection: 'row',
    gap: 28,
    marginTop: 24,
    marginBottom: 34,
    height: 62,
  },
  navItem: { height: 62, paddingHorizontal: 2 },
  navLabel: {
    fontSize: 36,
    fontWeight: '200',
    color: theme.colors.dim,
    paddingTop: 4,
    paddingBottom: 12,
  },
  navSelected: { color: theme.colors.text },
  content: { flex: 1 },
  backRow: { position: 'absolute', top: 171, right: 58, zIndex: 8 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 20 },
  debug: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: theme.colors.purple,
    padding: 5,
  },
});
