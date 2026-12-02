import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {Animated, AppState, Easing} from 'react-native';
import {
  FocusScope,
  HubPanorama,
  LiveTile,
  MetroTile,
  MotionProvider,
  Panorama,
  slideEasing,
  theme,
} from '@skyplay/metro-ui';
import type {FocusNavigator} from '@skyplay/metro-ui';

describe('Metro animation lifecycle', () => {
  let tree: ReactTestRenderer | undefined;
  afterEach(async () => {
    if (tree) {
      await act(async () => tree?.unmount());
    }
    jest.restoreAllMocks();
    jest.useRealTimers();
  });
  test('a screen transition replaces the previous screen immediately and starts one native slide without delay', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    const screen = (id: string, animate: boolean) => (
      <Panorama
        key={id}
        direction={1}
        animate={animate}
        duration={theme.motion.panel}
      >
        <MetroTile id={id} label={id} variant="control" onPress={jest.fn()}>
          {id}
        </MetroTile>
      </Panorama>
    );
    await act(async () => {
      tree = Renderer.create(screen('home', false));
    });
    expect(timing).not.toHaveBeenCalled();
    await act(async () => tree?.update(screen('detail', true)));
    expect(
      tree!.root.findAll((node) => node.props.testID === 'home'),
    ).toHaveLength(0);
    expect(
      tree!.root.findAll((node) => node.props.testID === 'detail').length,
    ).toBeGreaterThan(0);
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0]?.[1]).toMatchObject({
      duration: theme.motion.panel,
      useNativeDriver: true,
      toValue: 1,
    });
    expect(timing.mock.calls[0]?.[1].delay).toBeUndefined();
  });
  test('native geometry keeps exact focus targets without measuring the category on every move', async () => {
    const navigator = React.createRef<FocusNavigator>();
    const memory = {current: {} as Record<string, string>};
    await act(async () => {
      tree = Renderer.create(
        <FocusScope
          memory={memory}
          group="home"
          initial="tile-0"
          direction={{current: 'right'}}
          nativeGeometry
          autoRestore={false}
          navigatorRef={navigator}
        >
          {Array.from({length: 30}, (_, i) => (
            <MetroTile
              key={i}
              id={'tile-' + i}
              label="Tile"
              intent="content"
              onPress={jest.fn()}
            >
              tile
            </MetroTile>
          ))}
        </FocusScope>,
      );
    });
    expect(navigator.current?.target('tile-0')).toBeDefined();
    const measures = Array.from({length: 30}, (_, i) =>
      jest
        .spyOn(navigator.current!.target('tile-' + i)!, 'measureInWindow')
        .mockImplementation((callback) => callback(0, 0, 100, 100)),
    );
    const request = jest.fn();
    navigator.current!.target('tile-1')!.requestTVFocus = request;
    const tile = (i: number) =>
      tree!.root.findAll(
        (node) => node.props.testID === 'tile-' + i && node.props.onFocus,
      )[0]!;
    await act(async () => tile(0).props.onFocus());
    await act(async () => {
      tile(0).props.onBlur();
      tile(1).props.onFocus();
    });
    expect(memory.current.home).toBe('tile-1');
    measures.forEach((measure) => expect(measure).not.toHaveBeenCalled());
    expect(navigator.current?.request('tile-1')).toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
    // Pressing a tile navigates immediately without measuring a 3D rotation origin.
    await act(async () => tile(1).props.onPress());
    measures.forEach((measure) => expect(measure).not.toHaveBeenCalled());
  });
  test('a short outline fade cannot hide a tile that regained focus', async () => {
    const fades: Array<{
      duration: number;
      finish: (result: {finished: boolean}) => void;
    }> = [];
    jest.spyOn(Animated, 'timing').mockImplementation((_value, config) => ({
      start: (callback) => {
        if (callback && (config.duration === 90 || config.duration === 70)) {
          fades.push({duration: config.duration, finish: callback});
        }
      },
      stop: jest.fn(),
      reset: jest.fn(),
    }));
    await act(async () => {
      tree = Renderer.create(
        <MetroTile id="tile" label="Tile" onPress={jest.fn()}>
          tile
        </MetroTile>,
      );
    });
    const tile = () =>
      tree!.root.findAll(
        (node) => node.props.testID === 'tile' && node.props.onFocus,
      )[0]!;
    const frame = () =>
      tree!.root.findAll((node) => node.props.testID === 'focus-frame-tile');
    await act(async () => tile().props.onFocus());
    await act(async () => tile().props.onBlur());
    await act(async () => tile().props.onFocus());
    expect(fades.map((fade) => fade.duration)).toEqual([90, 70, 90]);
    await act(async () => fades[1]?.finish({finished: true}));
    expect(frame().length).toBeGreaterThan(0);
    await act(async () => tile().props.onBlur());
    await act(async () => fades[3]?.finish({finished: true}));
    expect(frame()).toHaveLength(0);
  });
  test('tile focus grows only slightly and raises its drawing order', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await act(async () => {
      tree = Renderer.create(
        <MetroTile id="tile" label="Tile" onPress={jest.fn()}>
          tile
        </MetroTile>,
      );
    });
    const tile = () =>
      tree!.root.findAll(
        (node) => node.props.testID === 'tile' && node.props.onFocus,
      )[0]!;
    await act(async () => tile().props.onFocus());
    expect(
      timing.mock.calls.some(
        ([, config]) => config.toValue === 1.015 && config.duration === 110,
      ),
    ).toBe(true);
    const raised = tree!.root.findAll(
      (node) =>
        Array.isArray(node.props.style) &&
        node.props.style.some(
          (style: unknown) =>
            typeof style === 'object' &&
            style !== null &&
            'zIndex' in style &&
            style.zIndex === 100,
        ),
    );
    expect(raised.length).toBeGreaterThan(0);
    await act(async () => tile().props.onBlur());
    expect(
      timing.mock.calls.some(
        ([, config]) => config.toValue === 1 && config.duration === 110,
      ),
    ).toBe(true);
  });
  test('the native camera keeps the whole rail mounted and never animates JS page indices', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    const pages = ['home', 'live', 'explore', 'library'] as const;
    const renderPage = (page: string) => page;
    await act(async () => {
      tree = Renderer.create(
        <HubPanorama pages={pages} active="home" renderPage={renderPage} />,
      );
    });
    const first = tree!.root.findAll(
      (node) => node.props.testID === 'rail-page-home',
    )[0]!;
    await act(async () => {
      tree?.update(
        <HubPanorama pages={pages} active="library" renderPage={renderPage} />,
      );
    });
    expect(
      tree!.root.findAll((node) => node.props.testID === 'rail-page-home')[0],
    ).toBe(first);
    for (const page of pages) {
      expect(
        tree!.root.findAll((node) => node.props.testID === 'rail-page-' + page)
          .length,
      ).toBeGreaterThan(0);
    }
    const camera = tree!.root.findAll(
      (node) => node.props.testID === 'rail-camera',
    )[0]!;
    expect(camera.props.pagingEnabled).toBe(false);
    expect(camera.props.removeClippedSubviews).toBe(false);
    expect(timing).not.toHaveBeenCalled();
  });
  test('a consumed initial preference cannot steal focus again after blur', async () => {
    const memory = {current: {}};
    await act(async () => {
      tree = Renderer.create(
        <FocusScope
          memory={memory}
          group="home"
          initial="tile"
          direction={{current: 'right'}}
        >
          <MetroTile id="tile" label="Tile" onPress={jest.fn()}>
            tile
          </MetroTile>
        </FocusScope>,
      );
    });
    const tile = () =>
      tree!.root.findAll(
        (node) =>
          node.props.testID === 'tile' &&
          typeof node.props.onFocus === 'function',
      )[0]!;
    expect(tile().props.hasTVPreferredFocus).toBe(true);
    await act(async () => {
      tile().props.onFocus();
      tile().props.onBlur();
    });
    expect(tile().props.hasTVPreferredFocus).toBe(false);
  });

  test('a paused live slide resumes towards its current target without returning to the other panel', async () => {
    jest.useFakeTimers({
      doNotFake: [
        'queueMicrotask',
        'nextTick',
        'setImmediate',
        'clearImmediate',
      ],
    });
    const runs: Array<{toValue: unknown; duration: number | undefined}> = [];
    jest.spyOn(Animated, 'timing').mockImplementation((_value, config) => {
      let timer: ReturnType<typeof setTimeout>;
      return {
        start: (callback) => {
          runs.push({toValue: config.toValue, duration: config.duration});
          timer = setTimeout(
            () => callback?.({finished: true}),
            config.duration,
          );
        },
        stop: () => clearTimeout(timer),
        reset: jest.fn(),
      };
    });
    const listeners: Array<(state: 'active' | 'background') => void> = [];
    jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((_event, listener) => {
        listeners.push(listener);
        return {remove: jest.fn()};
      });
    const tile = (paused: boolean) => (
      <LiveTile paused={paused} front="front" back="live" />
    );
    await act(async () => {
      tree = Renderer.create(tile(false));
    });
    await act(async () => listeners.forEach((listener) => listener('active')));
    const viewport = tree!.root.findAll(
      (node) => typeof node.props.onLayout === 'function',
    )[0]!;
    await act(async () =>
      viewport.props.onLayout({nativeEvent: {layout: {height: 154}}}),
    );
    await act(async () => jest.advanceTimersByTime(4300));
    expect(runs).toEqual([{toValue: 1, duration: 520}]);
    await act(async () => tree?.update(tile(true)));
    await act(async () => jest.advanceTimersByTime(10000));
    expect(runs).toHaveLength(1);
    await act(async () => tree?.update(tile(false)));
    expect(runs[1]).toEqual({toValue: 1, duration: 420});
    await act(async () => jest.advanceTimersByTime(420));
    await act(async () =>
      listeners.forEach((listener) => listener('background')),
    );
    await act(async () => jest.advanceTimersByTime(10000));
    expect(runs).toHaveLength(2);
    await act(async () => listeners.forEach((listener) => listener('active')));
    await act(async () => jest.advanceTimersByTime(3400));
    expect(runs[2]).toEqual({toValue: 0, duration: 520});
    await act(async () => tree?.unmount());
    tree = undefined;
    jest.useRealTimers();
  });
  test('content tiles activate immediately without a blocking 3D flip', async () => {
    const parallel = jest.spyOn(Animated, 'parallel');
    const navigate = jest.fn();
    await act(async () => {
      tree = Renderer.create(
        <FocusScope
          memory={{current: {}}}
          group="home"
          initial="tile"
          direction={{current: 'right'}}
        >
          <MetroTile id="tile" label="Open" intent="content" onPress={navigate}>
            content
          </MetroTile>
        </FocusScope>,
      );
    });
    const tile = tree!.root.findAll(
      (node) =>
        node.props?.testID === 'tile' &&
        typeof node.props?.onPress === 'function',
    )[0]!;
    await act(async () => {
      tile.props.onPress();
    });
    expect(parallel).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledTimes(1);
  });
  test('Panorama slides use floating non-linear easing with native driver', async () => {
    jest.spyOn(Easing, 'bezier');
    const timing = jest.spyOn(Animated, 'timing');
    await act(async () => {
      tree = Renderer.create(
        <MotionProvider reduced={false}>
          <Panorama direction={1} axis="y" distance={32}>
            panel
          </Panorama>
        </MotionProvider>,
      );
    });
    expect(timing).toHaveBeenCalledWith(
      expect.any(Animated.Value),
      expect.objectContaining({
        toValue: 1,
        duration: theme.motion.panorama,
        easing: slideEasing,
        useNativeDriver: true,
      }),
    );
  });
});
