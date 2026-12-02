import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {NativeModules} from 'react-native';
import {AddonManifestSchema, RepositorySchema} from '@skyplay/plugin-sdk';
import {PluginManager} from '@skyplay/plugin-manager';
import {FocusScope} from '@skyplay/metro-ui';
import {AddonsScreen} from '../apps/tv/src/screens/AddonsScreen';
import {ExtensionsScreen} from '../apps/tv/src/screens/ExtensionsScreen';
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
test('import, explicit activation, browsing, playback and Back restore the prior selection', async () => {
  let state: (typeof manifest)[] = [];
  const play = jest.fn(async (_source: string) => {});
  const invoke = jest.fn(async (_id: string, method: string) =>
    JSON.stringify(
      method === 'catalog'
        ? {
            items: [{id: 'film', title: 'Film', type: 'movie', genres: []}],
            nextCursor: null,
          }
        : [
            {
              id: 's',
              label: 'MP4',
              url: 'https://example.com/video.mp4',
              format: 'mp4',
              referer: 'https://example.com/',
            },
          ],
    ),
  );
  NativeModules.SkyPlayAddons = {
    list: async () => JSON.stringify(state),
    pickPackage: async () => {
      state = [{...manifest}];
      return JSON.stringify(manifest);
    },
    setEnabled: async (_id: string, enabled: boolean) => {
      state[0]!.enabled = enabled;
    },
    invoke,
    play,
  };
  const back = {current: null as (() => boolean) | null};
  const restore = jest.fn();
  let tree: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      <FocusScope
        memory={{current: {}}}
        group="addons"
        initial="addon-import"
        direction={{current: 'down'}}
        nativeGeometry
        autoRestore={false}
      >
        <AddonsScreen restoreFocus={restore} backHandlerRef={back} />
      </FocusScope>,
    );
  });
  const button = (id: string) =>
    tree!.root.findAll(
      (node) => node.props.testID === id && node.props.onPress,
    )[0]!;
  try {
    await act(async () => button('addon-import').props.onPress());
    expect(button('addon-browse')).toBeUndefined();
    expect(invoke).not.toHaveBeenCalled();
    await act(async () => button('addon-toggle').props.onPress());
    await act(async () => button('addon-browse').props.onPress());
    await act(async () => button('addon-item-0').props.onPress());
    await act(async () => button('addon-source-0').props.onPress());
    expect(JSON.parse(play.mock.calls[0]![0]!)).toMatchObject({
      url: 'https://example.com/video.mp4',
      referer: 'https://example.com/',
    });
    await act(async () => {
      expect(back.current?.()).toBe(true);
    });
    expect(restore).toHaveBeenLastCalledWith('addon-item-0');
    expect(button('addon-item-0')).toBeDefined();
    await act(async () => {
      expect(back.current?.()).toBe(true);
    });
    expect(restore).toHaveBeenLastCalledWith('addon-browse');
  } finally {
    await act(async () => tree!.unmount());
  }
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
  const tree = Renderer.create(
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
        installedAddons={[{...manifest, enabled: true}]}
        add={async () => {}}
        setAddonEnabled={setAddonEnabled}
        openAddonCatalog={openAddonCatalog}
      />
    </FocusScope>,
  );
  const button = (testID: string) =>
    tree.root.findAll(
      node => node.props.testID === testID && node.props.onPress,
    )[0]!;
  try {
    expect(button(`extension-addon-${id}`)).toBeDefined();
    await act(async () => button(`toggle-addon-${id}`).props.onPress());
    expect(setAddonEnabled).toHaveBeenCalledWith(id, false);
    await act(async () => button(`browse-addon-${id}`).props.onPress());
    expect(openAddonCatalog).toHaveBeenCalledWith(id);
  } finally {
    tree.unmount();
    await manager.dispose();
  }
});
