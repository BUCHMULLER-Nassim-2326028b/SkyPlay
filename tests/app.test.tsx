import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  DeviceEventEmitter,
  TVEventHandler,
} from 'react-native';
import {HubPanorama} from '@skyplay/metro-ui';
import SkyPlayApp from '../apps/tv/App';
import {fr} from '../apps/tv/src/configuration/strings';
import * as Native from 'react-native';

const pressable = (tree: ReactTestRenderer, id: string): ReactTestInstance => {
  const world = tree.root.findAllByType(HubPanorama)[0];
  const region =
    world && !/^(nav-|header-|global-nav-|navigation-)/.test(id)
      ? tree.root.findAll(
          (node) => node.props.testID === 'rail-page-' + world.props.active,
        )[0]!
      : tree.root;
  return region.findAll(
    (node) =>
      node.props.testID === id && typeof node.props.onPress === 'function',
  )[0]!;
};
async function settle() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise<void>((resolve) => setTimeout(resolve, 60));
    });
  }
}
describe('TV application flows under native Jest mocks', () => {
  let tree: ReactTestRenderer;
  afterEach(async () => {
    if (tree) {
      await act(async () => tree.unmount());
    }
    jest.restoreAllMocks();
  });
  async function renderApp() {
    await act(async () => {
      tree = Renderer.create(<SkyPlayApp />);
    });
    await settle();
    await act(async () => pressable(tree, 'hero')?.props.onFocus());
  }
  test('toolbar controls are natively unreachable from tiles and enabled only through the bar', async () => {
    await renderApp();
    const bar = () =>
      tree.root.findAll(
        (node) => node.props.testID === 'hub-bar' && node.props.onFocus,
      )[0]!;
    expect(pressable(tree, 'header-search').props.focusable).toBe(false);
    expect(pressable(tree, 'header-settings').props.focusable).toBe(false);
    await act(async () => bar().props.onFocus());
    expect(pressable(tree, 'header-search').props.focusable).toBe(true);
    await act(async () => pressable(tree, 'hero').props.onFocus());
    expect(pressable(tree, 'header-search').props.focusable).toBe(false);
    await act(async () => pressable(tree, 'header-search').props.onFocus());
    expect(pressable(tree, 'header-settings').props.focusable).toBe(false);
  });
  test('empty library has a real destination and its action opens the catalog', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'nav-library').props.onPress());
    const browse = pressable(tree, 'library-browse');
    expect(browse.props.focusable).toBe(true);
    expect(browse.props.nativeID).toContain('skyplay-focus-action-');
    expect(browse.props.accessibilityLabel).toBe('Explorer le catalogue');
    await act(async () => browse.props.onPress());
    expect(tree.root.findByType(HubPanorama).props.active).toBe('catalog');
    expect(pressable(tree, 'catalog-extensions')).toBeDefined();
  });
  test('native bar state mirrors the latest category without restoring focus or replaying stale selections', async () => {
    await renderApp();
    await act(async () =>
      DeviceEventEmitter.emit('skyplayCategoryChanged', {
        group: 'movies',
        revision: 1,
      }),
    );
    await act(async () =>
      DeviceEventEmitter.emit('skyplayCategoryChanged', {
        group: 'series',
        revision: 2,
      }),
    );
    await act(async () =>
      DeviceEventEmitter.emit('skyplayCategoryChanged', {
        group: 'movies',
        revision: 1,
      }),
    );
    expect(tree.root.findByType(HubPanorama).props.active).toBe('series');
    const scope = tree.root.findAll(
      (node) => node.props.group === 'series' && node.props.navigatorRef,
    )[0]!;
    const request = jest
      .spyOn(scope.props.navigatorRef.current, 'request')
      .mockReturnValue(true);
    await act(async () => scope.props.onGeometry());
    expect(request).not.toHaveBeenCalled();
    expect(scope.props.acceptFocus('org.skyplay.mock.default/orbital')).toBe(
      true,
    );
    await act(async () =>
      pressable(tree, 'org.skyplay.mock.default/orbital').props.onFocus(),
    );
    expect(scope.props.memory.current.series).toBe(
      'org.skyplay.mock.default/orbital',
    );
    expect(scope.props.memory.current.home).toBe('hero');
  });
  test('details stand alone and global navigation preserves their state and hub memory', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'hero').props.onPress());
    await settle();
    expect(tree.root.findAllByType(HubPanorama)).toHaveLength(0);
    expect(pressable(tree, 'header-search')).toBeUndefined();
    expect(
      tree.root.findAll((node) => node.props.testID === 'hub-bar'),
    ).toHaveLength(0);
    await act(async () => pressable(tree, 'detail-primary').props.onFocus());
    await act(async () => pressable(tree, 'detail-favorite').props.onFocus());
    await act(async () => pressable(tree, 'detail-favorite').props.onPress());
    const detail = tree.root.findAll(
      (node) => node.props.testID === 'standalone-detail',
    )[0];
    await act(async () => DeviceEventEmitter.emit('skyplayToggleNavigation'));
    expect(pressable(tree, 'detail-favorite').props.focusable).toBe(false);
    expect(
      pressable(tree, 'global-nav-home').props.accessibilityState.selected,
    ).toBe(true);
    await act(async () => pressable(tree, 'navigation-close').props.onPress());
    expect(
      tree.root.findAll((node) => node.props.testID === 'standalone-detail')[0],
    ).toBe(detail);
    expect(
      pressable(tree, 'detail-favorite').props.accessibilityLabel,
    ).toContain('Retirer');
    const scope = tree.root.findAll(
      (node) =>
        node.props.group?.startsWith('detail-') && node.props.navigatorRef,
    )[0]!;
    const request = jest
      .spyOn(scope.props.navigatorRef.current, 'request')
      .mockReturnValue(true);
    await act(async () => scope.props.onGeometry());
    expect(request).toHaveBeenCalledWith('detail-favorite');
    await act(async () => DeviceEventEmitter.emit('skyplayToggleNavigation'));
    await act(async () => pressable(tree, 'global-nav-live').props.onPress());
    expect(tree.root.findByType(HubPanorama).props.active).toBe('live');
    const home = tree.root.findAll(
      (node) => node.props.group === 'home' && node.props.navigatorRef,
    )[0]!;
    expect(home.props.memory.current.home).toBe('hero');
  });
  test('global panel returns to an auxiliary filter without overwriting the primary entry', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'nav-catalog').props.onPress());
    await act(async () =>
      pressable(
        tree,
        'org.skyplay.mock.default/les-heures-bleues',
      ).props.onFocus(),
    );
    await act(async () =>
      pressable(tree, 'genre-Documentaire').props.onFocus(),
    );
    await act(async () => DeviceEventEmitter.emit('skyplayToggleNavigation'));
    expect(
      tree.root.findAll(
        (node) => node.props.testID === 'hub-bar' && node.props.onFocus,
      )[0]!.props.focusable,
    ).toBe(false);
    await act(async () => DeviceEventEmitter.emit('skyplayToggleNavigation'));
    const scope = tree.root.findAll(
      (node) => node.props.group === 'catalog' && node.props.navigatorRef,
    )[0]!;
    const request = jest
      .spyOn(scope.props.navigatorRef.current, 'request')
      .mockReturnValue(true);
    await act(async () => scope.props.onGeometry());
    expect(request).toHaveBeenCalledWith('genre-Documentaire');
    expect(scope.props.memory.current.catalog).toBe(
      'org.skyplay.mock.default/les-heures-bleues',
    );
  });
  test('filters are auxiliary targets and cannot replace the remembered primary tile', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'nav-catalog').props.onPress());
    const id = 'org.skyplay.mock.default/les-heures-bleues';
    await act(async () => pressable(tree, id).props.onFocus());
    const filter = pressable(tree, 'genre-Documentaire');
    expect(filter.props.nativeID).toContain('skyplay-focus-filter-');
    await act(async () => filter.props.onFocus());
    const scope = tree.root.findAll(
      (node) => node.props.group === 'catalog' && node.props.navigatorRef,
    )[0]!;
    expect(scope.props.memory.current.catalog).toBe(id);
  });
  test('movie hub opens its complete filtered catalog and restores both catalog state and hub selection', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'nav-movies').props.onPress());
    expect(pressable(tree, 'movies-services')).toBeDefined();
    expect(pressable(tree, 'org.skyplay.mock.default/orbital')).toBeUndefined();
    expect(
      pressable(tree, 'org.skyplay.mock.default/les-heures-bleues').props
        .accessibilityLabel,
    ).toContain(fr.categoryResumeDemo);
    await act(async () => pressable(tree, 'movies-catalog').props.onFocus());
    await act(async () => pressable(tree, 'movies-catalog').props.onPress());
    expect(tree.root.findAllByType(HubPanorama)).toHaveLength(0);
    expect(pressable(tree, 'org.skyplay.mock.default/orbital')).toBeUndefined();
    await act(async () =>
      pressable(
        tree,
        'org.skyplay.mock.default/les-heures-bleues',
      ).props.onFocus(),
    );
    await act(async () => pressable(tree, 'genre-Animation').props.onPress());
    const film = 'org.skyplay.mock.default/voyage-lunaire';
    expect(
      pressable(tree, 'org.skyplay.mock.default/les-heures-bleues'),
    ).toBeUndefined();
    await act(async () => pressable(tree, film).props.onFocus());
    await act(async () => pressable(tree, film).props.onPress());
    await act(async () => pressable(tree, 'header-back').props.onPress());
    expect(
      pressable(tree, 'genre-Animation').props.accessibilityState.selected,
    ).toBe(true);
    expect(pressable(tree, film)).toBeDefined();
    const collection = tree.root.findAll(
      (node) =>
        node.props.group === 'collection-movies' && node.props.navigatorRef,
    )[0]!;
    expect(collection.props.memory.current['collection-movies']).toBe(film);
    await act(async () => pressable(tree, 'header-back').props.onPress());
    expect(tree.root.findByType(HubPanorama).props.active).toBe('movies');
    const hubScope = tree.root.findAll(
      (node) => node.props.group === 'movies' && node.props.navigatorRef,
    )[0]!;
    expect(hubScope.props.memory.current.movies).toBe('movies-catalog');
    expect(
      pressable(tree, 'org.skyplay.mock.default/les-heures-bleues'),
    ).toBeDefined();
  });
  test('series services open the real extension manager and the series catalog excludes movies', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'nav-series').props.onPress());
    await act(async () => pressable(tree, 'series-services').props.onFocus());
    await act(async () => pressable(tree, 'series-services').props.onPress());
    expect(pressable(tree, 'toggle-org.skyplay.mock.default')).toBeDefined();
    await act(async () => pressable(tree, 'header-back').props.onPress());
    expect(tree.root.findByType(HubPanorama).props.active).toBe('series');
    const scope = tree.root.findAll(
      (node) => node.props.group === 'series' && node.props.navigatorRef,
    )[0]!;
    expect(scope.props.memory.current.series).toBe('series-services');
    await act(async () => pressable(tree, 'series-catalog').props.onPress());
    expect(pressable(tree, 'org.skyplay.mock.default/orbital')).toBeDefined();
    expect(
      pressable(tree, 'org.skyplay.mock.default/les-heures-bleues'),
    ).toBeUndefined();
  });
  test('toolbar and incidental bar focus cannot cancel a tile handoff or overwrite its memory', async () => {
    jest.spyOn(Native, 'findNodeHandle').mockReturnValue(42);
    await renderApp();
    await act(async () => pressable(tree, 'hero').props.onFocus());
    await act(async () => pressable(tree, 'home-live').props.onPress());
    const scope = () =>
      tree.root.findAll(
        (node) => node.props.group === 'live' && node.props.navigatorRef,
      )[0]!;
    const nav = scope().props.navigatorRef.current;
    const request = jest.spyOn(nav, 'request');
    const bar = () =>
      tree.root.findAll(
        (node) => node.props.testID === 'hub-bar' && node.props.onFocus,
      )[0]!;
    await act(async () => {
      pressable(tree, 'header-search').props.onFocus();
      pressable(tree, 'header-settings').props.onFocus();
      bar().props.onFocus();
      scope().props.onGeometry();
    });
    expect(request).toHaveBeenCalledWith('org.skyplay.mock.default/explore');
    expect(scope().props.acceptFocus('header-search')).toBe(false);
    expect(scope().props.memory.current.live).toBeUndefined();
    await act(async () =>
      pressable(tree, 'org.skyplay.mock.default/explore').props.onFocus(),
    );
    expect(scope().props.memory.current.live).toBe(
      'org.skyplay.mock.default/explore',
    );
    await act(async () => bar().props.onFocus());
    const rootScope = tree.root.findAll(
      (node) =>
        node.props.group === 'live' &&
        node.props.acceptFocus &&
        !node.props.navigatorRef,
    )[0]!;
    expect(rootScope.props.acceptFocus('header-search')).toBe(true);
  });
  test('native tile focus crosses category boundaries without a page-navigation command', async () => {
    await renderApp();
    const focusIn = async (group: string, id: string) => {
      const region = tree.root.findAll(
        (node) => node.props.testID === 'rail-page-' + group,
      )[0]!;
      const target = region.findAll(
        (node) => node.props.testID === id && node.props.onFocus,
      )[0]!;
      expect(target.props.focusable).toBe(true);
      await act(async () => target.props.onFocus());
    };
    await focusIn('live', 'org.skyplay.mock.default/explore');
    expect(tree.root.findByType(HubPanorama).props.active).toBe('live');
    await focusIn('movies', 'org.skyplay.mock.default/les-heures-bleues');
    expect(tree.root.findByType(HubPanorama).props.active).toBe('movies');
    await focusIn('live', 'org.skyplay.mock.default/cosmos');
    expect(tree.root.findByType(HubPanorama).props.active).toBe('live');
  });
  test('category changes retarget immediately and keep the active page interactive', async () => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(false);
    jest.spyOn(Animated, 'timing').mockImplementation(() => ({
      start: jest.fn(),
      stop: jest.fn(),
      reset: jest.fn(),
    }));
    await renderApp();
    const panorama = () => tree.root.findByType(HubPanorama);
    await act(async () => pressable(tree, 'nav-live').props.onPress());
    expect(pressable(tree, 'org.skyplay.mock.default/explore')).toBeDefined();
    await act(async () => pressable(tree, 'nav-movies').props.onPress());
    await act(async () => pressable(tree, 'nav-series').props.onPress());
    expect(panorama().props.active).toBe('series');
    expect(pressable(tree, 'org.skyplay.mock.default/orbital')).toBeDefined();
    expect(pressable(tree, 'org.skyplay.mock.default/orbital')).toBeDefined();
    expect(
      pressable(tree, 'org.skyplay.mock.default/les-heures-bleues'),
    ).toBeUndefined();
  });
  test('all rail groups stay mounted and retain focus memory while the cursor moves', async () => {
    await renderApp();
    const home = tree.root.findAll(
      (node) => node.props.testID === 'rail-page-home',
    )[0]!;
    const groups = new Set(
      tree.root
        .findAll(
          (node) =>
            typeof node.props.testID === 'string' &&
            node.props.testID.startsWith('rail-page-'),
        )
        .map((node) => node.props.testID),
    );
    expect(groups.size).toBe(6);
    await act(async () => pressable(tree, 'nav-live').props.onPress());
    expect(
      tree.root.findAll((node) => node.props.testID === 'rail-page-home')[0],
    ).toBe(home);
    const region = tree.root.findAll(
      (node) => node.props.testID === 'rail-page-home',
    )[0]!;
    const hero = region.findAll(
      (node) => node.props.testID === 'hero' && node.props.onFocus,
    )[0]!;
    expect(hero.props.focusable).toBe(true);
    const scope = tree.root.findAll(
      (node) => node.props.group === 'home' && node.props.navigatorRef,
    )[0]!;
    expect(scope.props.memory.current.home).toBe('hero');
  });
  test('remote arrows change category hubs without OK and retain their selected content', async () => {
    let remote: Parameters<typeof TVEventHandler.addListener>[0] | undefined;
    const addListener = TVEventHandler.addListener.bind(TVEventHandler);
    jest.spyOn(TVEventHandler, 'addListener').mockImplementation((callback) => {
      remote = callback;
      return addListener(callback);
    });
    await renderApp();
    const bar = () =>
      tree.root.findAll(
        (node) =>
          node.props.testID === 'hub-bar' &&
          typeof node.props.onFocus === 'function',
      )[0]!;
    await act(async () => pressable(tree, 'hero').props.onFocus());
    await act(async () => bar().props.onFocus());
    await act(async () => remote?.({eventType: 'right', eventKeyAction: 1}));
    expect(bar().props.accessibilityValue.text).toBe(fr.hubs.live);
    await act(async () => remote?.({eventType: 'right', eventKeyAction: 1}));
    expect(bar().props.accessibilityValue.text).toBe('films');
    await act(async () => bar().props.onFocus());
    const selected = 'org.skyplay.mock.default/voyage-lunaire';
    await act(async () => pressable(tree, selected).props.onFocus());
    await act(async () => bar().props.onFocus());
    await act(async () => remote?.({eventType: 'right', eventKeyAction: 1}));
    expect(bar().props.accessibilityValue.text).toBe('séries');
    await act(async () => remote?.({eventType: 'left', eventKeyAction: 1}));
    expect(bar().props.accessibilityValue.text).toBe('films');
    const scope = tree.root.findAll(
      (node) => node.props.group === 'movies' && node.props.navigatorRef,
    )[0]!;
    expect(scope.props.memory.current.movies).toBe(selected);
    expect(
      pressable(tree, 'org.skyplay.mock.default/voyage-lunaire'),
    ).toBeDefined();
  });
  test('dashboard is driven by the plugin and details show multiple mock sources', async () => {
    await renderApp();
    expect(pressable(tree, 'hero')).toBeDefined();
    expect(pressable(tree, 'hero').props.focusable).toBe(true);
    expect(pressable(tree, 'home-library')).toBeUndefined();
    await act(async () => pressable(tree, 'hero').props.onPress());
    expect(pressable(tree, 'source-studio')).toBeDefined();
    expect(pressable(tree, 'source-archive')).toBeDefined();
    expect(pressable(tree, 'detail-primary').props.hasTVPreferredFocus).toBe(
      false,
    );
    expect(pressable(tree, 'detail-primary').props.focusable).toBe(true);
  });
  test('Xbox-style dashboard shortcuts open their corresponding screens', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'home-movies').props.onPress());
    expect(
      pressable(tree, 'org.skyplay.mock.default/voyage-lunaire'),
    ).toBeDefined();
    expect(
      pressable(tree, 'org.skyplay.mock.default/neon-district'),
    ).toBeUndefined();
    await act(async () => pressable(tree, 'nav-home').props.onPress());
    await act(async () => pressable(tree, 'home-series').props.onPress());
    expect(
      pressable(tree, 'org.skyplay.mock.default/neon-district'),
    ).toBeDefined();
    await act(async () => pressable(tree, 'nav-home').props.onPress());
    await act(async () => pressable(tree, 'home-catalog').props.onPress());
    expect(pressable(tree, 'catalog-extensions')).toBeDefined();
    await act(async () => pressable(tree, 'nav-home').props.onPress());
    await act(async () => pressable(tree, 'home-search').props.onPress());
    expect(
      tree.root.findAll((node) => node.props.testID === 'search-input').length,
    ).toBeGreaterThan(0);
    await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () =>
      pressable(tree, 'global-nav-library').props.onPress(),
    );
    expect(
      pressable(tree, 'nav-library').props.accessibilityState.selected,
    ).toBe(true);
  });
  test('the bar is a single focus target and preserves content memory', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'nav-movies').props.onPress());
    const bar = () =>
      tree.root.findAll(
        (node) =>
          node.props.testID === 'hub-bar' &&
          typeof node.props.onFocus === 'function',
      )[0]!;
    expect(bar().props.accessibilityValue.text).toBe('films');
    expect(pressable(tree, 'nav-movies').props.focusable).toBe(false);
    expect(pressable(tree, 'nav-series').props.focusable).toBe(false);
    const item = 'org.skyplay.mock.default/voyage-lunaire';
    await act(async () => pressable(tree, item).props.onFocus());
    await act(async () => {
      pressable(tree, item).props.onBlur();
      bar().props.onFocus();
    });
    expect(bar().props.accessibilityValue.text).toBe('films');
    await act(async () => pressable(tree, 'nav-series').props.onPress());
    const scope = tree.root.findAll(
      (node) => node.props.memory?.current && node.props.group === 'series',
    )[0]!;
    expect(scope.props.memory.current.movies).toBe(item);
    expect(bar().props.accessibilityValue.text).toBe('séries');
  });
  test('search matches accents and animation stays in the corresponding movie or series hub', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'header-search').props.onPress());
    const input = tree.root.findAll(
      (node) =>
        node.props.testID === 'search-input' &&
        typeof node.props.onChangeText === 'function',
    )[0]!;
    await act(async () => input.props.onChangeText('NEON'));
    expect(
      pressable(tree, 'org.skyplay.mock.default/neon-district'),
    ).toBeDefined();
    expect(pressable(tree, 'org.skyplay.mock.default/orbital')).toBeUndefined();
    await act(async () => input.props.onChangeText('introuvable'));
    expect(
      pressable(tree, 'org.skyplay.mock.default/neon-district'),
    ).toBeUndefined();
    await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () => pressable(tree, 'global-nav-movies').props.onPress());
    expect(
      pressable(tree, 'org.skyplay.mock.default/voyage-lunaire'),
    ).toBeDefined();
    expect(
      pressable(tree, 'org.skyplay.mock.default/neon-district'),
    ).toBeUndefined();
    await act(async () => pressable(tree, 'nav-series').props.onPress());
    expect(
      pressable(tree, 'org.skyplay.mock.default/neon-district'),
    ).toBeDefined();
    expect(
      pressable(tree, 'org.skyplay.mock.default/voyage-lunaire'),
    ).toBeUndefined();
  });
  test('back restores the focused tile and favorites survive source disabling in the session', async () => {
    const listeners: Array<() => boolean> = [];
    jest
      .spyOn(BackHandler, 'addEventListener')
      .mockImplementation((_event, callback) => {
        listeners.push(callback as () => boolean);
        return {
          remove: () => {
            const index = listeners.indexOf(callback as () => boolean);
            if (index >= 0) {
              listeners.splice(index, 1);
            }
          },
        };
      });
    await renderApp();
    await act(async () => {
      pressable(tree, 'hero').props.onFocus();
      pressable(tree, 'hero').props.onPress();
    });
    await act(async () => pressable(tree, 'detail-favorite').props.onPress());
    await act(async () => {
      listeners[listeners.length - 1]?.();
    });
    const restored = tree.root.findAll(
      (node) => node.props.group === 'home' && node.props.memory?.current,
    )[0]!;
    expect(restored.props.memory.current.home).toBe('hero');
    await act(async () => pressable(tree, 'home-extensions').props.onPress());
    await act(async () =>
      pressable(tree, 'toggle-org.skyplay.mock.default').props.onPress(),
    );
    await settle();
    expect(
      pressable(tree, 'toggle-org.skyplay.mock.default').props
        .accessibilityLabel,
    ).toBe('Activer l’extension');
    await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () =>
      pressable(tree, 'global-nav-library').props.onPress(),
    );
    expect(pressable(tree, 'org.skyplay.mock.default/orbital')).toBeDefined();
    await act(async () =>
      pressable(tree, 'org.skyplay.mock.default/orbital').props.onPress(),
    );
    expect(pressable(tree, 'source-studio')).toBeUndefined();
  });
  test('disabling and reenabling the extension removes and restores the catalog', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'home-extensions').props.onPress());
    await act(async () =>
      pressable(tree, 'toggle-org.skyplay.mock.default').props.onPress(),
    );
    await settle();
    await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () => pressable(tree, 'global-nav-home').props.onPress());
    expect(pressable(tree, 'hero')).toBeUndefined();
    expect(pressable(tree, 'empty-extensions')).toBeDefined();
    await act(async () => pressable(tree, 'empty-extensions').props.onPress());
    await act(async () =>
      pressable(tree, 'toggle-org.skyplay.mock.default').props.onPress(),
    );
    await settle();
    await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () => pressable(tree, 'global-nav-home').props.onPress());
    await settle();
    expect(pressable(tree, 'hero')).toBeDefined();
  });
});
