import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {NativeModules} from 'react-native';
import {
  FocusScope,
  MetroTile,
  playCategorySound,
  playInterfaceSound,
} from '@skyplay/metro-ui';

const previous = NativeModules.SkyPlayInterfaceAudio;
afterEach(() => {
  NativeModules.SkyPlayInterfaceAudio = previous;
});

test('category cues follow real direction and ignore unchanged or invalid destinations', () => {
  const play = jest.fn();
  NativeModules.SkyPlayInterfaceAudio = {play};
  playCategorySound(0, 3);
  playCategorySound(3, 1);
  playCategorySound(1, 1);
  playCategorySound(-1, 2);
  playCategorySound(2, -1);
  expect(play.mock.calls).toEqual([['page-right'], ['page-left']]);
});

test('an absent or unavailable native audio bridge cannot block the UI', () => {
  NativeModules.SkyPlayInterfaceAudio = undefined;
  expect(() => playInterfaceSound('select')).not.toThrow();
  NativeModules.SkyPlayInterfaceAudio = {
    play: () => {
      throw new Error('Audio unavailable');
    },
  };
  expect(() => playInterfaceSound('back')).not.toThrow();
});

test('tiles use Xbox One confirmation while ordinary controls retain Select A', async () => {
  const play = jest.fn();
  NativeModules.SkyPlayInterfaceAudio = {play};
  let tree: Renderer.ReactTestRenderer | undefined;
  try {
    await act(async () => {
      tree = Renderer.create(
        <>
          <MetroTile id="tile" label="Tile" onPress={jest.fn()} />
          <MetroTile
            id="control"
            label="Control"
            variant="control"
            onPress={jest.fn()}
          />
        </>,
      );
    });
    const target = (id: string) =>
      tree!.root.findAll(
        (node) => node.props?.testID === id && node.props.onPress,
      )[0]!;
    await act(async () => target('tile').props.onPress());
    await act(async () => target('control').props.onPress());
    expect(play.mock.calls).toEqual([['tile-select'], ['select']]);
  } finally {
    await act(async () => tree?.unmount());
  }
});

test('focus is silent, accepted activation sounds once, and suspended controls stay silent', async () => {
  const play = jest.fn();
  const action = jest.fn();
  NativeModules.SkyPlayInterfaceAudio = {play};
  const screen = (enabled: boolean) => (
    <FocusScope
      memory={{current: {}}}
      group="test"
      initial="activate"
      direction={{current: 'right'}}
      enabled={enabled}
      autoRestore={false}
    >
      <MetroTile
        id="activate"
        label="Activate"
        variant="control"
        onPress={action}
      />
      <MetroTile
        id="back"
        label="Back"
        variant="text"
        sound={false}
        onPress={() => playInterfaceSound('back')}
      />
    </FocusScope>
  );
  let tree: Renderer.ReactTestRenderer | undefined;
  try {
    await act(async () => {
      tree = Renderer.create(screen(true));
    });
    const target = (id: string) =>
      tree!.root.findAll(
        (node) => node.props.testID === id && node.props.onFocus,
      )[0]!;
    await act(async () => target('activate').props.onFocus());
    expect(play).not.toHaveBeenCalled();
    expect(target('activate').props.android_disableSound).toBe(true);
    await act(async () => target('activate').props.onPress());
    await act(async () => target('back').props.onPress());
    expect(play.mock.calls).toEqual([['select'], ['back']]);
    expect(action).toHaveBeenCalledTimes(1);
    await act(async () => tree!.update(screen(false)));
    await act(async () => target('activate').props.onPress());
    expect(play).toHaveBeenCalledTimes(2);
    expect(action).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => tree?.unmount());
  }
});
