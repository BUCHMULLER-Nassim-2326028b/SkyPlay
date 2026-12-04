import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {BackHandler, DeviceEventEmitter, TVEventHandler} from 'react-native';
import {HubPanorama} from '@skyplay/metro-ui';
import Application from '../apps/tv/App';
import {FixturePlugin} from './fixtures/FixturePlugin';
const testServices = [{manifest: new FixturePlugin().manifest, create: () => new FixturePlugin()}];
const SkyPlayApp = () => <Application services={testServices} />;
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
  const searchField = () =>
    tree.root.findAll((node) => node.props.testID === 'search-query')[0]!;
  const query = () => searchField().props.accessibilityValue.text as string;
  const typeSearch = (value: string) => {
    const length = Array.from(query()).length;
    for (let index = 0; index < length; index++)
      DeviceEventEmitter.emit('skyplaySearchKey', {kind: 'backspace'});
    for (const character of Array.from(value))
      DeviceEventEmitter.emit('skyplaySearchKey', {
        kind: 'insert',
        text: character,
      });
    // Native requestTVFocus emits this automatically on Android.
    pressable(tree, 'explore-search').props.onFocus();
  };
  async function renderApp() {
    await act(async () => {
      tree = Renderer.create(<SkyPlayApp />);
    });
    await settle();
    await act(async () => pressable(tree, 'hero')?.props.onFocus());
  }
  async function openServices() {
    await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () =>
      pressable(tree, 'global-nav-services').props.onPress(),
    );
  }
  async function openCatalogPage(category: 'movies' | 'series' | 'services') {
    await act(async () => pressable(tree, 'nav-explore').props.onPress());
    await act(async () => pressable(tree, 'explore-catalog').props.onPress());
    const bar = tree.root.findAll(
      (node) =>
        node.props.testID === 'catalog-bar' &&
        node.props.onFocus &&
        node.props.accessibilityValue,
    )[0]!;
    await act(async () => bar.props.onFocus());
    await act(async () =>
      pressable(tree, `nav-catalog-${category}`).props.onPress(),
    );
  }
  test('toolbar controls are natively unreachable from tiles and enabled only through the bar', async () => {
    await renderApp();
    const bar = () =>
      tree.root.findAll(
        (node) => node.props.testID === 'hub-bar' && node.props.onFocus,
      )[0]!;
    expect(pressable(tree, 'header-menu').props.focusable).toBe(false);
    expect(pressable(tree, 'header-search')).toBeUndefined();
    expect(pressable(tree, 'header-settings')).toBeUndefined();
    await act(async () => bar().props.onFocus());
    expect(pressable(tree, 'header-menu').props.focusable).toBe(true);
    await act(async () => pressable(tree, 'hero').props.onFocus());
    expect(pressable(tree, 'header-menu').props.focusable).toBe(false);
    await act(async () => pressable(tree, 'header-menu').props.onFocus());
    expect(pressable(tree, 'header-menu').props.focusable).toBe(false);
  });
  test('opening content, returning, opening the menu and dismissing it each emit one semantic sound', async () => {
    const previous = Native.NativeModules.SkyPlayInterfaceAudio;
    const play = jest.fn();
    Native.NativeModules.SkyPlayInterfaceAudio = {play};
    try {
      await renderApp();
      expect(play).not.toHaveBeenCalled();
      await act(async () => pressable(tree, 'hero').props.onPress());
      expect(play.mock.calls).toEqual([['tile-select']]);
      play.mockClear();
      await act(async () => pressable(tree, 'header-back').props.onPress());
      expect(play.mock.calls).toEqual([['back']]);
      play.mockClear();
      await act(async () => pressable(tree, 'header-menu').props.onPress());
      expect(play.mock.calls).toEqual([['select']]);
      play.mockClear();
      await act(async () =>
        pressable(tree, 'navigation-close').props.onPress(),
      );
      expect(play.mock.calls).toEqual([['back']]);
      play.mockClear();
      await act(async () => DeviceEventEmitter.emit('skyplayToggleNavigation'));
      await act(async () => DeviceEventEmitter.emit('skyplayToggleNavigation'));
      expect(play.mock.calls).toEqual([['select'], ['back']]);
      await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () => pressable(tree, 'global-nav-search').props.onPress());
      await act(async () => pressable(tree, 'explore-search').props.onFocus());
      play.mockClear();
      await act(async () =>
        DeviceEventEmitter.emit('skyplaySearchKey', {
          kind: 'insert',
          text: 'n',
        }),
      );
      expect(play.mock.calls).toEqual([['select']]);
      await act(async () => pressable(tree, 'explore-search').props.onFocus());
      play.mockClear();
      await act(async () => {
        DeviceEventEmitter.emit('skyplayToggleNavigation');
        DeviceEventEmitter.emit('skyplaySearchKey', {
          kind: 'insert',
          text: 'ignored',
        });
      });
      expect(play.mock.calls).toEqual([['select']]);
      expect(query()).toBe('n');
    } finally {
      Native.NativeModules.SkyPlayInterfaceAudio = previous;
    }
  });
  test('empty library has a real destination and its action opens the catalog', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'nav-library').props.onPress());
    expect(
      tree.root.findAll(
        (node) =>
          node.type === Native.Text && node.props.children === fr.libraryTitle,
      ),
    ).toHaveLength(1);
    expect(pressable(tree, 'library-filter-all')).toBeUndefined();
    const browse = pressable(tree, 'library-browse');
    expect(browse.props.focusable).toBe(true);
    expect(browse.props.nativeID).toContain('skyplay-focus-action-');
    expect(browse.props.accessibilityLabel).toBe(fr.explore);
    await act(async () => browse.props.onPress());
    expect(tree.root.findByType(HubPanorama).props.active).toBe('explore');
    expect(pressable(tree, 'explore-services')).toBeDefined();
  });
  test('library type filters recover from empty results and return to the selected favorite', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'hero').props.onPress());
    await act(async () => pressable(tree, 'detail-favorite').props.onPress());
    await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () =>
      pressable(tree, 'global-nav-library').props.onPress(),
    );
    const id = 'org.skyplay.mock.default/orbital';
    await act(async () => pressable(tree, id).props.onFocus());
    await act(async () =>
      pressable(tree, 'library-filter-movies').props.onFocus(),
    );
    await act(async () =>
      pressable(tree, 'library-filter-movies').props.onPress(),
    );
    expect(pressable(tree, id)).toBeUndefined();
    expect(pressable(tree, 'library-reset')).toBeDefined();
    await act(async () => pressable(tree, 'library-reset').props.onFocus());
    await act(async () => pressable(tree, 'library-reset').props.onPress());
    await act(async () => pressable(tree, id).props.onFocus());
    await act(async () =>
      pressable(tree, 'library-filter-series').props.onPress(),
    );
    await act(async () => pressable(tree, id).props.onFocus());
    await act(async () => pressable(tree, id).props.onPress());
    await act(async () => pressable(tree, 'header-back').props.onPress());
    expect(
      pressable(tree, 'library-filter-series').props.accessibilityState
        .selected,
    ).toBe(true);
    const scope = tree.root.findAll(
      (node) => node.props.group === 'library' && node.props.navigatorRef,
    )[0]!;
    expect(scope.props.memory.current.library).toBe(id);
    await act(async () => pressable(tree, id).props.onFocus());
    await act(async () => pressable(tree, id).props.onPress());
    await act(async () => pressable(tree, 'detail-favorite').props.onPress());
    await act(async () => pressable(tree, 'header-back').props.onPress());
    expect(pressable(tree, id)).toBeUndefined();
    expect(pressable(tree, 'library-browse')).toBeDefined();
    expect(pressable(tree, 'library-filter-series')).toBeUndefined();
  });
  test('native bar state mirrors the latest category without restoring focus or replaying stale selections', async () => {
    await renderApp();
    await act(async () =>
      DeviceEventEmitter.emit('skyplayCategoryChanged', {
        group: 'live',
        revision: 1,
      }),
    );
    await act(async () =>
      DeviceEventEmitter.emit('skyplayCategoryChanged', {
        group: 'explore',
        revision: 2,
      }),
    );
    await act(async () =>
      DeviceEventEmitter.emit('skyplayCategoryChanged', {
        group: 'live',
        revision: 1,
      }),
    );
    expect(tree.root.findByType(HubPanorama).props.active).toBe('explore');
    const scope = tree.root.findAll(
      (node) => node.props.group === 'explore' && node.props.navigatorRef,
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
    expect(scope.props.memory.current.explore).toBe(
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
    await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () => pressable(tree, 'global-nav-search').props.onPress());
    await act(async () => pressable(tree, 'explore-search').props.onFocus());
    await act(async () => typeSearch('heures'));
    await act(async () =>
      pressable(
        tree,
        'org.skyplay.mock.default/les-heures-bleues',
      ).props.onFocus(),
    );
    await act(async () => pressable(tree, 'explore-search').props.onFocus());
    await act(async () => DeviceEventEmitter.emit('skyplayToggleNavigation'));
    expect(pressable(tree, 'header-back').props.focusable).toBe(false);
    await act(async () => DeviceEventEmitter.emit('skyplayToggleNavigation'));
    const scope = tree.root.findAll(
      (node) => node.props.group === 'browse' && node.props.navigatorRef,
    )[0]!;
    const request = jest
      .spyOn(scope.props.navigatorRef.current, 'request')
      .mockReturnValue(true);
    await act(async () => scope.props.onGeometry());
    expect(request).toHaveBeenCalledWith('explore-search');
    expect(scope.props.memory.current.browse).toBe(
      'org.skyplay.mock.default/les-heures-bleues',
    );
  });
  test('filters are auxiliary targets and cannot replace the remembered primary tile', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () => pressable(tree, 'global-nav-search').props.onPress());
    await act(async () => pressable(tree, 'explore-search').props.onFocus());
    await act(async () => typeSearch('heures'));
    const id = 'org.skyplay.mock.default/les-heures-bleues';
    await act(async () => pressable(tree, id).props.onFocus());
    const filter = pressable(tree, 'explore-search');
    expect(filter.props.nativeID).toContain('skyplay-focus-filter-');
    await act(async () => filter.props.onFocus());
    const scope = tree.root.findAll(
      (node) => node.props.group === 'browse' && node.props.navigatorRef,
    )[0]!;
    expect(scope.props.memory.current.browse).toBe(id);
  });
  test('catalog keeps its featured layout and opens a separate Genres menu', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'nav-explore').props.onPress());
    expect(
      tree.root.findAll((node) => node.props.testID === 'search-input'),
    ).toHaveLength(0);
    await act(async () => pressable(tree, 'explore-catalog').props.onFocus());
    await act(async () => pressable(tree, 'explore-catalog').props.onPress());
    expect(pressable(tree, 'catalog-movies-new')).toBeDefined();
    expect(pressable(tree, 'catalog-movies-genres')).toBeDefined();
    expect(pressable(tree, 'catalog-movies-search')).toBeDefined();
    expect(pressable(tree, 'catalog-movies-genre-Animation')).toBeUndefined();
    for (const id of ['catalog-movies-all', 'browse-genres'])
      expect(pressable(tree, id)).toBeUndefined();
    await act(async () =>
      pressable(tree, 'catalog-movies-new').props.onFocus(),
    );
    await act(async () =>
      pressable(tree, 'catalog-movies-genres').props.onFocus(),
    );
    await act(async () =>
      pressable(tree, 'catalog-movies-genres').props.onPress(),
    );
    expect(pressable(tree, 'Famille')).toBeDefined();
    expect(pressable(tree, 'Anime')).toBeDefined();
    const genre = 'Animation';
    await act(async () => pressable(tree, genre).props.onFocus());
    await act(async () => pressable(tree, genre).props.onPress());
    const film = 'org.skyplay.mock.default/voyage-lunaire';
    expect(pressable(tree, film)).toBeDefined();
    expect(
      pressable(tree, 'org.skyplay.mock.default/neon-district'),
    ).toBeUndefined();
    expect(
      tree.root.findAll((node) => node.props.testID === 'search-input'),
    ).toHaveLength(0);
    await act(async () => pressable(tree, film).props.onFocus());
    await act(async () => pressable(tree, film).props.onPress());
    await act(async () => pressable(tree, 'header-back').props.onPress());
    const scope = tree.root.findAll(
      (node) =>
        node.props.group === 'collection-movies-Animation' &&
        node.props.navigatorRef,
    )[0]!;
    expect(scope.props.memory.current['collection-movies-Animation']).toBe(
      film,
    );
    await act(async () => pressable(tree, 'header-back').props.onPress());
    expect(pressable(tree, genre)).toBeDefined();
    const genresScope = tree.root.findAll(
      (node) => node.props.group === 'genres-movies' && node.props.navigatorRef,
    )[0]!;
    expect(genresScope.props.memory.current['genres-movies']).toBe(genre);
    await act(async () => pressable(tree, 'header-back').props.onPress());
    const catalog = tree.root.findAll(
      (node) => node.props.group === 'catalog' && node.props.navigatorRef,
    )[0]!;
    expect(catalog.props.memory.current.catalog).toBe('catalog-movies-genres');
    await act(async () => pressable(tree, 'header-back').props.onPress());
    expect(tree.root.findByType(HubPanorama).props.active).toBe('explore');
  });
  test('integrated remote keyboard edits the unified search and completes actual suggestions without the system IME', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () => pressable(tree, 'global-nav-search').props.onPress());
    await act(async () => pressable(tree, 'explore-search').props.onFocus());
    expect(searchField().props.focusable).toBe(false);
    expect(
      tree.root.findAll((node) => node.props.testID === 'search-input'),
    ).toHaveLength(0);
    for (const value of ['n', 'e', 'o', 'n']) {
      await act(async () =>
        pressable(tree, `search-key-${value}`).props.onPress(),
      );
    }
    expect(query()).toBe('neon');
    expect(
      pressable(tree, 'org.skyplay.mock.default/neon-district'),
    ).toBeDefined();
    expect(
      pressable(tree, 'org.skyplay.mock.default/voyage-lunaire'),
    ).toBeUndefined();
    await act(async () => pressable(tree, 'search-space').props.onPress());
    expect(query()).toBe('neon ');
    await act(async () => pressable(tree, 'search-delete').props.onPress());
    await act(async () => pressable(tree, 'search-delete').props.onPress());
    expect(query()).toBe('neo');
    await act(async () => pressable(tree, 'search-key-o').props.onFocus());
    await act(async () => DeviceEventEmitter.emit('skyplayToggleNavigation'));
    await act(async () => pressable(tree, 'navigation-close').props.onPress());
    const restoredScope = tree.root.findAll(
      (node) => node.props.group === 'browse' && node.props.navigatorRef,
    )[0]!;
    const request = jest
      .spyOn(restoredScope.props.navigatorRef.current, 'request')
      .mockReturnValue(true);
    await act(async () => restoredScope.props.onGeometry());
    expect(request).toHaveBeenCalledWith('search-key-o');
    request.mockRestore();
    await act(async () => pressable(tree, 'search-key-o').props.onFocus());
    const completion = tree.root.findAll(
      (node) =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('search-suggestion-') &&
        node.props.onPress,
    )[0]!;
    await act(async () => completion.props.onFocus());
    await act(async () => completion.props.onPress());
    expect(query()).toBe('Néon District');
    expect(
      pressable(tree, 'org.skyplay.mock.default/neon-district'),
    ).toBeDefined();
    await act(async () => pressable(tree, 'explore-search').props.onFocus());
    const id = 'org.skyplay.mock.default/neon-district';
    await act(async () => pressable(tree, id).props.onFocus());
    await act(async () => pressable(tree, id).props.onPress());
    await act(async () => pressable(tree, 'header-back').props.onPress());
    expect(query()).toBe('Néon District');
    expect(searchField().props.focusable).toBe(false);
    expect(
      tree.root.findAll((node) => node.props.testID === 'search-input'),
    ).toHaveLength(0);
    const scope = tree.root.findAll(
      (node) => node.props.group === 'browse' && node.props.navigatorRef,
    )[0]!;
    expect(scope.props.memory.current.browse).toBe(id);
  });
  test('hardware text is captured outside a field and suspended under global navigation', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () => pressable(tree, 'global-nav-search').props.onPress());
    await act(async () => pressable(tree, 'explore-search').props.onFocus());
    await act(async () => typeSearch('NEON'));
    await act(async () =>
      pressable(tree, 'org.skyplay.mock.default/neon-district').props.onFocus(),
    );
    await act(async () =>
      DeviceEventEmitter.emit('skyplaySearchKey', {kind: 'insert', text: 'x'}),
    );
    expect(query()).toBe('NEONx');
    await act(async () => pressable(tree, 'explore-search').props.onFocus());
    await act(async () =>
      DeviceEventEmitter.emit('skyplaySearchKey', {kind: 'backspace'}),
    );
    expect(query()).toBe('NEON');
    await act(async () => {
      DeviceEventEmitter.emit('skyplayToggleNavigation');
      DeviceEventEmitter.emit('skyplaySearchKey', {
        kind: 'insert',
        text: 'ignored',
      });
    });
    expect(query()).toBe('NEON');
    expect(pressable(tree, 'explore-search').props.focusable).toBe(false);
    await act(async () => pressable(tree, 'navigation-close').props.onPress());
    await act(async () => pressable(tree, 'explore-search').props.onFocus());
    await act(async () =>
      DeviceEventEmitter.emit('skyplaySearchKey', {kind: 'insert', text: '!'}),
    );
    expect(query()).toBe('NEON!');
    await act(async () =>
      DeviceEventEmitter.emit('skyplaySearchKey', {kind: 'insert', text: '\n'}),
    );
    await act(async () =>
      DeviceEventEmitter.emit('skyplaySearchKey', {kind: 'insert', text: 17}),
    );
    expect(query()).toBe('NEON!');
  });
  test('series menu opens its new releases and services preserve the secondary category', async () => {
    await renderApp();
    await openCatalogPage('series');
    await act(async () =>
      pressable(tree, 'catalog-series-new').props.onFocus(),
    );
    await act(async () =>
      pressable(tree, 'catalog-series-new').props.onPress(),
    );
    expect(
      pressable(tree, 'org.skyplay.mock.default/neon-district'),
    ).toBeDefined();
    expect(
      pressable(tree, 'org.skyplay.mock.default/les-heures-bleues'),
    ).toBeUndefined();
    await act(async () => pressable(tree, 'header-back').props.onPress());
    await act(async () =>
      pressable(tree, 'nav-catalog-services').props.onPress(),
    );
    await act(async () =>
      pressable(tree, 'catalog-add-service').props.onFocus(),
    );
    await act(async () =>
      pressable(tree, 'catalog-add-service').props.onPress(),
    );
    await act(async () => pressable(tree, 'header-back').props.onPress());
    expect(tree.root.findByType(HubPanorama).props.active).toBe(
      'catalog-services',
    );
    expect(pressable(tree, 'catalog-add-service')).toBeDefined();
  });
  test('catalog native category events preserve the secondary bar and reject stale selections', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'nav-explore').props.onPress());
    await act(async () => pressable(tree, 'explore-catalog').props.onPress());
    const bar = () =>
      tree.root.findAll(
        (node) => node.props.testID === 'catalog-bar' && node.props.onFocus,
      )[0]!;
    await act(async () => bar().props.onFocus());
    await act(async () =>
      DeviceEventEmitter.emit('skyplayCategoryChanged', {
        group: 'catalog-services',
        revision: 2,
      }),
    );
    await act(async () =>
      DeviceEventEmitter.emit('skyplayCategoryChanged', {
        group: 'catalog-series',
        revision: 1,
      }),
    );
    expect(bar().props.accessibilityValue.text).toBe(fr.videoServices);
    expect(pressable(tree, 'catalog-add-service')).toBeDefined();
    await act(async () => DeviceEventEmitter.emit('skyplayToggleNavigation'));
    await act(async () => pressable(tree, 'navigation-close').props.onPress());
    expect(bar().props.accessibilityValue.text).toBe(fr.videoServices);
  });
  test('Anime-Sama appears in video services alongside an explicitly injected test catalogue', async () => {
    const previous = Native.NativeModules.SkyPlayAddons;
    const invoke = jest.fn(async (_id: string, method: string, raw: string) => {
      const args = JSON.parse(raw);
      if (method !== 'catalog') throw new Error('Unexpected eager request');
      return JSON.stringify({items: [{id: 'anime-test', title: 'Anime Test', type: args.query?.mediaType ?? 'movie', genres: []}], nextCursor: '2'});
    });
    Native.NativeModules.SkyPlayAddons = {
      list: async () =>
        JSON.stringify([
          {
            id: 'org.skyplay.anime-sama',
            apiVersion: 1,
            name: 'Anime-Sama',
            version: '0.2.0',
            catalogQuery: true,
            license: 'GPL-3.0-only',
            category: 'video',
            domains: ['anime-sama.to'],
            enabled: true,
          },
        ]),
      invoke,
    };
    try {
      await renderApp();
      expect(invoke).toHaveBeenCalledTimes(1);
      await openCatalogPage('services');
      const serviceIds = tree.root
        .findAll(
          node =>
            typeof node.props.testID === 'string' &&
            node.props.testID.startsWith('service-') &&
            typeof node.props.onPress === 'function',
        )
        .map(node => node.props.testID);
      expect(serviceIds).toEqual([
        'service-addon-org.skyplay.anime-sama',
        'service-org.skyplay.mock.default',
      ]);
      await act(async () =>
        pressable(tree, 'service-addon-org.skyplay.anime-sama')
          .props.onPress(),
      );
      await settle();
      expect(tree.root.findAll(node => node.props.testID === 'service-landing').length).toBeGreaterThan(0);
      expect(pressable(tree, 'org.skyplay.anime-sama-series-addon:org.skyplay.anime-sama/anime-test')).toBeDefined();
      expect(pressable(tree, 'org.skyplay.mock.default/orbital')).toBeUndefined();
      expect(invoke).toHaveBeenCalledTimes(2);
      expect(JSON.parse(invoke.mock.calls[1]![2])).toMatchObject({query: {mediaType: 'series', sort: 'ajout'}});
      await act(async () => pressable(tree, 'nav-org.skyplay.anime-sama-movies').props.onPress());
      await settle();
      expect(JSON.parse(invoke.mock.calls[invoke.mock.calls.length - 1]![2])).toMatchObject({query: {mediaType: 'movie', sort: 'ajout'}});
      expect(invoke).toHaveBeenCalledTimes(3);
      expect(pressable(tree, 'toggle-addon-org.skyplay.anime-sama')).toBeUndefined();
      await act(async () => pressable(tree, 'org.skyplay.anime-sama-movies-manage').props.onPress());
      expect(pressable(tree, 'toggle-addon-org.skyplay.anime-sama')).toBeDefined();
    } finally {
      Native.NativeModules.SkyPlayAddons = previous;
    }
  });
  test('toolbar and incidental bar focus cannot cancel a tile handoff or overwrite its memory', async () => {
    jest.spyOn(Native, 'findNodeHandle').mockReturnValue(42);
    await renderApp();
    await act(async () => pressable(tree, 'hero').props.onFocus());
    await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () => pressable(tree, 'global-nav-live').props.onPress());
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
      pressable(tree, 'header-menu').props.onFocus();
      bar().props.onFocus();
      scope().props.onGeometry();
    });
    expect(request).toHaveBeenCalledWith('org.skyplay.mock.default/explore');
    expect(scope().props.acceptFocus('header-menu')).toBe(false);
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
    expect(rootScope.props.acceptFocus('header-menu')).toBe(true);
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
    await focusIn('explore', 'org.skyplay.mock.default/voyage-lunaire');
    expect(tree.root.findByType(HubPanorama).props.active).toBe('explore');
    await focusIn('live', 'org.skyplay.mock.default/cosmos');
    expect(tree.root.findByType(HubPanorama).props.active).toBe('live');
  });
  test('category changes retarget immediately and only the four useful groups are exposed', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'nav-explore').props.onPress());
    expect(tree.root.findByType(HubPanorama).props.active).toBe('explore');
    await act(async () => pressable(tree, 'nav-library').props.onPress());
    expect(tree.root.findByType(HubPanorama).props.active).toBe('library');
    expect(pressable(tree, 'library-browse')).toBeDefined();
    for (const obsolete of ['nav-movies', 'nav-series', 'nav-catalog'])
      expect(pressable(tree, obsolete)).toBeUndefined();
    await act(async () => pressable(tree, 'nav-live').props.onPress());
    await act(async () => pressable(tree, 'live-guide').props.onPress());
    expect(pressable(tree, 'org.skyplay.mock.default/explore')).toBeDefined();
    await act(async () => pressable(tree, 'header-back').props.onPress());
    expect(tree.root.findByType(HubPanorama).props.active).toBe('live');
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
    expect(groups.size).toBe(4);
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
          node.props.accessibilityValue &&
          typeof node.props.onFocus === 'function',
      )[0]!;
    await act(async () => pressable(tree, 'hero').props.onFocus());
    await act(async () => bar().props.onFocus());
    await act(async () => remote?.({eventType: 'right', eventKeyAction: 1}));
    expect(bar().props.accessibilityValue.text).toBe(fr.hubs.live);
    await act(async () => remote?.({eventType: 'right', eventKeyAction: 1}));
    expect(bar().props.accessibilityValue.text).toBe(fr.hubs.explore);
    await act(async () => bar().props.onFocus());
    const selected = 'org.skyplay.mock.default/voyage-lunaire';
    await act(async () => pressable(tree, selected).props.onFocus());
    await act(async () => bar().props.onFocus());
    await act(async () => remote?.({eventType: 'right', eventKeyAction: 1}));
    expect(bar().props.accessibilityValue.text).toBe(fr.hubs.library);
    await act(async () => remote?.({eventType: 'left', eventKeyAction: 1}));
    expect(bar().props.accessibilityValue.text).toBe(fr.hubs.explore);
    const scope = tree.root.findAll(
      (node) => node.props.group === 'explore' && node.props.navigatorRef,
    )[0]!;
    expect(scope.props.memory.current.explore).toBe(selected);
    expect(
      pressable(tree, 'org.skyplay.mock.default/voyage-lunaire'),
    ).toBeDefined();
  });
  test('dashboard is driven by the plugin and details open multiple mock sources on click', async () => {
    await renderApp();
    expect(pressable(tree, 'hero')).toBeDefined();
    expect(pressable(tree, 'hero').props.focusable).toBe(true);
    expect(pressable(tree, 'home-library')).toBeUndefined();
    await act(async () => pressable(tree, 'hero').props.onPress());
    expect(pressable(tree, 'source-studio')).toBeUndefined();
    expect(pressable(tree, 'source-archive')).toBeUndefined();
    expect(pressable(tree, 'detail-primary').props.hasTVPreferredFocus).toBe(
      false,
    );
    expect(pressable(tree, 'detail-primary').props.focusable).toBe(true);
    await act(async () => pressable(tree, 'detail-primary').props.onPress());
    expect(pressable(tree, 'source-studio')).toBeDefined();
    expect(pressable(tree, 'source-archive')).toBeDefined();
    expect(pressable(tree, 'detail-primary').props.focusable).toBe(false);
    const detail = tree.root.findAll(
      (node) => node.props.testID === 'standalone-detail',
    )[0]!;
    expect(
      detail.findAll((node) => node.props.testID === 'source-picker'),
    ).toHaveLength(0);
    expect(
      tree.root.findAll((node) => node.props.testID === 'source-picker').length,
    ).toBeGreaterThan(0);
    await act(async () => pressable(tree, 'source-archive').props.onFocus());
    await act(async () => DeviceEventEmitter.emit('skyplayToggleNavigation'));
    expect(pressable(tree, 'source-archive').props.focusable).toBe(false);
    await act(async () => pressable(tree, 'navigation-close').props.onPress());
    expect(pressable(tree, 'source-archive').props.focusable).toBe(true);
    await act(async () => pressable(tree, 'source-studio').props.onPress());
    expect(pressable(tree, 'source-studio')).toBeUndefined();
    expect(
      tree.root.findAll((node) => node.props.testID === 'detail-notice').length,
    ).toBeGreaterThan(0);
  });
  test('series episodes view opens sources on click when multiple exist and skips picker for single source', async () => {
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
    await act(async () => pressable(tree, 'hero').props.onPress());
    await act(async () => pressable(tree, 'detail-episodes').props.onPress());
    expect(
      tree.root.findAll((node) => node.props.testID === 'detail-episodes-view')
        .length,
    ).toBeGreaterThan(0);
    await act(async () =>
      pressable(tree, 'episode-orbital-s01e02').props.onPress(),
    );
    expect(pressable(tree, 'source-studio')).toBeDefined();
    expect(pressable(tree, 'source-archive')).toBeDefined();
    await act(async () => {
      listeners[listeners.length - 1]?.();
    });
    expect(pressable(tree, 'source-studio')).toBeUndefined();
    expect(
      tree.root.findAll((node) => node.props.testID === 'detail-episodes-view')
        .length,
    ).toBeGreaterThan(0);
    await act(async () => {
      listeners[listeners.length - 1]?.();
    });
    expect(
      tree.root.findAll((node) => node.props.testID === 'detail-episodes-view'),
    ).toHaveLength(0);
    expect(pressable(tree, 'detail-episodes')).toBeDefined();
    await act(async () => {
      listeners[listeners.length - 1]?.();
    });
    await act(async () =>
      pressable(
        tree,
        'org.skyplay.mock.default/sous-la-canopee',
      ).props.onPress(),
    );
    await act(async () => pressable(tree, 'detail-primary').props.onPress());
    expect(pressable(tree, 'source-studio')).toBeUndefined();
    expect(
      tree.root.findAll((node) => node.props.testID === 'detail-notice').length,
    ).toBeGreaterThan(0);
  });
  test('home keeps its composition with distinct content and one contextual program instead of category shortcuts', async () => {
    await renderApp();
    for (const id of [
      'home-movies',
      'home-series',
      'home-guide',
      'home-explore',
      'home-search',
      'home-extensions',
      'home-live',
    ]) {
      expect(pressable(tree, id)).toBeUndefined();
    }
    for (const id of [
      'les-heures-bleues',
      'dune-silencieuse',
      'sous-la-canopee',
      'neon-district',
      'voyage-lunaire',
    ]) {
      expect(pressable(tree, `org.skyplay.mock.default/${id}`)).toBeDefined();
    }
    expect(pressable(tree, 'hero').props.accessibilityLabel).toContain(
      fr.discover,
    );
    expect(pressable(tree, 'home-program').props.accessibilityLabel).toContain(
      'Les mondes cachés',
    );
    await act(async () => pressable(tree, 'home-program').props.onFocus());
    await act(async () => pressable(tree, 'home-program').props.onPress());
    const guide = tree.root.findAll(
      (node) => node.props.group === 'guide' && node.props.navigatorRef,
    )[0]!;
    expect(guide.props.initial).toBe('org.skyplay.mock.default/explore');
    await act(async () =>
      pressable(tree, 'org.skyplay.mock.default/explore').props.onFocus(),
    );
    await act(async () =>
      pressable(tree, 'org.skyplay.mock.default/cinema').props.onFocus(),
    );
    await act(async () => pressable(tree, 'header-back').props.onPress());
    const home = tree.root.findAll(
      (node) => node.props.group === 'home' && node.props.navigatorRef,
    )[0]!;
    expect(home.props.memory.current.home).toBe('home-program');
    await act(async () => pressable(tree, 'home-program').props.onFocus());
    await act(async () => pressable(tree, 'home-program').props.onPress());
    const reopened = tree.root.findAll(
      (node) => node.props.group === 'guide' && node.props.navigatorRef,
    )[0]!;
    const request = jest
      .spyOn(reopened.props.navigatorRef.current, 'request')
      .mockReturnValue(true);
    await act(async () => reopened.props.onGeometry());
    expect(request).toHaveBeenCalledWith('org.skyplay.mock.default/explore');
    request.mockRestore();
    await act(async () => pressable(tree, 'header-back').props.onPress());
    await act(async () => pressable(tree, 'home-program').props.onFocus());
    await act(async () =>
      pressable(tree, 'org.skyplay.mock.default/neon-district').props.onFocus(),
    );
    await act(async () =>
      pressable(tree, 'org.skyplay.mock.default/neon-district').props.onPress(),
    );
    expect(pressable(tree, 'detail-primary')).toBeDefined();
    await act(async () => pressable(tree, 'header-back').props.onPress());
    expect(tree.root.findByType(HubPanorama).props.active).toBe('home');
  });
  test('the bar is a single focus target and preserves content memory', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'nav-explore').props.onPress());
    const bar = () =>
      tree.root.findAll(
        (node) =>
          node.props.testID === 'hub-bar' &&
          node.props.accessibilityValue &&
          typeof node.props.onFocus === 'function',
      )[0]!;
    expect(bar().props.accessibilityValue.text).toBe(fr.hubs.explore);
    expect(pressable(tree, 'nav-explore').props.focusable).toBe(false);
    expect(pressable(tree, 'nav-library').props.focusable).toBe(false);
    const item = 'org.skyplay.mock.default/voyage-lunaire';
    await act(async () => pressable(tree, item).props.onFocus());
    await act(async () => {
      pressable(tree, item).props.onBlur();
      bar().props.onFocus();
    });
    expect(bar().props.accessibilityValue.text).toBe(fr.hubs.explore);
    await act(async () => pressable(tree, 'nav-library').props.onPress());
    const scope = tree.root.findAll(
      (node) => node.props.memory?.current && node.props.group === 'library',
    )[0]!;
    expect(scope.props.memory.current.explore).toBe(item);
    expect(bar().props.accessibilityValue.text).toBe(fr.hubs.library);
  });
  test('search always lists the alphabetic catalog, intersects type and query, and restores the selected type', async () => {
    await renderApp();
    await act(async () => pressable(tree, 'header-menu').props.onPress());
    await act(async () => pressable(tree, 'global-nav-search').props.onPress());
    const data = () =>
      tree.root.findAll(
        (node) =>
          node.props.testID === 'explore-results' &&
          Array.isArray(node.props.data),
      )[0]!.props.data;
    expect(data()).toHaveLength(6);
    expect(data()[0].id).toBe('dune-silencieuse');
    expect(data()[5].id).toBe('sous-la-canopee');
    expect(pressable(tree, 'type-all').props.accessibilityState.selected).toBe(
      true,
    );
    await act(async () => typeSearch('Animation'));
    const film = 'org.skyplay.mock.default/voyage-lunaire';
    const series = 'org.skyplay.mock.default/neon-district';
    expect(pressable(tree, film)).toBeDefined();
    expect(pressable(tree, series)).toBeDefined();
    await act(async () => pressable(tree, 'type-movies').props.onFocus());
    await act(async () => pressable(tree, 'type-movies').props.onPress());
    expect(query()).toBe('Animation');
    expect(pressable(tree, film)).toBeDefined();
    expect(pressable(tree, series)).toBeUndefined();
    await act(async () => pressable(tree, 'type-series').props.onFocus());
    await act(async () => pressable(tree, 'type-series').props.onPress());
    expect(pressable(tree, film)).toBeUndefined();
    expect(pressable(tree, series)).toBeDefined();
    await act(async () => pressable(tree, series).props.onFocus());
    await act(async () => pressable(tree, series).props.onPress());
    await act(async () => pressable(tree, 'header-back').props.onPress());
    expect(
      pressable(tree, 'type-series').props.accessibilityState.selected,
    ).toBe(true);
    expect(query()).toBe('Animation');
    await act(async () => typeSearch('introuvable'));
    await act(async () => pressable(tree, 'search-clear').props.onPress());
    expect(query()).toBe('');
    expect(pressable(tree, 'org.skyplay.mock.default/orbital')).toBeDefined();
    expect(pressable(tree, film)).toBeUndefined();
    expect(
      pressable(tree, 'type-series').props.accessibilityState.selected,
    ).toBe(true);
    await act(async () => pressable(tree, 'explore-search').props.onFocus());
    await act(async () => pressable(tree, 'type-all').props.onPress());
    expect(data()).toHaveLength(6);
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
    await openServices();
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
    expect(
      pressable(tree, 'org.skyplay.mock.default/orbital').props
        .accessibilityLabel,
    ).toContain(fr.libraryUnavailable);
    await act(async () =>
      pressable(tree, 'org.skyplay.mock.default/orbital').props.onPress(),
    );
    expect(pressable(tree, 'source-studio')).toBeUndefined();
  });
  test('disabling and reenabling the extension removes and restores the catalog', async () => {
    await renderApp();
    await openServices();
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
