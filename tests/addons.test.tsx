import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {NativeModules} from 'react-native';
import {AddonManifestSchema, RepositorySchema} from '@skyplay/plugin-sdk';
import {PluginManager} from '@skyplay/plugin-manager';
import {FocusScope} from '@skyplay/metro-ui';
import {AddonsScreen} from '../apps/tv/src/screens/AddonsScreen';
import {ExtensionsScreen} from '../apps/tv/src/screens/ExtensionsScreen';
import {Copy} from '../apps/tv/src/components/Primitives';
import {addons} from '../apps/tv/src/addons/client';

const manifest = {
  id: 'org.example.video',
  apiVersion: 1,
  name: 'Example',
  version: '1.0.0',
  license: 'MIT',
  domains: ['example.com'],
  enabled: false,
};
const previous = NativeModules.SkyPlayAddons;
afterEach(() => {
  NativeModules.SkyPlayAddons = previous;
});
test('installable package contracts reject unsupported API versions, dependencies and unsafe repository links', () => {
  expect(AddonManifestSchema.safeParse(manifest).success).toBe(true);
  expect(
    AddonManifestSchema.safeParse({...manifest, apiVersion: 2}).success,
  ).toBe(false);
  expect(
    AddonManifestSchema.safeParse({...manifest, domains: ['*.example.com']})
      .success,
  ).toBe(false);
  expect(
    AddonManifestSchema.safeParse({...manifest, dependencies: ['other']})
      .success,
  ).toBe(false);
  expect(
    RepositorySchema.safeParse({
      formatVersion: 1,
      addons: [
        {...manifest, url: 'http://example.com/a.zip', sha256: 'a'.repeat(64)},
      ],
    }).success,
  ).toBe(false);
});
test('a large permission list cannot gate activation or browse inside the manager', async () => {
  let state: Array<typeof manifest & {category: 'video'}> = [];
  const manyDomains = Array.from({length: 30}, (_, index) => `host${index}.example.com`);
  const invoke = jest.fn();
  NativeModules.SkyPlayAddons = {
    list: async () => JSON.stringify(state),
    pickPackage: async () => {
      state = [{...manifest, category: 'video', domains: manyDomains}];
      return JSON.stringify(state[0]);
    },
    setEnabled: async (_id: string, enabled: boolean) => {state[0]!.enabled = enabled;},
    invoke,
  };
  const open = jest.fn();
  const restore = jest.fn();
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {tree = Renderer.create(
    <FocusScope memory={{current: {}}} group="addons" initial="addon-import" direction={{current: 'down'}} nativeGeometry autoRestore={false}>
      <AddonsScreen restoreFocus={restore} onOpenCatalog={open} />
    </FocusScope>,
  );});
  const button = (id: string) => tree.root.findAll(node => node.props.testID === id && node.props.onPress)[0]!;
  try {
    await act(async () => button('addon-import').props.onPress());
    expect(restore).toHaveBeenLastCalledWith('addon-toggle');
    expect(button('addon-toggle')).toBeDefined();
    expect(button('addon-browse')).toBeUndefined();
    const page = () => tree.root.findAll(node => node.props.testID === 'domain-page')[0]!;
    const copy = () => page().findAllByType(Copy).map(node => node.props.children);
    expect(copy()).toEqual(manyDomains.slice(0, 6));
    await act(async () => button('addon-domains-next').props.onPress());
    expect(copy()).toEqual(manyDomains.slice(6, 12));
    for (let index = 0; index < 4; index++) {
      await act(async () => button('addon-domains-next').props.onPress());
    }
    expect(copy()).toEqual(manyDomains.slice(0, 6));
    expect(button('addon-toggle')).toBeDefined();
    await act(async () => button('addon-toggle').props.onPress());
    expect(state[0]!.enabled).toBe(true);
    await act(async () => button('addon-browse').props.onPress());
    expect(open).toHaveBeenCalledWith(manifest.id);
    expect(invoke).not.toHaveBeenCalled();
  } finally {await act(async () => tree.unmount());}
});
test('native responses are validated and invalid playback data never reaches the player', async () => {
  const play = jest.fn();
  NativeModules.SkyPlayAddons = {
    play,
    invoke: async () =>
      JSON.stringify([
        // eslint-disable-next-line no-script-url -- Malformed source rejection test.
        {id: 's', label: 'Embed', url: 'javascript:bad()', format: 'mp4'},
      ]),
  };
  await expect(addons.sources(manifest.id, 'film')).rejects.toThrow();
  await expect(
    addons.play({id: 's', label: 'Bad', url: 'file:///a', format: 'mp4'}),
  ).rejects.toThrow();
  expect(play).not.toHaveBeenCalled();
});
test('installed add-ons appear as services and use their own activation lifecycle', async () => {
  const manager = new PluginManager();
  const id = manifest.id;
  const setAddonEnabled = jest.fn(async (_id: string, _enabled: boolean) => {});
  const openAddonCatalog = jest.fn();
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {tree = Renderer.create(
    <FocusScope
      memory={{current: {}}}
      group="extensions"
      initial={`toggle-addon-${id}`}
      direction={{current: 'down'}}
      nativeGeometry
      autoRestore={false}
    >
      <ExtensionsScreen
        manager={manager}
        plugins={[]}
        available={[]}
        installedAddons={[AddonManifestSchema.parse({...manifest, enabled: true, domains: Array.from({length: 30}, (_, index) => `host${index}.example.com`)})]}
        add={async () => {}}
        setAddonEnabled={setAddonEnabled}
        openAddonCatalog={openAddonCatalog}
      />
    </FocusScope>,
  );});
  const button = (testID: string) =>
    tree.root.findAll(
      node => node.props.testID === testID && node.props.onPress,
    )[0]!;
  try {
    expect(button(`extension-addon-${id}`)).toBeDefined();
    await act(async () => button('service-domains-next').props.onPress());
    expect(button(`toggle-addon-${id}`)).toBeDefined();
    await act(async () => button(`toggle-addon-${id}`).props.onPress());
    expect(setAddonEnabled).toHaveBeenCalledWith(id, false);
    await act(async () => button(`browse-addon-${id}`).props.onPress());
    expect(openAddonCatalog).toHaveBeenCalledWith(id);
  } finally {
    await act(async () => tree.unmount());
    await manager.dispose();
  }
});
