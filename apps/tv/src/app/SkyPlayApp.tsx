import {SystemStatusBar} from '../components/SystemStatusBar';
import {branding} from '../assets/branding';
import {ServiceHubScreen} from '../screens/ServiceHubScreen';
import {ArtworkScope} from '../components/Artwork';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  DeviceEventEmitter,
  Image,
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
  theme,
  playInterfaceSound,
  playCategorySound,
} from '@skyplay/metro-ui';
import type {
  FocusMemory,
  FocusNavigator,
  RailCameraHandle,
} from '@skyplay/metro-ui';
import type { CatalogItem } from '@skyplay/plugin-sdk';
import { PluginManager } from '@skyplay/plugin-manager';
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
import { CatalogHubScreen, firstService } from '../screens/CatalogHubScreen';
import type { CatalogCategory } from '../screens/CatalogHubScreen';
import { builtInServices } from './builtInServices';
import type {BuiltInService} from './builtInServices';
import {
  DetailBackdrop,
  DetailsScreen,
  SourcePicker,
} from '../screens/DetailsScreen';
import type { SourcePickerState } from '../screens/DetailsScreen';
import { ExtensionsScreen } from '../screens/ExtensionsScreen';
import { LiveScreen } from '../screens/LiveScreen';
import { SettingsScreen, type SettingsPageState } from '../screens/SettingsScreen';
import { useCatalog } from './useCatalog';
import { HubBar } from '../navigation/HubBar';
import { GlobalNavigation } from '../navigation/GlobalNavigation';
import { AddonsScreen } from '../screens/AddonsScreen';
import { addons as addonRuntime } from '../addons/client';
import {
  nativeCategoryBar,
  parseCategorySelection,
} from '../navigation/NativeCategoryBar';
import type { CategorySelection } from '../navigation/NativeCategoryBar';
import { NativeTools, nativeToolNavigation } from '../navigation/NativeTools';
import { HUBS, HubRail } from '../navigation/rail';
import type { FocusZone, HubPosition } from '../navigation/rail';
import { acceptsFocus } from '../navigation/focusIntent';
import {TVLandingScreen} from '../screens/TVLandingScreen';
import {TVScreen, createTVPosition} from '../screens/TVScreen';
import {TVSourceManager} from '../components/TVSourceManager';
import {coreTV} from '../tv/core';
import type { FocusIntent } from '../navigation/focusIntent';

type Route =
  | { kind: 'hub'; hub: Hub }
  | { kind: 'detail'; item: CatalogItem }
  | { kind: 'guide'; channelKey?: string }
  | { kind: 'tv' }
  | { kind: 'tv-sources' }
  | { kind: 'genres'; mediaType?: CollectionType; serviceId?: string; name?: string }
  | { kind: 'collection'; mediaType: CollectionType; genre?: string }
  | { kind: 'service'; serviceId: string; name: string }
  | { kind: 'extensions'; tab?: 'installed' | 'available'; serviceId?: string }
  | { kind: 'service-list'; serviceId: string; name: string; mediaType?: CollectionType; genre?: string; sort?: 'ajout' | 'recent' | 'note' | 'titre' }
  | { kind: 'browse'; serviceId?: string; name?: string }
  | { kind: 'settings' | 'catalog' | 'addons' };
const hubs = HUBS;
const ToolsSurface = nativeToolNavigation ? NativeTools! : View;
const keyOfRoute = (route: Route) =>
  route.kind === 'hub'
    ? route.hub
    : route.kind === 'detail'
    ? 'detail-' + route.item.key
    : route.kind === 'genres'
    ? `genres-${route.mediaType ?? 'all'}${route.serviceId ? '-' + route.serviceId : ''}`
    : route.kind === 'collection'
    ? `collection-${route.mediaType}-${encodeURIComponent(route.genre ?? '')}`
    : route.kind === 'service-list' ? `service-list-${route.serviceId}-${route.mediaType ?? 'all'}-${route.genre ?? ''}-${route.sort ?? 'ajout'}`
    : route.kind === 'browse' && route.serviceId ? `browse-${route.serviceId}`
    : route.kind === 'service' ? `service-${route.serviceId}` : route.kind;

function Clock() {
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  return (
    <View style={styles.clock}>
      <Copy lines={1} style={styles.clockTime}>
        {time.toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
        })}
      </Copy>
      <Copy lines={1} style={styles.clockDate}>
        {time.toLocaleDateString('fr-FR', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        })}
      </Copy>
    </View>
  );
}

