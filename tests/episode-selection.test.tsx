import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {NativeModules} from 'react-native';
import {FocusScope} from '@skyplay/metro-ui';
import {MediaSchema} from '@skyplay/plugin-sdk';
import {DetailsScreen} from '../apps/tv/src/screens/DetailsScreen';

test('TV season/version controls replace the episode list and request the selected playback path', async () => {
  const previous = NativeModules.SkyPlayAddons;
  const media = {
    id: 'series',
    title: 'Series',
    type: 'series',
    genres: ['Anime'],
  };
  const invokeRequest = jest.fn(
    async (_id: string, method: string, raw: string) => {
      const args = JSON.parse(raw);
      if (method === 'details') return JSON.stringify(media);
      if (method === 'sources')
        return JSON.stringify([
          {
            id: 'player',
            label: 'Player',
            format: 'mp4',
            url: 'https://example.com/vf.mp4',
            language: 'fr',
          },
        ]);
      const season = args.selection?.seasonId ?? 'saison1';
      const version = args.selection?.version ?? 'vostfr';
      return JSON.stringify({
        items:
          season === 'saison2'
            ? []
            : [
                {
                  id: `saison1/${version}#${version === 'vf' ? 2 : 1}`,
                  title: 'Episode',
                  season: 1,
                  number: version === 'vf' ? 2 : 1,
                },
              ],
        nextCursor: null,
        seasons: [
          {id: 'saison1', title: 'Saison 1'},
          {id: 'saison2', title: 'Saison 2'},
        ],
        versions:
          season === 'saison2'
            ? [{id: 'vostfr', label: 'VOSTFR'}]
            : [
                {id: 'vostfr', label: 'VOSTFR'},
                {id: 'vf', label: 'VF'},
              ],
        selectedSeasonId: season,
        selectedVersion: version,
        total: season === 'saison2' ? 0 : 1,
      });
    },
  );
  const play = jest.fn(async (_raw: string) => {});
  NativeModules.SkyPlayAddons = {invokeRequest, cancelRequest: jest.fn(), play};
  const item = {
    ...MediaSchema.parse({
      ...media,
      artwork: null,
      year: null,
      durationMinutes: null,
      description: '',
      sources: [],
      addonId: 'org.example.video',
    }),
    key: 'addon:org.example.video/series',
    instanceId: 'addon:org.example.video',
    pluginId: 'org.example.video',
  };
  let tree!: Renderer.ReactTestRenderer;
  const button = (id: string) =>
    tree.root.findAll(
      (node) => node.props.testID === id && node.props.onPress,
    )[0]!;
  try {
    await act(async () => {
      tree = Renderer.create(
        <FocusScope
          memory={{current: {}}}
          group="detail"
          initial="detail-primary"
          direction={{current: 'down'}}
          nativeGeometry
          autoRestore={false}
        >
          <DetailsScreen
            item={item}
            favorite={false}
            toggleFavorite={() => {}}
            available
            onSourcePickerChange={() => {}}
          />
        </FocusScope>,
      );
    });
    await act(async () => button('detail-episodes').props.onPress());
    expect(button('version-vostfr')).toBeDefined();
    expect(button('version-vf')).toBeDefined();
    expect(button('episode-saison1/vostfr#1')).toBeDefined();
    await act(async () => button('version-vf').props.onPress());
    expect(button('episode-saison1/vostfr#1')).toBeUndefined();
    expect(button('episode-saison1/vf#2')).toBeDefined();
    await act(async () => button('episode-saison1/vf#2').props.onPress());
    const request = invokeRequest.mock.calls.find(
      (call) => call[1] === 'sources',
    );
    expect(JSON.parse(request![2])).toMatchObject({episodeId: 'saison1/vf#2'});
    expect(play).toHaveBeenCalledTimes(1);
    await act(async () => button('season-saison2').props.onPress());
    expect(button('version-vf')).toBeUndefined();
    expect(button('episode-saison1/vf#2')).toBeUndefined();
    expect(button('version-vostfr')).toBeDefined();
  } finally {
    if (tree) await act(async () => tree.unmount());
    NativeModules.SkyPlayAddons = previous;
  }
});
