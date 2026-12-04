import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {MetroTile} from '@skyplay/metro-ui';
import {ResultTile} from '../apps/tv/src/components/ResultTile';
import {addonMedia} from '../apps/tv/src/addons/catalog';

test('a skeleton cell keeps its tile instance and dimensions when content arrives', async () => {
  const open = jest.fn(); const focus = jest.fn();
  const item = addonMedia('org.example.video', {id: 'result', title: 'Result', type: 'movie', genres: []});
  let tree: Renderer.ReactTestRenderer;
  await act(async () => {tree = Renderer.create(<ResultTile item={null} index={0} width={189} height={349.5} open={open} focus={focus} />);});
  const shell = tree!.root.findByType(MetroTile);
  expect(shell.props.focusable).toBe(false);
  await act(async () => shell.props.onPress());
  expect(open).not.toHaveBeenCalled();
  await act(async () => {tree!.update(<ResultTile item={item} index={0} width={189} height={349.5} open={open} focus={focus} />);});
  expect(tree!.root.findByType(MetroTile)).toBe(shell);
  expect(shell.props.focusable).toBe(true);
  expect(shell.props.id).toBe(item.key);
  expect(tree!.root.findAllByProps({testID: 'result-skeleton'})).toHaveLength(0);
  await act(async () => shell.props.onPress());
  expect(open).toHaveBeenCalledWith(item);
  await act(async () => {tree!.unmount();});
});