export default function SkyPlayApp({services = builtInServices}: {services?: BuiltInService[]} = {}) {
  const [manager] = useState(() => {
    const instance = new PluginManager();
    services.forEach(service => instance.register(service.create()));
    return instance;
  });
  const [routes, setRoutes] = useState<Route[]>([{ kind: 'hub', hub: 'home' }]);
  const {
    snapshot,
    recentItems,
    loading,
    plugins,
    enabledAddonIds,
    installedAddons,
  } = useCatalog(manager, routes[routes.length - 1]?.kind === 'hub');
  const serviceEntry = firstService(installedAddons, plugins);
  const [startupEntrance] = useState(() => new StartupEntrance('home'));
  const [direction, setDirection] = useState(1);
  const [hasOpenedScreen, setHasOpenedScreen] = useState(false);
  const detailBackRef = useRef<(() => boolean) | null>(null);
  const tvBackRef = useRef<(() => boolean) | null>(null);
  const tvSourcePickerRef = useRef<(() => void) | null>(null);
  const tvPosition = useRef(createTVPosition());
  const [detailPicker, setDetailPicker] = useState<SourcePickerState | null>(
    null,
  );
  const [rail] = useState(() => new HubRail());
  const [searchRevision, setSearchRevision] = useState(0);
  const settingsPosition = useRef<SettingsPageState>({section: 'general'});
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
      setHasOpenedScreen(true);
      startupEntrance.close();
      setFocusLayer('content');
      pendingFocus.current = {
        group: keyOfRoute(next),
        zone: 'content',
        id:
          next.kind === 'tv'
            ? memory.current.tv ?? 'tv-view-rail'
            : next.kind === 'guide'
            ? next.channelKey
            : next.kind === 'catalog'
            ? catalogEntries.current[catalogCategory] ??
              (catalogCategory === 'catalog-services'
                ? serviceEntry
                : `${catalogCategory}-new`)
            : undefined,
      };
      contentDestination.current = null;
      setDownTarget(undefined);
      barRef.current?.requestTVFocus?.();
      setDirection(1);
      setRoutes(old => [...old, next]);
    },
    [setDownTarget, startupEntrance, catalogCategory, serviceEntry],
  );
  const back = useCallback(() => {
    if (menuOpenRef.current) {
      closeMenuRef.current();
      return true;
    }
    if (detailBackRef.current?.()) {
      return true;
    }
    if (tvBackRef.current?.()) return true;
    if (routes.length <= 1) {
      return false;
    }
    playInterfaceSound('back');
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
        playCategorySound(hubs.indexOf(hub), hubs.indexOf(next));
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
    // Explicit navigation supersedes queued native category acknowledgements.
    barRevisionRef.current += 1;
    setBarRevision(barRevisionRef.current);
    setDirection(hubs.indexOf(next) >= hubs.indexOf(hub) ? 1 : -1);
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
  const initialForHub = (page: Hub) => {
    if (page === 'home')
      return snapshot.items.length ? 'hero' : snapshot.channels.length ? 'home-program' : 'empty-extensions';
    if (page === 'live') return 'tv-entry';
    if (page === 'explore') return snapshot.items[0]?.key ?? 'explore-services';
    return libraryEntry(Object.values(favorites), libraryState);
  };
  const initial =
    route.kind === 'detail'
      ? 'detail-primary'
      : route.kind === 'addons'
      ? installedAddons.length ? 'addon-toggle' : 'addon-import'
      : route.kind === 'extensions'
      ? route.tab === 'available'
        ? 'extensions-available'
        : route.serviceId &&
          installedAddons.some(addon => addon.id === route.serviceId)
        ? `toggle-addon-${route.serviceId}`
        : route.serviceId
        ? `toggle-${route.serviceId}`
        : installedAddons[0]
        ? `toggle-addon-${installedAddons[0].id}`
        : `toggle-${plugins[0]?.instanceId}`
      : route.kind === 'settings'
      ? 'settings-motion'
      : route.kind === 'guide'
      ? snapshot.channels.find(channel => channel.key === route.channelKey)
          ?.key ??
        snapshot.channels[0]?.key ??
        'empty-extensions'
      : route.kind === 'tv'
      ? memory.current.tv ?? tvPosition.current.focus ?? 'tv-view-rail'
      : route.kind === 'tv-sources' ? 'tv-source-add-m3u'
      : route.kind === 'catalog'
      ? catalogCategory === 'catalog-services'
        ? serviceEntry
        : `${catalogCategory}-new`
      : route.kind === 'genres'
      ? genreCollections(snapshot.items, route.mediaType ?? 'series')[0]?.genre ??
        'empty-extensions'
      : route.kind === 'service' ? collectionPositions.current.get(routeKey)?.focusId ?? `${route.serviceId}-${collectionPositions.current.get(routeKey)?.serviceCategory ?? 'series'}-new`
      : route.kind === 'service-list' ? `service-type-${route.mediaType ?? 'all'}`
      : route.kind === 'collection'
      ? collectionItems(snapshot.items, route.mediaType, route.genre)[0]?.key ??
        'empty-extensions'
      : route.kind === 'browse'
      ? 'explore-search'
      : initialForHub(hub);
  // A removed provider must not leave the preferred focus on a non-existent tile.
  if (
    !snapshot.items.length &&
    !((hub === 'home' || hub === 'live') && snapshot.channels.length) &&
    route.kind === 'hub' &&
    !loading &&
    hub !== 'library'
  ) {
    delete memory.current[routeKey];
  }
  if (
    route.kind === 'hub' &&
    hub === 'home' &&
    !loading &&
    pendingFocus.current?.group === routeKey &&
    pendingFocus.current.zone === 'content' &&
    ['hero', 'home-program', 'empty-extensions'].includes(pendingFocus.current.id ?? '')
  ) {
    // Providers can finish initialization after the first empty render.
    pendingFocus.current.id = initialForHub(hub);
  }
  const onFocused = (id: string) => {
    catalogBarFocused.current = false;
    if (activeRouteKey.current !== routeKey) {
      return;
    }
    if (
      route.kind === 'tv' &&
      id !== 'header-back' &&
      id !== 'header-menu' &&
      id !== 'tv-source-picker'
    ) {
      tvPosition.current.focus = id;
      (tvPosition.current.focusByView ??= {})[tvPosition.current.view] = id;
    }
    const zone =
      id === 'header-menu'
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
  const toolRef = (_id: string) => menuButtonRef;
  const openMenu = () => {
    playInterfaceSound('select');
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
    if (!menuOpenRef.current) return;
    playInterfaceSound('back');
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
  const restoreRouteFocus = useCallback((id: string) => {
    const group = activeRouteKey.current;
    memory.current[group] = id;
    pendingFocus.current = {
      group,
      zone: 'content',
      id,
    };
    navigator.current?.request(id);
  }, []);
  let content: React.ReactNode;
  if (route.kind === 'detail') {
    const { item } = route;
    content = (
      <DetailsScreen
        item={item}
        favorite={!!favorites[item.key]}
        available={item.addonId ? enabledAddonIds.includes(item.addonId) : snapshot.items.some(i => i.key === item.key)}
        onSourcePickerChange={setDetailPicker}
        onRestoreFocus={restoreRouteFocus}
        backHandlerRef={detailBackRef}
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
  } else if (route.kind === 'addons') {
    content = (
      <AddonsScreen
        restoreFocus={restoreRouteFocus}
        onOpenCatalog={serviceId => {if (installedAddons.find(addon => addon.id === serviceId)?.category === 'live-tv') {tvPosition.current.providerId = serviceId; push({kind: 'tv'});} else push({kind: 'service', serviceId, name: installedAddons.find(addon => addon.id === serviceId)?.name ?? plugins.find(plugin => plugin.instanceId === serviceId)?.manifest.name ?? fr.videoServices});}}
      />
    );
  } else if (route.kind === 'extensions') {
    content = (
      <ExtensionsScreen
        openAddons={() => push({ kind: 'addons' })}
        manager={manager}
        plugins={plugins}
        installedAddons={installedAddons}
        setAddonEnabled={addonRuntime.enable}
        openAddonCatalog={serviceId => {const plugin = plugins.find(value => value.instanceId === serviceId); const addon = installedAddons.find(value => value.id === serviceId); if (addon?.category === 'live-tv' || (plugin?.manifest.capabilities.includes('live-tv') && !plugin.manifest.capabilities.includes('catalog'))) {tvPosition.current.providerId = addon?.id; push({kind: 'tv'});} else push({kind: 'service', serviceId, name: addon?.name ?? plugin?.manifest.name ?? fr.videoServices});}}
        initialTab={route.tab}
        initialId={route.serviceId}
        available={services.map(service => service.manifest)}
        add={async id => {
          const service = services.find(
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
        position={settingsPosition.current}
        reduced={reduced}
        debug={debug}
        toggleMotion={() => setReduced(v => !v)}
        toggleDebug={() => setDebug(v => !v)}
        extensions={extensions}
        television={() => push({kind: 'tv-sources'})}
      />
    );
  } else if (route.kind === 'tv-sources') {
    content = <TVSourceManager addonId={coreTV.id} backRef={tvBackRef} close={back} />;
  } else if (route.kind === 'tv') {
    content = (
      <TVScreen
        headerInset={30 + theme.layout.headerHeight + theme.layout.headerContentGap}
        position={tvPosition.current}
        services={() => push({kind: 'tv-sources'})}
        restoreFocus={restoreRouteFocus}
        backHandlerRef={tvBackRef}
        sourcePickerRef={tvSourcePickerRef}
        navigator={navigator}
        initialFocus={initial}
        onRailFocus={() => {
          if (activeRouteKey.current !== 'tv') return;
          memory.current.tv = 'tv-view-rail';
          pendingFocus.current = null;
          setFocusLayer('content');
        }}
        enabled={!menuOpen}
      />
    );
  } else if (route.kind === 'guide') {
    content = (
      <LiveScreen channels={snapshot.channels} guide initialChannelKey={route.channelKey} extensions={extensions} />
    );
  } else if (route.kind === 'catalog') {
    content = (
      <CatalogHubScreen
        items={snapshot.items}
        plugins={plugins}
        installedAddons={installedAddons}
        recentItems={recentItems}
        open={open}
        search={openSearch}
        genres={mediaType => push({ kind: 'genres', mediaType })}
        collection={(mediaType, genre) =>
          push({ kind: 'collection', mediaType, genre })
        }
        service={(serviceId, name) => push({kind: 'service', serviceId, name})}
        manage={(serviceId, add) =>
          add ? push({kind: 'addons'}) : push({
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
        type={route.mediaType ?? 'series'}
        serviceId={route.serviceId}
        serviceName={route.name}
        position={position}
        choose={genre =>
          route.serviceId ? push({kind: 'service-list', serviceId: route.serviceId, name: route.name ?? fr.videoServices, mediaType: route.mediaType, genre, sort: 'titre'}) : push({ kind: 'collection', mediaType: route.mediaType ?? 'series', genre })
        }
        services={extensions}
      />
    );
  } else if (route.kind === 'service') {
    let position = collectionPositions.current.get(routeKey);
    if (!position) {position = {genre: fr.all, query: '', scrollOffset: 0}; collectionPositions.current.set(routeKey, position);}
    const id = route.serviceId; const name = route.name;
    content = <ServiceHubScreen sorts={installedAddons.find(addon => addon.id === id)?.catalogueSnapshot?.sorts} id={id} position={position} items={snapshot.items} enabled={!menuOpen} navigator={navigator} open={open}
      genres={mediaType => push({kind: 'genres', serviceId: id, name, mediaType})}
      search={() => push({kind: 'browse', serviceId: id, name})}
      collection={(mediaType, sort) => push({kind: 'service-list', serviceId: id, name, mediaType, sort})}
      manage={() => push({kind: 'extensions', serviceId: id})} />;
  } else if (route.kind === 'collection' || route.kind === 'service-list') {
    let position = collectionPositions.current.get(routeKey);
    if (!position) {
      position = {genre: route.genre ?? fr.all, query: '', scrollOffset: 0, ...(route.kind === 'service-list' ? {catalogSort: route.sort} : {})};
      collectionPositions.current.set(routeKey, position);
    }
    content = <CollectionScreen sorts={route.kind === 'service-list' ? installedAddons.find(addon => addon.id === route.serviceId)?.catalogueSnapshot?.sorts : undefined} items={snapshot.items} type={route.mediaType} genre={route.genre}
      serviceId={route.kind === 'service-list' ? route.serviceId : undefined}
      serviceName={route.kind === 'service-list' ? route.name : undefined}
      position={position} open={open} services={() => route.kind === 'service-list' ? push({kind: 'extensions', serviceId: route.serviceId}) : extensions()} />;
  } else if (route.kind === 'browse') {
    let searchPosition = browsePosition;
    if (route.serviceId) {
      const saved = collectionPositions.current.get(routeKey) ?? {genre: fr.all, query: '', scrollOffset: 0};
      collectionPositions.current.set(routeKey, saved);
      searchPosition = saved;
    }
    content = (
      <CatalogResultsScreen
        items={snapshot.items}
        canInput={() =>
          activeRouteKey.current === routeKey && !menuOpenRef.current
        }
        position={searchPosition}
        serviceId={route.serviceId}
        open={open}
        enabled={!menuOpen}
        restoreFocus={() => {
          pendingFocus.current = {
            group: routeKey,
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
          >
            <ArtworkScope value={page === hub ? true : Math.abs(HUBS.indexOf(page) - HUBS.indexOf(hub)) === 1 ? 'preview' : false}><View style={{ flex: 1 }}>{renderHub(page)}</View></ArtworkScope>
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
          guide={channel => push({ kind: 'guide', channelKey: channel.key })}
        />
      );
    } else if (page === 'live') {
      return (
        <TVLandingScreen open={() => push({kind: 'tv'})} />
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
          enabledAddonIds={enabledAddonIds}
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
          {route.kind === 'detail' && (
            <DetailBackdrop key={routeKey} artwork={route.item.artwork} />
          )}
          <FocusScope
            memory={memory}
            group={routeKey}
            initial={initial}
            direction={inputDirection}
            enabled={!menuOpen && !detailPicker}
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
          >
            <View
              style={[
                styles.shell,
                route.kind === 'tv' && styles.tvShell,
              ]}
              pointerEvents={menuOpen || detailPicker ? 'none' : 'auto'}
              importantForAccessibility={
                menuOpen || detailPicker ? 'no-hide-descendants' : 'auto'
              }
            >
              {route.kind === 'hub' ? (
                <>
                  <View style={styles.header}>
                    <View style={styles.brand} accessible accessibilityRole="image" accessibilityLabel={fr.appName} focusable={false}>
                      <Image
                        source={branding.wordmarkWhite}
                        resizeMode="contain"
                        fadeDuration={0}
                        accessible={false}
                        style={styles.brandLogo}
                      />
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
                        sound={false}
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
                          <Copy style={styles.toolLabel}>{fr.navigation}</Copy>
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
                  overVideo={route.kind === 'tv'}
                  style={
                    route.kind === 'tv' ? styles.tvHeaderOverlay : undefined
                  }
                  hasCategoryRail={route.kind === 'catalog' || route.kind === 'service'}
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
                      : route.kind === 'service' || route.kind === 'service-list'
                      ? route.name
                      : route.kind === 'settings'
                      ? fr.settings
                      : route.kind === 'guide'
                      ? fr.guide
                      : route.kind === 'tv' ? fr.television
                      : route.kind === 'tv-sources' ? fr.tvLists
                      : fr.extensions
                  }
                  back={back}
                  menu={openMenu}
                  menuRef={menuButtonRef}
                  sourcePicker={
                    route.kind === 'tv'
                      ? () => tvSourcePickerRef.current?.()
                      : undefined
                  }
                  search={
                    route.kind === 'genres' || route.kind === 'collection'
                      ? openSearch
                      : undefined
                  }
                />
              )}
              <View style={styles.content}>
                <Panorama
                  key={route.kind === 'hub' ? 'dashboard' : routeKey}
                  direction={direction}
                  animate={hasOpenedScreen}
                  duration={theme.motion.panel}
                  fade={route.kind !== 'tv'}
                >
                  {content}
                </Panorama>
              </View>
            </View>
            {detailPicker && (
              <SourcePicker {...detailPicker} enabled={!menuOpen} />
            )}
            {menuOpen && (
              <GlobalNavigation
                active={hub}
                overVideo={route.kind === 'tv'}
                close={closeMenu}
                select={menuSelect}
                search={() => menuPush('search')}
                settings={() => menuPush('settings')}
                services={() => menuPush('extensions')}
              />
            )}
            <SystemStatusBar />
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
  tvShell: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  tvHeaderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 2,
    elevation: 2,
    height: 30 + theme.layout.headerHeight + theme.layout.headerContentGap,
    marginBottom: 0,
    paddingTop: 30,
    paddingBottom: theme.layout.headerContentGap,
    paddingHorizontal: 48,
  },
  header: {
    height: theme.layout.headerHeight,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandLogo: { width: 116, height: 32 },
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
    paddingLeft: 32,
    marginLeft: 8,
    gap: 4,
  },
  clockTime: {
    fontSize: 36,
    fontWeight: '200',
    lineHeight: 40,
    fontVariant: ['tabular-nums'],
  },
  clockDate: { fontSize: 13, lineHeight: 18, fontWeight: '300', color: theme.colors.dim, textAlign: 'right' },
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
