import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {Image, NativeModules} from 'react-native';
import {FocusScope} from '@skyplay/metro-ui';
import {MediaSchema} from '@skyplay/plugin-sdk';
import {addons} from '../apps/tv/src/addons/client';
import {ImageQueue} from '../apps/tv/src/components/imageQueue';
import {Artwork, ArtworkScope} from '../apps/tv/src/components/Artwork';
import {DetailsScreen} from '../apps/tv/src/screens/DetailsScreen';

const previous = NativeModules.SkyPlayAddons;
afterEach(() => {
  NativeModules.SkyPlayAddons = previous;
  jest.useRealTimers();
});
test('duplicate metadata and installed-list requests share one native operation, then invalidate on activation', async () => {
  const list = jest.fn(async () => '[]');
  const invoke = jest.fn(async () =>
    JSON.stringify({items: [], nextCursor: null}),
  );
  NativeModules.SkyPlayAddons = {list, invoke, setEnabled: async () => {}};
  await Promise.all([
    addons.list(),
    addons.list(),
    addons.catalog('org.example.video'),
    addons.catalog('org.example.video'),
  ]);
  expect(list).toHaveBeenCalledTimes(1);
  expect(invoke).toHaveBeenCalledTimes(1);
  await addons.enable('org.example.video', true);
  await addons.catalog('org.example.video');
  await addons.list();
  expect(list).toHaveBeenCalledTimes(2);
  expect(invoke).toHaveBeenCalledTimes(2);
});
test('image admission is bounded and cancelling a queued image never mounts it', () => {
  const queue = new ImageQueue(2);
  const starts: number[] = [];
  const done: Array<() => void> = [];
  queue.request((release) => {
    starts.push(1);
    done.push(release);
  });
  queue.request((release) => {
    starts.push(2);
    done.push(release);
  });
  const cancel = queue.request(() => {
    starts.push(3);
  });
  queue.request(() => {
    starts.push(4);
  });
  expect(starts).toEqual([1, 2]);
  cancel();
  done[0]!();
  expect(starts).toEqual([1, 2, 4]);
  done[0]!();
  expect(starts).toEqual([1, 2, 4]);
});
test('a hidden rail page mounts no remote image', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      <ArtworkScope value={false}>
        <Artwork kind={{uri: 'https://example.com/poster.jpg'}} />
      </ArtworkScope>,
    );
  });
  expect(tree.root.findAllByType(Image)).toHaveLength(0);
  await act(async () => tree.unmount());
});

test.each([true, false])(
  'a slow episode keeps its loader; cancelled=%s rejects the late result',
  async (cancel) => {
    jest.useFakeTimers();
    const episode = {
      id: 'saison1/vostfr#1',
      season: 1,
      number: 1,
      title: 'Episode 1',
    };
    const media = {
      id: 'title',
      title: 'Title',
      type: 'series',
      genres: ['Anime'],
    };
    let finish!: (raw: string) => void;
    const pending = new Promise<string>((resolve) => {
      finish = resolve;
    });
    const cancelRequest = jest.fn();
    const play = jest.fn(async (_source: string) => {});
    NativeModules.SkyPlayAddons = {
      cancelRequest,
      play,
      invokeRequest: async (_id: string, method: string) =>
        method === 'sources'
          ? pending
          : JSON.stringify(
              method === 'details'
                ? media
                : {items: [episode], nextCursor: null},
            ),
    };
    const item = {
      ...MediaSchema.parse({
        ...media,
        year: null,
        durationMinutes: null,
        description: '',
        artwork: null,
        sources: [],
        addonId: 'org.example.video',
      }),
      key: 'addon:org.example.video/title',
      pluginId: 'org.example.video',
      instanceId: 'addon:org.example.video',
    };
    const back = {current: null as (() => boolean) | null};
    let tree!: Renderer.ReactTestRenderer;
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
            backHandlerRef={back}
          />
        </FocusScope>,
      );
    });
    const button = (id: string) =>
      tree.root.findAll(
        (node) => node.props.testID === id && node.props.onPress,
      )[0]!;
    try {
      await act(async () => button('detail-episodes').props.onPress());
      await act(async () => {
        button(`episode-${episode.id}`).props.onPress();
      });
      await act(async () => {
        jest.advanceTimersByTime(30000);
      });
      expect(
        tree.root.findAll((node) => node.props.testID === 'reader-loading')
          .length,
      ).toBeGreaterThan(0);
      if (cancel)
        await act(async () => {
          expect(back.current?.()).toBe(true);
        });
      await act(async () => {
        finish(
          JSON.stringify([
            {
              id: 's',
              label: 'Player',
              format: 'mp4',
              url: 'https://example.com/movie.mp4',
            },
          ]),
        );
      });
      expect(play).toHaveBeenCalledTimes(cancel ? 0 : 1);
      if (!cancel)
        expect(JSON.parse(play.mock.calls[0]![0]!)).not.toHaveProperty('kind');
      expect(cancelRequest).toHaveBeenCalledTimes(cancel ? 1 : 0);
      expect(
        tree.root.findAll((node) => node.props.testID === 'reader-loading'),
      ).toHaveLength(0);
    } finally {
      await act(async () => tree.unmount());
    }
  },
);


test('adjacent page previews admit only three images and distant pages admit none', async () => {
  let tree: import('react-test-renderer').ReactTestRenderer;
  const cards = Array.from({length: 8}, (_, index) => <Artwork key={index} kind={{uri: `https://example.com/preview-${index}.jpg`}} />);
  await act(async () => {tree = Renderer.create(<ArtworkScope value="preview">{cards}</ArtworkScope>);});
  // The shared queue only starts two simultaneously; completing them admits at most the third.
  for (let round = 0; round < 3; round++) await act(async () => {tree!.root.findAllByType(Image).forEach(node => node.props.onLoadEnd());});
  expect(tree!.root.findAllByType(Image)).toHaveLength(3);
  await act(async () => {tree!.update(<ArtworkScope value={false}>{cards}</ArtworkScope>);});
  expect(tree!.root.findAllByType(Image)).toHaveLength(0);
  await act(async () => {tree!.unmount();});
});
