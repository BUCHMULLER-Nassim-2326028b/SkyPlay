import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  DeviceEventEmitter,
  StatusBar,
  StyleSheet,
  TextInput,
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
import { Button, Copy, common } from '../components/Primitives';
import { fr } from '../configuration/strings';
import type { Hub } from '../configuration/strings';
import { HomeScreen } from '../screens/HomeScreen';
import { CatalogScreen } from '../screens/CatalogScreen';
import { CategoryHubScreen } from '../screens/CategoryHubScreen';
import type { MediaCategory } from '../screens/categoryHub';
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
  | { kind: 'collection'; category: MediaCategory }
  | { kind: 'extensions' | 'guide' | 'settings' | 'search' }
) & { origin?: Point };
const hubs = HUBS;
const ToolsSurface = nativeToolNavigation ? NativeTools! : View;
const keyOfRoute = (route: Route) =>
  route.kind === 'hub'
    ? route.hub
    : route.kind === 'collection'
    ? `collection-${route.category}`
    : route.kind === 'detail'
    ? 'detail-' + route.item.key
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
  const { snapshot, loading, plugins } = useCatalog(manager);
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
  const collectionPositions = useRef<Record<MediaCategory, HubPosition>>({
    movies: { genre: fr.all, query: '', scrollOffset: 0 },
    series: { genre: fr.all, query: '', scrollOffset: 0 },
  });
  const navigator = useRef<FocusNavigator | null>(null);
  const interaction = useRef(0);
  const barRef = useRef<View>(null);
  const menuButtonRef = useRef<View>(null);
  const searchButtonRef = useRef<View>(null);
  const settingsButtonRef = useRef<View>(null);
  const searchInputRef = useRef<TextInput>(null);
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
      pendingFocus.current = { group: keyOfRoute(next), zone: 'content' };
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
    [setDownTarget, startupEntrance],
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
  const initialForHub = (page: Hub) =>
    page === 'live'
      ? snapshot.channels[0]?.key ?? 'empty-extensions'
      : page === 'home'
      ? snapshot.items.length
        ? 'hero'
        : 'empty-extensions'
      : page === 'catalog'
      ? 'catalog-extensions'
      : page === 'library' && Object.keys(favorites).length === 0
      ? 'library-browse'
      : (page === 'library'
          ? Object.values(favorites)[0]?.key
          : snapshot.items.find(item =>
              page === 'movies'
                ? item.type === 'movie'
                : item.type === 'series',
            )?.key) ?? `${page}-services`;
  const initial =
    route.kind === 'detail'
      ? 'detail-primary'
      : route.kind === 'extensions'
      ? `toggle-${plugins[0]?.instanceId}`
      : route.kind === 'settings'
      ? 'settings-motion'
      : route.kind === 'search'
      ? 'header-back'
      : route.kind === 'collection'
      ? snapshot.items.find(
          item =>
            item.type === (route.category === 'movies' ? 'movie' : 'series'),
        )?.key ?? 'empty-extensions'
      : route.kind === 'guide'
      ? snapshot.channels[0]?.key ?? 'empty-extensions'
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
  }, [routeKey, loading]);
  const onWorldFocus = (page: Hub, id: string) => {
    pendingFocus.current = null;
    setFocusLayer('content');
    rail.focus(page, id, 'content', !id.startsWith('genre-'));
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
        current.id === 'search-input' && route.kind === 'search'
          ? 'search-input'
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
      if (previous.zone === 'tool' || previous.id === 'search-input') {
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
  toggleMenuRef.current = () =>
    menuOpenRef.current ? closeMenu() : openMenu();
  useEffect(() => {
    if (!menuOpen && restoreTool.current) {
      const id = restoreTool.current;
      restoreTool.current = null;
      if (id === 'search-input') {
        searchInputRef.current?.focus();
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
  const menuPush = (kind: 'search' | 'settings') => {
    menuReturn.current = null;
    restoreTool.current = null;
    menuOpenRef.current = false;
    setMenuOpen(false);
    push({ kind });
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
    content = <ExtensionsScreen manager={manager} plugins={plugins} />;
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
  } else if (route.kind === 'collection') {
    content = (
      <CatalogScreen
        items={snapshot.items}
        mode={route.category}
        position={collectionPositions.current[route.category]}
        restoreFocus={() => {
          pendingFocus.current = { group: routeKey, zone: 'content' };
        }}
        open={open}
        extensions={extensions}
      />
    );
  } else if (route.kind === 'search') {
    content = (
      <CatalogScreen
        items={snapshot.items}
        mode="search"
        inputRef={searchInputRef}
        enabled={!menuOpen}
        onSearchFocus={() => {
          if (!menuOpenRef.current) {
            pendingFocus.current = null;
            rail.focus(hub, 'search-input', 'content', false);
          }
        }}
        open={open}
        extensions={extensions}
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
          movies={() => goHub('movies')}
          series={() => goHub('series')}
          catalog={() => goHub('catalog')}
          search={() => push({ kind: 'search' })}
        />
      );
    } else if (page === 'live') {
      return (
        <LiveScreen
          channels={snapshot.channels}
          guide={false}
          extensions={extensions}
        />
      );
    } else if (page === 'movies' || page === 'series') {
      return (
        <CategoryHubScreen
          items={snapshot.items}
          category={page}
          open={open}
          services={extensions}
          catalog={() => push({ kind: 'collection', category: page })}
        />
      );
    } else {
      return (
        <CatalogScreen
          items={page === 'library' ? Object.values(favorites) : snapshot.items}
          mode={page}
          browse={() => goHub('catalog')}
          restoreFocus={() => {
            pendingFocus.current = { group: page, zone: 'content' };
          }}
          position={rail.position(page)}
          open={open}
          extensions={extensions}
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
                        onPress={() => push({ kind: 'search' })}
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
                        '',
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
                <View style={styles.screenHeader}>
                  <Button
                    id="header-back"
                    title={fr.back}
                    onPress={back}
                    style={{ height: 40, minWidth: 100 }}
                  />
                  <MetroTile
                    id="header-menu"
                    focusRef={menuButtonRef}
                    variant="text"
                    rememberFocus={false}
                    label={fr.navigation}
                    onPress={openMenu}
                    style={styles.tool}
                  >
                    <View style={styles.toolContent}>
                      <MetroIcon name="menu" size={24} />
                      <Copy style={styles.toolLabel}>{fr.menu}</Copy>
                    </View>
                  </MetroTile>
                </View>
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
  screenHeader: {
    height: 46,
    marginBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  header: {
    height: 46,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandName: { fontSize: 30, fontWeight: '200', letterSpacing: -1 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tool: { height: 44, minWidth: 44, justifyContent: 'center' },
  toolContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  toolLabel: { fontSize: 18, fontWeight: '300', lineHeight: 26 },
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
    fontWeight: '200',
    lineHeight: 32,
    fontVariant: ['tabular-nums'],
  },
  clockDate: { fontSize: 10, lineHeight: 14, color: theme.colors.dim },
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
