import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {AccessibilityInfo, Animated, StyleSheet} from 'react-native';
import {
  FocusScope,
  MetroTile,
  MotionProvider,
  StartupEntrance,
  theme,
} from '@skyplay/metro-ui';
import type {FocusNavigator} from '@skyplay/metro-ui';

let mockControlFeedback = true;
jest.mock('../packages/metro-ui/src/NativeFocusSurface', () => ({
  nativeFocusFeedback: true,
  get nativeControlFeedback() {
    return mockControlFeedback;
  },
  NativeFocusSurface: jest.requireActual('react-native').Animated.View,
}));

describe('controls with native Android feedback', () => {
  let tree: ReactTestRenderer | undefined;
  afterEach(async () => {
    await act(async () => tree?.unmount());
    tree = undefined;
    mockControlFeedback = true;
    jest.restoreAllMocks();
  });

  test.each(['text', 'control'] as const)(
    '%s focus leaves painting to Android and activates once without a geometry measurement',
    async (variant) => {
      const navigator = React.createRef<FocusNavigator>();
      const memory = {current: {home: 'hero'}};
      const focus = jest.fn();
      const activate = jest.fn();
      const timing = jest.spyOn(Animated, 'timing');
      await act(async () => {
        tree = Renderer.create(
          <FocusScope
            memory={memory}
            group="home"
            initial="hero"
            direction={{current: 'right'}}
            navigatorRef={navigator}
            nativeGeometry
            autoRestore={false}
            onFocus={focus}
          >
            <MetroTile
              id="header-search"
              label="Rechercher"
              variant={variant}
              rememberFocus={false}
              registerFocus
              onPress={activate}
            >
              Rechercher
            </MetroTile>
          </FocusScope>,
        );
      });
      const target = navigator.current!.target('header-search')!;
      const measure = jest.spyOn(target, 'measureInWindow');
      const button = () =>
        tree!.root.findAll(
          (node) => node.props.testID === 'header-search' && node.props.onFocus,
        )[0]!;
      await act(async () => button().props.onFocus());
      expect(focus).toHaveBeenLastCalledWith('header-search');
      expect(memory.current.home).toBe('hero');
      const surface = tree!.root.findAll(
        (node) => node.props.feedbackStyle === 'control',
      )[0]!;
      expect(surface.props.focusColor).toBe(theme.colors.blue);
      expect(surface.props.feedbackEnabled).toBe(true);
      expect(
        StyleSheet.flatten(button().props.style).backgroundColor,
      ).toBeUndefined();
      expect(
        tree!.root.findAll(
          (node) => node.props.testID === 'focus-frame-header-search',
        ),
      ).toHaveLength(0);
      await act(async () => button().props.onPress());
      await act(async () => button().props.onBlur());
      expect(activate).toHaveBeenCalledTimes(1);
      expect(measure).not.toHaveBeenCalled();
      expect(timing).not.toHaveBeenCalled();
    },
  );

  test('an old APK keeps JS control feedback until the new manager is installed', async () => {
    mockControlFeedback = false;
    await act(async () => {
      tree = Renderer.create(
        <MetroTile
          id="search"
          label="Rechercher"
          variant="text"
          onPress={jest.fn()}
        >
          Rechercher
        </MetroTile>,
      );
    });
    const button = () =>
      tree!.root.findAll(
        (node) => node.props.testID === 'search' && node.props.onFocus,
      )[0]!;
    await act(async () => button().props.onFocus());
    expect(StyleSheet.flatten(button().props.style).backgroundColor).toBe(
      theme.colors.blue,
    );
    await act(async () => button().props.onBlur());
    expect(
      StyleSheet.flatten(button().props.style).backgroundColor,
    ).toBeUndefined();
  });

  test('only the initial startup batch claims floating arrivals; slides and remounts cannot replay them', async () => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(false);
    const timing = jest.spyOn(Animated, 'timing');
    const memory = {current: {} as Record<string, string>};
    const startup = new StartupEntrance('home');
    const page = (group: string, reduced = false) => (
      <MotionProvider reduced={reduced}>
        <FocusScope
          memory={memory}
          key={group}
          group={group}
          initial="tile-0"
          direction={{current: 'right'}}
          nativeGeometry
          autoRestore={false}
          startupEntrance={startup}
        >
          <MetroTile
            id="filter"
            label="Tout"
            variant="control"
            onPress={jest.fn()}
          >
            Tout
          </MetroTile>
          {Array.from({length: 9}, (_, index) => (
            <MetroTile
              key={index}
              id={'tile-' + index}
              label="Film"
              onPress={jest.fn()}
            >
              Film
            </MetroTile>
          ))}
        </FocusScope>
      </MotionProvider>
    );
    await act(async () => {
      tree = Renderer.create(page('home'));
    });
    const surfaces = () =>
      tree!.root.findAll(
        (node) =>
          node.props.feedbackStyle === 'tile' &&
          node.props.entranceDuration !== undefined,
      );
    expect(surfaces().every((node) => node.props.entranceActive === true)).toBe(
      true,
    );
    expect([
      ...new Set(surfaces().map((node) => node.props.entranceDelay)),
    ]).toEqual([0, 70, 140, 210, 280, 350, 420]);
    const tile = () =>
      tree!.root.findAll(
        (node) => node.props.testID === 'tile-1' && node.props.onFocus,
      )[0]!;
    const original = tile();
    await act(async () => tree?.update(page('home')));
    expect(surfaces().every((node) => node.props.entranceActive === true)).toBe(
      true,
    );
    expect(
      surfaces().every(
        (node) =>
          node.props.entranceScale === undefined &&
          node.props.entranceDuration === 1100 &&
          node.props.entranceOffset === 36 &&
          node.props.motionEnabled === true,
      ),
    ).toBe(true);
    expect(tile()).toBe(original);
    await act(async () => tile().props.onFocus());
    await act(async () => tree?.update(page('home', true)));
    expect(tile()).toBe(original);
    expect(memory.current.home).toBe('tile-1');
    expect(surfaces().every((node) => node.props.motionEnabled === false)).toBe(
      true,
    );
    expect(
      tree!.root
        .findAll((node) => node.props.feedbackStyle === 'control')
        .every((node) => node.props.entranceActive === false),
    ).toBe(true);
    expect(startup.claim('home')).toBe(false);
    await act(async () => tree?.update(page('series')));
    expect(
      surfaces().every((node) => node.props.entranceActive === false),
    ).toBe(true);
    await act(async () => tree?.update(page('home')));
    expect(
      surfaces().every((node) => node.props.entranceActive === false),
    ).toBe(true);
    expect(memory.current.home).toBe('tile-1');
    expect(timing).not.toHaveBeenCalled();
  });
});
