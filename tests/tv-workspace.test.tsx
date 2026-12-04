import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {ActivityIndicator, FlatList} from 'react-native';
import type {IPTVSource, TVChannel} from '@skyplay/plugin-sdk';
import type {FocusNavigator} from '@skyplay/metro-ui';
import {TVScreen, createTVPosition} from '../apps/tv/src/screens/TVScreen';
import {TVSourceManager} from '../apps/tv/src/components/TVSourceManager';
import {addons} from '../apps/tv/src/addons/client';
import {fr} from '../apps/tv/src/configuration/strings';
import {coreTV} from '../apps/tv/src/tv/core';

const channel: TVChannel = {
  id: 'kids@HD',
  name: 'Kids',
  country: 'FR',
  groups: ['Kids'],
  streams: [{url: 'https://example.org/kids.m3u8', format: 'hls'}],
};
const createTVFocusProps = () => ({
  sourcePickerRef: {current: null as (() => void) | null},
  navigator: {current: null as FocusNavigator | null},
  initialFocus: 'tv-view-rail',
  onRailFocus: jest.fn(),
});
afterEach(() => jest.restoreAllMocks());

test('TV browsing scopes countries/groups, paginates without duplicate requests and keeps Return within TV', async () => {
  jest.spyOn(addons, 'lastTV').mockResolvedValue(undefined);
  jest.spyOn(addons, 'tvCountries').mockResolvedValue([
    {code: 'FR', name: 'France'},
    {code: 'GB', name: 'United Kingdom'},
  ]);
  const pages = jest
    .spyOn(addons, 'tvChannels')
    .mockImplementation(async (_id, query) => {
      const args = query as {country: string; cursor?: string};
      return {
        items: [
          {
            ...channel,
            country: args.country,
            id: args.cursor ? 'second' : 'kids@HD',
          },
        ],
        total: 2,
        groups: ['Kids'],
        nextCursor: args.cursor ? null : '1',
      };
    });
  jest
    .spyOn(addons, 'tvGuide')
    .mockImplementation(async (_id, ids) => ({
      channels: ids.map((id) => ({id, programs: []})),
      unavailable: true,
    }));
  const play = jest.spyOn(addons, 'playTV').mockResolvedValue();
  const back = {current: null as (() => boolean) | null};
  const position = createTVPosition(); position.providerId = coreTV.id;
  const focusProps = createTVFocusProps();
  let tree!: Renderer.ReactTestRenderer;
  const pressable = (id: string) =>
    tree.root.findAll(
      (node) => node.props.testID === id && node.props.onPress,
    )[0]!;
  try {
    await act(async () => {
      tree = Renderer.create(
        <TVScreen
          {...focusProps}
          position={position}
          services={() => {}}
          restoreFocus={() => {}}
          backHandlerRef={back}
          enabled
        />,
      );
    });
    expect(
      tree.root.findByProps({testID: 'tv-home-rails'}).props.style,
    ).toMatchObject({flex: 1});
    expect(
      tree.root.findByProps({testID: 'tv-featured'}).props.style,
    ).not.toHaveProperty('backgroundColor');
    expect(
      tree.root.findByProps({testID: 'tv-home-content'}).props.horizontal,
    ).not.toBe(true);
    const viewRail = tree.root.findByProps({testID: 'tv-view-rail'});
    expect(viewRail.props.hasTVPreferredFocus).toBe(true);
    await act(async () => viewRail.props.onFocus());
    expect(position.focus).toBe('tv-view-rail');
    expect(focusProps.onRailFocus).toHaveBeenCalled();
    expect(pressable('tv-home-play').props.accessibilityLabel).toContain(
      channel.name,
    );
    await act(async () => pressable('nav-channels').props.onPress());
    expect(position.view).toBe('countries');
    await act(async () => pressable('tv-country-GB').props.onPress());
    expect(pages).toHaveBeenLastCalledWith(
      coreTV.id,
      {country: 'GB', group: undefined},
      expect.any(AbortSignal),
    );
    await act(async () => pressable('tv-group-Kids').props.onPress());
    expect(pages).toHaveBeenLastCalledWith(
      coreTV.id,
      {country: 'GB', group: 'Kids'},
      expect.any(AbortSignal),
    );
    const grid = tree.root.findByType(FlatList);
    const before = pages.mock.calls.length;
    await act(async () => {
      grid.props.onEndReached();
      grid.props.onEndReached();
    });
    expect(pages).toHaveBeenCalledTimes(before + 1);
    await act(async () => pressable('tv-channel-kids@HD').props.onPress());
    expect(play).toHaveBeenCalledWith(
      coreTV.id,
      expect.objectContaining({id: channel.id}),
      expect.any(Array),
    );
    await act(async () => {
      expect(back.current?.()).toBe(true);
    });
    expect(pressable('tv-country-FR')).toBeDefined();
    await act(async () => {
      expect(back.current?.()).toBe(true);
    });
    expect(pressable('tv-home-play')).toBeDefined();
    expect(back.current?.()).toBe(false);
    expect(JSON.stringify(tree.toJSON())).not.toContain('Démonstration');
    expect(JSON.stringify(tree.toJSON())).toContain(fr.tvUnavailableGuide);
  } finally {
    await act(async () => tree?.unmount());
  }
});

