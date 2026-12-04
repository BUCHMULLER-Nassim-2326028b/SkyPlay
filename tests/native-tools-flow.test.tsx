import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {FocusScope, HubPanorama} from '@skyplay/metro-ui';
import Application from '../apps/tv/App';
import {FixturePlugin} from './fixtures/FixturePlugin';
const testServices = [{manifest: new FixturePlugin().manifest, create: () => new FixturePlugin()}];
const SkyPlayApp = () => <Application services={testServices} />;

jest.mock('../apps/tv/src/navigation/NativeTools', () => ({
  nativeToolNavigation: true,
  NativeTools: jest.requireActual('react-native').View,
}));

// Models native tool events arriving before React receives the intervening bar
// focus event. Physical DPAD traversal still needs verification in the new APK.
test('native tools accept rapid focus without a JS bar round trip and suspend under the global panel', async () => {
  let tree: ReactTestRenderer | undefined;
  const button = (id: string) =>
    tree!.root.findAll(
      (node) =>
        node.props.testID === id && typeof node.props.onPress === 'function',
    )[0]!;
  try {
    await act(async () => {
      tree = Renderer.create(<SkyPlayApp />);
    });
    for (let step = 0; step < 4; step++) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 60));
      });
    }
    await act(async () => button('hero').props.onFocus());
    const world = tree!.root.findByType(HubPanorama);
    const pageScope = world
      .findAllByType(FocusScope)
      .find((node) => node.props.group === 'home')!;
    const rootScope = () =>
      tree!.root
        .findAllByType(FocusScope)
        .find(
          (node) => node.props.group === 'home' && node.props.rail === false,
        )!;
    const restore = jest.spyOn(pageScope.props.navigatorRef.current, 'request');
    // Eligibility is owned by NativeTools.addFocusables; JS must not undo the
    // actual native selection because its own last zone is still "content".
    expect(rootScope().props.acceptFocus('header-menu')).toBe(true);
    await act(async () => button('header-menu').props.onFocus());
    expect(restore).not.toHaveBeenCalled();
    expect(pageScope.props.memory.current.home).toBe('hero');
    await act(async () => button('header-menu').props.onFocus());
    await act(async () => button('header-menu').props.onPress());
    const tools = () =>
      tree!.root.findAll((node) => node.props.testID === 'header-tools')[0]!;
    expect(tools().props.navigationEnabled).toBe(false);
    expect(button('header-menu').props.focusable).toBe(false);
    expect(button('header-menu').props.focusable).toBe(false);
    expect(button('header-settings')).toBeUndefined();
    await act(async () => button('navigation-close').props.onPress());
    expect(tools().props.navigationEnabled).toBe(true);
    expect(rootScope().props.acceptFocus('header-menu')).toBe(true);
    expect(pageScope.props.memory.current.home).toBe('hero');
    await act(async () => button('header-menu').props.onPress());
    await act(async () => button('global-nav-settings').props.onPress());
    expect(button('settings-motion')).toBeDefined();
    expect(tree!.root.findAllByType(HubPanorama)).toHaveLength(0);
  } finally {
    await act(async () => tree?.unmount());
    jest.restoreAllMocks();
  }
});
