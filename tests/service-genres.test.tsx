import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {NativeModules, View} from 'react-native';
import {useCatalogFilters} from '../apps/tv/src/addons/useCatalogFilters';

test('Anime-Sama contributes Anime globally and exposes site genres only in its own service', async () => {
  const previous = NativeModules.SkyPlayAddons;
  const invoke = jest.fn(async () =>
    JSON.stringify({
      types: ['Anime', 'Film'],
      languages: ['VF'],
      genres: ['Action', 'Isekai'],
      statuses: [],
      sorts: [{value: 'titre', label: 'Titre'}],
      limits: {},
    }),
  );
  NativeModules.SkyPlayAddons = {
    list: async () =>
      JSON.stringify([
        {
          id: 'org.test.anime',
          apiVersion: 1,
          name: 'Anime',
          version: '0.3.0',
          license: 'MIT',
          domains: ['example.com'],
          enabled: true,
          catalogQuery: true,
          scopedGenres: true,
          globalGenres: ['Anime'],
        },
      ]),
    invoke,
  };
  function Probe({serviceId}: {serviceId?: string}) {
    const data = useCatalogFilters(serviceId);
    return (
      <View testID="genres-probe" accessibilityLabel={data.genres.join('|')} />
    );
  }
  let tree!: Renderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = Renderer.create(<Probe />);
    });
    expect(
      tree.root.findAll((node) => node.props.testID === 'genres-probe')[0]
        ?.props.accessibilityLabel,
    ).toBe('Anime');
    expect(invoke).not.toHaveBeenCalled();
    await act(async () => tree.update(<Probe serviceId="org.test.anime" />));
    expect(
      tree.root.findAll((node) => node.props.testID === 'genres-probe')[0]
        ?.props.accessibilityLabel,
    ).toBe('Action|Isekai');
    expect(invoke).toHaveBeenCalledTimes(1);
  } finally {
    if (tree) await act(async () => tree.unmount());
    NativeModules.SkyPlayAddons = previous;
  }
});