test('TV preserves its loaded grid under Navigation and rejects a late response from a previous country', async () => {
  jest.spyOn(addons, 'lastTV').mockResolvedValue(undefined);
  jest.spyOn(addons, 'tvCountries').mockResolvedValue([
    {code: 'FR', name: 'France'},
    {code: 'GB', name: 'United Kingdom'},
  ]);
  let finish:
    | ((value: {
        items: TVChannel[];
        groups: string[];
        total: number;
        nextCursor: null;
      }) => void)
    | undefined;
  const pages = jest
    .spyOn(addons, 'tvChannels')
    .mockImplementation((_id, query) => {
      if ((query as {country: string}).country === 'FR')
        return new Promise((resolve) => {
          finish = resolve;
        });
      return Promise.resolve({
        items: [{...channel, id: 'british', country: 'GB'}],
        groups: ['Kids'],
        total: 1,
        nextCursor: null,
      });
    });
  jest
    .spyOn(addons, 'tvGuide')
    .mockResolvedValue({channels: [], unavailable: true});
  const position = createTVPosition(); position.providerId = coreTV.id;
  const back = {current: null as (() => boolean) | null};
  const focusProps = createTVFocusProps();
  let tree!: Renderer.ReactTestRenderer;
  const render = (enabled: boolean) => (
    <TVScreen
      {...focusProps}
      position={position}
      services={() => {}}
      restoreFocus={() => {}}
      backHandlerRef={back}
      enabled={enabled}
    />
  );
  const pressable = (id: string) =>
    tree.root.findAll(
      (node) => node.props.testID === id && node.props.onPress,
    )[0]!;
  try {
    await act(async () => {
      tree = Renderer.create(render(true));
    });
    await act(async () => pressable('nav-channels').props.onPress());
    await act(async () => pressable('tv-country-GB').props.onPress());
    await act(async () => {
      finish?.({items: [channel], groups: [], total: 1, nextCursor: null});
    });
    expect(pressable('tv-channel-british')).toBeDefined();
    expect(pressable('tv-channel-kids@HD')).toBeUndefined();
    const count = pages.mock.calls.length;
    await act(async () => tree.update(render(false)));
    expect(pressable('tv-channel-british')).toBeDefined();
    await act(async () => tree.update(render(true)));
    expect(pages).toHaveBeenCalledTimes(count);
  } finally {
    await act(async () => tree?.unmount());
  }
});

test('TV source settings show persisted lists after loading', async () => {
  const source: IPTVSource = {
    id: 'my-list',
    type: 'm3u',
    name: 'Mes chaînes',
    country: 'FR',
    url: 'https://example.org/list.m3u',
  };
  let finish: ((value: IPTVSource[]) => void) | undefined;
  jest
    .spyOn(addons, 'tvSources')
    .mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
  let tree!: Renderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = Renderer.create(
        <TVSourceManager addonId="org.skyplay.iptv" close={() => {}} />,
      );
    });
    expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(1);
    expect(
      tree.root.findAll((node) => node.props.testID === 'tv-source-my-list'),
    ).toHaveLength(0);
    await act(async () => {
      finish?.([source]);
    });
    expect(
      tree.root.findAll((node) => node.props.testID === 'tv-source-my-list'),
    ).not.toHaveLength(0);
    expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(0);
  } finally {
    await act(async () => tree?.unmount());
  }
});

test('TV source settings show built-in IPTV.org when there are no personal lists', async () => {
  jest.spyOn(addons, 'tvSources').mockResolvedValue([]);
  let tree!: Renderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = Renderer.create(
        <TVSourceManager addonId="org.skyplay.iptv" close={() => {}} />,
      );
    });
    expect(
      tree.root.findAll((node) => node.props.testID === 'tv-source-public'),
    ).not.toHaveLength(0);
    expect(JSON.stringify(tree.toJSON())).toContain(fr.tvPublicList);
    expect(JSON.stringify(tree.toJSON())).toContain(fr.tvSourceEmpty);
  } finally {
    await act(async () => tree?.unmount());
  }
});

test('TV source picker selects a named account directly instead of cycling', async () => {
  const source: IPTVSource = {
    id: 'my-list',
    type: 'm3u',
    name: 'Mes chaînes',
    country: 'BE',
    url: 'https://example.org/list.m3u',
  };
  jest.spyOn(addons, 'lastTV').mockResolvedValue(undefined);
  jest.spyOn(addons, 'tvSources').mockResolvedValue([source]);
  const countries = jest
    .spyOn(addons, 'tvCountries')
    .mockResolvedValue([{code: 'BE', name: 'Belgique'}]);
  const channels = jest.spyOn(addons, 'tvChannels').mockResolvedValue({
    items: [],
    groups: [],
    total: 0,
    nextCursor: null,
  });
  jest
    .spyOn(addons, 'tvGuide')
    .mockResolvedValue({channels: [], unavailable: true});
  const position = createTVPosition();
  const back = {current: null as (() => boolean) | null};
  const focusProps = createTVFocusProps();
  let tree!: Renderer.ReactTestRenderer;
  const pressable = (id: string) =>
    tree.root.findAll(
      (node) => node.props.testID === id && node.props.onPress,
    )[0]!;
  try {
    await act(async () => {
      tree = Renderer.create(
        <TVScreen
          {...focusProps}
          position={position}
          services={() => {}}
          restoreFocus={() => {}}
          backHandlerRef={back}
          enabled
        />,
      );
    });
    await act(async () => focusProps.sourcePickerRef.current?.());
    expect(tree.root.findByProps({testID: 'tv-source-sidebar'})).toBeDefined();
    expect(pressable('tv-source-choice-public')).toBeDefined();
    expect(pressable('tv-source-choice-my-list')).toBeDefined();
    await act(async () => {
      expect(back.current?.()).toBe(true);
    });
    expect(
      tree.root.findAllByProps({testID: 'tv-source-sidebar'}),
    ).toHaveLength(0);
    expect(back.current?.()).toBe(false);
    await act(async () => focusProps.sourcePickerRef.current?.());
    await act(async () => pressable('tv-source-choice-my-list').props.onPress());
    expect(position.sourceId).toBe('my-list');
    expect(channels).toHaveBeenLastCalledWith(
      'org.skyplay.iptv',
      {country: 'BE', group: undefined, sourceId: 'my-list'},
      expect.any(AbortSignal),
    );
    expect(countries).toHaveBeenLastCalledWith(
      'org.skyplay.iptv',
      expect.any(AbortSignal),
      'my-list',
    );
    expect(
      tree.root.findAll(
        (node) => node.props.testID === 'tv-source-choice-my-list',
      ),
    ).toHaveLength(0);
  } finally {
    await act(async () => tree?.unmount());
  }
});

test('TV home previews the saved channel only while the featured screen is active', async () => {
  jest.spyOn(addons, 'lastTV').mockResolvedValue({
    providerId: coreTV.id,
    channel,
  });
  jest.spyOn(addons, 'tvSources').mockResolvedValue([]);
  jest.spyOn(addons, 'tvCountries').mockResolvedValue([
    {code: 'FR', name: 'France'},
  ]);
  jest.spyOn(addons, 'tvChannels').mockResolvedValue({
    items: [channel],
    groups: [],
    total: 1,
    nextCursor: null,
  });
  jest.spyOn(addons, 'tvGuide').mockResolvedValue({
    channels: [{id: channel.id, programs: []}],
    unavailable: true,
  });
  const back = {current: null as (() => boolean) | null};
  const position = createTVPosition();
  position.last = channel;
  const focusProps = createTVFocusProps();
  let tree!: Renderer.ReactTestRenderer;
  const pressable = (id: string) =>
    tree.root.findAll(
      (node) => node.props.testID === id && node.props.onPress,
    )[0]!;
  try {
    await act(async () => {
      tree = Renderer.create(
        <TVScreen
          {...focusProps}
          position={position}
          services={() => {}}
          restoreFocus={() => {}}
          backHandlerRef={back}
          enabled
        />,
      );
    });
    const home = () =>
      tree.root.findAll((node) => node.props.testID === 'tv-home-rails')[0]!;
    expect(home().props.last).toEqual(channel);
    expect(home().props.previewActive).toBe(true);
    expect(JSON.stringify(tree.toJSON())).toContain(fr.tvPreviewAudio);
    await act(async () => focusProps.sourcePickerRef.current?.());
    expect(home().props.previewActive).toBe(false);
    await act(async () => {
      expect(back.current?.()).toBe(true);
    });
    expect(home().props.previewActive).toBe(true);
  } finally {
    await act(async () => tree?.unmount());
  }
});
